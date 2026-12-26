import { Router } from 'express';
import { BUCKETS, isValidBucket, isPredictionLocked } from '../cricket.js';

export function createPredictionsRouter({ db, auth }) {
  const router = Router();

  // POST /api/matches/:id/predictions {innings, over, bucket}
  router.post('/:id/predictions', auth.requireAuth, (req, res) => {
    const match = db.getMatch(req.params.id);
    if (!match) {
      return res.status(404).json({ error: `Match '${req.params.id}' not found.` });
    }

    const { innings, over, bucket } = req.body || {};
    const innNum = Number(innings);
    const overNum = Number(over);
    const cleanBucket = String(bucket || '').trim();

    if (!Number.isInteger(innNum) || (innNum !== 1 && innNum !== 2)) {
      return res.status(400).json({ error: 'innings must be 1 or 2.' });
    }
    if (!Number.isInteger(overNum) || overNum < 1) {
      return res.status(400).json({ error: 'over must be a positive integer.' });
    }
    if (!isValidBucket(cleanBucket)) {
      return res.status(400).json({ error: `bucket must be one of: ${BUCKETS.join(', ')}` });
    }

    const balls = db.getBallsForCurrentCycle(match.id);
    const lockCheck = isPredictionLocked(match, balls, innNum, overNum);
    if (lockCheck.locked) {
      return res.status(409).json({ error: lockCheck.reason, locked: true });
    }

    try {
      const prediction = db.createPrediction({
        matchId: match.id,
        cycle: match.cycle,
        userId: req.user.id,
        innings: innNum,
        over: overNum,
        bucket: cleanBucket,
      });
      return res.status(201).json({ prediction });
    } catch (err) {
      if (String(err.message || '').includes('UNIQUE')) {
        return res.status(409).json({
          error: `You already submitted a prediction for Innings ${innNum}, Over ${overNum}.`,
          duplicate: true,
        });
      }
      console.error('[predictions:create]', err);
      return res.status(500).json({ error: 'Failed to save prediction.' });
    }
  });

  // GET /api/matches/:id/predictions/me
  router.get('/:id/predictions/me', auth.requireAuth, (req, res) => {
    const match = db.getMatch(req.params.id);
    if (!match) {
      return res.status(404).json({ error: `Match '${req.params.id}' not found.` });
    }
    const predictions = db.getUserPredictions(match.id, req.user.id, match.cycle);
    return res.json({ matchId: match.id, cycle: match.cycle, predictions });
  });

  // GET /api/matches/:id/leaderboard
  router.get('/:id/leaderboard', (req, res) => {
    const match = db.getMatch(req.params.id);
    if (!match) {
      return res.status(404).json({ error: `Match '${req.params.id}' not found.` });
    }
    const leaderboard = db.getLeaderboard(match.id);
    return res.json({ matchId: match.id, leaderboard });
  });

  return router;
}
