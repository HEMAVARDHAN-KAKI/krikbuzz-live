<div align="center">

<img src="client/public/icon.svg" alt="Krikbuzz Live Logo" width="88" height="88" />

# Krikbuzz Live

### Real-Time Cricket Match Centre with Sub-Second WebSockets, Grounded AI & Offline PWA

*Built for India's mobile-first cricket crowd — live scores in milliseconds, gap-free reconnect replay, over predictions, AI-moderated chat, grounded match Q&A, and closed-app wicket push alerts.*

<p>
  <a href="https://krikbuzz-live-iota-roan.vercel.app/"><img src="https://img.shields.io/badge/Live_Demo-Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white" alt="Live Demo on Vercel" /></a>
  <a href="https://krikbuzz-live-8rjy.onrender.com/api/health"><img src="https://img.shields.io/badge/API_&_WS_Hub-Render-46E3B7?style=for-the-badge&logo=render&logoColor=070d18" alt="Backend API on Render" /></a>
  <a href="#-required-api-contract"><img src="https://img.shields.io/badge/Tests-10%2F10_Passing-10B981?style=for-the-badge" alt="Tests Passing" /></a>
  <a href="#-live-benchmarks"><img src="https://img.shields.io/badge/50--Client_WS-p95_5ms-0EA5E9?style=for-the-badge" alt="50-client WS p95 5ms" /></a>
</p>

<p>
  <img src="https://img.shields.io/badge/Node.js-22.5+-339933?style=flat-square&logo=node.js&logoColor=white" alt="Node.js 22.5+" />
  <img src="https://img.shields.io/badge/React-18_+_Vite_6-61DAFB?style=flat-square&logo=react&logoColor=070d18" alt="React 18 + Vite 6" />
  <img src="https://img.shields.io/badge/SQLite-WAL_Built--in-003B57?style=flat-square&logo=sqlite&logoColor=white" alt="SQLite WAL" />
  <img src="https://img.shields.io/badge/Gemini_AI-Grounded_Q%26A-4285F4?style=flat-square&logo=google&logoColor=white" alt="Gemini AI" />
  <img src="https://img.shields.io/badge/Web_Push-VAPID-F59E0B?style=flat-square" alt="VAPID Web Push" />
  <img src="https://img.shields.io/badge/PWA-Offline_Ready-8B5CF6?style=flat-square" alt="Offline PWA" />
  <img src="https://img.shields.io/badge/Redis-Pub%2FSub_Ready-DC382D?style=flat-square&logo=redis&logoColor=white" alt="Redis Pub/Sub" />
</p>

**[Live App](https://krikbuzz-live-iota-roan.vercel.app/)** · **[API Health](https://krikbuzz-live-8rjy.onrender.com/api/health)** · **[Architecture Deep-Dive](./ARCHITECTURE.md)** · **[Quick Start](#-quick-start)** · **[API Contract](#-required-api-contract)**

</div>

---

## Live Preview

<div align="center">
  <img src="docs/screenshots/hero-light.png" alt="Krikbuzz Live Desktop Light Theme Scoreboard" width="100%" />
  <p><em>Desktop Light Theme — Top Matches carousel with circular flags, live animated IND vs AUS scoreboard, momentum bar, non-blocking <code>LIVE AI</code> ball commentary, and real-time Over Momentum chart.</em></p>
</div>

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/womens-cricket.png" alt="Women's Cricket Live Match Centre" />
      <br /><strong>Women's Cricket Mode</strong><br />
      <sub>Dedicated <code>IND-W vs AUS-W</code> live match feed with themed pink accent, chase strip, and animated Women's avatars.</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/squads-view.png" alt="Full 15-Player Squads View" />
      <br /><strong>Full 15-Player Squads</strong><br />
      <sub>Playing XI + Bench/Reserves with role badges, captain/VC/WK tags, live match stats overlay, and animated portraits.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/dark-ask-ai.png" alt="Dark Theme Ask the Match Grounded AI" />
      <br /><strong>Dark Theme + Grounded &ldquo;Ask the Match&rdquo;</strong><br />
      <sub>Voice mic + Read-aloud TTS, pre-LLM scope gate, and numeric verification so AI never invents stats.</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/player-stats-modal.png" alt="Rankings Player Stats Modal" />
      <br /><strong>Year-Wise Rankings &amp; Player Stats Modal</strong><br />
      <sub>Interactive <code>T20</code>/<code>ODI</code>/<code>WTC</code>/<code>IPL</code>/<code>WPL</code>/<code>BBL</code>/<code>WBBL</code>/<code>SA20</code> rankings (2018–2026) with live match strip + portrait modal.</sub>
    </td>
  </tr>
</table>

<div align="center">
  <img src="docs/screenshots/mobile-live.png" alt="Krikbuzz Live Mobile Responsive View" width="320" />
  <p><em>Mobile-first PWA (390×844) — Single-row responsive header matching desktop, Light/Dark/Midnight themes, instant theme &amp; account dropdowns, and offline scorecard caching.</em></p>
</div>

---

## Live Links & Demo Credentials

| Resource | URL / Details |
| --- | --- |
| **Web Client (Vercel)** | https://krikbuzz-live-iota-roan.vercel.app/ |
| **Backend API (Render)** | https://krikbuzz-live-8rjy.onrender.com/api/health |
| **WebSocket Feed** | `wss://krikbuzz-live-8rjy.onrender.com/ws?matchId=demo&since=0` |
| **Admin Login** | `admin@krikbuzz.live` / `Admin@123!` *(unlocks live Simulate Ball / Over / Reset bar)* |
| **Fan Login** | Sign up directly in the UI or via `POST /api/auth/signup` *(server strictly forces `role: "fan"`)* |

> **Transparency note:** Live scores, `Ball Feed`, `Predictions`, `Leaderboard`, `Stats Corner`, `Ask the Match`, `Featured News`, and *Live Krikbuzz Match Feed Ratings* are computed live from SQLite. Format ranking snapshots (`2018–2026`), upcoming countdown fixtures, and career snapshot stats inside the Player Modal are explicitly labeled in the UI as illustrative reference snapshots. Also note: Render's free tier may cold-start after ~15 minutes of inactivity.

---

## System Architecture

```mermaid
flowchart TB
  subgraph Client["Mobile-First React PWA (Vercel)"]
    UI["Scoreboard / Ball Feed / Predictions\nFan Chat / Ask AI / Squads / Rankings"]
    SW["Service Worker (sw.js v31)\nOffline Cache + Push Click Handler"]
    Voice["Web Speech API\nVoice Ask + TTS Read-Aloud"]
  end

  subgraph Edge["API + Realtime Hub (Render Docker / Nginx)"]
    API["Express REST API\nAuth / Matches / Predictions\nChat / Ask / Push / Admin Sim"]
    WSHub["WebSocket Hub\n/ws?matchId=id&since=seq"]
    Sim["Always-Live Ball Simulator\ndemo + ind-w-aus-w (2.5s loop)"]
  end

  subgraph Bus["Event Bus (server/bus.js)"]
    Mem["In-Memory EventEmitter\n(default single-node)"]
    Redis["Redis Pub/Sub\n(G1 multi-instance via REDIS_URL)"]
  end

  subgraph Data["Persistent Storage"]
    DB["SQLite WAL (node:sqlite)\nusers · matches · balls · predictions\nchat_messages · innings_summaries\npush_subscriptions · app_meta"]
  end

  subgraph AI["Grounded AI Engine (server/ai.js)"]
    LLM["Gemini (gemini-3.5-flash-lite)\n/ Groq / OpenRouter"]
    Guard["Scope Gate + Fact Sheet JSON\nNumeric Post-Check + Fallback"]
  end

  subgraph Push["Web Push (server/push.js)"]
    VAPID["VAPID Encrypted Push\n(urgency: high, TTL: 60s)"]
  end

  UI <-->|"REST (Bearer JWT) via /api/* proxy"| API
  UI <-->|"WebSocket (type: ball, seq)"| WSHub
  UI --- SW
  UI --- Voice

  API --> DB
  API --> Bus
  Sim -->|"1. Atomic seq insert"| DB
  Sim -->|"2. Immediate fan-out (<10 ms)"| Bus
  Sim -.->|"3. Async commentary & summary"| AI
  Sim -.->|"4. Wicket push"| VAPID
  VAPID -->|"FCM / APNs / Mozilla Push"| SW

  API <-->|"Ask Q&A & Chat Moderation"| AI
  AI --- LLM
  AI --- Guard

  Bus --- Mem
  Bus --- Redis
  Bus --> WSHub
```

### Gap-Free Reconnect Replay Protocol (M3)

Every delivery gets a strictly monotonic integer `seq` per match inside an atomic SQLite `BEGIN IMMEDIATE` transaction (`UNIQUE(match_id, seq)`). Even when the `demo` match loops to a fresh innings cycle, `cycle` increments while **`seq` continues increasing forever** — so client cursors never regress.

```mermaid
sequenceDiagram
  participant C as Fan Client
  participant WS as WS Hub (/ws?matchId=demo&since=10)
  participant DB as SQLite WAL

  C->>WS: Reconnect with since=10
  Note over WS: state = REPLAYING<br/>liveBuffer = [] · lastSentSeq = 10
  par Live delivery arrives during replay
    WS->>WS: Queue ball #13 into liveBuffer
  and Fetch missed deliveries
    WS->>DB: SELECT * FROM balls WHERE seq > 10 ORDER BY seq ASC
    DB-->>WS: balls [#11, #12]
  end
  WS->>C: ball #11 (lastSentSeq = 11)
  WS->>C: ball #12 (lastSentSeq = 12)
  Note over WS: Sort & drain liveBuffer,<br/>skipping any seq <= lastSentSeq
  WS->>C: ball #13 (lastSentSeq = 13)
  Note over WS: state = LIVE (strict seq > lastSentSeq)
  WS->>C: snapshot (authoritative scorecard + summaries)
```

### Over Prediction Lifecycle & Scoring (M4)

```mermaid
stateDiagram-v2
  [*] --> Open: Next over not started yet
  Open --> Locked: First ball bowled (even a wide/no-ball)
  Open --> Locked: Duplicate submission blocked (HTTP 409)
  Locked --> Scored: 6 legal balls completed (or innings ends)
  Scored --> Exact: Predicted bucket == actual bucket (+10 pts)
  Scored --> Close: Adjacent bucket (+3 pts)
  Scored --> Miss: Non-adjacent bucket (0 pts)
  Exact --> [*]
  Close --> [*]
  Miss --> [*]
```

### Anti-Hallucination & Grounded AI Pipeline (M6)

```mermaid
flowchart LR
  Q["Fan Question\n(typed or voice)"] --> G{"Pre-LLM\nScope Gate"}
  G -->|"Weather, tickets, toss,\ncareer stats, future"| R["Refuse Immediately\n(refused: true)"]
  G -->|"In-scope match stat"| F["Build Ground-Truth\nJSON Fact Sheet\n(server/cricket.js)"]
  F --> L["Gemini LLM\nwith strict prompt"]
  L --> V{"Numeric\nPost-Check"}
  V -->|"All numbers match\nfact sheet"| A["Grounded Answer\n(source: gemini)"]
  V -->|"Invented number or\nHTTP 429/timeout"| D["Deterministic Engine\nFallback Answer"]
```

---

## Feature Checklist & Evaluation Alignment

| Area | Requirement | Status | Implementation |
| --- | --- | :---: | --- |
| **M1** | Auth & roles (`fan` / `admin`) | ✅ | `scrypt` password hashing, HS256 JWT Bearer auth, DB role re-lookup; signup ignores client `role` |
| **M2** | Live feed & correct scorecard | ✅ | Atomic monotonic `seq`, legal-balls-only overs & CRR/RRR, always-live `demo` (2.5s) + `ind-w-aus-w` |
| **M3** | Realtime WS + reconnect replay | ✅ | Replay-before-live buffer, 0 gaps, 0 duplicates, 50-client max `6 ms` live latency |
| **M4** | Predictions & live leaderboard | ✅ | Buckets `0-5`/`6-10`/`11+`, locked on over start (`409`), unique per over (`409`), 10/3/0 scoring |
| **M5** | Fan chat + rate limit + AI mod | ✅ | Realtime WS broadcast, 5 msgs / 10s sliding window (`429`), rule + LLM abuse block (`422`) |
| **M6** | Grounded AI commentary & Q&A | ✅ | Non-blocking 1-line ball commentary (20s `429` backoff), pre-LLM scope gate, numeric post-check |
| **M7** | Product quality & accessibility | ✅ | Responsive mobile-first UI, loading/empty/error states, keyboard tabs, `aria-live`, reduced-motion |
| **G1** | Multi-instance WS via Redis | ✅ | Verified live across `api-1` & `api-2` with Redis 8.12.2 (`tests/test-redis-scale.js`): 5/5 cross-instance balls in order (max `8 ms`), cross-instance chat, reconnect replay `[3,4,5,6]`; Docker Compose (`nginx`) also included |
| **G2** | AI innings summary (3 highlights) | ✅ | Auto-generated & persisted in `innings_summaries` when an innings finishes |
| **Bonus 1** | Wicket push notifications | ✅ | Server-side VAPID `web-push` (`urgency: high`) + Android-safe SW `showNotification` + `notificationclick` |
| **Bonus 2** | Offline PWA scorecard | ✅ | `manifest.webmanifest`, `sw.js` (`v31`), PNG icons, `localStorage` scorecard snapshot + offline banner |
| **Bonus 3** | Voice &ldquo;Ask the match&rdquo; | ✅ | Web Speech API microphone input + speech synthesis read-aloud toggle |
| **Extras** | CREX-inspired UI & Cricket Portal | ✅ | Odometer digits, SIX/FOUR/WICKET bursts, animated Men's/Women's avatars, circular SVG flags, 15-player squads, `T20`/`ODI`/`WTC`/`IPL`/`WPL`/`BBL`/`WBBL`/`SA20` year-wise rankings, Dark/Light/Midnight themes, News, Search |

---

## Live Benchmarks

Verified against the live running server:

| Benchmark | Result |
| --- | --- |
| **Unit + Contract E2E (`npm run test:all`)** | **10 / 10 passed** *(cricket math, auth, roles, locking, scoring, replay, 403/409/422/429, AI guardrails, VAPID key endpoint)* |
| **50-Client WebSocket Load Test (`npm run loadtest`)** | **250 / 250 balls delivered** · **0 missing** · **0 out-of-order** |
| **Live Fan-Out Latency (50 concurrent clients)** | **p50: `1 ms`** · **p95: `5 ms`** · **max: `6 ms`** *(requirement: `< 1,000 ms`)* |
| **Live Render WS Replay Smoke Test** | `wss://.../ws?matchId=demo&since=35` → `[36, 37, 38, 39]` in order |
| **G1 Redis 2-Instance Test (`npm run test:redis`)** | **`api-1 → Redis 8.12.2 → api-2`**: **5 / 5 balls in order, max `8 ms`**, cross-instance chat & reconnect replay `[3, 4, 5, 6]` verified |

---

## Required API Contract

| Method & Path | Auth | Behavior |
| --- | :---: | --- |
| `GET /api/health` | Public | `{ "status": "ok", "aiProvider", "pushEnabled", "wsClients", ... }` |
| `POST /api/auth/signup` | Public | `{ email, password, name }` → `{ token, user }` (always `role: "fan"`) |
| `POST /api/auth/login` | Public | `{ email, password }` → `{ token, user }` |
| `GET /api/matches` | Public | Lists live matches (`?category=men\|women` supported), includes `demo` |
| `GET /api/matches/:id/balls?since=<seq>` | Public | `{ balls: [...] }` strictly after `seq`, sorted ascending |
| `WS /ws?matchId=<id>&since=<seq>` | Public | Replays missed balls, then streams `{ "type": "ball", "seq": <int>, ... }` |
| `POST /api/matches/:id/predictions` | Bearer | `{ innings, over, bucket }` (`0-5`, `6-10`, `11+`); `409` on locked/duplicate |
| `GET /api/matches/:id/leaderboard` | Public | Ranked live leaderboard (10 exact / 3 adjacent / 0 miss) |
| `POST /api/matches/:id/chat` | Bearer | Rate limit 5/10s (`429`), AI moderation (`422`), realtime WS fan-out |
| `POST /api/matches/:id/ask` | Optional | `{ question }` → `{ answer, grounded, refused, sources }` |
| `POST /api/matches/:id/simulate` | **Admin only** | `401` unauth, `403` fan; supports `action: "ball" \| "over" \| "reset"` |
| `GET /api/push/vapid-public-key` | Public | Returns VAPID public key for browser Web Push subscription |
| `POST /api/matches/:id/push-subscribe` | Optional | Stores browser Web Push subscription (`endpoint`, `keys`) |
| `POST /api/matches/:id/push-test` | Public | Sends an immediate real encrypted test push to confirm OS delivery |

---

## Quick Start

> Requires **Node.js 22.5+** (uses built-in `node:sqlite` — zero native C++ build tools needed).

```bash
git clone https://github.com/HEMAVARDHAN-KAKI/krikbuzz-live.git
cd krikbuzz-live
cp .env.example .env      # Optional: add GEMINI_API_KEY / GROQ_API_KEY / OPENROUTER_API_KEY
npm install
npm run build
npm start
```

Open **http://localhost:3001**

### Testing & Load Test

```bash
npm test              # Unit tests: overs/CRR math, locking, scoring, auth, rate limit, AI guardrails
npm run test:contract # End-to-end HTTP + WS contract suite (all routes, 403/409/422/429, replay order)
npm run test:redis    # G1 live test: 2 API instances + Redis Pub/Sub cross-instance WS fan-out
npm run test:all      # Run unit + contract suites
npm run loadtest      # 50 concurrent WS clients benchmark (<1s fan-out & 0 missed balls)
```

### Multi-Instance Redis Scaling (G1)

```bash
docker compose up --build
```

Starts **Redis 7**, **api-1** (runs simulator), **api-2** (receives fan-out via Redis Pub/Sub), and **Nginx** load balancing HTTP + WebSocket upgrades on `http://localhost:8080`.

---

## Project Structure

```text
krikbuzz-live/
├── server/
│   ├── index.js            # Express + WS + static SPA server entry
│   ├── config.js           # Env config (.env loader, AI, Push, Redis)
│   ├── db.js               # SQLite WAL schema, atomic seq, migrations
│   ├── auth.js             # scrypt hashing, HS256 JWT, role middleware
│   ├── cricket.js          # Pure scoring engine, legal balls, fact sheet
│   ├── bus.js              # In-memory / Redis Pub/Sub event bus (G1)
│   ├── ws.js               # Replay-before-live WebSocket hub (M3)
│   ├── ai.js               # Gemini/Groq/OpenRouter + anti-hallucination guards
│   ├── push.js             # VAPID Web Push delivery service (Bonus)
│   ├── simulator.js        # Always-live looping ball engine (2.5s)
│   └── routes/             # auth, matches, predictions, chat, ask
├── client/
│   ├── index.html          # Light-default theme + PWA meta tags
│   ├── public/             # sw.js (v31), manifest.webmanifest, icon.svg/PNGs
│   └── src/
│       ├── App.jsx         # Header, themes, WS hook, Web Push, portal routing
│       ├── api.js          # REST + WS helpers (Vercel -> Render auto-routing)
│       ├── useMatchSocket.js
│       ├── data/           # squadsData.js (15-player squads), rankingsData.js
│       └── components/     # Scoreboard, BallFeed, Predictions, FanChat, AskMatch,
│                           # SquadsPanel, PlayerAvatar, CountryMap, PortalViews,
│                           # PlayerStatsModal, OverMomentumChart, EventOverlay
├── docs/screenshots/       # Verified live UI captures shown in this README
├── tests/                  # unit.test.js, contract.test.js, loadtest-ws.js, test-redis-scale.js
├── Dockerfile              # node:22-alpine container build for Render
├── docker-compose.yml      # Redis + api-1 + api-2 + Nginx (G1)
├── render.yaml             # Render Blueprint config
└── vercel.json             # Vercel SPA + /api/* proxy rewrite
```

---

## Walkthrough Deep-Dive Answers

<details>
<summary><strong>1. How does a reconnecting fan get every missed ball without gaps or duplicates?</strong></summary>
<br />
Each delivery receives a strictly monotonic integer <code>seq</code> inside an atomic SQLite <code>BEGIN IMMEDIATE</code> transaction. When the demo match loops, <code>cycle</code> increments while <code>seq</code> keeps growing. On reconnect to <code>/ws?matchId=&lt;id&gt;&amp;since=&lt;lastSeq&gt;</code>, the hub puts the client in <code>REPLAYING</code> mode with a per-socket <code>liveBuffer</code>, streams every stored ball with <code>seq &gt; since</code> in ascending order, drains the sorted <code>liveBuffer</code> dropping anything <code>&lt;= lastSentSeq</code>, and only then transitions to <code>LIVE</code>.
</details>

<details>
<summary><strong>2. How do you stop the AI from inventing stats?</strong></summary>
<br />
Three independent layers: (1) all math (runs, wickets, legal overs, CRR/RRR, strike rates, economies) is computed deterministically in <code>server/cricket.js</code>; (2) a pre-LLM scope gate refuses out-of-schema questions (weather, ticket prices, toss, career stats, future winners) before calling Gemini; and (3) a numeric post-check verifies every standalone number in the LLM output against the JSON fact sheet, falling back to the deterministic engine if any ungrounded number appears.
</details>

<details>
<summary><strong>3. What breaks first at 100,000 concurrent fans (and how to fix it)?</strong></summary>
<br />
1. <strong>Single-node socket fan-out &amp; JSON serialization</strong> → pre-serialize each ball once into a <code>Buffer</code> and fan out over Redis Pub/Sub / NATS / Kafka to stateless WS edge pods (~5k–10k sockets each).<br />
2. <strong>Reconnect thundering herd</strong> → serve recent balls (last ~500 <code>seq</code>s) from a Redis Stream ring buffer with jittered client exponential backoff.<br />
3. <strong>Rate limits, leaderboard &amp; writes</strong> → move sliding-window rate limits to Redis Lua/<code>ZSET</code>, incremental leaderboards to <code>ZINCRBY</code>, and primary storage to Postgres + read replicas.<br />
4. <strong>LLM cost &amp; RPM limits</strong> → generate commentary once per ball (cached on the ball row), never per fan, and cache frequent Ask AI answers by <code>(matchId, lastSeq, normalizedQuestion)</code>.
</details>

---

## AI Usage Log & Security

- **Runtime LLM**: Google **Gemini** (`gemini-3.5-flash-lite` via REST API, configured via `GEMINI_API_KEY`) for non-blocking ball commentary, grounded `Ask the Match`, subtle chat moderation, and innings summaries — with automatic deterministic fallback on `HTTP 429` or timeout.
- **Development assistance**: Iteratively built with Antigravity AI coding assistant (architecture, backend, React PWA, SVG animations/flags/avatars, tests, and documentation).
- **Secret hygiene**: `.env` and `data/*.db` are strictly gitignored; zero API keys or private VAPID keys are committed. Only [.env.example](./.env.example) is tracked.

---

<div align="center">
  <sub>Built for the Krikbuzz Live Full-Stack Hackathon · <a href="https://krikbuzz-live-iota-roan.vercel.app/">Open Live App</a> · <a href="./ARCHITECTURE.md">Read Architecture Deep-Dive</a></sub>
</div>
