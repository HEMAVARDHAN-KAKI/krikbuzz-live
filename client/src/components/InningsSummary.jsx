import React from 'react';
import PlayerAvatar from './PlayerAvatar.jsx';
import CountryMap from './CountryMap.jsx';

export default function InningsSummary({ summaries, scorecard }) {
  const inn1 = scorecard?.innings?.[0];
  const inn2 = scorecard?.innings?.[1];
  const category = scorecard?.category || 'men';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">AI Innings Summaries</h2>
            <div className="card-sub">Generated automatically with 3 verified highlights when each innings ends</div>
          </div>
          <span className="chip">{summaries.length} ready</span>
        </div>

        {summaries.length === 0 ? (
          <div className="empty-state">
            No completed innings yet in this cycle. Once 1st innings wraps up ({scorecard?.oversLimit || 5} overs), the AI summary with 3 highlights appears right here.
          </div>
        ) : (
          summaries.map((s) => (
            <article key={s.id || `${s.cycle}-${s.innings}`} className="summary-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <strong>Innings {s.innings} Summary</strong>
                <span className="ai-tag">{s.provider}</span>
              </div>
              <p style={{ margin: '6px 0 0', fontSize: 13.5 }}>{s.summary}</p>
              <ul>
                {(s.highlights || []).map((h, i) => (
                  <li key={i}>{h}</li>
                ))}
              </ul>
            </article>
          ))
        )}
      </div>

      {/* Full Batting & Bowling Tables */}
      {[inn1, inn2].filter(Boolean).map((inn) => (
        <div key={inn.innings} className="card">
          <div className="card-header">
            <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
              <CountryMap team={inn.battingTeam} size={30} active />
              <span>{inn.battingTeamName} Innings {inn.innings}</span>
            </h3>
            <span className="chip tabular">
              {inn.runs}/{inn.wickets} ({inn.overs} ov · RR {inn.runRate})
            </span>
          </div>

          {inn.batters.length === 0 ? (
            <div className="empty-state" style={{ padding: 14 }}>Yet to bat</div>
          ) : (
            <>
              <table className="mini-table" aria-label={`${inn.battingTeamName} batting scorecard`}>
                <thead>
                  <tr>
                    <th>Batter</th>
                    <th className="num">R</th>
                    <th className="num">B</th>
                    <th className="num">4s</th>
                    <th className="num">6s</th>
                    <th className="num">SR</th>
                  </tr>
                </thead>
                <tbody>
                  {inn.batters.map((b, idx) => (
                    <tr key={b.name}>
                      <td>
                        <div className="player-cell">
                          <PlayerAvatar
                            name={b.name}
                            team={inn.battingTeam}
                            role="batter"
                            gender={category}
                            size={34}
                            out={b.out}
                            active={!b.out && idx === 0}
                          />
                          <div>
                            <span className="player-name">{b.name}</span>
                            {!b.out && <span className="player-notout">*</span>}
                            {b.out && <div className="player-out">{b.dismissal}</div>}
                          </div>
                        </div>
                      </td>
                      <td className="num tabular" style={{ fontWeight: 800 }}>{b.runs}</td>
                      <td className="num tabular">{b.balls}</td>
                      <td className="num tabular">{b.fours}</td>
                      <td className="num tabular">{b.sixes}</td>
                      <td className="num tabular">{b.strikeRate}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="card-sub" style={{ margin: '10px 0 6px', fontWeight: 700 }}>
                Extras: {inn.extras.total} (wd {inn.extras.wides}, nb {inn.extras.noBalls}, b {inn.extras.byes}, lb {inn.extras.legByes})
              </div>

              {inn.bowlers.length > 0 && (
                <table className="mini-table" style={{ marginTop: 8 }} aria-label={`${inn.bowlingTeamName} bowling scorecard`}>
                  <thead>
                    <tr>
                      <th>Bowler</th>
                      <th className="num">O</th>
                      <th className="num">R</th>
                      <th className="num">W</th>
                      <th className="num">Econ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {inn.bowlers.map((bw, idx) => (
                      <tr key={bw.name}>
                        <td>
                          <div className="player-cell">
                            <PlayerAvatar
                              name={bw.name}
                              team={inn.bowlingTeam}
                              role="bowler"
                              gender={category}
                              size={34}
                              active={idx === 0 && bw.wickets > 0}
                            />
                            <span className="player-name">{bw.name}</span>
                          </div>
                        </td>
                        <td className="num tabular">{bw.overs}</td>
                        <td className="num tabular">{bw.runs}</td>
                        <td className="num tabular" style={{ fontWeight: 800, color: bw.wickets > 0 ? '#fca5a5' : undefined }}>
                          {bw.wickets}
                        </td>
                        <td className="num tabular">{bw.economy}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </>
          )}
        </div>
      ))}
    </div>
  );
}
