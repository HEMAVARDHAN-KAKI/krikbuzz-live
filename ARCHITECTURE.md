# Krikbuzz Live — Architecture

This document covers the system diagram, relational data model, real-time replay protocol, AI grounding pipeline, key engineering trade-offs, and scaling plan for **Krikbuzz Live**.

---

## 1. System Diagram

```mermaid
flowchart LR
  subgraph Client["Mobile-First React PWA (Vite)"]
    UI["Scoreboard / Feed / Predict\nChat / Ask AI / Rankings"]
    SW["Service Worker (sw.js)\n+ localStorage Snapshot"]
    Voice["Web Speech API\n(Voice Ask + TTS)"]
    Notif["Web Notification API\n(Opt-in Wicket Alerts)"]
  end

  subgraph Edge["HTTP + WebSocket Gateway (Single Port or Nginx)"]
    API["Express API\n(auth, matches, predictions,\nchat, ask, simulate)"]
    WSHub["WebSocket Hub\n/ws?matchId=id&since=seq"]
    Sim["Ball Simulator\ndemo & ind-w-aus-w\n(every 2.5s, looping)"]
  end

  subgraph Bus["Event Bus (server/bus.js)"]
    Mem["In-Memory EventEmitter\n(default single-node)"]
    Redis["Redis Pub/Sub\n(G1 multi-instance via REDIS_URL)"]
  end

  subgraph Data["Persistent Storage"]
    DB["SQLite WAL (node:sqlite)\nusers · matches · balls\npredictions · chat_messages\ninnings_summaries · push_subscriptions"]
  end

  subgraph AI["Grounded AI Engine (server/ai.js)"]
    LLM["Gemini (gemini-3.5-flash-lite)\n/ Groq / OpenRouter"]
    Guard["Scope Gate · Fact Sheet JSON\nNumeric Post-Check · Fallback"]
  end

  UI <-->|"REST (Bearer JWT)"| API
  UI <-->|"WS (type: ball, seq)"| WSHub
  UI --- SW
  UI --- Voice
  UI --- Notif

  API --> DB
  API --> Bus
  Sim -->|"immediate ball"| DB
  Sim -->|"non-blocking publish"| Bus
  Sim -.->|"async commentary & summary"| AI
  API <-->|"Ask Q&A & Moderation"| AI
  AI --- LLM
  AI --- Guard

  Bus --- Mem
  Bus --- Redis
  Bus --> WSHub
```

---

## 2. Data Model (SQLite WAL — `server/db.js`)

```mermaid
erDiagram
  users ||--o{ predictions : submits
  users ||--o{ chat_messages : posts
  matches ||--o{ balls : contains
  matches ||--o{ predictions : scopes
  matches ||--o{ chat_messages : hosts
  matches ||--o{ innings_summaries : summarizes

  users {
    text id PK
    text email UK
    text password_hash
    text name
    text role "fan | admin (server-enforced)"
    text created_at
  }

  matches {
    text id PK
    text title
    text category "men | women"
    text team_a
    text team_a_name
    text team_b
    text team_b_name
    text venue
    text format
    int overs_limit
    int cycle "increments on loop reset"
    int cycle_start_seq "keeps seq monotonic"
    int is_demo
  }

  balls {
    int id PK
    text match_id FK
    int seq "UNIQUE(match_id, seq)"
    int cycle
    int innings "1 | 2"
    int over "1-indexed"
    int ball_in_over
    text batter
    text bowler
    int runs
    int extras
    text extra_type "wide | noball | bye | legbye"
    int total_runs
    int is_legal "0 for wide/noball"
    int is_wicket
    text wicket_type
    text commentary "async AI update"
    text commentary_source "gemini | deterministic"
  }

  predictions {
    text id PK
    text match_id FK
    int cycle
    text user_id FK
    int innings
    int over
    text bucket "0-5 | 6-10 | 11+"
    int actual_runs
    text actual_bucket
    int points "10 exact | 3 close | 0 miss"
    text outcome
    int scored
  }

  chat_messages {
    text id PK
    text match_id FK
    text user_id FK
    text user_name
    text user_role
    text text
    text created_at
  }

  innings_summaries {
    text id PK
    text match_id FK
    int cycle
    int innings
    text summary
    text highlights_json "3 verified highlights"
    text provider
  }
```

**Key Integrity Constraints**
- `UNIQUE(match_id, seq)` on `balls`, assigned inside `BEGIN IMMEDIATE` transactions so concurrent deliveries can never duplicate or reorder `seq`.
- `UNIQUE(match_id, cycle, user_id, innings, over)` on `predictions`, enforcing one prediction per fan per over at the database layer (HTTP `409` on duplicate).
- `cycle` advances when a demo match loops so fresh innings start cleanly while **`seq` continues increasing forever** — reconnecting clients never regress.

---

## 3. Gap-Free Reconnect Replay (`server/ws.js`)

```mermaid
sequenceDiagram
  participant C as Fan Client
  participant WS as WS Hub (/ws?matchId=demo&since=10)
  participant DB as SQLite

  C->>WS: Connect with since=10
  Note over WS: Set client.state = REPLAYING<br/>liveBuffer = [] · lastSentSeq = 10
  par Live ball 13 arrives during replay
    WS->>WS: Push ball 13 into liveBuffer
  and Query missed balls
    WS->>DB: SELECT * FROM balls WHERE seq > 10 ORDER BY seq ASC
    DB-->>WS: balls [11, 12]
  end
  WS->>C: Send ball 11 (lastSentSeq = 11)
  WS->>C: Send ball 12 (lastSentSeq = 12)
  Note over WS: Drain liveBuffer sorted by seq,<br/>skipping any seq <= lastSentSeq
  WS->>C: Send ball 13 (lastSentSeq = 13)
  Note over WS: Switch client.state = LIVE
  WS->>C: Send snapshot (scorecard + summaries)
```

---

## 4. AI Grounding & Safety Pipeline (`server/ai.js`)

1. **Non-blocking commentary (M6a)**: Every delivery is persisted and broadcast over WebSocket *immediately* (< 10 ms). AI commentary runs asynchronously afterward and emits `{ type: "commentary", seq, commentary, source }`. On Gemini free-tier `HTTP 429`, a 20-second commentary backoff preserves quota headroom for `Ask the Match`, chat moderation, and innings summaries.
2. **Anti-hallucination Q&A (M6b)**:
   - *Layer 1 — Deterministic stats*: Runs, wickets, legal overs, CRR/RRR, strike rates, economies, and boundaries are calculated purely in `server/cricket.js`.
   - *Layer 2 — Pre-LLM scope gate*: Out-of-scope questions (weather, ticket prices, career stats, toss, umpires, predictions) are refused *before* calling the LLM.
   - *Layer 3 — Numeric post-verification*: Every standalone number in an LLM response is checked against the ground-truth JSON fact sheet. Any invented number causes fallback to the deterministic grounded answer.
3. **Chat moderation (M5)**: Fast deterministic profanity/threat/spam rule layer runs first, followed by optional LLM moderation for subtle toxicity. Blocked messages return HTTP `422`.

---

## 5. Engineering Trade-offs

| Decision | Trade-off Chosen | Why |
| --- | --- | --- |
| **SQLite (`node:sqlite`)** vs Postgres | Zero-config single-file WAL DB instead of requiring an external DB server | Runs immediately with Node 22.5+ and zero C++ build tools on Windows/macOS/Linux; easy to swap to Postgres behind the repository layer in `server/db.js`. |
| **HS256 JWT + DB role check** vs stateless JWT | One extra primary-key lookup per protected request | Immediate enforcement of role changes and revocations on the server (M1). |
| **Single-port Express + WS + static SPA** | Coupled deployment vs separate frontend/backend hosts | Eliminates CORS issues during evaluation and makes contract testing trivial (`http://localhost:3001` serves everything). |
| **Memory bus default + optional Redis Pub/Sub** | Two-instance Redis config provided via `docker-compose.yml` | Runs cleanly with zero infrastructure out of the box, scales horizontally across instances as soon as `REDIS_URL` is configured (G1). |
| **Offline SVG flags & animated player avatars** | Stylized vector portraits instead of external CDN images | Zero broken URLs, tiny bundle size, and 100% offline PWA reliability. |
| **Live commentary fallback + 20s 429 backoff** | Occasionally serves deterministic lines during free-tier rate spikes | Guarantees the live scoreboard and user-facing `Ask AI` / moderation never stall or fail. |

---

## 6. What Breaks First at 100,000 Concurrent Fans?

1. **Single-node WebSocket fan-out & JSON serialization**:
   - Calling `JSON.stringify` per socket and holding 100k sockets on one Node process saturates CPU, memory, and file descriptors.
   - *Fix*: Pre-serialize each ball payload **once** into a `Buffer`, publish via Redis Pub/Sub / NATS / Kafka to a fleet of stateless WS edge pods (~5k–10k connections each).
2. **Database thundering herd on reconnect**:
   - A mobile tower blip dropping 30k fans triggers 30k simultaneous `?since=N` replays.
   - *Fix*: Serve recent deliveries (last 500 `seq`s) from an in-memory/Redis Stream ring buffer with jittered exponential backoff on clients (`client/src/useMatchSocket.js`).
3. **Single-node writes, rate limits, & leaderboard aggregation**:
   - Move rate-limit windows to Redis (`ZSET` / Lua), leaderboard updates to Redis Sorted Sets (`ZINCRBY`), and persistent storage to Postgres (primary + read replicas).
4. **LLM token cost & RPM limits**:
   - Call commentary **once per ball** (never per fan), cache results on the ball row, and cache frequent Q&A queries by `(matchId, lastSeq, normalizedQuestion)`.
