import React from 'react';

export function getBallClass(ball) {
  if (ball.isWicket) return 'dot-w';
  if (ball.extraType === 'wide' || ball.extraType === 'noball' || ball.extraType === 'bye' || ball.extraType === 'legbye') {
    return 'dot-extra';
  }
  const r = Number(ball.batRuns ?? ball.runs ?? 0);
  if (r === 6) return 'dot-6';
  if (r === 4) return 'dot-4';
  if (r === 0) return 'dot-0';
  return '';
}

export default function Scoreboard({ scorecard, matchInfo, status, isOfflineData }) {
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

  const liveAriaText = `${scorecard.battingTeamName} ${scorecard.runs} for ${scorecard.wickets} in ${scorecard.overs} overs. Run rate ${scorecard.runRate}.`;

  return (
    <section className="score-hero" aria-label="Live match scoreboard">
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {liveAriaText}
      </div>

      <div className="score-top">
        <div className="match-meta">
          <span className="format-tag">{matchInfo?.format || `${scorecard.oversLimit} Overs`}</span>
          <span>{matchInfo?.venue || 'Stadium Live'}</span>
          {scorecard.cycle > 1 && <span className="chip">Loop #{scorecard.cycle}</span>}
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
            <span className="team-badge" aria-hidden="true">{scorecard.battingTeam}</span>
            <span className="team-name">{scorecard.battingTeamName}</span>
            <span className="card-sub">vs {scorecard.bowlingTeamName}</span>
          </div>
          <div className="score-big tabular">
            <span>{scorecard.runs}/{scorecard.wickets}</span>
            <span className="score-overs">({scorecard.overs} / {scorecard.oversLimit}.0 ov)</span>
          </div>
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

      {scorecard.currentInnings === 2 && inn1 && (
        <div className="card-sub" style={{ marginTop: 6 }}>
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

      <div className="this-over-row">
        <div className="balls-strip" aria-label="Recent deliveries">
          <span className="balls-label">Recent</span>
          {recentBalls.length === 0 ? (
            <span className="card-sub">Waiting for first ball…</span>
          ) : (
            recentBalls.map((b) => (
              <span
                key={b.seq}
                className={`ball-dot tabular ${getBallClass(b)}`}
                title={`Seq #${b.seq} · Over ${b.over - 1}.${b.ballInOver}`}
              >
                {b.label}
              </span>
            ))
          )}
        </div>
        <span className="chip tabular" title="Monotonic ball sequence number">
          seq #{scorecard.lastSeq || 0}
        </span>
      </div>

      {scorecard.lastBall?.commentary && (
        <div className="last-commentary">
          <strong>{scorecard.lastBall.over - 1}.{scorecard.lastBall.ballInOver}:</strong>{' '}
          {scorecard.lastBall.commentary}
        </div>
      )}

      {activeInn && (activeInn.batters?.length > 0 || activeInn.bowlers?.length > 0) && (
        <div className="card-sub" style={{ marginTop: 8, display: 'flex', gap: 14, flexWrap: 'wrap' }}>
          {activeInn.batters?.[0] && (
            <span>
              Top Bat: <strong>{activeInn.batters[0].name}</strong> {activeInn.batters[0].runs}({activeInn.batters[0].balls})
            </span>
          )}
          {activeInn.bowlers?.[0] && (
            <span>
              Bowling: <strong>{activeInn.bowlers[0].name}</strong> {activeInn.bowlers[0].wickets}/{activeInn.bowlers[0].runs} ({activeInn.bowlers[0].overs})
            </span>
          )}
        </div>
      )}
    </section>
  );
}
