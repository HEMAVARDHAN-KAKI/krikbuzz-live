import React, { useMemo, useState } from 'react';
import CountryMap from './CountryMap.jsx';
import PlayerAvatar from './PlayerAvatar.jsx';
import { FORMAT_TABS, RANKING_YEARS, getRankingsForYear } from '../data/rankingsData.js';
import { getSquad } from '../data/squadsData.js';
import { SquadList } from './SquadsPanel.jsx';
import PlayerStatsModal from './PlayerStatsModal.jsx';

const NEWS_FILTERS = ['Top Headlines', 'Latest', 'Player\'s Life', 'Analysis'];

export function buildMatchNews(matches = []) {
  const articles = [];
  for (const m of matches) {
    const sc = m.scorecard;
    const inn = sc?.innings?.[Math.max(0, (sc?.currentInnings || 1) - 1)];
    const topBat = inn?.batters?.[0];
    const topBowl = inn?.bowlers?.[0];
    const tag = m.category === 'women' ? "Women's" : "Men's";

    if (topBat && topBat.runs > 0) {
      articles.push({
        id: `bat-${m.id}`,
        category: 'Top Headlines',
        tag: `${tag} · Live Report`,
        team: m.teamA,
        opponent: m.teamB,
        matchId: m.id,
        title: `${topBat.name} powers ${sc.battingTeam} with ${topBat.runs} off ${topBat.balls} in ${m.teamA} vs ${m.teamB}`,
        summary: `Live from ${m.venue}: ${sc.battingTeamName} stand at ${sc.runs}/${sc.wickets} (${sc.overs} ov, RR ${sc.runRate}) with ${topBat.fours} fours and ${topBat.sixes} sixes from ${topBat.name}.`,
        meta: `seq #${sc.lastSeq} · Live`,
      });
    }
    if (topBowl && topBowl.wickets > 0) {
      articles.push({
        id: `bowl-${m.id}`,
        category: 'Analysis',
        tag: `${tag} · Bowling Edge`,
        team: m.teamB,
        opponent: m.teamA,
        matchId: m.id,
        title: `${topBowl.name} strikes (${topBowl.wickets}/${topBowl.runs}) to shift momentum in ${m.format}`,
        summary: `Economy ${topBowl.economy} across ${topBowl.overs} overs at ${m.venue}, keeping batters honest during key overs.`,
        meta: `Data-grounded · Live`,
      });
    }
    articles.push({
      id: `prev-${m.id}`,
      category: m.category === 'women' ? "Player's Life" : 'Latest',
      tag: `${tag} · ${m.format}`,
      team: m.teamA,
      opponent: m.teamB,
      matchId: m.id,
      title: `${m.title}: Tactical spotlight from ${m.venue}`,
      summary: `${m.teamAName} and ${m.teamBName} go head-to-head in this ${m.oversLimit}-over showdown. Follow every ball with live predictions and AI Q&A.`,
      meta: m.isDemo ? 'Live Now' : 'Fixture Preview',
    });
  }
  return articles;
}

export const UPCOMING_FIXTURES = [
  {
    id: 'up-10',
    category: 'men',
    league: 'IPL',
    format: 'IPL · Match 1',
    venue: 'Eden Gardens, Kolkata',
    teamA: 'KKR',
    teamAName: 'KKR',
    teamB: 'RCB',
    teamBName: 'RCB',
    offsetSeconds: 3 * 3600 + 30 * 60,
  },
  {
    id: 'up-11',
    category: 'men',
    league: 'IPL',
    format: 'IPL · Match 2',
    venue: 'M. A. Chidambaram Stadium, Chennai',
    teamA: 'CSK',
    teamAName: 'CSK',
    teamB: 'MI',
    teamBName: 'MI',
    offsetSeconds: 7 * 3600 + 20 * 60,
  },
  {
    id: 'up-12',
    category: 'women',
    league: 'IPL',
    format: 'WPL · Match 1',
    venue: 'M. Chinnaswamy Stadium, Bengaluru',
    teamA: 'RCB-W',
    teamAName: 'RCB-W',
    teamB: 'MI-W',
    teamBName: 'MI-W',
    offsetSeconds: 2 * 3600 + 45 * 60,
  },
  {
    id: 'up-1',
    category: 'men',
    league: 'T20',
    format: '2nd T20I',
    venue: 'Sydney Cricket Ground, Sydney',
    teamA: 'AUS',
    teamAName: 'Australia',
    teamB: 'NZ',
    teamBName: 'New Zealand',
    offsetSeconds: 2 * 3600 + 25 * 60,
  },
  {
    id: 'up-2',
    category: 'men',
    league: 'WTC',
    format: '3rd Test, Day 1 (WTC)',
    venue: 'SuperSport Park, Centurion',
    teamA: 'SA',
    teamAName: 'South Africa',
    teamB: 'ENG',
    teamBName: 'England',
    offsetSeconds: 5 * 3600 + 40 * 60,
  },
  {
    id: 'up-4',
    category: 'men',
    league: 'ODI',
    format: '1st ODI',
    venue: 'Eden Gardens, Kolkata',
    teamA: 'IND',
    teamAName: 'India',
    teamB: 'ENG',
    teamBName: 'England',
    offsetSeconds: 4 * 3600 + 10 * 60,
  },
  {
    id: 'up-5',
    category: 'men',
    league: 'BBL',
    format: 'BBL · 14th T20',
    venue: 'Optus Stadium, Perth',
    teamA: 'SCO',
    teamAName: 'Perth Scorchers',
    teamB: 'SYS',
    teamBName: 'Sydney Sixers',
    offsetSeconds: 1 * 3600 + 50 * 60,
  },
  {
    id: 'up-6',
    category: 'men',
    league: 'SA20',
    format: 'SA20 · Match 9',
    venue: 'Newlands, Cape Town',
    teamA: 'MICT',
    teamAName: 'MI Cape Town',
    teamB: 'SEC',
    teamBName: 'Sunrisers EC',
    offsetSeconds: 6 * 3600 + 15 * 60,
  },
  {
    id: 'up-3',
    category: 'women',
    league: 'T20',
    format: "Women's T20I",
    venue: 'North Sydney Oval, Sydney',
    teamA: 'AUS-W',
    teamAName: 'Australia Women',
    teamB: 'ENG-W',
    teamBName: 'England Women',
    offsetSeconds: 3 * 3600 + 15 * 60,
  },
  {
    id: 'up-7',
    category: 'women',
    league: 'ODI',
    format: "Women's ODI",
    venue: 'Wankhede Stadium, Mumbai',
    teamA: 'IND-W',
    teamAName: 'India Women',
    teamB: 'SA-W',
    teamBName: 'South Africa Women',
    offsetSeconds: 4 * 3600 + 45 * 60,
  },
  {
    id: 'up-8',
    category: 'women',
    league: 'BBL',
    format: 'WBBL · Match 12',
    venue: 'Gabba, Brisbane',
    teamA: 'BRH',
    teamAName: 'Brisbane Heat W',
    teamB: 'SYS',
    teamBName: 'Sydney Sixers W',
    offsetSeconds: 2 * 3600 + 5 * 60,
  },
  {
    id: 'up-9',
    category: 'women',
    league: 'SA20',
    format: 'WPL / T20 League',
    venue: 'SuperSport Park, Centurion',
    teamA: 'PC',
    teamAName: 'Pretoria W',
    teamB: 'SEC',
    teamBName: 'Eastern Cape W',
    offsetSeconds: 7 * 3600 + 10 * 60,
  },
];

export function formatCountdown(totalSeconds) {
  const s = Math.max(0, totalSeconds);
  const h = String(Math.floor(s / 3600)).padStart(2, '0');
  const m = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
  return `${h}h : ${m}m`;
}

export function FeaturedNewsSection({ matches, onOpenMatch, onViewAll, showAll = false }) {
  const [filter, setFilter] = useState('Top Headlines');
  const all = useMemo(() => buildMatchNews(matches), [matches]);
  const visible = useMemo(() => {
    const filtered = showAll && filter === 'Top Headlines'
      ? all
      : all.filter((a) => a.category === filter);
    const list = filtered.length > 0 ? filtered : all;
    return showAll ? list : list.slice(0, 3);
  }, [all, filter, showAll]);

  return (
    <section className="portal-section" aria-label="Featured Cricket News">
      <div className="portal-section-head">
        <h2 className="portal-heading">Featured News</h2>
        {!showAll && onViewAll && (
          <button type="button" className="crex-link-btn" onClick={onViewAll}>
            All News ›
          </button>
        )}
      </div>

      <div className="news-chips" role="tablist" aria-label="News categories">
        {NEWS_FILTERS.map((f) => (
          <button
            key={f}
            type="button"
            role="tab"
            aria-selected={filter === f}
            className={`news-chip ${filter === f ? 'active' : ''}`}
            onClick={() => setFilter(f)}
          >
            {f}
          </button>
        ))}
      </div>

      <div className="news-grid">
        {visible.map((item) => (
          <article key={item.id} className="news-card" onClick={() => onOpenMatch?.(item.matchId)}>
            <div className="news-card-banner">
              <div className="news-banner-flags">
                <CountryMap team={item.team} size={32} active />
                <span className="vs-pill">VS</span>
                <CountryMap team={item.opponent} size={32} active />
              </div>
              <span className="chip">{item.tag}</span>
            </div>
            <h3 className="news-title">{item.title}</h3>
            <p className="news-summary">{item.summary}</p>
            <div className="news-meta">{item.meta} · Tap to open match centre</div>
          </article>
        ))}
      </div>
    </section>
  );
}

export function SeriesView({ matches, category, onOpenMatch }) {
  const list = matches.filter((m) => (m.category || 'men') === category);
  return (
    <section className="portal-section">
      <div className="portal-section-head">
        <div>
          <h2 className="portal-heading">{category === 'women' ? "Women's" : "Men's"} Series</h2>
          <div className="card-sub">Live bilateral &amp; league series tracked in Krikbuzz Live</div>
        </div>
      </div>
      <div className="portal-grid">
        {list.map((m) => (
          <div key={m.id} className="card portal-item-card">
            <div className="card-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <CountryMap team={m.teamA} size={28} live={m.isDemo} active />
                <CountryMap team={m.teamB} size={28} live={m.isDemo} active />
                <div>
                  <div style={{ fontWeight: 800, fontSize: 15 }}>{m.title}</div>
                  <div className="card-sub">{m.venue}</div>
                </div>
              </div>
              {m.isDemo ? <span className="crex-live-tag"><span className="crex-live-dot" />Live</span> : <span className="chip">Ready</span>}
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
              <div className="card-sub tabular">
                {m.format} · {m.oversLimit} overs · seq #{m.lastSeq}
              </div>
              <button type="button" className="btn btn-sm btn-primary" onClick={() => onOpenMatch(m.id)}>
                Open Match
              </button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

export function TeamsView({ matches, category, onOpenMatch }) {
  const list = matches.filter((m) => (m.category || 'men') === category);
  const teamMap = new Map();
  for (const m of list) {
    const sc = m.scorecard;
    const addTeam = (code, name, inn) => {
      if (!teamMap.has(code)) {
        teamMap.set(code, {
          code,
          name,
          matchId: m.id,
          scorecard: sc,
          category: m.category || 'men',
          players: inn?.batters || [],
          runs: inn?.runs || 0,
          wickets: inn?.wickets || 0,
          overs: inn?.overs || '0.0',
        });
      }
    };
    addTeam(m.teamA, m.teamAName, sc?.innings?.[0]);
    addTeam(m.teamB, m.teamBName, sc?.innings?.[1]);
  }

  // Also showcase global teams in circular flag gallery
  const globalExtra = category === 'men'
    ? [
        { code: 'ENG', name: 'England', extra: true },
        { code: 'SA', name: 'South Africa', extra: true },
        { code: 'NZ', name: 'New Zealand', extra: true },
      ]
    : [
        { code: 'ENG-W', name: 'England Women', extra: true },
        { code: 'SA-W', name: 'South Africa Women', extra: true },
        { code: 'NZ-W', name: 'New Zealand Women', extra: true },
      ];

  const teams = [...teamMap.values(), ...globalExtra];
  const [expandedCode, setExpandedCode] = useState(() => teams[0]?.code || null);

  return (
    <section className="portal-section">
      <div className="portal-section-head">
        <div>
          <h2 className="portal-heading">{category === 'women' ? "Women's" : "Men's"} Teams &amp; Full Squads</h2>
          <div className="card-sub">Tap any team to inspect the complete Playing XI and Bench/Reserve squad</div>
        </div>
      </div>

      <div className="portal-grid">
        {teams.map((t) => {
          const fullSquad = getSquad(t.code);
          const xiCount = fullSquad.filter((p) => p.playingXI).length;
          const benchCount = fullSquad.filter((p) => !p.playingXI).length;
          const isOpen = expandedCode === t.code;

          return (
            <div key={t.code} className={`card portal-item-card team-dir-card ${isOpen ? 'is-open' : ''}`}>
              <div className="card-header">
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <CountryMap team={t.code} size={36} active={!t.extra || isOpen} live={!t.extra} />
                  <div>
                    <div style={{ fontWeight: 800, fontSize: 15 }}>{t.name}</div>
                    <div className="card-sub">
                      {t.code} · {xiCount} XI + {benchCount} Bench
                      {!t.extra ? ` · ${t.runs}/${t.wickets} (${t.overs})` : ''}
                    </div>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  {t.matchId && (
                    <button type="button" className="btn btn-sm" onClick={() => onOpenMatch(t.matchId)}>
                      Live
                    </button>
                  )}
                  <button
                    type="button"
                    className={`btn btn-sm ${isOpen ? 'btn-primary' : ''}`}
                    onClick={() => setExpandedCode(isOpen ? null : t.code)}
                    aria-expanded={isOpen}
                  >
                    {isOpen ? 'Hide Squad' : `Squad (${fullSquad.length})`}
                  </button>
                </div>
              </div>

              {!isOpen && fullSquad.length > 0 && (
                <div className="team-squad-strip">
                  {fullSquad.slice(0, 4).map((p) => (
                    <div key={p.name} className="squad-pill">
                      <PlayerAvatar name={p.name} team={t.code} role={p.role === 'BOWL' ? 'bowler' : 'batter'} gender={category} size={24} />
                      <span>{p.name}</span>
                    </div>
                  ))}
                  {fullSquad.length > 4 && <span className="chip">+{fullSquad.length - 4} more</span>}
                </div>
              )}

              {isOpen && (
                <SquadList
                  teamCode={t.code}
                  teamName={t.name}
                  category={category}
                  scorecard={t.scorecard}
                />
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

export function FixturesView({ matches, category, tickSeconds, onOpenMatch }) {
  const [formatFilter, setFormatFilter] = useState('ALL');
  const live = matches.filter((m) => (m.category || 'men') === category && (formatFilter === 'ALL' || formatFilter === 'T20'));
  const upcoming = UPCOMING_FIXTURES.filter(
    (u) => u.category === category && (formatFilter === 'ALL' || u.league === formatFilter)
  );

  return (
    <section className="portal-section">
      <div className="portal-section-head">
        <div>
          <h2 className="portal-heading">Cricket Schedule · {category === 'women' ? "Women's" : "Men's"}</h2>
          <div className="card-sub">Filter by T20, ODI, WTC, BBL, and SA20</div>
        </div>
      </div>

      <div className="format-pills" role="tablist" aria-label="Filter schedule by format">
        <button
          type="button"
          role="tab"
          aria-selected={formatFilter === 'ALL'}
          className={`format-pill ${formatFilter === 'ALL' ? 'active' : ''}`}
          onClick={() => setFormatFilter('ALL')}
        >
          All Formats
        </button>
        {FORMAT_TABS.map((f) => (
          <button
            key={f.id}
            type="button"
            role="tab"
            aria-selected={formatFilter === f.id}
            className={`format-pill ${formatFilter === f.id ? 'active' : ''}`}
            onClick={() => setFormatFilter(f.id)}
          >
            {category === 'women' && f.id === 'BBL' ? 'WBBL' : category === 'women' && f.id === 'IPL' ? 'WPL' : f.label}
          </button>
        ))}
      </div>

      {live.length > 0 && (
        <>
          <h3 className="portal-subhead">Live &amp; Active</h3>
          <div className="portal-grid" style={{ marginBottom: 18 }}>
            {live.map((m) => (
              <div key={m.id} className="card portal-item-card">
                <div className="card-header">
                  <span className="card-sub">{m.format}, {m.venue}</span>
                  {m.isDemo ? <span className="crex-live-tag"><span className="crex-live-dot" />Live</span> : <span className="chip">Ready</span>}
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <div className="crex-team-row">
                      <CountryMap team={m.teamA} size={24} live={m.isDemo} active />
                      <span className="crex-team-code">{m.teamA}</span>
                      <span className="card-sub tabular">{m.scorecard?.innings?.[0]?.runs || 0}-{m.scorecard?.innings?.[0]?.wickets || 0} ({m.scorecard?.innings?.[0]?.overs || '0.0'})</span>
                    </div>
                    <div className="crex-team-row">
                      <CountryMap team={m.teamB} size={24} live={m.isDemo} />
                      <span className="crex-team-code">{m.teamB}</span>
                      <span className="card-sub tabular">
                        {(m.scorecard?.innings?.[1]?.legalBalls || 0) > 0
                          ? `${m.scorecard.innings[1].runs}-${m.scorecard.innings[1].wickets} (${m.scorecard.innings[1].overs})`
                          : 'Yet to bat'}
                      </span>
                    </div>
                  </div>
                  <button type="button" className="btn btn-sm btn-primary" onClick={() => onOpenMatch(m.id)}>
                    Watch Live
                  </button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      <h3 className="portal-subhead">Upcoming Countdowns</h3>
      {upcoming.length === 0 ? (
        <div className="card empty-state">No upcoming fixtures for this format right now.</div>
      ) : (
        <div className="portal-grid">
          {upcoming.map((u) => (
            <div key={u.id} className="card portal-item-card">
              <div className="card-header">
                <span className="card-sub">
                  <span className="ai-tag" style={{ marginLeft: 0, marginRight: 6 }}>{u.league}</span>
                  {u.format}, {u.venue}
                </span>
                <span className="chip warn tabular">Starting In {formatCountdown(u.offsetSeconds - tickSeconds)}</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div className="crex-team-row">
                  <CountryMap team={u.teamA} size={26} />
                  <span style={{ fontWeight: 700 }}>{u.teamAName}</span>
                </div>
                <div className="crex-team-row">
                  <CountryMap team={u.teamB} size={26} />
                  <span style={{ fontWeight: 700 }}>{u.teamBName}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export function StatsCornerView({ matches, category }) {
  const { batters, bowlers } = useMemo(() => {
    const batMap = new Map();
    const bowlMap = new Map();

    for (const m of matches) {
      if ((m.category || 'men') !== category) continue;
      for (const inn of m.scorecard?.innings || []) {
        for (const b of inn.batters || []) {
          const prev = batMap.get(b.name) || { name: b.name, team: inn.battingTeam, runs: 0, balls: 0, fours: 0, sixes: 0 };
          prev.runs += b.runs;
          prev.balls += b.balls;
          prev.fours += b.fours;
          prev.sixes += b.sixes;
          batMap.set(b.name, prev);
        }
        for (const bw of inn.bowlers || []) {
          const prev = bowlMap.get(bw.name) || { name: bw.name, team: inn.bowlingTeam, wickets: 0, runs: 0, legalBalls: 0 };
          prev.wickets += bw.wickets;
          prev.runs += bw.runs;
          prev.legalBalls += bw.legalBalls;
          bowlMap.set(bw.name, prev);
        }
      }
    }

    const battersArr = [...batMap.values()]
      .map((b) => ({ ...b, sr: b.balls > 0 ? ((b.runs * 100) / b.balls).toFixed(1) : '0.0' }))
      .sort((a, b) => b.runs - a.runs)
      .slice(0, 6);

    const bowlersArr = [...bowlMap.values()]
      .map((bw) => ({ ...bw, econ: bw.legalBalls > 0 ? ((bw.runs * 6) / bw.legalBalls).toFixed(2) : '0.00' }))
      .sort((a, b) => b.wickets - a.wickets || Number(a.econ) - Number(b.econ))
      .slice(0, 6);

    return { batters: battersArr, bowlers: bowlersArr };
  }, [matches, category]);

  return (
    <section className="portal-section">
      <div className="portal-section-head">
        <div>
          <h2 className="portal-heading">Stats Corner · {category === 'women' ? "Women's" : "Men's"}</h2>
          <div className="card-sub">Live series aggregates computed strictly from stored match balls</div>
        </div>
      </div>

      <div className="portal-grid">
        <div className="card">
          <div className="card-header"><h3 className="card-title">Top Run Scorers</h3></div>
          {batters.length === 0 ? (
            <div className="empty-state">No runs recorded yet.</div>
          ) : (
            <table className="mini-table">
              <thead>
                <tr><th>Player</th><th className="num">R</th><th className="num">4s/6s</th><th className="num">SR</th></tr>
              </thead>
              <tbody>
                {batters.map((b, i) => (
                  <tr key={b.name}>
                    <td>
                      <div className="player-cell">
                        <PlayerAvatar name={b.name} team={b.team} role="batter" gender={category} size={30} active={i === 0} />
                        <div>
                          <div className="player-name">{b.name}</div>
                          <div className="card-sub">{b.team}</div>
                        </div>
                      </div>
                    </td>
                    <td className="num tabular" style={{ fontWeight: 800 }}>{b.runs}</td>
                    <td className="num tabular">{b.fours}/{b.sixes}</td>
                    <td className="num tabular">{b.sr}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="card">
          <div className="card-header"><h3 className="card-title">Leading Wicket-Takers</h3></div>
          {bowlers.length === 0 ? (
            <div className="empty-state">No wickets recorded yet.</div>
          ) : (
            <table className="mini-table">
              <thead>
                <tr><th>Bowler</th><th className="num">W</th><th className="num">R</th><th className="num">Econ</th></tr>
              </thead>
              <tbody>
                {bowlers.map((bw, i) => (
                  <tr key={bw.name}>
                    <td>
                      <div className="player-cell">
                        <PlayerAvatar name={bw.name} team={bw.team} role="bowler" gender={category} size={30} active={i === 0 && bw.wickets > 0} />
                        <div>
                          <div className="player-name">{bw.name}</div>
                          <div className="card-sub">{bw.team}</div>
                        </div>
                      </div>
                    </td>
                    <td className="num tabular" style={{ fontWeight: 800, color: '#fca5a5' }}>{bw.wickets}</td>
                    <td className="num tabular">{bw.runs}</td>
                    <td className="num tabular">{bw.econ}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </section>
  );
}

function RankDelta({ delta = 0 }) {
  if (delta > 0) return <span className="rank-delta up tabular">▲ +{delta}</span>;
  if (delta < 0) return <span className="rank-delta down tabular">▼ {delta}</span>;
  return <span className="rank-delta flat">—</span>;
}

export function RankingsView({ matches, category }) {
  const [formatId, setFormatId] = useState('T20'); // T20 | ODI | WTC | IPL | BBL | SA20
  const [year, setYear] = useState('2026');        // 2026 | 2025 | 2024 | 2023
  const [subTab, setSubTab] = useState('teams');   // teams | batters | bowlers
  const [selectedPlayer, setSelectedPlayer] = useState(null);

  const formatMeta = FORMAT_TABS.find((f) => f.id === formatId) || FORMAT_TABS[0];
  const dataset = useMemo(
    () => getRankingsForYear(category, formatId, year),
    [category, formatId, year]
  );

  // Live computed ratings straight from active Krikbuzz simulator matches
  const liveRows = useMemo(() => {
    const map = new Map();
    for (const m of matches) {
      if ((m.category || 'men') !== category) continue;
      for (const inn of m.scorecard?.innings || []) {
        const prev = map.get(inn.battingTeam) || { code: inn.battingTeam, name: inn.battingTeamName, runs: 0, wickets: 0, legalBalls: 0 };
        prev.runs += inn.runs;
        prev.wickets += inn.wickets;
        prev.legalBalls += inn.legalBalls;
        map.set(inn.battingTeam, prev);
      }
    }
    return [...map.values()]
      .map((t) => ({
        ...t,
        runRate: t.legalBalls > 0 ? Number(((t.runs * 6) / t.legalBalls).toFixed(2)) : 0,
        rating: Math.round(100 + (t.legalBalls > 0 ? ((t.runs * 6) / t.legalBalls) * 8 : 0) - t.wickets * 2),
      }))
      .sort((a, b) => b.rating - a.rating);
  }, [matches, category]);

  const displayTitle =
    category === 'women' && formatId === 'BBL'
      ? "WBBL (Women's Big Bash)"
      : category === 'women' && formatId === 'IPL'
      ? "WPL (Women's Premier League)"
      : category === 'women' && formatId === 'SA20'
      ? "Women's Franchise T20 / WPL"
      : `${category === 'women' ? "Women's" : "Men's"} ${formatMeta.full}`;

  return (
    <section className="portal-section">
      <div className="portal-section-head" style={{ flexWrap: 'wrap' }}>
        <div>
          <h2 className="portal-heading">Format Rankings · {category === 'women' ? "Women's" : "Men's"} ({year})</h2>
          <div className="card-sub">Switch format and year (2018–2026) across T20, ODI, WTC, IPL, BBL, and SA20</div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <label htmlFor="ranking-year-select" className="card-sub" style={{ fontWeight: 700 }}>
            Year:
          </label>
          <select
            id="ranking-year-select"
            className="theme-select tabular"
            value={year}
            onChange={(e) => setYear(e.target.value)}
            aria-label="Ranking season year"
          >
            {RANKING_YEARS.map((y) => (
              <option key={y} value={y}>
                {y === '2026' ? `${y} (Current)` : y}
              </option>
            ))}
          </select>
          <span className="chip">{formatMeta.badge}</span>
        </div>
      </div>

      {/* Primary Format Switcher: T20 / ODI / WTC / BBL / SA20 */}
      <div className="format-pills" role="tablist" aria-label="Cricket formats">
        {FORMAT_TABS.map((f) => {
          const lbl =
            category === 'women' && f.id === 'BBL'
              ? 'WBBL'
              : category === 'women' && f.id === 'IPL'
              ? 'WPL'
              : f.label;
          return (
            <button
              key={f.id}
              type="button"
              role="tab"
              aria-selected={formatId === f.id}
              className={`format-pill ${formatId === f.id ? 'active' : ''}`}
              onClick={() => setFormatId(f.id)}
            >
              <span>{lbl}</span>
              <span className="format-pill-badge">{f.badge}</span>
            </button>
          );
        })}
      </div>

      {/* Sub-tabs: Teams / Batters / Bowlers */}
      <div className="subtab-row" role="tablist" aria-label="Ranking categories">
        {[
          { id: 'teams', label: dataset.isLeague ? 'Points Table' : 'Teams' },
          { id: 'batters', label: dataset.isLeague ? 'Top Batters' : 'Batters' },
          { id: 'bowlers', label: dataset.isLeague ? 'Top Bowlers' : 'Bowlers' },
        ].map((st) => (
          <button
            key={st.id}
            type="button"
            role="tab"
            aria-selected={subTab === st.id}
            className={`news-chip ${subTab === st.id ? 'active' : ''}`}
            onClick={() => setSubTab(st.id)}
          >
            {st.label}
          </button>
        ))}
      </div>

      <div className="card" style={{ marginBottom: 14 }}>
        <div className="card-header">
          <div>
            <h3 className="card-title">{dataset.subtitle || displayTitle} · {year}</h3>
            <div className="card-sub">
              {dataset.isWTC
                ? `World Test Championship ${year} Cycle Standings (PCT%)`
                : dataset.isLeague
                ? `Reference ${year} season table (illustrative snapshot)`
                : `Reference ${year} international ranking snapshot (illustrative)`}
            </div>
          </div>
          <span className="chip tabular">{formatMeta.label}</span>
        </div>

        {subTab === 'teams' && (
          <table className="mini-table" aria-label={`${displayTitle} team rankings`}>
            <thead>
              <tr>
                <th>Pos</th>
                <th>Team</th>
                <th className="num">M</th>
                <th className="num">{dataset.isWTC || dataset.isLeague ? 'Record' : 'Points'}</th>
                {dataset.isWTC && <th className="num">PCT%</th>}
                {dataset.isLeague && <th className="num">NRR</th>}
                <th className="num">{dataset.isLeague ? 'Pts' : dataset.isWTC ? 'Score' : 'Rating'}</th>
                <th className="num">Chg</th>
              </tr>
            </thead>
            <tbody>
              {dataset.teams.map((t) => (
                <tr key={t.code} className={t.rank === 1 ? 'rank-row-top' : ''}>
                  <td className="tabular">
                    <span className={`rank-badge ${t.rank <= 3 ? `medal-${t.rank}` : ''}`}>
                      {t.rank}
                    </span>
                  </td>
                  <td>
                    <div className="player-cell">
                      <CountryMap team={t.code} size={28} active={t.rank === 1} />
                      <strong>{t.name}</strong>
                    </div>
                  </td>
                  <td className="num tabular">{t.matches}</td>
                  <td className="num tabular">{dataset.isWTC || dataset.isLeague ? t.record : t.points}</td>
                  {dataset.isWTC && <td className="num tabular" style={{ fontWeight: 700, color: '#7dd3fc' }}>{t.pct}</td>}
                  {dataset.isLeague && <td className="num tabular">{t.nrr}</td>}
                  <td className="num tabular" style={{ fontWeight: 900, color: '#34d399' }}>{t.rating}</td>
                  <td className="num"><RankDelta delta={t.delta} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {(subTab === 'batters' || subTab === 'bowlers') && (
          <table className="mini-table" aria-label={`${displayTitle} ${subTab} rankings`}>
            <thead>
              <tr>
                <th>Pos</th>
                <th>Player</th>
                <th>Team</th>
                <th className="num">{dataset.isLeague ? (subTab === 'batters' ? 'Runs' : 'Wkts') : 'Rating'}</th>
                <th className="num">Chg</th>
              </tr>
            </thead>
            <tbody>
              {dataset[subTab].map((p) => (
                <tr
                  key={`${p.name}-${p.team}`}
                  className={`rank-player-row ${p.rank === 1 ? 'rank-row-top' : ''}`}
                  role="button"
                  tabIndex={0}
                  aria-label={`View stats for ${p.name}`}
                  onClick={() => setSelectedPlayer(p)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedPlayer(p);
                    }
                  }}
                >
                  <td className="tabular">
                    <span className={`rank-badge ${p.rank <= 3 ? `medal-${p.rank}` : ''}`}>
                      {p.rank}
                    </span>
                  </td>
                  <td>
                    <div className="player-cell">
                      <PlayerAvatar
                        name={p.name}
                        team={p.team}
                        role={subTab === 'batters' ? 'batter' : 'bowler'}
                        gender={category}
                        size={32}
                        active={p.rank === 1}
                      />
                      <div>
                        <strong>{p.name}</strong>
                        <div className="rank-click-hint">View stats ›</div>
                      </div>
                    </div>
                  </td>
                  <td>
                    <div className="player-cell">
                      <CountryMap team={p.team} size={22} />
                      <span className="card-sub" style={{ fontWeight: 700 }}>{p.team}</span>
                    </div>
                  </td>
                  <td className="num tabular" style={{ fontWeight: 900, color: '#34d399' }}>{p.rating}</td>
                  <td className="num"><RankDelta delta={p.delta} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Live Computed Feed Ratings (separate from reference snapshots) */}
      {liveRows.length > 0 && (
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Live Krikbuzz Match Feed Ratings ({category === 'women' ? "Women's" : "Men's"})</h3>
              <div className="card-sub">Calculated live right now from active simulator balls in SQLite</div>
            </div>
            <span className="crex-live-tag"><span className="crex-live-dot" />Live</span>
          </div>
          <table className="mini-table">
            <thead>
              <tr><th>Rank</th><th>Team</th><th className="num">Runs</th><th className="num">RR</th><th className="num">Live Rating</th></tr>
            </thead>
            <tbody>
              {liveRows.map((r, idx) => (
                <tr key={r.code}>
                  <td className="tabular" style={{ fontWeight: 900, color: '#f59e0b' }}>#{idx + 1}</td>
                  <td>
                    <div className="player-cell">
                      <CountryMap team={r.code} size={26} active={idx === 0} />
                      <strong>{r.name}</strong>
                    </div>
                  </td>
                  <td className="num tabular">{r.runs}</td>
                  <td className="num tabular">{r.runRate.toFixed(2)}</td>
                  <td className="num tabular" style={{ fontWeight: 900, color: '#34d399' }}>{r.rating}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {selectedPlayer && (
        <PlayerStatsModal
          player={selectedPlayer}
          formatId={formatId}
          formatLabel={
            `${year} · ${
              category === 'women' && formatId === 'BBL'
                ? 'WBBL'
                : category === 'women' && formatId === 'IPL'
                ? 'WPL'
                : formatMeta.label
            }`
          }
          subTab={subTab}
          category={category}
          matches={matches}
          onClose={() => setSelectedPlayer(null)}
        />
      )}
    </section>
  );
}
