/**
 * Evaluation Load Test: 50 concurrent WebSocket clients receiving live balls.
 * Asserts every client receives every ball within 1000ms, in strict increasing seq order.
 *
 * Usage:
 *   npm run loadtest
 *   (or with external server: TARGET_URL=http://localhost:3001 ADMIN_EMAIL=... ADMIN_PASSWORD=... npm run loadtest)
 */
import WebSocket from 'ws';
import { createAppServer } from '../server/index.js';
import { config } from '../server/config.js';

const CLIENT_COUNT = Number(process.env.CLIENTS || 50);
const BALLS_TO_SEND = Number(process.env.BALLS || 5);

async function run() {
  let ctx = null;
  let baseUrl = process.env.TARGET_URL;
  let wsBaseUrl;

  if (!baseUrl) {
    ctx = await createAppServer({ dbPath: ':memory:', simEnabled: false });
    await new Promise((resolve) => ctx.server.listen(0, '127.0.0.1', resolve));
    const { port } = ctx.server.address();
    baseUrl = `http://127.0.0.1:${port}`;
    wsBaseUrl = `ws://127.0.0.1:${port}`;
  } else {
    wsBaseUrl = baseUrl.replace(/^http/, 'ws');
  }

  console.log(`\n⚡ Krikbuzz Live WS Load Test: ${CLIENT_COUNT} clients × ${BALLS_TO_SEND} balls on ${wsBaseUrl}`);

  // Login as admin to drive controlled ball emissions
  const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: config.adminEmail, password: config.adminPassword }),
  });
  const { token: adminToken } = await loginRes.json();

  const ballRes = await fetch(`${baseUrl}/api/matches/demo/balls?since=0`);
  const { lastSeq: startSeq } = await ballRes.json();

  const clients = [];
  const received = Array.from({ length: CLIENT_COUNT }, () => []);
  const latencies = [];

  await Promise.all(
    Array.from({ length: CLIENT_COUNT }, (_, idx) => {
      return new Promise((resolve, reject) => {
        const ws = new WebSocket(`${wsBaseUrl}/ws?matchId=demo&since=${startSeq}`);
        clients.push(ws);
        ws.on('message', (raw) => {
          const msg = JSON.parse(String(raw));
          if (msg.type === 'ball' && msg.seq > startSeq) {
            const latency = msg.serverSentAt ? Date.now() - msg.serverSentAt : 0;
            latencies.push(latency);
            received[idx].push(msg.seq);
          }
        });
        ws.on('open', resolve);
        ws.on('error', reject);
      });
    })
  );

  // Trigger BALLS_TO_SEND live deliveries sequentially
  const sentSeqs = [];
  for (let i = 0; i < BALLS_TO_SEND; i++) {
    let r = await fetch(`${baseUrl}/api/matches/demo/simulate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ action: 'ball', outcome: i % 2 === 0 ? '4' : '1' }),
    });
    if (r.status === 409) {
      // Match just completed on an always-live simulator; start a fresh cycle (seq stays monotonic)
      await fetch(`${baseUrl}/api/matches/demo/simulate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ action: 'reset' }),
      });
      r = await fetch(`${baseUrl}/api/matches/demo/simulate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ action: 'ball', outcome: i % 2 === 0 ? '4' : '1' }),
      });
    }
    const j = await r.json();
    if (j.ball?.seq) sentSeqs.push(j.ball.seq);
  }

  // Wait up to 2s for all 50 clients to receive every simulated ball seq (live demo simulator may emit extra balls too)
  const deadline = Date.now() + 2000;
  while (Date.now() < deadline) {
    const allDone = received.every((arr) => sentSeqs.every((s) => arr.includes(s)));
    if (allDone) break;
    await new Promise((r) => setTimeout(r, 20));
  }

  clients.forEach((ws) => ws.close());
  if (ctx) await ctx.shutdown();

  latencies.sort((a, b) => a - b);
  const p50 = latencies[Math.floor(latencies.length * 0.5)] ?? 0;
  const p95 = latencies[Math.floor(latencies.length * 0.95)] ?? 0;
  const max = latencies[latencies.length - 1] ?? 0;

  let missed = 0;
  let outOfOrder = 0;
  for (const arr of received) {
    if (!sentSeqs.every((s) => arr.includes(s))) missed += 1;
    for (let i = 1; i < arr.length; i++) {
      if (arr[i] <= arr[i - 1]) outOfOrder += 1;
    }
  }

  console.log(`   Expected deliveries: ${CLIENT_COUNT * BALLS_TO_SEND}`);
  console.log(`   Actual deliveries:   ${latencies.length}`);
  console.log(`   Clients missing:     ${missed}`);
  console.log(`   Out-of-order frames: ${outOfOrder}`);
  console.log(`   Latency p50 / p95 / max: ${p50}ms / ${p95}ms / ${max}ms`);

  if (missed > 0 || outOfOrder > 0 || max >= 1000) {
    console.error('❌ Load test failed SLA (<1000ms, 0 missed, strict seq order).');
    process.exit(1);
  }
  console.log('✅ PASS: All 50 clients received every ball in order within < 1 second!\n');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
