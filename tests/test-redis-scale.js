/**
 * G1 Live Verification: Multi-instance WebSocket fan-out across 2 API processes via Redis Pub/Sub.
 *
 * Usage:
 *   REDIS_URL=redis://127.0.0.1:6379 node tests/test-redis-scale.js
 *
 * Verifies:
 *  1. Both api-1 and api-2 connect to Redis (health.busMode === 'redis').
 *  2. Ball simulated on api-1 is received in realtime by WS clients on BOTH api-1 and api-2.
 *  3. Exact seq ordering, 0 gaps, 0 duplicates, cross-instance fan-out latency < 1000 ms.
 *  4. Reconnecting client on api-2 with ?since=2 gets [3, 4, 5] before live ball #6 from api-1.
 *  5. Chat message posted on api-1 arrives in realtime on api-2 WS.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import WebSocket from 'ws';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const redisUrl = process.env.REDIS_URL || 'redis://127.0.0.1:6379';
const dbPath = path.join(rootDir, 'data', `g1-test-${Date.now()}.db`);

const API1_PORT = Number(process.env.API1_PORT || 3101);
const API2_PORT = Number(process.env.API2_PORT || 3102);
const API1_URL = `http://127.0.0.1:${API1_PORT}`;
const API2_URL = `http://127.0.0.1:${API2_PORT}`;
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'admin@krikbuzz.live';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'Admin@123!';

function spawnApi(instanceId, port) {
  const proc = spawn(process.execPath, [path.join(rootDir, 'server', 'index.js')], {
    cwd: rootDir,
    env: {
      ...process.env,
      PORT: String(port),
      HOST: '127.0.0.1',
      INSTANCE_ID: instanceId,
      DB_PATH: dbPath,
      REDIS_URL: redisUrl,
      SIM_ENABLED: 'false',
      // Force deterministic AI so test runs fast without external LLM RPM limits
      GEMINI_API_KEY: '',
      GROQ_API_KEY: '',
      OPENROUTER_API_KEY: '',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  proc.stdout.on('data', (d) => process.stdout.write(`[${instanceId}] ${d}`));
  proc.stderr.on('data', (d) => process.stderr.write(`[${instanceId}:err] ${d}`));
  return proc;
}

async function waitForHealth(url, timeoutMs = 10_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${url}/api/health`);
      if (res.ok) return await res.json();
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error(`Timed out waiting for ${url}/api/health`);
}

async function req(base, p, { method = 'GET', body, token } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const res = await fetch(`${base}${p}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => null);
  return { status: res.status, data };
}

function connectWs(url) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    const balls = [];
    const chats = [];
    ws.on('message', (raw) => {
      const msg = JSON.parse(String(raw));
      if (msg.type === 'ball') {
        balls.push({
          seq: msg.seq,
          latencyMs: msg.serverSentAt ? Date.now() - msg.serverSentAt : null,
        });
      } else if (msg.type === 'chat') {
        chats.push(msg.message);
      }
    });
    ws.once('open', () => resolve({ ws, balls, chats }));
    ws.once('error', reject);
  });
}

async function waitForCondition(fn, label, timeoutMs = 5000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (fn()) return;
    await new Promise((r) => setTimeout(r, 40));
  }
  throw new Error(`Timeout waiting for: ${label}`);
}

async function run() {
  console.log(`\nStarting G1 2-instance Redis Pub/Sub test against ${redisUrl}...`);
  const api1 = spawnApi('api-1', API1_PORT);
  const api2 = spawnApi('api-2', API2_PORT);
  const sockets = [];

  try {
    const h1 = await waitForHealth(API1_URL);
    const h2 = await waitForHealth(API2_URL);
    assert.equal(h1.busMode, 'redis', `api-1 expected busMode=redis, got ${h1.busMode}`);
    assert.equal(h2.busMode, 'redis', `api-2 expected busMode=redis, got ${h2.busMode}`);
    assert.equal(h1.instanceId, 'api-1');
    assert.equal(h2.instanceId, 'api-2');
    console.log('✓ Both api-1 and api-2 connected to Redis Pub/Sub');

    const adminLogin = await req(API1_URL, '/api/auth/login', {
      method: 'POST',
      body: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
    });
    assert.equal(adminLogin.status, 200);
    const adminToken = adminLogin.data.token;

    const c1 = await connectWs(`ws://127.0.0.1:${API1_PORT}/ws?matchId=demo&since=0`);
    const c2 = await connectWs(`ws://127.0.0.1:${API2_PORT}/ws?matchId=demo&since=0`);
    sockets.push(c1.ws, c2.ws);

    // Give Redis subscriptions a beat to settle across both instances
    await new Promise((r) => setTimeout(r, 150));

    // Simulate 5 balls on api-1 only
    const outcomes = ['4', '1', '6', '0', 'wicket'];
    for (const outcome of outcomes) {
      const sim = await req(API1_URL, '/api/matches/demo/simulate', {
        method: 'POST',
        body: { outcome },
        token: adminToken,
      });
      assert.equal(sim.status, 201);
    }

    await waitForCondition(() => c1.balls.length >= 5, 'api-1 client receives 5 balls');
    await waitForCondition(() => c2.balls.length >= 5, 'api-2 client receives 5 balls via Redis');

    assert.deepEqual(c1.balls.map((b) => b.seq), [1, 2, 3, 4, 5]);
    assert.deepEqual(c2.balls.map((b) => b.seq), [1, 2, 3, 4, 5]);

    const crossLatencies = c2.balls.map((b) => b.latencyMs).filter((n) => n !== null);
    const maxCrossMs = Math.max(...crossLatencies);
    assert.ok(maxCrossMs < 1000, `Cross-instance latency exceeded 1s: ${maxCrossMs}ms`);
    console.log(`✓ Cross-instance ball fan-out (api-1 -> Redis -> api-2): 5/5 in order, max ${maxCrossMs} ms`);

    // Chat fan-out across instances (POST on api-1 -> WS on api-2)
    const chatRes = await req(API1_URL, '/api/matches/demo/chat', {
      method: 'POST',
      body: { text: 'Hello from api-1 to api-2 via Redis!' },
      token: adminToken,
    });
    assert.equal(chatRes.status, 201);
    await waitForCondition(
      () => c2.chats.some((m) => m.text === 'Hello from api-1 to api-2 via Redis!'),
      'api-2 receives chat posted on api-1'
    );
    console.log('✓ Cross-instance chat fan-out (api-1 -> Redis -> api-2) verified');

    // Reconnect replay on api-2 with since=2, then live ball #6 from api-1
    const c2Reconnect = await connectWs(`ws://127.0.0.1:${API2_PORT}/ws?matchId=demo&since=2`);
    sockets.push(c2Reconnect.ws);
    await waitForCondition(() => c2Reconnect.balls.length >= 3, 'reconnecting client replays [3,4,5]');

    const b6 = await req(API1_URL, '/api/matches/demo/simulate', {
      method: 'POST',
      body: { outcome: '2' },
      token: adminToken,
    });
    assert.equal(b6.status, 201);
    await waitForCondition(() => c2Reconnect.balls.length >= 4, 'reconnected client gets live ball #6');

    assert.deepEqual(c2Reconnect.balls.map((b) => b.seq), [3, 4, 5, 6]);
    console.log('✓ Reconnect replay + live handoff across instances verified: [3, 4, 5, 6]');

    console.log('\n🎉 G1 PASSED: 2-instance Redis Pub/Sub WebSocket scaling verified live!\n');
  } finally {
    for (const s of sockets) {
      try {
        s.close();
      } catch {
        // ignore
      }
    }
    api1.kill();
    api2.kill();
    await new Promise((r) => setTimeout(r, 300));
    for (const suffix of ['', '-wal', '-shm']) {
      try {
        if (fs.existsSync(dbPath + suffix)) fs.unlinkSync(dbPath + suffix);
      } catch {
        // ignore cleanup errors
      }
    }
  }
}

run().catch((err) => {
  console.error('\n❌ G1 TEST FAILED:', err);
  process.exit(1);
});
