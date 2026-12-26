import { Router } from 'express';
import { computeMatchState } from '../cricket.js';
import { askTheMatch } from '../ai.js';

export function createAskRouter({ db, auth }) {
  const router = Router();

  // POST /api/matches/:id/ask {question} -> { answer, grounded, refused, sources, provider }
  router.post('/:id/ask', auth.optionalAuth, async (req, res) => {
    const match = db.getMatch(req.params.id);
    if (!match) {
      return res.status(404).json({ error: `Match '${req.params.id}' not found.` });
    }

    const question = String(req.body?.question ?? '').trim();
    if (!question) {
      return res.status(400).json({ error: 'Please provide a question.' });
    }
    if (question.length > 300) {
      return res.status(400).json({ error: 'Question must be 300 characters or fewer.' });
    }

    const cycleBalls = db.getBallsForCurrentCycle(match.id);
    const { scorecard } = computeMatchState(match, cycleBalls);
    const result = await askTheMatch(question, scorecard);

    return res.json({
      matchId: match.id,
      question,
      ...result,
    });
  });

  return router;
}
