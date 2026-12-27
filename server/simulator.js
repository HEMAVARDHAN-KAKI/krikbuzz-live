import { computeMatchState } from './cricket.js';
import { generateBallCommentary, generateInningsSummary } from './ai.js';
import { config } from './config.js';

const ROSTERS = {
  IND: {
    batters: ['R. Sharma', 'V. Kohli', 'S. Yadav', 'H. Pandya', 'R. Jadeja', 'R. Pant', 'S. Gill', 'A. Patel', 'J. Bumrah', 'M. Siraj', 'A. Singh'],
    bowlers: ['J. Bumrah', 'A. Singh', 'H. Pandya', 'M. Siraj', 'R. Jadeja', 'A. Patel'],
  },
  AUS: {
    batters: ['T. Head', 'D. Warner', 'M. Marsh', 'G. Maxwell', 'M. Stoinis', 'T. David', 'M. Wade', 'P. Cummins', 'M. Starc', 'A. Zampa', 'J. Hazlewood'],
    bowlers: ['M. Starc', 'P. Cummins', 'J. Hazlewood', 'A. Zampa', 'G. Maxwell', 'M. Stoinis'],
  },
  MI: {
    batters: ['R. Sharma', 'I. Kishan', 'S. Yadav', 'T. Varma', 'H. Pandya', 'T. David', 'P. Chawla', 'J. Bumrah', 'G. Coetzee', 'M. Nabi', 'N. Dhir'],
    bowlers: ['J. Bumrah', 'G. Coetzee', 'H. Pandya', 'P. Chawla', 'M. Nabi'],
  },
  CSK: {
    batters: ['R. Gaikwad', 'D. Conway', 'A. Rahane', 'S. Dube', 'MS Dhoni', 'R. Jadeja', 'M. Ali', 'D. Chahar', 'M. Pathirana', 'M. Theekshana', 'T. Deshpande'],
    bowlers: ['D. Chahar', 'M. Pathirana', 'R. Jadeja', 'M. Theekshana', 'T. Deshpande'],
  },
  'IND-W': {
    batters: ['S. Mandhana', 'S. Verma', 'J. Rodrigues', 'H. Kaur', 'R. Ghosh', 'D. Sharma', 'P. Vastrakar', 'A. Reddy', 'S. Patil', 'R. Singh', 'R. Yadav'],
    bowlers: ['R. Singh', 'P. Vastrakar', 'D. Sharma', 'R. Yadav', 'S. Patil', 'A. Reddy'],
  },
  'AUS-W': {
    batters: ['A. Healy', 'B. Mooney', 'E. Perry', 'T. McGrath', 'A. Gardner', 'P. Litchfield', 'G. Harris', 'A. Sutherland', 'A. King', 'G. Wareham', 'M. Schutt'],
    bowlers: ['M. Schutt', 'E. Perry', 'A. Sutherland', 'A. Gardner', 'A. King', 'G. Wareham'],
  },
  'MI-W': {
    batters: ['H. Matthews', 'Y. Bhatia', 'N. Sciver-Brunt', 'H. Kaur', 'A. Kerr', 'S. Sajana', 'P. Vastrakar', 'A. Kaur', 'S. Ishaque', 'S. Ismail', 'J. Kalita'],
    bowlers: ['S. Ismail', 'N. Sciver-Brunt', 'H. Matthews', 'A. Kerr', 'S. Ishaque'],
  },
  'RCB-W': {
    batters: ['S. Mandhana', 'S. Devine', 'E. Perry', 'R. Ghosh', 'S. Meghana', 'G. Wareham', 'S. Patil', 'A. Sobhana', 'R. Singh', 'K. Ahuja', 'E. Bisht'],
    bowlers: ['R. Singh', 'S. Devine', 'E. Perry', 'S. Patil', 'A. Sobhana'],
  },
};

const WICKET_TYPES = ['caught', 'bowled', 'lbw', 'caught behind', 'run out'];

function getRoster(teamCode) {
  return ROSTERS[teamCode] || ROSTERS.IND;
}

function chooseBallOutcome(forcedOutcome) {
  if (forcedOutcome) {
    switch (forcedOutcome) {
      case '0': return { runs: 0, extras: 0, extraType: null, isLegal: true, isWicket: false };
      case '1': return { runs: 1, extras: 0, extraType: null, isLegal: true, isWicket: false };
      case '2': return { runs: 2, extras: 0, extraType: null, isLegal: true, isWicket: false };
      case '3': return { runs: 3, extras: 0, extraType: null, isLegal: true, isWicket: false };
      case '4': return { runs: 4, extras: 0, extraType: null, isLegal: true, isWicket: false };
      case '6': return { runs: 6, extras: 0, extraType: null, isLegal: true, isWicket: false };
      case 'wide': return { runs: 0, extras: 1, extraType: 'wide', isLegal: false, isWicket: false };
      case 'noball': return { runs: 1, extras: 1, extraType: 'noball', isLegal: false, isWicket: false };
      case 'wicket': return { runs: 0, extras: 0, extraType: null, isLegal: true, isWicket: true, wicketType: 'caught' };
      default: break;
    }
  }

  // Realistic high-energy T5/T6 scoring distribution
  const r = Math.random();
  if (r < 0.22) return { runs: 0, extras: 0, extraType: null, isLegal: true, isWicket: false };
  if (r < 0.50) return { runs: 1, extras: 0, extraType: null, isLegal: true, isWicket: false };
  if (r < 0.62) return { runs: 2, extras: 0, extraType: null, isLegal: true, isWicket: false };
  if (r < 0.64) return { runs: 3, extras: 0, extraType: null, isLegal: true, isWicket: false };
  if (r < 0.78) return { runs: 4, extras: 0, extraType: null, isLegal: true, isWicket: false };
  if (r < 0.87) return { runs: 6, extras: 0, extraType: null, isLegal: true, isWicket: false };
  if (r < 0.91) return { runs: 0, extras: 1, extraType: 'wide', isLegal: false, isWicket: false };
  if (r < 0.935) return { runs: Math.random() < 0.4 ? 1 : 0, extras: 1, extraType: 'noball', isLegal: false, isWicket: false };
  return {
    runs: 0,
    extras: 0,
    extraType: null,
    isLegal: true,
    isWicket: true,
    wicketType: WICKET_TYPES[Math.floor(Math.random() * WICKET_TYPES.length)],
  };
}

function selectActiveBatterAndBowler(match, balls, currentInnings) {
  const battingTeam = currentInnings === 1 ? match.team_a : match.team_b;
  const bowlingTeam = currentInnings === 1 ? match.team_b : match.team_a;
  const batRoster = getRoster(battingTeam).batters;
  const bowlRoster = getRoster(bowlingTeam).bowlers;

  const innBalls = balls.filter((b) => b.innings === currentInnings);
  let legalBalls = 0;
  let wickets = 0;
  let strikerIdx = 0;
  let nonStrikerIdx = 1;
  let nextBatterIdx = 2;

  for (const b of innBalls) {
    if (b.isLegal) legalBalls += 1;
    if (b.isWicket) {
      wickets += 1;
      strikerIdx = nextBatterIdx % batRoster.length;
      nextBatterIdx += 1;
    } else if ((b.runs || 0) % 2 === 1 && b.extraType !== 'wide') {
      [strikerIdx, nonStrikerIdx] = [nonStrikerIdx, strikerIdx];
    }
    if (b.isLegal && legalBalls % 6 === 0) {
      [strikerIdx, nonStrikerIdx] = [nonStrikerIdx, strikerIdx];
    }
  }

  const overIndex = Math.floor(legalBalls / 6);
  const batter = batRoster[strikerIdx % batRoster.length];
  const bowler = bowlRoster[overIndex % bowlRoster.length];
  const overNum = overIndex + 1;
  const ballInOver = (legalBalls % 6) + 1; // display slot for next ball (legal ball increments after)

  return { batter, bowler, overNum, ballInOver, legalBalls, wickets };
}

/**
 * Generates, persists, broadcasts, scores predictions, and asynchronously attaches
 * AI commentary & innings summaries.
 *
 * Notice the non-blocking contract (M6a):
 * The `ball` event is persisted and broadcast over the bus IMMEDIATELY (sub-10ms),
 * and AI commentary is generated afterward and pushed as a separate `commentary` WS event.
 */
export function createMatchEngine({ db, bus, pushService = null }) {
  const loopCooldownTicks = new Map(); // matchId -> remaining cooldown ticks after match end
  let demoTimer = null;

  async function processCommentaryAsync(matchId, ball) {
    try {
      // Reserve LLM RPM headroom for primary `demo` highlights, Ask Q&A, Moderation & Summaries
      const isHighlight = ball.isWicket || ball.runs >= 4 || Boolean(ball.extraType);
      const skipLlm = matchId !== config.demoMatchId && !isHighlight;
      const { commentary, source } = await generateBallCommentary(ball, { skipLlm });
      db.updateBallCommentary(matchId, ball.seq, commentary, source);
      bus.publish(matchId, {
        type: 'commentary',
        matchId,
        seq: ball.seq,
        commentary,
        source,
      });
    } catch (err) {
      console.error('[engine:commentary]', err.message);
    }
  }

  async function processInningsSummaryAsync(matchId, cycle, inningsNumber, scorecard) {
    try {
      const generated = await generateInningsSummary(scorecard, inningsNumber);
      if (!generated) return;
      const saved = db.saveInningsSummary({
        matchId,
        cycle,
        innings: inningsNumber,
        summary: generated.summary,
        highlights: generated.highlights,
        provider: generated.provider,
      });
      bus.publish(matchId, {
        type: 'innings_summary',
        matchId,
        summary: saved,
      });
    } catch (err) {
      console.error('[engine:summary]', err.message);
    }
  }

  function simulateBall(matchId, { forcedOutcome = null, autoResetIfCompleted = false } = {}) {
    const match = db.getMatch(matchId);
    if (!match) throw new Error(`Match '${matchId}' not found`);

    const existingBalls = db.getBallsForCurrentCycle(matchId);
    const prevState = computeMatchState(match, existingBalls);

    // If match is completed, either auto-loop (for demo) or throw cleanly
    if (prevState.scorecard.status === 'completed') {
      if (autoResetIfCompleted) {
        const remaining = loopCooldownTicks.get(matchId) ?? 2;
        if (remaining > 0) {
          loopCooldownTicks.set(matchId, remaining - 1);
          return { skipped: true, reason: 'post_match_break', scorecard: prevState.scorecard };
        }
        loopCooldownTicks.delete(matchId);
        const freshMatch = db.startNextCycle(matchId);
        const freshState = computeMatchState(freshMatch, []);
        bus.publish(matchId, {
          type: 'snapshot',
          matchId,
          lastSeq: db.getLastSeq(matchId),
          scorecard: freshState.scorecard,
          summaries: [],
          restarted: true,
        });
        return { restarted: true, scorecard: freshState.scorecard };
      }
      const err = new Error('Match is already completed. Use action="reset" to start a new innings cycle.');
      err.statusCode = 409;
      throw err;
    }

    const currentInnings = prevState.scorecard.innings[0].completed ? 2 : 1;
    const { batter, bowler, overNum, ballInOver } = selectActiveBatterAndBowler(match, existingBalls, currentInnings);
    const outcome = chooseBallOutcome(forcedOutcome);
    const totalRuns = (outcome.runs || 0) + (outcome.extras || 0);

    const ball = db.insertBall(matchId, {
      innings: currentInnings,
      over: overNum,
      ballInOver,
      batter,
      bowler,
      runs: outcome.runs || 0,
      extras: outcome.extras || 0,
      extraType: outcome.extraType || null,
      totalRuns,
      isLegal: outcome.isLegal,
      isWicket: outcome.isWicket,
      wicketType: outcome.wicketType || null,
      commentary: null,
      commentarySource: null,
    });

    const updatedBalls = [...existingBalls, ball];
    const nextState = computeMatchState(match, updatedBalls);
    const innAfter = nextState.scorecard.innings[currentInnings - 1];
    const overAfter = innAfter.oversBreakdown.find((o) => o.over === overNum);

    // 1. IMMEDIATE WS fan-out (never blocked by AI!)
    bus.publish(matchId, {
      type: 'ball',
      matchId,
      ...ball,
      serverSentAt: Date.now(),
      scorecard: nextState.scorecard,
    });

    // 2. Wicket push/live alert event (Bonus: WS + real server-side VAPID Web Push)
    if (ball.isWicket) {
      const wicketAlert = {
        type: 'wicket_alert',
        matchId,
        seq: ball.seq,
        title: `WICKET! ${match.team_a} vs ${match.team_b}`,
        body: `${ball.batter} (${ball.wicketType || 'out'}) off ${ball.bowler} — ${innAfter.battingTeam} ${innAfter.runs}/${innAfter.wickets} (${innAfter.overs})`,
        timestamp: ball.timestamp,
      };
      bus.publish(matchId, wicketAlert);
      if (pushService?.isEnabled()) {
        void pushService.sendWicketPush(matchId, wicketAlert).catch((err) => {
          console.warn('[push:wicket]', err.message);
        });
      }
    }

    // 3. Score predictions if this over just completed (6 legal balls) or innings ended
    const overFinished = Boolean(overAfter && overAfter.legalBalls >= 6);
    const inningsJustEnded = !prevState.scorecard.innings[currentInnings - 1].completed && innAfter.completed;

    let scoredPredictions = [];
    if (overFinished || inningsJustEnded) {
      scoredPredictions = db.scoreOverPredictions(matchId, match.cycle, currentInnings, overNum, overAfter ? overAfter.runs : 0);
      if (scoredPredictions.length > 0) {
        const leaderboard = db.getLeaderboard(matchId);
        bus.publish(matchId, {
          type: 'leaderboard',
          matchId,
          innings: currentInnings,
          over: overNum,
          actualRuns: overAfter ? overAfter.runs : 0,
          leaderboard,
          scoredCount: scoredPredictions.length,
        });
      }
    }

    // 4. Async AI commentary (fire-and-forget; never blocks delivery fan-out)
    void processCommentaryAsync(matchId, ball);

    // 5. G2: Async AI innings summary when an innings ends
    if (inningsJustEnded) {
      void processInningsSummaryAsync(matchId, match.cycle, currentInnings, nextState.scorecard);
    }

    return {
      ball,
      scorecard: nextState.scorecard,
      scoredPredictions,
    };
  }

  function resetMatch(matchId) {
    loopCooldownTicks.delete(matchId);
    const freshMatch = db.startNextCycle(matchId);
    const freshState = computeMatchState(freshMatch, []);
    bus.publish(matchId, {
      type: 'snapshot',
      matchId,
      lastSeq: db.getLastSeq(matchId),
      scorecard: freshState.scorecard,
      summaries: [],
      restarted: true,
    });
    return { match: freshMatch, scorecard: freshState.scorecard };
  }

  function startDemoSimulator() {
    if (!config.simEnabled) {
      console.log('[sim] Demo simulator disabled via SIM_ENABLED=false');
      return;
    }
    if (demoTimer) return;

    const liveDemoIds = [config.demoMatchId, 'ind-w-aus-w'].filter((id) => Boolean(db.getMatch(id)));

    // Ensure every live demo match has a few initial balls so visitors see lively action right away
    for (const id of liveDemoIds) {
      const existing = db.getBallsForCurrentCycle(id);
      if (existing.length === 0) {
        for (let i = 0; i < 4; i++) {
          simulateBall(id, { autoResetIfCompleted: true });
        }
      }
    }

    console.log(`[sim] Always-live simulator running for matches [${liveDemoIds.join(', ')}] every ${config.simIntervalMs}ms`);
    demoTimer = setInterval(() => {
      for (const id of liveDemoIds) {
        try {
          simulateBall(id, { autoResetIfCompleted: true });
        } catch (err) {
          console.error(`[sim:${id}] error:`, err.message);
        }
      }
    }, config.simIntervalMs);
    demoTimer.unref?.();
  }

  function stopDemoSimulator() {
    if (demoTimer) {
      clearInterval(demoTimer);
      demoTimer = null;
    }
  }

  return {
    simulateBall,
    resetMatch,
    startDemoSimulator,
    stopDemoSimulator,
  };
}
