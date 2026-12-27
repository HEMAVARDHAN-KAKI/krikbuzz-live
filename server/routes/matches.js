import { Router } from 'express';
import { computeMatchState } from '../cricket.js';

export function createMatchesRouter({ db, auth, engine, pushService }) {
  const router = Router();

  function formatMatchSummary(match) {
    const cycleBalls = db.getBallsForCurrentCycle(match.id);
    const { scorecard } = computeMatchState(match, cycleBalls);
    return {
      id: match.id,
      title: match.title,
      category: match.category || 'men',
      teamA: match.team_a,
      teamAName: match.team_a_name,
      teamB: match.team_b,
      teamBName: match.team_b_name,
      venue: match.venue,
      format: match.format,
      oversLimit: match.overs_limit,
      status: scorecard.status,
      isDemo: Boolean(match.is_demo),
      cycle: match.cycle,
      lastSeq: db.getLastSeq(match.id),
      scorecard,
    };
  }

  // GET /api/matches?category=men|women
  router.get('/', (req, res) => {
    const rawCat = String(req.query.category || '').trim().toLowerCase();
    const category = rawCat === 'men' || rawCat === 'women' ? rawCat : undefined;
    const rows = db.listMatches(category);
    return res.json({ matches: rows.map(formatMatchSummary) });
  });

  // GET /api/matches/:id
  router.get('/:id', (req, res) => {
    const match = db.getMatch(req.params.id);
    if (!match) {
      return res.status(404).json({ error: `Match '${req.params.id}' not found.` });
    }
    const summaries = db.getInningsSummaries(match.id, match.cycle);
    return res.json({ match: formatMatchSummary(match), summaries });
  });

  // GET /api/matches/:id/balls?since=<seq>
  router.get('/:id/balls', (req, res) => {
    const match = db.getMatch(req.params.id);
    if (!match) {
      return res.status(404).json({ error: `Match '${req.params.id}' not found.` });
    }
    const rawSince = req.query.since;
    const since =
      rawSince !== undefined && rawSince !== '' && Number.isFinite(Number(rawSince))
        ? Math.max(0, Math.floor(Number(rawSince)))
        : 0;
    const balls = db.getBallsSince(match.id, since);
    return res.json({
      matchId: match.id,
      since,
      lastSeq: db.getLastSeq(match.id),
      balls,
    });
  });

  // GET /api/matches/:id/summaries (G2)
  router.get('/:id/summaries', (req, res) => {
    const match = db.getMatch(req.params.id);
    if (!match) {
      return res.status(404).json({ error: `Match '${req.params.id}' not found.` });
    }
    const summaries = db.getInningsSummaries(match.id, match.cycle);
    return res.json({ matchId: match.id, cycle: match.cycle, summaries });
  });

  // POST /api/matches/:id/push-subscribe (Bonus: browser Web Push subscription storage)
  router.post('/:id/push-subscribe', auth.optionalAuth, (req, res) => {
    const match = db.getMatch(req.params.id);
    if (!match) return res.status(404).json({ error: 'Match not found.' });
    const { endpoint, keys, scope } = req.body || {};
    if (!endpoint) return res.status(400).json({ error: 'Subscription endpoint is required.' });
    const webPushReady = Boolean(
      typeof endpoint === 'string' &&
      /^https:\/\//i.test(endpoint) &&
      keys?.p256dh &&
      keys?.auth
    );
    db.savePushSubscription({
      endpoint,
      userId: req.user?.id || null,
      matchId: scope === 'all' ? 'all' : match.id,
      keys: keys || {},
    });
    return res.status(201).json({ ok: true, webPushReady });
  });

  // POST /api/matches/:id/push-test (Bonus: end-to-end verification push to subscriber)
  router.post('/:id/push-test', async (req, res) => {
    const match = db.getMatch(req.params.id);
    if (!match) return res.status(404).json({ error: 'Match not found.' });
    if (!pushService?.isEnabled()) {
      return res.status(503).json({ ok: false, error: 'Web Push is not enabled on server.' });
    }
    const result = await pushService.sendTestPush(req.body, match.title);
    if (!result.ok) {
      return res.status(502).json(result);
    }
    return res.json({ ok: true });
  });

  // POST /api/matches/:id/simulate — ADMIN ONLY (M1)
  router.post('/:id/simulate', auth.requireAdmin, (req, res) => {
    const match = db.getMatch(req.params.id);
    if (!match) {
      return res.status(404).json({ error: `Match '${req.params.id}' not found.` });
    }

    const { action = 'ball', outcome = null } = req.body || {};

    try {
      if (action === 'reset') {
        const result = engine.resetMatch(match.id);
        return res.json({ action: 'reset', scorecard: result.scorecard });
      }

      if (action === 'over') {
        const generated = [];
        let lastResult = null;
        let legalCount = 0;
        let guard = 0;
        while (legalCount < 6 && guard < 15) {
          guard += 1;
          const r = engine.simulateBall(match.id, { forcedOutcome: outcome });
          lastResult = r;
          if (r.ball) {
            generated.push(r.ball);
            if (r.ball.isLegal) legalCount += 1;
            if (r.scorecard.status === 'completed') break;
          } else {
            break;
          }
        }
        return res.json({
          action: 'over',
          balls: generated,
          ball: generated[generated.length - 1] || null,
          scorecard: lastResult?.scorecard || null,
        });
      }

      const result = engine.simulateBall(match.id, { forcedOutcome: outcome });
      return res.status(201).json({
        action: 'ball',
        ball: result.ball,
        scorecard: result.scorecard,
        scoredPredictions: result.scoredPredictions?.length || 0,
      });
    } catch (err) {
      const status = err.statusCode || 500;
      return res.status(status).json({ error: err.message });
    }
  });

  return router;
}
