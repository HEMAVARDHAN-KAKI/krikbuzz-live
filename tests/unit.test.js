import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatOvers,
  calcRunRate,
  runsToBucket,
  scorePrediction,
  computeMatchState,
  isPredictionLocked,
} from '../server/cricket.js';
import { hashPassword, verifyPassword, signToken, verifyToken } from '../server/auth.js';
import { createRateLimiter } from '../server/routes/chat.js';
import { moderateChatMessage, askTheMatch, generateBallCommentary } from '../server/ai.js';

const mockMatch = {
  id: 'test-match',
  title: 'IND vs AUS',
  team_a: 'IND',
  team_a_name: 'India',
  team_b: 'AUS',
  team_b_name: 'Australia',
  overs_limit: 5,
};

test('formatOvers and calcRunRate count legal balls only', () => {
  assert.equal(formatOvers(0), '0.0');
  assert.equal(formatOvers(1), '0.1');
  assert.equal(formatOvers(6), '1.0');
  assert.equal(formatOvers(14), '2.2');
  assert.equal(calcRunRate(0, 0), 0);
  assert.equal(calcRunRate(12, 6), 12);
  assert.equal(calcRunRate(15, 12), 7.5);
});

test('computeMatchState ignores wides and no-balls in legal overs count', () => {
  const balls = [
    { seq: 1, innings: 1, over: 1, ballInOver: 1, batter: 'R. Sharma', bowler: 'M. Starc', runs: 0, extras: 1, extraType: 'wide', totalRuns: 1, isLegal: false, isWicket: false },
    { seq: 2, innings: 1, over: 1, ballInOver: 1, batter: 'R. Sharma', bowler: 'M. Starc', runs: 4, extras: 0, extraType: null, totalRuns: 4, isLegal: true, isWicket: false },
    { seq: 3, innings: 1, over: 1, ballInOver: 2, batter: 'R. Sharma', bowler: 'M. Starc', runs: 1, extras: 1, extraType: 'noball', totalRuns: 2, isLegal: false, isWicket: false },
    { seq: 4, innings: 1, over: 1, ballInOver: 2, batter: 'R. Sharma', bowler: 'M. Starc', runs: 6, extras: 0, extraType: null, totalRuns: 6, isLegal: true, isWicket: false },
    { seq: 5, innings: 1, over: 1, ballInOver: 3, batter: 'R. Sharma', bowler: 'M. Starc', runs: 0, extras: 0, extraType: null, totalRuns: 0, isLegal: true, isWicket: true, wicketType: 'bowled' },
  ];
  const { scorecard } = computeMatchState(mockMatch, balls);
  assert.equal(scorecard.runs, 13);
  assert.equal(scorecard.wickets, 1);
  assert.equal(scorecard.legalBalls, 3);
  assert.equal(scorecard.overs, '0.3');
  assert.equal(scorecard.runRate, 26); // 13 runs in 0.5 overs = 26.00
  assert.equal(scorecard.fours, 1);
  assert.equal(scorecard.sixes, 1);
});

test('prediction buckets and scoring award 10 exact, 3 adjacent, 0 non-adjacent', () => {
  assert.equal(runsToBucket(0), '0-5');
  assert.equal(runsToBucket(5), '0-5');
  assert.equal(runsToBucket(6), '6-10');
  assert.equal(runsToBucket(10), '6-10');
  assert.equal(runsToBucket(11), '11+');
  assert.equal(runsToBucket(24), '11+');

  assert.equal(scorePrediction('0-5', 4).points, 10);
  assert.equal(scorePrediction('6-10', 4).points, 3);
  assert.equal(scorePrediction('11+', 4).points, 0);
  assert.equal(scorePrediction('6-10', 10).points, 10);
  assert.equal(scorePrediction('0-5', 8).points, 3);
  assert.equal(scorePrediction('11+', 8).points, 3);
  assert.equal(scorePrediction('0-5', 14).points, 0);
});

test('isPredictionLocked locks an over immediately when its first ball (even a wide) is bowled', () => {
  assert.equal(isPredictionLocked(mockMatch, [], 1, 1).locked, false);

  const oneWide = [
    { seq: 1, innings: 1, over: 1, ballInOver: 1, batter: 'A', bowler: 'B', runs: 0, extras: 1, extraType: 'wide', totalRuns: 1, isLegal: false, isWicket: false },
  ];
  assert.equal(isPredictionLocked(mockMatch, oneWide, 1, 1).locked, true);
  assert.equal(isPredictionLocked(mockMatch, oneWide, 1, 2).locked, false);
});

test('password hashing and JWT sign/verify work securely', () => {
  const hash = hashPassword('Secret123!');
  assert.notEqual(hash, 'Secret123!');
  assert.equal(verifyPassword('Secret123!', hash), true);
  assert.equal(verifyPassword('WrongPass', hash), false);

  const token = signToken({ id: 'u1', email: 'fan@example.com', name: 'Fan', role: 'fan' });
  const decoded = verifyToken(token);
  assert.equal(decoded.sub, 'u1');
  assert.equal(decoded.role, 'fan');

  // Tampered token must fail
  assert.equal(verifyToken(token + 'x'), null);
});

test('chat rate limiter enforces 5 messages per 10 seconds', () => {
  const limiter = createRateLimiter({ maxMessages: 5, windowMs: 10_000 });
  const t0 = 1_000_000;
  for (let i = 0; i < 5; i++) {
    assert.equal(limiter.check('user-1', t0 + i * 100).allowed, true);
  }
  // 6th within window must be blocked
  const blocked = limiter.check('user-1', t0 + 1000);
  assert.equal(blocked.allowed, false);
  // Different user is independent
  assert.equal(limiter.check('user-2', t0 + 1000).allowed, true);
  // After 10 seconds, allowed again
  assert.equal(limiter.check('user-1', t0 + 10_100).allowed, true);
});

test('chat moderation blocks abuse and allows normal cricket cheer', async () => {
  const bad = await moderateChatMessage('you are a fucking idiot');
  assert.equal(bad.allowed, false);
  assert.ok(bad.reason);

  const good = await moderateChatMessage('What a shot! Go India!');
  assert.equal(good.allowed, true);
});

test('AI commentary is one line and grounded in ball data', async () => {
  const res = await generateBallCommentary({
    seq: 4,
    innings: 1,
    over: 1,
    ballInOver: 4,
    batter: 'V. Kohli',
    bowler: 'M. Starc',
    runs: 6,
    extras: 0,
    extraType: null,
    totalRuns: 6,
    isWicket: false,
    wicketType: null,
  });
  assert.ok(res.commentary.includes('V. Kohli'));
  assert.ok(res.commentary.includes('M. Starc'));
  assert.ok(!res.commentary.includes('\n'));
});

test('Ask the match returns exact stored stats and refuses unanswerable questions', async () => {
  const balls = [
    { seq: 1, innings: 1, over: 1, ballInOver: 1, batter: 'V. Kohli', bowler: 'M. Starc', runs: 6, extras: 0, extraType: null, totalRuns: 6, isLegal: true, isWicket: false },
    { seq: 2, innings: 1, over: 1, ballInOver: 2, batter: 'V. Kohli', bowler: 'M. Starc', runs: 4, extras: 0, extraType: null, totalRuns: 4, isLegal: true, isWicket: false },
    { seq: 3, innings: 1, over: 1, ballInOver: 3, batter: 'R. Sharma', bowler: 'M. Starc', runs: 0, extras: 0, extraType: null, totalRuns: 0, isLegal: true, isWicket: true, wicketType: 'caught' },
  ];
  const { scorecard } = computeMatchState(mockMatch, balls);

  const top = await askTheMatch('Who is the top scorer?', scorecard);
  assert.equal(top.grounded, true);
  assert.equal(top.refused, false);
  assert.ok(top.answer.includes('V. Kohli'));
  assert.ok(top.answer.includes('10'));

  const topBowler = await askTheMatch('Who took the most wickets?', scorecard);
  assert.equal(topBowler.refused, false);
  assert.ok(topBowler.answer.includes('M. Starc'));

  const weather = await askTheMatch('What will the weather and ticket price be?', scorecard);
  assert.equal(weather.refused, true);
  assert.match(weather.answer, /can't answer|cannot answer/i);
});
