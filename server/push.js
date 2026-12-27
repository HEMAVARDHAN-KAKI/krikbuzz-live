import { generateVAPIDKeys, setVapidDetails, sendNotification } from 'web-push';
import { config } from './config.js';

/**
 * Real server-side VAPID Web Push delivery service (Bonus: true closed-app push).
 *
 * Uses VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY from environment if provided.
 * Otherwise generates a keypair once and stores it in SQLite `app_meta` so push
 * works out-of-the-box with zero manual configuration (and never commits private keys).
 */
export function createPushService({ db }) {
  let enabled = false;
  let publicKey = null;

  try {
    let pub = config.push.vapidPublicKey;
    let priv = config.push.vapidPrivateKey;
    const subject = config.push.vapidSubject || 'mailto:admin@krikbuzz.live';

    if (!pub || !priv) {
      const stored = db.getMeta('vapid_keys');
      if (stored) {
        try {
          const parsed = JSON.parse(stored);
          if (parsed?.publicKey && parsed?.privateKey) {
            pub = parsed.publicKey;
            priv = parsed.privateKey;
          }
        } catch {
          // regenerate below
        }
      }
    }

    if (!pub || !priv) {
      const generated = generateVAPIDKeys();
      pub = generated.publicKey;
      priv = generated.privateKey;
      db.setMeta('vapid_keys', JSON.stringify({ publicKey: pub, privateKey: priv }));
      console.log('[push] Generated runtime VAPID keys and stored in SQLite (set VAPID_PUBLIC_KEY/VAPID_PRIVATE_KEY env vars for persistence across redeploys).');
    }

    setVapidDetails(subject, pub, priv);
    publicKey = pub;
    enabled = true;
    console.log('[push] Web Push enabled.');
  } catch (err) {
    console.warn('[push] Web Push disabled:', err.message);
  }

  function isRealPushEndpoint(endpoint) {
    return typeof endpoint === 'string' && /^https:\/\//i.test(endpoint);
  }

  function parseSubscription(row) {
    let keys = {};
    try {
      keys = JSON.parse(row.keys_json || '{}');
    } catch {
      keys = {};
    }
    if (!isRealPushEndpoint(row.endpoint) || !keys?.p256dh || !keys?.auth) {
      return null;
    }
    return { endpoint: row.endpoint, keys };
  }

  async function sendToSubscription(sub, payload) {
    try {
      await sendNotification(sub, JSON.stringify(payload), {
        TTL: 60,
        urgency: 'high',
      });
      return { ok: true };
    } catch (err) {
      const status = err?.statusCode;
      if (status === 404 || status === 410) {
        db.deletePushSubscription(sub.endpoint);
      }
      return { ok: false, status, error: err?.message || 'Push delivery failed' };
    }
  }

  async function sendWicketPush(matchId, alert) {
    if (!enabled) return { sent: 0, failed: 0 };
    const rows = db.getPushSubscriptionsForMatch(matchId);
    if (!rows.length) return { sent: 0, failed: 0 };

    const payload = {
      type: 'wicket',
      title: alert.title || 'Krikbuzz Live Wicket!',
      body: alert.body || 'A wicket just fell!',
      matchId,
      seq: alert.seq,
      tag: `wicket-${matchId}-${alert.seq}`,
      url: '/',
      timestamp: Date.now(),
    };

    const subs = rows.map(parseSubscription).filter(Boolean);
    if (!subs.length) return { sent: 0, failed: 0 };

    const results = await Promise.allSettled(subs.map((sub) => sendToSubscription(sub, payload)));
    let sent = 0;
    let failed = 0;
    for (const r of results) {
      if (r.status === 'fulfilled' && r.value.ok) sent += 1;
      else failed += 1;
    }
    return { sent, failed };
  }

  async function sendTestPush(subscription, matchTitle = 'Krikbuzz Live') {
    if (!enabled) {
      return { ok: false, error: 'Web Push is not configured on the server.' };
    }
    if (!isRealPushEndpoint(subscription?.endpoint) || !subscription?.keys?.p256dh || !subscription?.keys?.auth) {
      return { ok: false, error: 'Invalid Web Push subscription payload.' };
    }
    const payload = {
      type: 'test',
      title: 'Krikbuzz Live Alerts On',
      body: `Outside-app push works for ${matchTitle}! You will be alerted whenever a wicket falls.`,
      tag: 'krikbuzz-test',
      url: '/',
      timestamp: Date.now(),
    };
    return sendToSubscription({ endpoint: subscription.endpoint, keys: subscription.keys }, payload);
  }

  return {
    isEnabled: () => enabled,
    getPublicKey: () => publicKey,
    sendWicketPush,
    sendTestPush,
  };
}
