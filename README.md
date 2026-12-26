# Krikbuzz Live 🏏

A mobile-first, real-time cricket match centre with sub-second WebSocket fan-out, gap-free sequence replay, over predictions & live leaderboard, rate-limited & AI-moderated fan chat, grounded AI commentary, "Ask the match" Q&A (with voice input), offline PWA scorecard caching, and browser wicket alerts.

## Architecture

```
                         ┌───────────────────────────────────┐
   Mobile / Web Client   │       Krikbuzz Live (React PWA)   │
   (Offline SW + Voice)  │  Scoreboard · Feed · Predict ·    │
                         │  Chat · Ask AI · Summaries        │
                         └──────────────┬────────────────────┘
                                        │ HTTP + WS (/ws?matchId=demo&since=N)
                         ┌──────────────▼────────────────────┐
                         │   Express + ws Hub (api-1/api-2)  │
                         │  • Auth/JWT & Role Guard          │
                         │  • Replay-Before-Live WS Buffer   │
                         │  • Rate Limit (5/10s) + Mod (422) │
                         │  • Demo Simulator (every 2.5s)    │
                         └──┬───────────┬───────────────┬────┘
                            │           │               │
                 ┌──────────▼──┐  ┌─────▼─────┐  ┌──────▼──────────┐
                 │ SQLite WAL  │  │ Redis /   │  │ Grounded AI     │
                 │ (node:sqlite│  │ In-Memory │  │ Gemini/Groq/    │
                 │  atomic seq)│  │ Pub/Sub   │  │ OpenRouter +    │
                 └─────────────┘  └───────────┘  │ Deterministic   │
                                                 │ Guardrails      │
                                                 └─────────────────┘
```

## Quick Start

> Requires **Node.js 22.5+** (uses built-in `node:sqlite` — zero C++ build tools needed on Windows/macOS/Linux).

```bash
cd E:\krikbuzz-live
cp .env.example .env      # Optional: add GEMINI_API_KEY / GROQ_API_KEY / OPENROUTER_API_KEY
npm install
npm run build
npm start
```

Open **http://localhost:3001**

- **Demo match (`id: demo`)** runs automatically every `2.5s` (`SIM_INTERVAL_MS=2500`, ≤ 3s requirement) and loops forever while keeping `seq` strictly monotonic!
- **Seeded Admin account**: `admin@krikbuzz.live` / `Admin@123!` (configurable via `.env`).
- **Fan accounts**: Sign up directly in the UI or via `POST /api/auth/signup` (server strictly ignores any client-supplied `role`).

## Required API Contract

| Endpoint | Auth | Notes |
| --- | --- | --- |
| `GET /api/health` | Public | Returns `{ "status": "ok", ... }` |
| `POST /api/auth/signup` | Public | `{email,password,name}` → `{token, user}` (always role `fan`) |
| `POST /api/auth/login` | Public | `{email,password}` → `{token, user}` |
| `GET /api/matches` | Public | Lists live matches including `demo` |
| `GET /api/matches/:id/balls?since=<seq>` | Public | `{ balls: [...] }` strictly after `seq`, sorted ascending |
| `WS /ws?matchId=<id>&since=<seq>` | Public | Every ball is `{ "type": "ball", "seq": <int>, ... }` |
| `POST /api/matches/:id/predictions` | Bearer | `{innings, over, bucket}` (`0-5`, `6-10`, `11+`), 409 on locked/duplicate |
| `GET /api/matches/:id/leaderboard` | Public | Live ranked points board (10 exact / 3 adjacent) |
| `POST /api/matches/:id/chat` | Bearer | Rate limit 5/10s (`429`), AI moderation (`422`), WS fan-out |
| `POST /api/matches/:id/ask` | Optional | `{question}` → `{answer, grounded, refused, sources}` |
| `POST /api/matches/:id/simulate` | **Admin only** | `401` if unauth, `403` if fan; supports `ball`, `over`, `reset` |

## Testing & Verification

```bash
npm test              # Unit tests: cricket math, legal balls, locking, scoring, auth, rate-limit, AI guardrails
npm run test:contract # End-to-end HTTP + WS contract suite (all required routes + 403/409/422/429 + replay order)
npm run loadtest      # 50 concurrent WS clients benchmark asserting p99/max < 1s & 0 missed balls
```

## Multi-Instance Redis Scaling (G1)

```bash
docker compose up --build
```
Starts **Redis 7**, **api-1** (runs simulator), **api-2** (subscribes via Redis Pub/Sub), and **Nginx** load balancing HTTP + WebSocket upgrades on `http://localhost:8080`.

## Walkthrough Deep-Dive Answers

### 1. How does a reconnecting fan get every missed ball without gaps or duplicates?
Every delivery is assigned a strictly monotonic integer `seq` per match inside an atomic SQLite `BEGIN IMMEDIATE` transaction (`UNIQUE(match_id, seq)`). Even when the `demo` match loops to a new match cycle, `cycle` increments while `seq` **keeps increasing** so client cursors never regress.

When a client reconnects to `/ws?matchId=<id>&since=<lastSeq>`:
1. The server places the socket in `REPLAYING` mode with a per-connection `liveBuffer = []` and initializes `lastSentSeq = since`.
2. Any live balls published while replay is querying/sending are appended to `liveBuffer` rather than flushed prematurely.
3. All stored balls with `seq > since` are queried `ORDER BY seq ASC` and streamed in order, advancing `lastSentSeq`.
4. `liveBuffer` is sorted by `seq` and drained, dropping anything `<= lastSentSeq`.
5. Only then does the socket transition to `LIVE`, where every broadcast still enforces `seq > lastSentSeq`.

This guarantees **ordered, gap-free, duplicate-free delivery** across disconnects and live races.

### 2. How do you stop the AI from inventing stats?
Three layered guardrails protect every AI response:
1. **Deterministic computation first**: Runs, wickets, legal overs, CRR/RRR, strike rates, economies, top scorers, and boundaries are computed exclusively in `server/cricket.js` from stored deliveries — never estimated by an LLM.
2. **Pre-LLM scope gate & strict prompt**: Questions outside the stored schema (weather, ticket prices, career stats, future winners, toss, umpires) are rejected **before** calling any LLM. In-scope prompts receive only the compact ground-truth JSON fact sheet and explicit refusal instructions.
3. **Post-generation numeric verification**: Every standalone number in the LLM output is checked against the exact set of numbers extracted from the JSON fact sheet. If an ungrounded number appears, it is discarded and replaced by the deterministic grounded engine (`server/ai.js`).
4. **Non-blocking commentary**: Ball deliveries broadcast immediately; AI commentary runs asynchronously afterward and pushes a separate `{ type: "commentary", seq, commentary }` event so slow/unavailable LLMs never delay the live scoreboard.

### 3. What breaks first at 100,000 concurrent fans (and how to fix it)?
1. **First bottleneck — Single-node DB & single-process socket fan-out**:
   - SQLite WAL handles single-node writes well, and Node handles thousands of WS connections, but **100k concurrent sockets on 1 instance** saturates CPU/memory for JSON serialization (`100k × JSON.stringify` per ball), file descriptors, and outbound NIC bandwidth.
   - *Fix*: Serialize each ball JSON payload **once** into a `Buffer`, push via Redis Pub/Sub / NATS / Kafka to a fleet of stateless WS edge pods (~5k–10k sockets each), and back write paths with Postgres (primary + read replicas for historical replay).
2. **Second bottleneck — Thundering herd on reconnect replay**:
   - If a cellular blip drops 30k fans simultaneously, all 30k reconnect with `?since=N` at once and hammer the database.
   - *Fix*: Serve recent balls (e.g., last 500 seqs) from an in-memory/Redis ring buffer (`LRANGE`/Streams) instead of hitting SQL for every reconnect, and apply jittered exponential backoff on the client (`useMatchSocket.js` already uses exponential backoff).
3. **Third bottleneck — Rate limits & leaderboard aggregation**:
   - Per-process chat rate limiting breaks under horizontal scale → move sliding window checks to Redis (`ZSET` / Lua script).
   - Re-aggregating `SUM(points)` over millions of predictions → maintain incremental scores in a Redis Sorted Set (`ZINCRBY leaderboard:<matchId>`).
4. **Fourth bottleneck — LLM token cost & concurrency**:
   - Never call an LLM per fan — call **once per ball** for commentary (cached on the ball row), and cache frequent "Ask the match" questions by `(matchId, lastSeq, normalizedQuestion)` for a huge read fan-out ratio.

## Bonus Features Implemented
- ✅ **Browser Push Notifications for Wickets** (bell toggle in header, Notification API + in-app toast + `/push-subscribe` endpoint)
- ✅ **Offline-First PWA** (`manifest.webmanifest`, `sw.js`, generated PNG icons, `localStorage` scorecard fallback + offline banner)
- ✅ **Voice "Ask the Match"** (Web Speech API mic button + speech synthesis read-aloud toggle)
- ✅ **Multi-instance Redis Pub/Sub** (`server/bus.js`, `Dockerfile`, `docker-compose.yml`, `nginx/nginx.conf`)
- ✅ **AI Innings Summary with 3 highlights** (generated automatically when an innings finishes and stored persistently)
