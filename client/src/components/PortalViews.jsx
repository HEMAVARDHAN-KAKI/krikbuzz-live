import React, { useMemo, useState } from 'react';
import CountryMap from './CountryMap.jsx';
import PlayerAvatar from './PlayerAvatar.jsx';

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
    id: 'up-1',
    category: 'men',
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
    format: '3rd Test, Day 1',
    venue: 'SuperSport Park, Centurion',
    teamA: 'SA',
    teamAName: 'South Africa',
    teamB: 'ENG',
    teamBName: 'England',
    offsetSeconds: 5 * 3600 + 40 * 60,
  },
  {
    id: 'up-3',
    category: 'women',
    format: "Women's T20I",
    venue: 'North Sydney Oval, Sydney',
    teamA: 'AUS-W',
    teamAName: 'Australia Women',
    teamB: 'ENG-W',
    teamBName: 'England Women',
    offsetSeconds: 3 * 3600 + 15 * 60,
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

  return (
    <section className="portal-section">
      <div className="portal-section-head">
        <div>
          <h2 className="portal-heading">{category === 'women' ? "Women's" : "Men's"} Teams</h2>
          <div className="card-sub">Circular country flags, franchise crests, and active match squads</div>
        </div>
      </div>
      <div className="portal-grid">
        {teams.map((t) => (
          <div key={t.code} className="card portal-item-card">
            <div className="card-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <CountryMap team={t.code} size={36} active={!t.extra} live={!t.extra} />
                <div>
                  <div style={{ fontWeight: 800, fontSize: 15 }}>{t.name}</div>
                  <div className="card-sub">{t.code}{t.extra ? ' · Schedule Preview' : ` · ${t.runs}/${t.wickets} (${t.overs})`}</div>
                </div>
              </div>
              {t.matchId && (
                <button type="button" className="btn btn-sm" onClick={() => onOpenMatch(t.matchId)}>
                  View Live
                </button>
              )}
            </div>
            {t.players && t.players.length > 0 && (
              <div className="team-squad-strip">
                {t.players.slice(0, 4).map((p) => (
                  <div key={p.name} className="squad-pill">
                    <PlayerAvatar name={p.name} team={t.code} role="batter" gender={category} size={26} out={p.out} />
                    <span>{p.name}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}

export function FixturesView({ matches, category, tickSeconds, onOpenMatch }) {
  const live = matches.filter((m) => (m.category || 'men') === category);
  const upcoming = UPCOMING_FIXTURES.filter((u) => u.category === category);

  return (
    <section className="portal-section">
      <div className="portal-section-head">
        <div>
          <h2 className="portal-heading">Cricket Schedule · {category === 'women' ? "Women's" : "Men's"}</h2>
          <div className="card-sub">Live fixtures and upcoming match countdowns</div>
        </div>
      </div>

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

      <h3 className="portal-subhead">Upcoming Countdowns</h3>
      <div className="portal-grid">
        {upcoming.map((u) => (
          <div key={u.id} className="card portal-item-card">
            <div className="card-header">
              <span className="card-sub">{u.format}, {u.venue}</span>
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

export function RankingsView({ matches, category }) {
  const rows = useMemo(() => {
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

  return (
    <section className="portal-section">
      <div className="portal-section-head">
        <div>
          <h2 className="portal-heading">Live Series Rankings · {category === 'women' ? "Women's" : "Men's"}</h2>
          <div className="card-sub">Calculated dynamically from live match run rates &amp; wickets in Krikbuzz Live</div>
        </div>
      </div>
      <div className="card">
        <table className="mini-table">
          <thead>
            <tr><th>Rank</th><th>Team</th><th className="num">Runs</th><th className="num">Run Rate</th><th className="num">Live Rating</th></tr>
          </thead>
          <tbody>
            {rows.map((r, idx) => (
              <tr key={r.code}>
                <td className="tabular" style={{ fontWeight: 900, color: '#f59e0b' }}>#{idx + 1}</td>
                <td>
                  <div className="player-cell">
                    <CountryMap team={r.code} size={28} active={idx === 0} />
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
    </section>
  );
}
