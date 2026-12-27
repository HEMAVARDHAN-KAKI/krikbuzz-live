import test from 'node:test';
import assert from 'node:assert/strict';
import WebSocket from 'ws';
import { createAppServer } from '../server/index.js';
import { config } from '../server/config.js';

let ctx;
let baseUrl;
let wsBaseUrl;

test.before(async () => {
  ctx = await createAppServer({ dbPath: ':memory:', simEnabled: false });
  await new Promise((resolve) => ctx.server.listen(0, '127.0.0.1', resolve));
  const { port } = ctx.server.address();
  baseUrl = `http://127.0.0.1:${port}`;
  wsBaseUrl = `ws://127.0.0.1:${port}`;
});

test.after(async () => {
  if (ctx) await ctx.shutdown();
});

async function req(path, { method = 'GET', body, token } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => null);
  return { status: res.status, data };
}

test('full contract: health, auth/roles, simulate, balls replay, WS replay-before-live, predictions/leaderboard, chat 422/429, ask', async () => {
  // 1. Health
  const health = await req('/api/health');
  assert.equal(health.status, 200);
  assert.equal(health.data.status, 'ok');
  assert.equal(health.data.pushEnabled, true);

  // 1b. Web Push VAPID public key endpoint
  const vapid = await req('/api/push/vapid-public-key');
  assert.equal(vapid.status, 200);
  assert.equal(vapid.data.enabled, true);
  assert.ok(typeof vapid.data.publicKey === 'string' && vapid.data.publicKey.length > 40);

  // 2. Auth signup (attempting role escalation to admin must still yield 'fan')
  const signup = await req('/api/auth/signup', {
    method: 'POST',
    body: { email: 'fan1@test.dev', password: 'Password123!', name: 'ViratFan', role: 'admin' },
  });
  assert.equal(signup.status, 201);
  assert.ok(signup.data.token);
  assert.equal(signup.data.user.role, 'fan');
  const fanToken = signup.data.token;

  // Login as fan
  const fanLogin = await req('/api/auth/login', {
    method: 'POST',
    body: { email: 'fan1@test.dev', password: 'Password123!' },
  });
  assert.equal(fanLogin.status, 200);
  assert.ok(fanLogin.data.token);

  // Login as seeded admin
  const adminLogin = await req('/api/auth/login', {
    method: 'POST',
    body: { email: config.adminEmail, password: config.adminPassword },
  });
  assert.equal(adminLogin.status, 200);
  assert.equal(adminLogin.data.user.role, 'admin');
  const adminToken = adminLogin.data.token;

  // 3. Simulate endpoint is admin-only
  const unauthSim = await req('/api/matches/demo/simulate', { method: 'POST', body: {} });
  assert.equal(unauthSim.status, 401);

  const fanSim = await req('/api/matches/demo/simulate', { method: 'POST', body: {}, token: fanToken });
  assert.equal(fanSim.status, 403);

  // 4. GET /api/matches includes demo
  const matches = await req('/api/matches');
  assert.equal(matches.status, 200);
  assert.ok(matches.data.matches.some((m) => m.id === 'demo'));

  // 5. Prediction BEFORE Over 1 starts
  const pred = await req('/api/matches/demo/predictions', {
    method: 'POST',
    body: { innings: 1, over: 1, bucket: '11+' },
    token: fanToken,
  });
  assert.equal(pred.status, 201);

  // Duplicate prediction must return 409
  const dupPred = await req('/api/matches/demo/predictions', {
    method: 'POST',
    body: { innings: 1, over: 1, bucket: '0-5' },
    token: fanToken,
  });
  assert.equal(dupPred.status, 409);

  // 6. Admin simulates 3 balls of Over 1 (4, 6, 4 = 14 runs -> bucket 11+)
  const b1 = await req('/api/matches/demo/simulate', { method: 'POST', body: { outcome: '4' }, token: adminToken });
  const b2 = await req('/api/matches/demo/simulate', { method: 'POST', body: { outcome: '6' }, token: adminToken });
  const b3 = await req('/api/matches/demo/simulate', { method: 'POST', body: { outcome: '4' }, token: adminToken });
  assert.equal(b1.status, 201);
  assert.equal(b1.data.ball.seq, 1);
  assert.equal(b2.data.ball.seq, 2);
  assert.equal(b3.data.ball.seq, 3);

  // Late prediction for Over 1 must be LOCKED (409)
  const lateSignup = await req('/api/auth/signup', {
    method: 'POST',
    body: { email: 'fan2@test.dev', password: 'Password123!', name: 'LateFan' },
  });
  const latePred = await req('/api/matches/demo/predictions', {
    method: 'POST',
    body: { innings: 1, over: 1, bucket: '11+' },
    token: lateSignup.data.token,
  });
  assert.equal(latePred.status, 409);

  // 7. HTTP balls replay ?since=1 returns seq 2, 3
  const replayHttp = await req('/api/matches/demo/balls?since=1');
  assert.equal(replayHttp.status, 200);
  assert.deepEqual(replayHttp.data.balls.map((b) => b.seq), [2, 3]);

  // 8. WebSocket replay-before-live: connect with since=1, verify we get seq 2, 3 BEFORE live seq 4, 5, 6!
  const ws = new WebSocket(`${wsBaseUrl}/ws?matchId=demo&since=1`);
  const receivedSeqs = [];
  await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('WS timeout')), 5000);
    ws.on('message', (raw) => {
      const msg = JSON.parse(String(raw));
      if (msg.type === 'ball') {
        receivedSeqs.push(msg.seq);
        if (receivedSeqs.length === 5) {
          clearTimeout(timeout);
          resolve();
        }
      }
    });
    ws.on('open', async () => {
      // Wait a tick for replay to start then send remaining 3 balls of Over 1 (completing Over 1!)
      await new Promise((r) => setTimeout(r, 80));
      await req('/api/matches/demo/simulate', { method: 'POST', body: { outcome: '0' }, token: adminToken });
      await req('/api/matches/demo/simulate', { method: 'POST', body: { outcome: '1' }, token: adminToken });
      await req('/api/matches/demo/simulate', { method: 'POST', body: { outcome: 'wicket' }, token: adminToken });
    });
    ws.on('error', reject);
  });
  ws.close();
  assert.deepEqual(receivedSeqs, [2, 3, 4, 5, 6]);

  // 9. Leaderboard now awards ViratFan 10 pts (15 runs in Over 1 -> bucket 11+ exact!)
  const lb = await req('/api/matches/demo/leaderboard');
  assert.equal(lb.status, 200);
  assert.equal(lb.data.leaderboard[0].name, 'ViratFan');
  assert.equal(lb.data.leaderboard[0].points, 10);

  // 10. Ask the match returns grounded data & refuses unanswerable question
  const ask1 = await req('/api/matches/demo/ask', {
    method: 'POST',
    body: { question: 'Who is the top scorer?' },
  });
  assert.equal(ask1.status, 200);
  assert.ok(ask1.data.answer.length > 0);
  assert.equal(ask1.data.refused, false);
  assert.ok(ask1.data.answer.includes('14') || ask1.data.answer.includes('15') || ask1.data.answer.includes('10'));

  const askRefuse = await req('/api/matches/demo/ask', {
    method: 'POST',
    body: { question: 'What is the weather forecast tomorrow?' },
  });
  assert.equal(askRefuse.status, 200);
  assert.equal(askRefuse.data.refused, true);

  // 11. Chat AI moderation returns HTTP 422 on abuse
  const badChat = await req('/api/matches/demo/chat', {
    method: 'POST',
    body: { text: 'shut up you fucking moron' },
    token: fanToken,
  });
  assert.equal(badChat.status, 422);

  // 12. Chat rate limit returns HTTP 429 on 6th message within 10s (1st counted above or let's use fresh fan!)
  const rateFan = await req('/api/auth/signup', {
    method: 'POST',
    body: { email: 'spammer@test.dev', password: 'Password123!', name: 'FastFan' },
  });
  for (let i = 1; i <= 5; i++) {
    const okChat = await req('/api/matches/demo/chat', {
      method: 'POST',
      body: { text: `Go India cheer #${i}!` },
      token: rateFan.data.token,
    });
    assert.equal(okChat.status, 201);
  }
  const limited = await req('/api/matches/demo/chat', {
    method: 'POST',
    body: { text: 'One too many!' },
    token: rateFan.data.token,
  });
  assert.equal(limited.status, 429);
});
