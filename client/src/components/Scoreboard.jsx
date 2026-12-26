import React, { useEffect, useState } from 'react';
import OdometerNumber from './OdometerNumber.jsx';
import EventOverlay from './EventOverlay.jsx';
import PlayerAvatar from './PlayerAvatar.jsx';
import CountryMap from './CountryMap.jsx';

export function getBallClass(ball) {
  if (ball.isWicket) return 'dot-w';
  if (
    ball.extraType === 'wide' ||
    ball.extraType === 'noball' ||
    ball.extraType === 'bye' ||
    ball.extraType === 'legbye'
  ) {
    return 'dot-extra';
  }
  const r = Number(ball.batRuns ?? ball.runs ?? 0);
  if (r === 6) return 'dot-6';
  if (r === 4) return 'dot-4';
  if (r === 0) return 'dot-0';
  return '';
}

/**
 * Deterministic momentum estimate for the CREX-style live Win Probability bar.
 * Clearly labeled as estimated live momentum derived purely from current scorecard state.
 */
function calcWinProbability(scorecard) {
  if (!scorecard) return { teamA: 50, teamB: 50 };
  if (scorecard.status === 'completed' && scorecard.resultText) {
    const teamAWon = scorecard.resultText.startsWith(scorecard.teamAName);
    const teamBWon = scorecard.resultText.startsWith(scorecard.teamBName);
    if (teamAWon) return { teamA: 100, teamB: 0 };
    if (teamBWon) return { teamA: 0, teamB: 100 };
    return { teamA: 50, teamB: 50 };
  }

  const maxBalls = (scorecard.oversLimit || 5) * 6;
  const inn1 = scorecard.innings?.[0];
  const inn2 = scorecard.innings?.[1];

  let battingPct = 50;
  if (scorecard.currentInnings === 1 && inn1) {
    const parRR = 9.0;
    const rrDiff = (inn1.runRate - parRR) * 3.5;
    const wicketPenalty = inn1.wickets * 6.5;
    const boundaryBonus = (inn1.sixes * 2.5 + inn1.fours * 1.2) * (maxBalls > 0 ? 1 : 0);
    battingPct = 50 + rrDiff - wicketPenalty + boundaryBonus * 0.4;
  } else if (scorecard.currentInnings === 2 && inn2) {
    const rrr = scorecard.requiredRunRate ?? 9;
    const crr = inn2.runRate;
    const rateEdge = (crr - rrr) * 5.2;
    const wicketsLeftEdge = (10 - inn2.wickets - 5) * 4.5;
    const pressure = scorecard.ballsRemaining > 0 && scorecard.runsRemaining > 0
      ? (1 - scorecard.runsRemaining / Math.max(1, scorecard.target || 1)) * 18
      : 0;
    battingPct = 50 + rateEdge + wicketsLeftEdge + pressure;
  }

  battingPct = Math.max(8, Math.min(92, Math.round(battingPct)));
  if (scorecard.currentInnings === 1) {
    return { teamA: battingPct, teamB: 100 - battingPct };
  }
  return { teamA: 100 - battingPct, teamB: battingPct };
}

function getStatusBadgeLabel(lastBall) {
  if (!lastBall) return { label: 'READY', tone: 'neutral' };
  if (lastBall.isWicket) return { label: 'OUT!', tone: 'wicket' };
  if (lastBall.extraType === 'wide') return { label: 'WIDE', tone: 'extra' };
  if (lastBall.extraType === 'noball') return { label: 'NO BALL', tone: 'extra' };
  if (lastBall.runs === 6) return { label: 'SIX!', tone: 'six' };
  if (lastBall.runs === 4) return { label: 'FOUR!', tone: 'four' };
  if (lastBall.runs === 0) return { label: 'DOT', tone: 'dot' };
  return { label: `${lastBall.runs} RUN${lastBall.runs === 1 ? '' : 'S'}`, tone: 'run' };
}

export default function Scoreboard({ scorecard, matchInfo, status, isOfflineData }) {
  const [heroFlash, setHeroFlash] = useState(null);

  useEffect(() => {
    const lb = scorecard?.lastBall;
    if (!lb?.seq) return undefined;
    let flash = null;
    if (lb.isWicket) flash = 'flash-wicket';
    else if (lb.runs === 6) flash = 'flash-six';
    else if (lb.runs === 4) flash = 'flash-four';
    else if (lb.extraType === 'wide' || lb.extraType === 'noball') flash = 'flash-extra';
    if (!flash) return undefined;

    setHeroFlash(flash);
    const t = setTimeout(() => setHeroFlash(null), 1100);
    return () => clearTimeout(t);
  }, [scorecard?.lastBall?.seq]);

  if (!scorecard) {
    return (
      <section className="score-hero" aria-label="Loading scoreboard">
        <div className="skeleton" style={{ width: '40%' }} />
        <div className="skeleton" style={{ width: '65%', height: 42 }} />
        <div className="skeleton" style={{ width: '85%' }} />
      </section>
    );
  }

  const inn1 = scorecard.innings?.[0];
  const inn2 = scorecard.innings?.[1];
  const activeInn = scorecard.currentInnings === 2 ? inn2 : inn1;
  const recentBalls = scorecard.recentBalls || [];
  const winProb = calcWinProbability(scorecard);
  const statusPill = getStatusBadgeLabel(scorecard.lastBall);
  const legalInCurrentOver = (scorecard.legalBalls || 0) % 6;
  const category = scorecard.category || matchInfo?.category || 'men';
  const isWomen = category === 'women';

  const liveAriaText = `${scorecard.battingTeamName} ${scorecard.runs} for ${scorecard.wickets} in ${scorecard.overs} overs. Run rate ${scorecard.runRate}.`;

  return (
    <section
      className={`score-hero ${heroFlash || ''} ${status === 'live' ? 'is-live' : ''}`}
      aria-label="Live match scoreboard"
    >
      {/* CREX-style full-impact SIX / FOUR / WICKET event animation overlay */}
      <EventOverlay ball={scorecard.lastBall} />

      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {liveAriaText}
      </div>

      <div className="score-top">
        <div className="match-meta">
          <span className={`category-pill ${isWomen ? 'cat-women' : 'cat-men'}`}>
            {isWomen ? "WOMEN'S" : "MEN'S"}
          </span>
          <span className="format-tag">{matchInfo?.format || `${scorecard.oversLimit} Overs`}</span>
          <span>{matchInfo?.venue || 'Stadium Live'}</span>
          {scorecard.cycle > 1 && <span className="chip">Loop #{scorecard.cycle}</span>}
        </div>
        <div className="hero-maps-faceoff" aria-label={`${scorecard.teamAName} versus ${scorecard.teamBName} country maps`}>
          <CountryMap
            team={scorecard.teamA}
            size={34}
            live={status === 'live'}
            active={scorecard.battingTeam === scorecard.teamA}
          />
          <span className="vs-pill">VS</span>
          <CountryMap
            team={scorecard.teamB}
            size={34}
            live={status === 'live'}
            active={scorecard.battingTeam === scorecard.teamB}
          />
        </div>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          {isOfflineData && <span className="chip warn">Cached snapshot</span>}
          <span className={`live-pill ${status === 'live' ? '' : 'offline'}`}>
            <span className="live-dot" aria-hidden="true" />
            {scorecard.status === 'completed' ? 'Final' : status === 'live' ? 'Live' : status}
          </span>
        </div>
      </div>

      <div className="score-main-row">
        <div className="team-score-block">
          <div className="team-code-line">
            <CountryMap
              team={scorecard.battingTeam}
              size={34}
              live={status === 'live'}
              active
            />
            <span className="team-badge" aria-hidden="true">{scorecard.battingTeam}</span>
            <span className="team-name">{scorecard.battingTeamName}</span>
            <span className="card-sub">vs {scorecard.bowlingTeamName}</span>
          </div>
          <div className="score-big tabular">
            <span className="score-runs-wrap">
              <OdometerNumber value={scorecard.runs} />
              <span className="score-slash">/</span>
              <OdometerNumber value={scorecard.wickets} />
            </span>
            <span className="score-overs">({scorecard.overs} / {scorecard.oversLimit}.0 ov)</span>
          </div>
        </div>

        {/* CREX-style central animated live ball status flip badge */}
        <div
          key={scorecard.lastBall?.seq || 'init'}
          className={`crex-status-cube tone-${statusPill.tone}`}
          aria-hidden="true"
        >
          <span className="crex-status-label">{statusPill.label}</span>
          {scorecard.lastBall && (
            <span className="crex-status-over tabular">
              {scorecard.lastBall.over - 1}.{scorecard.lastBall.ballInOver}
            </span>
          )}
        </div>

        <div className="score-stats">
          <div className="stat-pill">
            <div className="stat-label">CRR</div>
            <div className="stat-val tabular">{Number(scorecard.runRate || 0).toFixed(2)}</div>
          </div>
          {scorecard.target !== null && (
            <div className="stat-pill">
              <div className="stat-label">Target</div>
              <div className="stat-val tabular">{scorecard.target}</div>
            </div>
          )}
          {scorecard.requiredRunRate !== null && scorecard.status !== 'completed' && (
            <div className="stat-pill">
              <div className="stat-label">RRR</div>
              <div className="stat-val tabular">{Number(scorecard.requiredRunRate || 0).toFixed(2)}</div>
            </div>
          )}
          <div className="stat-pill">
            <div className="stat-label">4s / 6s</div>
            <div className="stat-val tabular">{scorecard.fours || 0} / {scorecard.sixes || 0}</div>
          </div>
        </div>
      </div>

      {/* CREX-style fluid Win Probability / Momentum Bar */}
      <div className="win-prob-wrap" aria-label={`Estimated momentum: ${scorecard.teamA} ${winProb.teamA}%, ${scorecard.teamB} ${winProb.teamB}%`}>
        <div className="win-prob-labels">
          <span className="win-team-a tabular">
            <strong>{scorecard.teamA}</strong> {winProb.teamA}%
          </span>
          <span className="win-mid">Live Momentum</span>
          <span className="win-team-b tabular">
            {winProb.teamB}% <strong>{scorecard.teamB}</strong>
          </span>
        </div>
        <div className="win-prob-track">
          <div
            className="win-prob-fill-a"
            style={{ width: `${winProb.teamA}%` }}
          />
          <div className="win-prob-sheen" />
        </div>
      </div>

      {scorecard.currentInnings === 2 && inn1 && (
        <div className="card-sub" style={{ marginTop: 8 }}>
          1st Innings: <strong>{inn1.battingTeam} {inn1.runs}/{inn1.wickets}</strong> ({inn1.overs} ov, RR {inn1.runRate})
        </div>
      )}

      {scorecard.resultText ? (
        <div className="result-strip" role="status">
          {scorecard.resultText} · Next match cycle starts shortly
        </div>
      ) : scorecard.target !== null ? (
        <div className="chase-strip">
          {scorecard.battingTeamName} need <strong>{scorecard.runsRemaining}</strong> runs off{' '}
          <strong>{scorecard.ballsRemaining}</strong> balls
        </div>
      ) : null}

      {/* Animated Recent Balls Ticker + 6-ball Over Progress */}
      <div className="this-over-row">
        <div className="balls-strip" aria-label="Recent deliveries">
          <span className="balls-label">Recent</span>
          {recentBalls.length === 0 ? (
            <span className="card-sub">Waiting for first ball…</span>
          ) : (
            recentBalls.map((b, idx) => {
              const isLatest = idx === recentBalls.length - 1;
              return (
                <span
                  key={b.seq}
                  className={`ball-dot tabular ${getBallClass(b)} ${isLatest ? 'ball-latest' : ''}`}
                  title={`Seq #${b.seq} · Over ${b.over - 1}.${b.ballInOver}`}
                >
                  {b.label}
                </span>
              );
            })
          )}
        </div>

        <div className="over-progress-wrap" title="Legal balls in current over">
          <div className="over-slots" aria-hidden="true">
            {[0, 1, 2, 3, 4, 5].map((slot) => (
              <span
                key={slot}
                className={`over-slot ${slot < legalInCurrentOver ? 'filled' : ''}`}
              />
            ))}
          </div>
          <span className="chip tabular" title="Monotonic ball sequence number">
            seq #{scorecard.lastSeq || 0}
          </span>
        </div>
      </div>

      {scorecard.lastBall?.commentary && (
        <div key={`comm-${scorecard.lastBall.seq}`} className="last-commentary comm-reveal">
          <strong>{scorecard.lastBall.over - 1}.{scorecard.lastBall.ballInOver}:</strong>{' '}
          {scorecard.lastBall.commentary}
        </div>
      )}

      {activeInn && (activeInn.batters?.length > 0 || activeInn.bowlers?.length > 0) && (
        <div className="hero-matchup-strip">
          {activeInn.batters?.[0] && (
            <div className="hero-player-chip">
              <PlayerAvatar
                name={scorecard.lastBall?.batter || activeInn.batters[0].name}
                team={activeInn.battingTeam}
                role="batter"
                gender={category}
                size={38}
                active={!scorecard.lastBall?.isWicket}
                celebrate={scorecard.lastBall?.runs === 4 || scorecard.lastBall?.runs === 6}
                out={Boolean(scorecard.lastBall?.isWicket)}
              />
              <div>
                <div className="stat-label">At Crease</div>
                <div className="hero-player-name">
                  {activeInn.batters[0].name}{' '}
                  <span className="tabular hero-player-stat">
                    {activeInn.batters[0].runs}({activeInn.batters[0].balls})
                  </span>
                </div>
              </div>
            </div>
          )}
          {activeInn.bowlers?.[0] && (
            <div className="hero-player-chip">
              <PlayerAvatar
                name={scorecard.lastBall?.bowler || activeInn.bowlers[0].name}
                team={activeInn.bowlingTeam}
                role="bowler"
                gender={category}
                size={38}
                active
                celebrate={Boolean(scorecard.lastBall?.isWicket)}
              />
              <div>
                <div className="stat-label">Top Bowler</div>
                <div className="hero-player-name">
                  {activeInn.bowlers[0].name}{' '}
                  <span className="tabular hero-player-stat">
                    {activeInn.bowlers[0].wickets}/{activeInn.bowlers[0].runs} ({activeInn.bowlers[0].overs})
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
