import React, { useEffect } from 'react';
import PlayerAvatar from './PlayerAvatar.jsx';
import CountryMap from './CountryMap.jsx';
import { getSquad } from '../data/squadsData.js';

function hashStr(str = '') {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0;
  return h;
}

/**
 * Computes a clean format-aware player profile snapshot + merges live match figures
 * from active SQLite matches when the player is currently in action.
 */
function buildPlayerStats({ player, formatId, isBowler, category, matches = [] }) {
  const h = hashStr(`${player.name}-${formatId}`);
  const squad = getSquad(player.team);
  const squadEntry = squad.find((p) => p.name === player.name);
  const roleLabel = squadEntry?.role || (isBowler ? 'BOWL' : 'BAT');

  // Check if player has live stats in any active Krikbuzz match
  let liveBat = null;
  let liveBowl = null;
  let liveMatchTitle = null;
  for (const m of matches) {
    for (const inn of m.scorecard?.innings || []) {
      const b = (inn.batters || []).find((x) => x.name === player.name);
      if (b && (!liveBat || b.runs > liveBat.runs)) {
        liveBat = b;
        liveMatchTitle = m.title;
      }
      const bw = (inn.bowlers || []).find((x) => x.name === player.name);
      if (bw && bw.legalBalls > 0 && (!liveBowl || bw.wickets > liveBowl.wickets)) {
        liveBowl = bw;
        liveMatchTitle = m.title;
      }
    }
  }

  // Format-specific illustrative profile metrics (clearly labeled in UI)
  const isTest = formatId === 'WTC';
  const isOdi = formatId === 'ODI';
  const isLeague = formatId === 'BBL' || formatId === 'SA20' || formatId === 'IPL';

  if (isBowler) {
    const matchesCount = isLeague ? 8 + (h % 5) : isTest ? 24 + (h % 45) : isOdi ? 42 + (h % 65) : 36 + (h % 55);
    const wickets = isLeague ? Number(player.rating) || 12 + (h % 8) : Math.round(matchesCount * (isTest ? 3.2 : isOdi ? 1.45 : 1.25));
    const avg = isTest ? (20.5 + (h % 75) / 10).toFixed(1) : isOdi ? (24.0 + (h % 80) / 10).toFixed(1) : (19.5 + (h % 70) / 10).toFixed(1);
    const econ = isTest ? (2.8 + (h % 12) / 10).toFixed(2) : isOdi ? (4.8 + (h % 13) / 10).toFixed(2) : (6.8 + (h % 18) / 10).toFixed(2);
    const bestW = isTest ? 5 + (h % 3) : 3 + (h % 3);
    const bestR = isTest ? 28 + (h % 40) : 14 + (h % 22);
    const sr = isTest ? (42 + (h % 18)).toFixed(1) : isOdi ? (28 + (h % 12)).toFixed(1) : (15 + (h % 8)).toFixed(1);

    return {
      roleLabel,
      liveBat,
      liveBowl,
      liveMatchTitle,
      stats: [
        { label: 'Matches', value: matchesCount },
        { label: 'Wickets', value: wickets, accent: 'wicket' },
        { label: 'Economy', value: econ },
        { label: 'Average', value: avg },
        { label: 'Strike Rate', value: sr },
        { label: 'Best Bowling', value: `${bestW}/${bestR}`, accent: 'gold' },
      ],
    };
  }

  const matchesCount = isLeague ? 8 + (h % 4) : isTest ? 28 + (h % 58) : isOdi ? 45 + (h % 110) : 38 + (h % 72);
  const runs = isLeague
    ? Number(player.rating) || 290 + (h % 140)
    : Math.round(matchesCount * (isTest ? 64 : isOdi ? 41 : 31));
  const avg = isTest ? (42 + (h % 140) / 10).toFixed(1) : isOdi ? (38 + (h % 160) / 10).toFixed(1) : (31 + (h % 150) / 10).toFixed(1);
  const sr = isTest ? (54 + (h % 24)).toFixed(1) : isOdi ? (88 + (h % 28)).toFixed(1) : (134 + (h % 34)).toFixed(1);
  const hs = isTest ? 132 + (h % 95) : isOdi ? 112 + (h % 78) : 78 + (h % 44);
  const fifties = Math.max(1, Math.round(runs / (isTest ? 210 : isOdi ? 140 : 120)));
  const hundreds = isTest ? Math.max(2, Math.round(runs / 480)) : isOdi ? Math.max(1, Math.round(runs / 420)) : Math.max(0, Math.floor(fifties / 5));

  return {
    roleLabel,
    liveBat,
    liveBowl,
    liveMatchTitle,
    stats: [
      { label: 'Matches', value: matchesCount },
      { label: 'Runs', value: runs.toLocaleString(), accent: 'live' },
      { label: 'Average', value: avg },
      { label: 'Strike Rate', value: sr },
      { label: 'Highest', value: `${hs}${h % 2 === 0 ? '*' : ''}`, accent: 'gold' },
      { label: isLeague ? '50s / 100s' : '50s / 100s', value: `${fifties} / ${hundreds}` },
    ],
  };
}

export default function PlayerStatsModal({
  player,
  formatId,
  formatLabel,
  subTab, // 'batters' | 'bowlers'
  category,
  matches,
  onClose,
}) {
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  if (!player) return null;

  const isBowler = subTab === 'bowlers';
  const info = buildPlayerStats({ player, formatId, isBowler, category, matches });

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="player-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-card player-stats-modal">
        <button
          type="button"
          className="toast-close player-modal-close"
          onClick={onClose}
          aria-label="Close player stats"
        >
          ×
        </button>

        {/* Hero Header with large animated photo */}
        <div className={`player-modal-hero ${category === 'women' ? 'is-women' : ''}`}>
          <div className="player-modal-avatar-wrap">
            <PlayerAvatar
              name={player.name}
              team={player.team}
              role={isBowler ? 'bowler' : 'batter'}
              gender={category}
              size={88}
              active
              celebrate
            />
            <span className={`rank-badge player-modal-rank ${player.rank <= 3 ? `medal-${player.rank}` : ''}`}>
              #{player.rank}
            </span>
          </div>

          <div className="player-modal-identity">
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <span className={`category-pill ${category === 'women' ? 'cat-women' : 'cat-men'}`}>
                {category === 'women' ? "WOMEN'S" : "MEN'S"}
              </span>
              <span className="format-tag">{formatLabel || formatId}</span>
              <span className={`squad-role role-${info.roleLabel.toLowerCase()}`}>{info.roleLabel}</span>
            </div>

            <h2 id="player-modal-title" className="player-modal-name">{player.name}</h2>

            <div className="player-modal-team-row">
              <CountryMap team={player.team} size={24} active />
              <span>{player.team}</span>
              <span className="player-modal-rating tabular">
                {formatId === 'BBL' || formatId === 'SA20' || formatId === 'IPL'
                  ? `${player.rating} ${isBowler ? 'wkts' : 'runs'}`
                  : `Rating ${player.rating}`}
              </span>
              {player.delta > 0 && <span className="rank-delta up tabular">▲ +{player.delta}</span>}
              {player.delta < 0 && <span className="rank-delta down tabular">▼ {player.delta}</span>}
            </div>
          </div>
        </div>

        {/* Live Match Stats (shown only if active in current SQLite match!) */}
        {(info.liveBat || info.liveBowl) && (
          <div className="player-live-strip">
            <span className="crex-live-tag"><span className="crex-live-dot" />Live Now</span>
            <div className="player-live-details tabular">
              {info.liveBat && (
                <span>
                  Batting: <strong>{info.liveBat.runs} ({info.liveBat.balls})</strong> · {info.liveBat.fours}×4, {info.liveBat.sixes}×6 · SR {info.liveBat.strikeRate}
                </span>
              )}
              {info.liveBowl && (
                <span>
                  Bowling: <strong>{info.liveBowl.wickets}/{info.liveBowl.runs}</strong> ({info.liveBowl.overs} ov · Econ {info.liveBowl.economy})
                </span>
              )}
            </div>
          </div>
        )}

        {/* Format Career / Season Stats Grid */}
        <div className="player-stats-grid">
          {info.stats.map((s) => (
            <div key={s.label} className="player-stat-box">
              <div className="stat-label">{s.label}</div>
              <div className={`player-stat-value tabular ${s.accent ? `accent-${s.accent}` : ''}`}>
                {s.value}
              </div>
            </div>
          ))}
        </div>

        <div className="player-modal-note">
          Illustrative {formatLabel || formatId} snapshot profile{info.liveBat || info.liveBowl ? ` · Live strip from ${info.liveMatchTitle}` : ''}.
        </div>
      </div>
    </div>
  );
}
