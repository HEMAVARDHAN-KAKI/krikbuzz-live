import { Router } from 'express';
import { config } from '../config.js';
import { moderateChatMessage } from '../ai.js';

/**
 * Sliding-window rate limiter (default: 5 messages per 10 seconds per user).
 */
export function createRateLimiter({ maxMessages = 5, windowMs = 10_000 } = {}) {
  const buckets = new Map(); // userId -> number[] timestamps

  function check(userId, now = Date.now()) {
    const cutoff = now - windowMs;
    const prev = buckets.get(userId) || [];
    const active = prev.filter((ts) => ts > cutoff);

    if (active.length >= maxMessages) {
      const oldest = active[0];
      const retryAfterMs = Math.max(200, windowMs - (now - oldest));
      buckets.set(userId, active);
      return { allowed: false, remaining: 0, retryAfterMs };
    }

    active.push(now);
    buckets.set(userId, active);
    return { allowed: true, remaining: maxMessages - active.length, retryAfterMs: 0 };
  }

  return { check };
}

export function createChatRouter({ db, auth, bus }) {
  const router = Router();
  const limiter = createRateLimiter(config.chatRateLimit);

  // GET /api/matches/:id/chat
  router.get('/:id/chat', (req, res) => {
    const match = db.getMatch(req.params.id);
    if (!match) {
      return res.status(404).json({ error: `Match '${req.params.id}' not found.` });
    }
    const limit = Math.min(100, Math.max(1, Number(req.query.limit || 50)));
    const messages = db.getRecentChatMessages(match.id, limit);
    return res.json({ matchId: match.id, messages });
  });

  // POST /api/matches/:id/chat {text}
  router.post('/:id/chat', auth.requireAuth, async (req, res) => {
    const match = db.getMatch(req.params.id);
    if (!match) {
      return res.status(404).json({ error: `Match '${req.params.id}' not found.` });
    }

    const text = String(req.body?.text ?? '').trim();
    if (!text) {
      return res.status(400).json({ error: 'Chat message text is required.' });
    }
    if (text.length > 400) {
      return res.status(400).json({ error: 'Chat message must be 400 characters or fewer.' });
    }

    // M5: Rate limit 5 messages per 10 seconds
    const rate = limiter.check(req.user.id);
    if (!rate.allowed) {
      res.set('Retry-After', String(Math.ceil(rate.retryAfterMs / 1000)));
      return res.status(429).json({
        error: `Rate limit exceeded: max ${config.chatRateLimit.maxMessages} messages per ${config.chatRateLimit.windowMs / 1000} seconds.`,
        retryAfterMs: rate.retryAfterMs,
      });
    }

    // M5: AI moderation — returns HTTP 422 on abusive content
    const moderation = await moderateChatMessage(text);
    if (!moderation.allowed) {
      return res.status(422).json({
        error: `Message blocked by moderation: ${moderation.reason}`,
        reason: moderation.reason,
        provider: moderation.provider,
        moderated: true,
      });
    }

    const message = db.insertChatMessage({
      matchId: match.id,
      userId: req.user.id,
      userName: req.user.name,
      userRole: req.user.role,
      text,
    });

    bus.publish(match.id, {
      type: 'chat',
      matchId: match.id,
      message,
    });

    return res.status(201).json({ message, remaining: rate.remaining });
  });

  return router;
}
