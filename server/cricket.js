export const BUCKETS = ['0-5', '6-10', '11+'];

export function isValidBucket(bucket) {
  return BUCKETS.includes(bucket);
}

export function runsToBucket(runs) {
  if (runs <= 5) return '0-5';
  if (runs <= 10) return '6-10';
  return '11+';
}

/**
 * Score a prediction against actual runs in the over.
 * Exact bucket match = 10 pts
 * Adjacent bucket match (0-5 <-> 6-10 <-> 11+) = 3 pts
 * Otherwise = 0 pts
 */
export function scorePrediction(predictedBucket, actualRuns) {
  const actualBucket = runsToBucket(actualRuns);
  const pIdx = BUCKETS.indexOf(predictedBucket);
  const aIdx = BUCKETS.indexOf(actualBucket);
  if (pIdx === -1 || aIdx === -1) {
    return { points: 0, actualBucket, outcome: 'invalid' };
  }
  const dist = Math.abs(pIdx - aIdx);
  if (dist === 0) return { points: 10, actualBucket, outcome: 'exact' };
  if (dist === 1) return { points: 3, actualBucket, outcome: 'close' };
  return { points: 0, actualBucket, outcome: 'miss' };
}

/**
 * Format legal balls count into standard cricket overs notation (e.g. 14 -> "2.2")
 */
export function formatOvers(legalBalls) {
  const completed = Math.floor(legalBalls / 6);
  const remainder = legalBalls % 6;
  return `${completed}.${remainder}`;
}

export function calcRunRate(runs, legalBalls) {
  if (!legalBalls || legalBalls <= 0) return 0;
  return Number(((runs * 6) / legalBalls).toFixed(2));
}

export function round2(n) {
  return Number((Number.isFinite(n) ? n : 0).toFixed(2));
}

/**
 * Build an accurate, deterministic scorecard & full ground-truth stats snapshot
 * from ordered ball records. Legal balls only count toward overs and ball counts.
 */
export function computeMatchState(match, balls = []) {
  const oversLimit = match.overs_limit ?? match.oversLimit ?? 5;
  const maxLegalBalls = oversLimit * 6;
  const teamA = match.team_a ?? match.teamA ?? 'IND';
  const teamB = match.team_b ?? match.teamB ?? 'AUS';
  const teamAName = match.team_a_name ?? match.teamAName ?? 'India';
  const teamBName = match.team_b_name ?? match.teamBName ?? 'Australia';

  const makeInnings = (num, battingCode, battingName, bowlingCode, bowlingName) => ({
    innings: num,
    battingTeam: battingCode,
    battingTeamName: battingName,
    bowlingTeam: bowlingCode,
    bowlingTeamName: bowlingName,
    runs: 0,
    wickets: 0,
    legalBalls: 0,
    overs: '0.0',
    runRate: 0,
    extras: { total: 0, wides: 0, noBalls: 0, byes: 0, legByes: 0 },
    fours: 0,
    sixes: 0,
    dots: 0,
    batters: {}, // name -> stats
    bowlers: {}, // name -> stats
    overRuns: {}, // 1-indexed over -> { over, runs, wickets, legalBalls, balls: [] }
    fallOfWickets: [],
    startedOvers: new Set(),
    completedOvers: new Set(),
    completed: false,
  });

  const inningsMap = {
    1: makeInnings(1, teamA, teamAName, teamB, teamBName),
    2: makeInnings(2, teamB, teamBName, teamA, teamAName),
  };

  let lastSeq = 0;
  let lastBall = null;
  let cycle = 1;

  for (const ball of balls) {
    lastSeq = Math.max(lastSeq, ball.seq);
    lastBall = ball;
    const innNum = ball.innings === 2 ? 2 : 1;
    const inn = inningsMap[innNum];
    const totalRuns = Number(ball.totalRuns ?? ball.total_runs ?? 0);
    const batRuns = Number(ball.runs ?? 0);
    const extraType = ball.extraType ?? ball.extra_type ?? null;
    const extraRuns = Number(ball.extras ?? 0);
    const isLegal = Boolean(ball.isLegal ?? ball.is_legal ?? (extraType !== 'wide' && extraType !== 'noball'));
    const isWicket = Boolean(ball.isWicket ?? ball.is_wicket ?? false);
    const overNum = Number(ball.over);
    const batter = ball.batter || 'Batter';
    const bowler = ball.bowler || 'Bowler';
    const wicketType = ball.wicketType ?? ball.wicket_type ?? null;

    inn.startedOvers.add(overNum);
    inn.runs += totalRuns;
    if (isLegal) {
      inn.legalBalls += 1;
    }

    if (extraType === 'wide') {
      inn.extras.wides += extraRuns;
      inn.extras.total += extraRuns;
    } else if (extraType === 'noball') {
      inn.extras.noBalls += extraRuns;
      inn.extras.total += extraRuns;
    } else if (extraType === 'bye') {
      inn.extras.byes += extraRuns;
      inn.extras.total += extraRuns;
    } else if (extraType === 'legbye') {
      inn.extras.legByes += extraRuns;
      inn.extras.total += extraRuns;
    }

    if (batRuns === 4 && extraType !== 'bye' && extraType !== 'legbye') inn.fours += 1;
    if (batRuns === 6 && extraType !== 'bye' && extraType !== 'legbye') inn.sixes += 1;
    if (totalRuns === 0 && isLegal && !isWicket) inn.dots += 1;

    // Batter stats (wides do not count as ball faced)
    if (!inn.batters[batter]) {
      inn.batters[batter] = { name: batter, runs: 0, balls: 0, fours: 0, sixes: 0, out: false, dismissal: null, strikeRate: 0 };
    }
    const bStat = inn.batters[batter];
    if (extraType !== 'wide') {
      bStat.balls += 1;
    }
    if (extraType !== 'bye' && extraType !== 'legbye') {
      bStat.runs += batRuns;
      if (batRuns === 4) bStat.fours += 1;
      if (batRuns === 6) bStat.sixes += 1;
    }

    // Bowler stats (byes & legbyes don't count against bowler runs)
    if (!inn.bowlers[bowler]) {
      inn.bowlers[bowler] = { name: bowler, legalBalls: 0, overs: '0.0', runs: 0, wickets: 0, wides: 0, noBalls: 0, economy: 0 };
    }
    const bwStat = inn.bowlers[bowler];
    if (isLegal) bwStat.legalBalls += 1;
    if (extraType !== 'bye' && extraType !== 'legbye') {
      bwStat.runs += totalRuns;
    }
    if (extraType === 'wide') bwStat.wides += 1;
    if (extraType === 'noball') bwStat.noBalls += 1;

    if (isWicket) {
      inn.wickets += 1;
      bStat.out = true;
      bStat.dismissal = wicketType || 'out';
      if (wicketType !== 'run out') {
        bwStat.wickets += 1;
      }
      inn.fallOfWickets.push({
        wicket: inn.wickets,
        score: `${inn.runs}/${inn.wickets}`,
        over: `${Math.floor(Math.max(0, inn.legalBalls - (isLegal ? 1 : 0)) / 6)}.${((Math.max(0, inn.legalBalls - (isLegal ? 1 : 0)) % 6) + (isLegal ? 1 : 0))}`,
        batter,
        wicketType: wicketType || 'out',
        seq: ball.seq,
      });
    }

    if (!inn.overRuns[overNum]) {
      inn.overRuns[overNum] = { over: overNum, runs: 0, wickets: 0, legalBalls: 0, balls: [] };
    }
    const ov = inn.overRuns[overNum];
    ov.runs += totalRuns;
    if (isWicket) ov.wickets += 1;
    if (isLegal) ov.legalBalls += 1;
    ov.balls.push({
      seq: ball.seq,
      label: formatBallBadge(ball),
      runs: totalRuns,
      isWicket,
      isLegal,
      extraType,
      batRuns,
    });
    if (ov.legalBalls >= 6) {
      inn.completedOvers.add(overNum);
    }

    if (ball.cycle) cycle = Math.max(cycle, ball.cycle);
  }

  // Finalize derived metrics for each innings
  for (const num of [1, 2]) {
    const inn = inningsMap[num];
    inn.overs = formatOvers(inn.legalBalls);
    inn.runRate = calcRunRate(inn.runs, inn.legalBalls);
    for (const b of Object.values(inn.batters)) {
      b.strikeRate = b.balls > 0 ? round2((b.runs * 100) / b.balls) : 0;
    }
    for (const bw of Object.values(inn.bowlers)) {
      bw.overs = formatOvers(bw.legalBalls);
      bw.economy = bw.legalBalls > 0 ? calcRunRate(bw.runs, bw.legalBalls) : 0;
    }
    if (inn.legalBalls >= maxLegalBalls || inn.wickets >= 10) {
      inn.completed = true;
    }
  }

  const inn1 = inningsMap[1];
  const inn2 = inningsMap[2];
  const currentInningsNum = inn1.completed && (inn2.startedOvers.size > 0 || inn1.completed) ? (inn2.startedOvers.size > 0 ? 2 : 2) : 1;
  const activeInn = inn1.completed ? inn2 : inn1;
  const target = inn1.completed ? inn1.runs + 1 : null;
  const runsRemaining = target !== null ? Math.max(0, target - inn2.runs) : null;
  const ballsRemaining = target !== null ? Math.max(0, maxLegalBalls - inn2.legalBalls) : maxLegalBalls - inn1.legalBalls;
  const requiredRunRate =
    target !== null && ballsRemaining > 0 && runsRemaining > 0
      ? round2((runsRemaining * 6) / ballsRemaining)
      : target !== null && runsRemaining === 0
      ? 0
      : null;

  let matchStatus = 'live';
  let resultText = null;
  if (inn1.completed && target !== null) {
    if (inn2.runs >= target) {
      matchStatus = 'completed';
      resultText = `${inn2.battingTeamName} won by ${10 - inn2.wickets} wicket${10 - inn2.wickets === 1 ? '' : 's'}`;
      inn2.completed = true;
    } else if (inn2.completed) {
      matchStatus = 'completed';
      if (inn2.runs === inn1.runs) {
        resultText = 'Match Tied';
      } else {
        const diff = inn1.runs - inn2.runs;
        resultText = `${inn1.battingTeamName} won by ${diff} run${diff === 1 ? '' : 's'}`;
      }
    }
  }

  // Determine the next predictable over (1-indexed) and which overs are locked
  const activeOverNum = activeInn.legalBalls === 0 && activeInn.startedOvers.size === 0
    ? 1
    : activeInn.completed
    ? oversLimit
    : Math.floor(activeInn.legalBalls / 6) + 1;

  // Next open over for prediction:
  // If current over hasn't started yet (no balls recorded for activeOverNum), it is open.
  // Otherwise activeOverNum + 1 is open (up to oversLimit).
  let nextPredictable = null;
  if (matchStatus !== 'completed') {
    const candidateInnings = activeInn.innings;
    const candidateOver = activeInn.startedOvers.has(activeOverNum) ? activeOverNum + 1 : activeOverNum;
    if (candidateOver <= oversLimit) {
      nextPredictable = { innings: candidateInnings, over: candidateOver, open: true };
    } else if (candidateInnings === 1) {
      nextPredictable = { innings: 2, over: 1, open: true };
    }
  }

  const recentBalls = balls.slice(-6).map((b) => ({
    seq: b.seq,
    innings: b.innings,
    over: b.over,
    ballInOver: b.ballInOver ?? b.ball_in_over,
    label: formatBallBadge(b),
    runs: Number(b.totalRuns ?? b.total_runs ?? 0),
    isWicket: Boolean(b.isWicket ?? b.is_wicket),
    isLegal: Boolean(b.isLegal ?? b.is_legal),
    extraType: b.extraType ?? b.extra_type ?? null,
    batRuns: Number(b.runs ?? 0),
  }));

  const currentOverKey = lastBall ? lastBall.over : 1;
  const currentOverBalls =
    activeInn.overRuns[Math.floor(activeInn.legalBalls / 6) + 1]?.balls ||
    activeInn.overRuns[currentOverKey]?.balls ||
    [];

  const serializeInnings = (inn) => ({
    innings: inn.innings,
    battingTeam: inn.battingTeam,
    battingTeamName: inn.battingTeamName,
    bowlingTeam: inn.bowlingTeam,
    bowlingTeamName: inn.bowlingTeamName,
    runs: inn.runs,
    wickets: inn.wickets,
    legalBalls: inn.legalBalls,
    overs: inn.overs,
    runRate: inn.runRate,
    extras: inn.extras,
    fours: inn.fours,
    sixes: inn.sixes,
    dots: inn.dots,
    completed: inn.completed,
    startedOvers: Array.from(inn.startedOvers).sort((a, b) => a - b),
    completedOvers: Array.from(inn.completedOvers).sort((a, b) => a - b),
    batters: Object.values(inn.batters).sort((a, b) => b.runs - a.runs || a.balls - b.balls),
    bowlers: Object.values(inn.bowlers).sort((a, b) => b.wickets - a.wickets || a.economy - b.economy),
    oversBreakdown: Object.values(inn.overRuns).sort((a, b) => a.over - b.over),
    fallOfWickets: inn.fallOfWickets,
  });

  const scorecard = {
    matchId: match.id,
    title: match.title,
    category: match.category || 'men',
    teamA,
    teamB,
    teamAName,
    teamBName,
    oversLimit,
    status: matchStatus,
    resultText,
    lastSeq,
    cycle,
    currentInnings: activeInn.innings,
    battingTeam: activeInn.battingTeam,
    battingTeamName: activeInn.battingTeamName,
    bowlingTeam: activeInn.bowlingTeam,
    bowlingTeamName: activeInn.bowlingTeamName,
    runs: activeInn.runs,
    wickets: activeInn.wickets,
    legalBalls: activeInn.legalBalls,
    overs: activeInn.overs,
    runRate: activeInn.runRate,
    target,
    runsRemaining,
    ballsRemaining,
    requiredRunRate,
    fours: inn1.fours + inn2.fours,
    sixes: inn1.sixes + inn2.sixes,
    nextPredictable,
    currentOverBalls,
    recentBalls,
    lastBall: lastBall
      ? {
          seq: lastBall.seq,
          innings: lastBall.innings,
          over: lastBall.over,
          ballInOver: lastBall.ballInOver ?? lastBall.ball_in_over,
          batter: lastBall.batter,
          bowler: lastBall.bowler,
          label: formatBallBadge(lastBall),
          totalRuns: Number(lastBall.totalRuns ?? lastBall.total_runs ?? 0),
          runs: Number(lastBall.runs ?? 0),
          extras: Number(lastBall.extras ?? 0),
          extraType: lastBall.extraType ?? lastBall.extra_type ?? null,
          isLegal: Boolean(lastBall.isLegal ?? lastBall.is_legal),
          isWicket: Boolean(lastBall.isWicket ?? lastBall.is_wicket),
          wicketType: lastBall.wicketType ?? lastBall.wicket_type ?? null,
          commentary: lastBall.commentary || null,
        }
      : null,
    innings: [serializeInnings(inn1), serializeInnings(inn2)],
    updatedAt: new Date().toISOString(),
  };

  return {
    scorecard,
    inningsMap,
    activeInnings: currentInningsNum,
    nextPredictable,
  };
}

export function formatBallBadge(ball) {
  const isWicket = Boolean(ball.isWicket ?? ball.is_wicket);
  const extraType = ball.extraType ?? ball.extra_type ?? null;
  const batRuns = Number(ball.runs ?? 0);
  const extras = Number(ball.extras ?? 0);

  if (isWicket) return 'W';
  if (extraType === 'wide') return extras > 1 ? `${extras}wd` : 'Wd';
  if (extraType === 'noball') return batRuns > 0 ? `${batRuns}+nb` : 'Nb';
  if (extraType === 'bye') return `${extras}b`;
  if (extraType === 'legbye') return `${extras}lb`;
  return String(batRuns);
}

/**
 * Determine whether predictions for (innings, over) are locked given current balls.
 */
export function isPredictionLocked(match, balls, innings, over) {
  const oversLimit = match.overs_limit ?? match.oversLimit ?? 5;
  if (innings !== 1 && innings !== 2) return { locked: true, reason: 'Innings must be 1 or 2.' };
  if (!Number.isInteger(over) || over < 1 || over > oversLimit) {
    return { locked: true, reason: `Over must be an integer between 1 and ${oversLimit}.` };
  }

  const state = computeMatchState(match, balls);
  const innData = state.scorecard.innings.find((i) => i.innings === innings);
  if (!innData) return { locked: true, reason: 'Invalid innings.' };

  if (state.scorecard.status === 'completed') {
    return { locked: true, reason: 'Match is already completed.' };
  }
  if (innings < state.scorecard.currentInnings) {
    return { locked: true, reason: `Innings ${innings} is already completed.` };
  }
  if (innData.startedOvers.includes(over) || innData.completedOvers.includes(over)) {
    return { locked: true, reason: `Over ${over} of innings ${innings} has already started and is locked.` };
  }
  return { locked: false, reason: null };
}

/**
 * Flatten match scorecard into a compact, exact Ground-Truth Fact Sheet for AI grounding.
 */
export function buildFactSheet(scorecard) {
  const allBatters = [];
  const allBowlers = [];
  for (const inn of scorecard.innings) {
    for (const b of inn.batters) {
      allBatters.push({ team: inn.battingTeamName, innings: inn.innings, ...b });
    }
    for (const bw of inn.bowlers) {
      allBowlers.push({ team: inn.bowlingTeamName, innings: inn.innings, ...bw });
    }
  }

  const topBatter = [...allBatters].sort((a, b) => b.runs - a.runs || a.balls - b.balls)[0] || null;
  const topBowler = [...allBowlers].sort((a, b) => b.wickets - a.wickets || a.economy - b.economy)[0] || null;

  let highestOver = null;
  for (const inn of scorecard.innings) {
    for (const ov of inn.oversBreakdown) {
      if (!highestOver || ov.runs > highestOver.runs) {
        highestOver = { innings: inn.innings, team: inn.battingTeamName, over: ov.over, runs: ov.runs, wickets: ov.wickets };
      }
    }
  }

  return {
    matchId: scorecard.matchId,
    title: scorecard.title,
    status: scorecard.status,
    resultText: scorecard.resultText,
    oversLimit: scorecard.oversLimit,
    currentInnings: scorecard.currentInnings,
    target: scorecard.target,
    runsRemaining: scorecard.runsRemaining,
    ballsRemaining: scorecard.ballsRemaining,
    requiredRunRate: scorecard.requiredRunRate,
    totalFours: scorecard.fours,
    totalSixes: scorecard.sixes,
    totalBallsRecorded: scorecard.lastSeq,
    innings: scorecard.innings.map((inn) => ({
      innings: inn.innings,
      battingTeam: inn.battingTeamName,
      bowlingTeam: inn.bowlingTeamName,
      runs: inn.runs,
      wickets: inn.wickets,
      overs: inn.overs,
      legalBalls: inn.legalBalls,
      runRate: inn.runRate,
      fours: inn.fours,
      sixes: inn.sixes,
      dots: inn.dots,
      extras: inn.extras,
      completed: inn.completed,
      batters: inn.batters.map((b) => ({
        name: b.name,
        runs: b.runs,
        balls: b.balls,
        fours: b.fours,
        sixes: b.sixes,
        strikeRate: b.strikeRate,
        out: b.out,
        dismissal: b.dismissal,
      })),
      bowlers: inn.bowlers.map((bw) => ({
        name: bw.name,
        overs: bw.overs,
        runs: bw.runs,
        wickets: bw.wickets,
        economy: bw.economy,
        wides: bw.wides,
        noBalls: bw.noBalls,
      })),
      oversBreakdown: inn.oversBreakdown.map((ov) => ({
        over: ov.over,
        runs: ov.runs,
        wickets: ov.wickets,
        legalBalls: ov.legalBalls,
      })),
      fallOfWickets: inn.fallOfWickets,
    })),
    topBatter,
    topBowler,
    highestOver,
    lastBall: scorecard.lastBall,
  };
}
