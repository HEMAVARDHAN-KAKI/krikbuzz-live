import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ROOT_DIR = path.resolve(__dirname, '..');

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  const content = fs.readFileSync(filePath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIdx = line.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = line.slice(0, eqIdx).trim();
    let val = line.slice(eqIdx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (process.env[key] === undefined) {
      process.env[key] = val;
    }
  }
}

loadEnvFile(path.join(ROOT_DIR, '.env'));

const defaultDbPath = path.join(ROOT_DIR, 'data', 'krikbuzz.db');
const rawDbPath = process.env.DB_PATH || defaultDbPath;

export const config = {
  port: Number(process.env.PORT || 3001),
  host: process.env.HOST || '0.0.0.0',
  nodeEnv: process.env.NODE_ENV || 'development',
  instanceId: process.env.INSTANCE_ID || `api-${process.pid}`,
  dbPath: rawDbPath === ':memory:' ? ':memory:' : path.resolve(ROOT_DIR, rawDbPath),
  jwtSecret: process.env.JWT_SECRET || 'krikbuzz-dev-secret-change-me-in-production-32bytes',
  tokenTtlSeconds: Number(process.env.TOKEN_TTL_SECONDS || 604800),
  adminEmail: (process.env.ADMIN_EMAIL || 'admin@krikbuzz.live').toLowerCase(),
  adminPassword: process.env.ADMIN_PASSWORD || 'Admin@123!',
  adminName: process.env.ADMIN_NAME || 'Match Admin',
  simEnabled: process.env.SIM_ENABLED !== 'false',
  simIntervalMs: Math.max(200, Number(process.env.SIM_INTERVAL_MS || 2500)),
  demoMatchId: process.env.DEMO_MATCH_ID || 'demo',
  redisUrl: (process.env.REDIS_URL || '').trim(),
  ai: {
    geminiApiKey: (process.env.GEMINI_API_KEY || '').trim(),
    geminiModel: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
    groqApiKey: (process.env.GROQ_API_KEY || '').trim(),
    groqModel: process.env.GROQ_MODEL || 'llama-3.1-8b-instant',
    openrouterApiKey: (process.env.OPENROUTER_API_KEY || '').trim(),
    openrouterModel: process.env.OPENROUTER_MODEL || 'meta-llama/llama-3.1-8b-instruct:free',
    timeoutMs: Math.max(1000, Number(process.env.AI_TIMEOUT_MS || 6000)),
  },
  chatRateLimit: {
    maxMessages: 5,
    windowMs: 10_000,
  },
  push: {
    vapidPublicKey: (process.env.VAPID_PUBLIC_KEY || '').trim(),
    vapidPrivateKey: (process.env.VAPID_PRIVATE_KEY || '').trim(),
    vapidSubject: (process.env.VAPID_SUBJECT || 'mailto:admin@krikbuzz.live').trim(),
  },
};

export function getActiveAiProvider() {
  if (config.ai.geminiApiKey) return 'gemini';
  if (config.ai.groqApiKey) return 'groq';
  if (config.ai.openrouterApiKey) return 'openrouter';
  return 'deterministic';
}
