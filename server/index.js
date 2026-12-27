import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import express from 'express';
import { config, ROOT_DIR, getActiveAiProvider } from './config.js';
import { createDb } from './db.js';
import { makeAuthMiddleware } from './auth.js';
import { createEventBus } from './bus.js';
import { createWsHub } from './ws.js';
import { createMatchEngine } from './simulator.js';
import { createPushService } from './push.js';
import { createAuthRouter } from './routes/auth.js';
import { createMatchesRouter } from './routes/matches.js';
import { createPredictionsRouter } from './routes/predictions.js';
import { createChatRouter } from './routes/chat.js';
import { createAskRouter } from './routes/ask.js';

export async function createAppServer(options = {}) {
  const db = createDb(options.dbPath ?? config.dbPath);
  const auth = makeAuthMiddleware(db);
  const bus = await createEventBus();
  const pushService = createPushService({ db });
  const engine = createMatchEngine({ db, bus, pushService });

  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '256kb' }));

  // Permissive CORS for local dev / contract testing / multi-origin evaluation
  app.use((req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', req.headers.origin || '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    res.setHeader('Vary', 'Origin');
    if (req.method === 'OPTIONS') return res.sendStatus(204);
    next();
  });

  const server = http.createServer(app);
  const wsHub = createWsHub({ server, db, bus });

  // Required health check endpoint
  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      instanceId: config.instanceId,
      busMode: bus.mode,
      aiProvider: getActiveAiProvider(),
      pushEnabled: pushService.isEnabled(),
      wsClients: wsHub.getStats().totalClients,
      uptimeSeconds: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/metrics', (_req, res) => {
    res.json({
      instanceId: config.instanceId,
      ws: wsHub.getStats(),
      matches: db.listMatches().map((m) => ({
        id: m.id,
        cycle: m.cycle,
        lastSeq: db.getLastSeq(m.id),
      })),
    });
  });

  // Web Push (VAPID) public key & unsubscribe endpoints
  app.get('/api/push/vapid-public-key', (_req, res) => {
    res.json({
      enabled: pushService.isEnabled(),
      publicKey: pushService.getPublicKey(),
      subscribers: db.countPushSubscriptions(),
    });
  });

  app.post('/api/push/unsubscribe', (req, res) => {
    const { endpoint } = req.body || {};
    if (endpoint) db.deletePushSubscription(String(endpoint));
    res.json({ ok: true });
  });

  // API routers
  app.use('/api/auth', createAuthRouter({ db, auth }));
  app.use('/api/matches', createMatchesRouter({ db, auth, engine, pushService }));
  app.use('/api/matches', createPredictionsRouter({ db, auth }));
  app.use('/api/matches', createChatRouter({ db, auth, bus }));
  app.use('/api/matches', createAskRouter({ db, auth }));

  // 404 handler for unknown API routes
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  // Serve built React PWA client from dist/
  const distDir = path.join(ROOT_DIR, 'dist');
  if (fs.existsSync(distDir)) {
    app.use(
      express.static(distDir, {
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('sw.js') || filePath.endsWith('manifest.webmanifest')) {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      })
    );
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    app.get('/', (_req, res) => {
      res.type('text/plain').send('Krikbuzz Live API is running. Run `npm run build` to build the web UI.');
    });
  }

  // Error handler
  app.use((err, _req, res, _next) => {
    console.error('[server:error]', err);
    if (err.type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'Invalid JSON request body.' });
    }
    res.status(500).json({ error: 'Internal server error.' });
  });

  const startSimulator = options.simEnabled ?? config.simEnabled;
  if (startSimulator) {
    engine.startDemoSimulator();
  }

  async function shutdown() {
    engine.stopDemoSimulator();
    wsHub.close();
    await bus.close();
    await new Promise((resolve) => server.close(() => resolve()));
    db.close();
  }

  return { app, server, db, bus, wsHub, engine, shutdown };
}

// Start directly when executed as main module
const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
if (isMain) {
  createAppServer()
    .then(({ server, shutdown }) => {
      server.listen(config.port, config.host, () => {
        console.log(`\n🏏 Krikbuzz Live listening on http://localhost:${config.port}`);
        console.log(`   WebSocket hub:  ws://localhost:${config.port}/ws?matchId=${config.demoMatchId}&since=0`);
        console.log(`   AI provider:    ${getActiveAiProvider()}`);
        console.log(`   Event bus:      ${config.redisUrl ? 'redis (configured)' : 'memory'}`);
        console.log(`   Seeded admin:   ${config.adminEmail} / ${config.adminPassword}\n`);
      });

      for (const sig of ['SIGINT', 'SIGTERM']) {
        process.on(sig, async () => {
          console.log(`\nShutting down (${sig})...`);
          await shutdown();
          process.exit(0);
        });
      }
    })
    .catch((err) => {
      console.error('Failed to start Krikbuzz Live:', err);
      process.exit(1);
    });
}
