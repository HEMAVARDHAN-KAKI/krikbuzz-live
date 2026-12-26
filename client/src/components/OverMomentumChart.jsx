import React from 'react';

/**
 * Animated CREX-style Manhattan runs-per-over bar chart with wicket indicators.
 */
export default function OverMomentumChart({ innings }) {
  const overs = innings?.oversBreakdown || [];
  if (overs.length === 0) return null;

  const maxRuns = Math.max(12, ...overs.map((o) => o.runs));

  return (
    <div className="card momentum-card">
      <div className="card-header" style={{ marginBottom: 8 }}>
        <div>
          <h2 className="card-title">Over Momentum</h2>
          <div className="card-sub">{innings.battingTeamName} · runs per over</div>
        </div>
        <span className="chip tabular">RR {Number(innings.runRate || 0).toFixed(2)}</span>
      </div>

      <div className="manhattan-chart" role="img" aria-label={`Runs per over chart for ${innings.battingTeamName}`}>
        {overs.map((ov) => {
          const pct = Math.max(10, Math.round((ov.runs / maxRuns) * 100));
          const isBig = ov.runs >= 11;
          return (
            <div key={ov.over} className="manhattan-col">
              <div className="manhattan-top">
                {ov.wickets > 0 && (
                  <div className="manhattan-wickets" title={`${ov.wickets} wicket${ov.wickets > 1 ? 's' : ''}`}>
                    {Array.from({ length: Math.min(3, ov.wickets) }).map((_, i) => (
                      <span key={i} className="w-dot" />
                    ))}
                  </div>
                )}
                <span className="manhattan-val tabular">{ov.runs}</span>
              </div>
              <div className="manhattan-track">
                <div
                  className={`manhattan-bar ${isBig ? 'bar-big' : ov.wickets > 0 ? 'bar-wicket' : ''}`}
                  style={{ height: `${pct}%` }}
                />
              </div>
              <span className="manhattan-label tabular">Ov {ov.over}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
