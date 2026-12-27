import React, { useState } from 'react';
import CountryMap from './CountryMap.jsx';
import PlayerAvatar from './PlayerAvatar.jsx';
import { getSquad } from '../data/squadsData.js';

function SquadList({ teamCode, teamName, category, scorecard }) {
  const squad = getSquad(teamCode);
  const playingXI = squad.filter((p) => p.playingXI);
  const bench = squad.filter((p) => !p.playingXI);

  // Pull live stats from scorecard if this team is playing
  const batStats = new Map();
  const bowlStats = new Map();
  for (const inn of scorecard?.innings || []) {
    if (inn.battingTeam === teamCode) {
      for (const b of inn.batters || []) batStats.set(b.name, b);
    }
    if (inn.bowlingTeam === teamCode) {
      for (const bw of inn.bowlers || []) bowlStats.set(bw.name, bw);
    }
  }

  const renderPlayer = (p, isBench = false) => {
    const bat = batStats.get(p.name);
    const bowl = bowlStats.get(p.name);
    const avatarRole = p.role === 'BOWL' ? 'bowler' : 'batter';

    return (
      <div key={`${teamCode}-${p.name}`} className={`squad-player-card ${isBench ? 'is-bench' : ''}`}>
        <PlayerAvatar
          name={p.name}
          team={teamCode}
          role={avatarRole}
          gender={category}
          size={36}
          out={Boolean(bat?.out)}
          active={!isBench && Boolean(bat && !bat.out)}
        />
        <div className="squad-player-info">
          <div className="squad-player-name-row">
            <span className="squad-player-name">{p.name}</span>
            {p.tag && (
              <span className={`squad-tag tag-${p.tag.toLowerCase()}`}>{p.tag}</span>
            )}
          </div>
          <div className="squad-player-meta">
            <span className={`squad-role role-${p.role.toLowerCase()}`}>{p.role}</span>
            {bat && (
              <span className="tabular squad-live-stat">
                {bat.runs}({bat.balls}){!bat.out ? '*' : ''}
              </span>
            )}
            {bowl && bowl.legalBalls > 0 && (
              <span className="tabular squad-live-stat bowl">
                {bowl.wickets}/{bowl.runs} ({bowl.overs})
              </span>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="squad-detail-block">
      <div className="squad-group-head">
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
          <CountryMap team={teamCode} size={24} active />
          <strong>{teamName} · Playing XI</strong>
        </span>
        <span className="chip ok tabular">{playingXI.length} XI</span>
      </div>
      <div className="squad-grid">
        {playingXI.map((p) => renderPlayer(p, false))}
      </div>

      {bench.length > 0 && (
        <>
          <div className="squad-group-head" style={{ marginTop: 14 }}>
            <strong>Bench / Reserves</strong>
            <span className="chip tabular">{bench.length} Reserve{bench.length === 1 ? '' : 's'}</span>
          </div>
          <div className="squad-grid">
            {bench.map((p) => renderPlayer(p, true))}
          </div>
        </>
      )}
    </div>
  );
}

/**
 * Reusable full-squad viewer for the Live Match Centre "Squads" tab.
 */
export default function SquadsPanel({ scorecard, matchInfo }) {
  const teamA = scorecard?.teamA || matchInfo?.teamA || 'IND';
  const teamAName = scorecard?.teamAName || matchInfo?.teamAName || 'India';
  const teamB = scorecard?.teamB || matchInfo?.teamB || 'AUS';
  const teamBName = scorecard?.teamBName || matchInfo?.teamBName || 'Australia';
  const category = scorecard?.category || matchInfo?.category || 'men';
  const [selectedTeam, setSelectedTeam] = useState('BOTH'); // teamA | teamB | BOTH

  const countA = getSquad(teamA).length;
  const countB = getSquad(teamB).length;

  return (
    <div className="card">
      <div className="card-header" style={{ flexWrap: 'wrap' }}>
        <div>
          <h2 className="card-title">Full Match Squads</h2>
          <div className="card-sub">Playing XI plus Bench &amp; Reserve players for both teams</div>
        </div>
        <div className="squad-team-toggle" role="tablist" aria-label="Filter squad by team">
          <button
            type="button"
            role="tab"
            aria-selected={selectedTeam === 'BOTH'}
            className={`news-chip ${selectedTeam === 'BOTH' ? 'active' : ''}`}
            onClick={() => setSelectedTeam('BOTH')}
          >
            Both ({countA + countB})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={selectedTeam === teamA}
            className={`news-chip ${selectedTeam === teamA ? 'active' : ''}`}
            onClick={() => setSelectedTeam(teamA)}
          >
            {teamA} ({countA})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={selectedTeam === teamB}
            className={`news-chip ${selectedTeam === teamB ? 'active' : ''}`}
            onClick={() => setSelectedTeam(teamB)}
          >
            {teamB} ({countB})
          </button>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
        {(selectedTeam === 'BOTH' || selectedTeam === teamA) && (
          <SquadList teamCode={teamA} teamName={teamAName} category={category} scorecard={scorecard} />
        )}
        {(selectedTeam === 'BOTH' || selectedTeam === teamB) && (
          <SquadList teamCode={teamB} teamName={teamBName} category={category} scorecard={scorecard} />
        )}
      </div>
    </div>
  );
}

export { SquadList };
