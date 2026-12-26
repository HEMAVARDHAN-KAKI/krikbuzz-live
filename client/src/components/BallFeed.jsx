import React from 'react';
import { getBallClass } from './Scoreboard.jsx';

export default function BallFeed({ balls, currentCycle }) {
  const visible = [...balls]
    .filter((b) => !currentCycle || !b.cycle || b.cycle === currentCycle)
    .reverse();

  return (
    <div className="card">
      <div className="card-header">
        <div>
          <h2 className="card-title">Ball-by-ball Commentary</h2>
          <div className="card-sub">Live stream ordered by sequence number · AI commentary never blocks delivery</div>
        </div>
        <span className="chip tabular">{visible.length} balls</span>
      </div>

      {visible.length === 0 ? (
        <div className="empty-state">
          No deliveries yet for this innings cycle. Stay tuned — the next ball arrives automatically.
        </div>
      ) : (
        <div className="feed-list" role="log" aria-label="Ball-by-ball feed" aria-live="polite">
          {visible.map((ball, idx) => {
            const label = ball.isWicket
              ? 'W'
              : ball.extraType === 'wide'
              ? `${ball.extras > 1 ? ball.extras : ''}Wd`
              : ball.extraType === 'noball'
              ? ball.runs > 0
                ? `${ball.runs}+Nb`
                : 'Nb'
              : String(ball.runs ?? 0);

            const isBoundary = !ball.isWicket && (ball.runs === 4 || ball.runs === 6);
            const isNewest = idx === 0;
            return (
              <article
                key={ball.seq}
                className={`feed-item ${ball.isWicket ? 'wicket' : isBoundary ? (ball.runs === 6 ? 'six-row' : 'boundary') : ''} ${isNewest ? 'feed-newest' : ''}`}
              >
                <div className="feed-over tabular">
                  {ball.over - 1}.{ball.ballInOver}
                  <span className="feed-seq">#{ball.seq}</span>
                </div>

                <span className={`ball-dot tabular ${getBallClass(ball)} ${isNewest ? 'ball-latest' : ''}`} aria-label={`Outcome ${label}`}>
                  {label}
                </span>

                <div className="feed-body">
                  <div className="feed-matchup">
                    {ball.bowler} to {ball.batter}
                    {ball.isWicket && <span style={{ color: '#fca5a5', marginLeft: 6 }}>· {ball.wicketType || 'OUT'}</span>}
                    {!ball.isLegal && (
                      <span style={{ color: '#fdba74', marginLeft: 6, fontSize: 11 }}>
                        ({ball.extraType})
                      </span>
                    )}
                  </div>
                  <div className={`feed-commentary ${ball.commentary ? 'comm-reveal' : 'pending'}`}>
                    {ball.commentary || 'Generating AI commentary…'}
                    {ball.commentary && (
                      <span className="ai-tag" title={`Commentary source: ${ball.commentarySource || 'ai'}`}>
                        {ball.commentarySource === 'deterministic' ? 'LIVE AI' : ball.commentarySource || 'AI'}
                      </span>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
