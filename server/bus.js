import { EventEmitter } from 'node:events';
import { config } from './config.js';

/**
 * Pub/Sub event bus for fanning out match events across 1 or N server instances.
 * - Default: in-memory EventEmitter (zero dependencies).
 * - G1 Horizontal Scale: when REDIS_URL is set and `ioredis` is installed,
 *   publishes/subscribes via Redis so multiple API instances behind a load balancer
 *   fan out every ball/chat/commentary/summary to all connected WebSocket clients.
 */
export async function createEventBus() {
  const local = new EventEmitter();
  local.setMaxListeners(0);

  let mode = 'memory';
  let pub = null;
  let sub = null;
  const channelPrefix = 'krikbuzz:match:';

  if (config.redisUrl) {
    try {
      const { default: Redis } = await import('ioredis');
      pub = new Redis(config.redisUrl, { lazyConnect: false, maxRetriesPerRequest: 2 });
      sub = new Redis(config.redisUrl, { lazyConnect: false, maxRetriesPerRequest: 2 });

      pub.on('error', (err) => console.error('[bus:redis:pub]', err.message));
      sub.on('error', (err) => console.error('[bus:redis:sub]', err.message));

      await sub.psubscribe(`${channelPrefix}*`);
      sub.on('pmessage', (_pattern, channel, message) => {
        const matchId = channel.slice(channelPrefix.length);
        try {
          const payload = JSON.parse(message);
          local.emit(`match:${matchId}`, payload);
        } catch (err) {
          console.error('[bus:redis:parse]', err.message);
        }
      });

      mode = 'redis';
      console.log(`[bus] Redis Pub/Sub connected (${config.redisUrl}) — instance ${config.instanceId}`);
    } catch (err) {
      console.warn(`[bus] Redis unavailable (${err.message}); falling back to in-memory bus.`);
      mode = 'memory';
      pub = null;
      sub = null;
    }
  }

  function publish(matchId, event) {
    if (mode === 'redis' && pub) {
      pub.publish(`${channelPrefix}${matchId}`, JSON.stringify(event)).catch((err) => {
        console.error('[bus:redis:publish]', err.message);
        local.emit(`match:${matchId}`, event);
      });
      return;
    }
    local.emit(`match:${matchId}`, event);
  }

  function subscribe(matchId, handler) {
    const key = `match:${matchId}`;
    local.on(key, handler);
    return () => local.off(key, handler);
  }

  async function close() {
    if (pub) await pub.quit().catch(() => {});
    if (sub) await sub.quit().catch(() => {});
  }

  return { mode, publish, subscribe, close };
}
