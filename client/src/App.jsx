import React, { useCallback, useEffect, useRef, useState } from 'react';
import { api, getStoredAuth, setStoredAuth } from './api.js';
import { useMatchSocket } from './useMatchSocket.js';
import Scoreboard from './components/Scoreboard.jsx';
import BallFeed from './components/BallFeed.jsx';
import Predictions from './components/Predictions.jsx';
import FanChat from './components/FanChat.jsx';
import AskMatch from './components/AskMatch.jsx';
import InningsSummary from './components/InningsSummary.jsx';
import AuthModal from './components/AuthModal.jsx';
import AdminBar from './components/AdminBar.jsx';
import ToastStack from './components/ToastStack.jsx';
import OverMomentumChart from './components/OverMomentumChart.jsx';
import PlayerAvatar from './components/PlayerAvatar.jsx';
import CountryMap from './components/CountryMap.jsx';

const TABS = [
  { id: 'feed', label: 'Ball Feed', icon: '⚡' },
  { id: 'predict', label: 'Predictions', icon: '🎯' },
  { id: 'chat', label: 'Fan Chat', icon: '💬' },
  { id: 'ask', label: 'Ask AI', icon: '🤖' },
  { id: 'summary', label: 'Scorecard', icon: '📊' },
];

export default function App() {
  const [matches, setMatches] = useState([]);
  const [category, setCategory] = useState('men'); // 'men' | 'women'
  const [matchId, setMatchId] = useState('demo');
  const [activeTab, setActiveTab] = useState('feed');
  const [authState, setAuthState] = useState(() => getStoredAuth());
  const [showAuth, setShowAuth] = useState(false);
  const [toasts, setToasts] = useState([]);
  const [notifEnabled, setNotifEnabled] = useState(
    typeof Notification !== 'undefined' && Notification.permission === 'granted'
  );
  const [bootError, setBootError] = useState(null);
  const toastCounter = useRef(0);

  const pushToast = useCallback((body, kind = 'info', title = null) => {
    const id = ++toastCounter.current;
    setToasts((prev) => [...prev.slice(-3), { id, body, kind, title }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, kind === 'wicket' ? 6000 : 3500);
  }, []);

  const handleWicketAlert = useCallback(
    (alert) => {
      pushToast(alert.body, 'wicket', alert.title || 'WICKET!');
      if (notifEnabled && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        try {
          new Notification(alert.title || 'Krikbuzz Live Wicket!', {
            body: alert.body,
            icon: '/icon-192.png',
            tag: `wicket-${alert.seq}`,
          });
        } catch {
          // ignore notification API errors in restricted contexts
        }
      }
    },
    [notifEnabled, pushToast]
  );

  const {
    status,
    scorecard,
    balls,
    chatMessages,
    leaderboard,
    setLeaderboard,
    summaries,
    latencyMs,
    isOfflineData,
  } = useMatchSocket(matchId, { onWicketAlert: handleWicketAlert });

  useEffect(() => {
    api
      .listMatches()
      .then((res) => {
        setMatches(res.matches || []);
        setBootError(null);
      })
      .catch((err) => {
        if (navigator.onLine) setBootError(err.message);
      });
  }, []);

  // Verify stored token on startup
  useEffect(() => {
    if (!authState.token) return;
    api
      .me(authState.token)
      .then((res) => {
        setStoredAuth(authState.token, res.user);
        setAuthState({ token: authState.token, user: res.user });
      })
      .catch(() => {
        setStoredAuth(null, null);
        setAuthState({ token: null, user: null });
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function toggleNotifications() {
    if (typeof Notification === 'undefined') {
      pushToast('Browser notifications are not supported here. In-app wicket alerts remain active.');
      return;
    }
    if (notifEnabled) {
      setNotifEnabled(false);
      pushToast('Browser wicket alerts muted (in-app alerts remain on).');
      return;
    }
    const perm = await Notification.requestPermission();
    if (perm === 'granted') {
      setNotifEnabled(true);
      pushToast('Wicket push alerts enabled!', 'info', 'Alerts On');
      api.savePushSub(matchId, { endpoint: `browser-notif://${Date.now()}`, keys: {} }, authState.token).catch(() => {});
    } else {
      pushToast('Notification permission denied by browser.', 'error');
    }
  }

  function handleAuthSuccess(token, user) {
    setStoredAuth(token, user);
    setAuthState({ token, user });
    pushToast(`Signed in as ${user.name} (${user.role})`);
  }

  function handleLogout() {
    setStoredAuth(null, null);
    setAuthState({ token: null, user: null });
    pushToast('Signed out.');
  }

  function refreshLeaderboard() {
    api
      .getLeaderboard(matchId)
      .then((res) => setLeaderboard(res.leaderboard || []))
      .catch(() => {});
  }

  function handleTabKeyDown(e, idx) {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      const next = TABS[(idx + 1) % TABS.length];
      setActiveTab(next.id);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      const prev = TABS[(idx - 1 + TABS.length) % TABS.length];
      setActiveTab(prev.id);
    }
  }

  const currentMatchInfo = matches.find((m) => m.id === matchId);
  const activeInn = scorecard?.innings?.[scorecard.currentInnings - 1];
  const menMatches = matches.filter((m) => (m.category || 'men') === 'men');
  const womenMatches = matches.filter((m) => m.category === 'women');
  const visibleMatches = category === 'women' ? womenMatches : menMatches;

  function handleCategorySwitch(nextCat) {
    setCategory(nextCat);
    const list = nextCat === 'women' ? womenMatches : menMatches;
    if (list.length > 0 && !list.some((m) => m.id === matchId)) {
      setMatchId(list[0].id);
    }
  }

  function handleMatchSelect(id) {
    setMatchId(id);
    const found = matches.find((m) => m.id === id);
    if (found?.category && found.category !== category) {
      setCategory(found.category);
    }
  }

  return (
    <div className={`app-shell ${category === 'women' ? 'theme-women' : 'theme-men'}`}>
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark" aria-hidden="true">K</div>
          <div>
            <div className="brand-title">
              Krikbuzz Live
              <span className={`live-pill ${status === 'live' ? '' : 'offline'}`}>
                <span className="live-dot" aria-hidden="true" />
                {status === 'live' ? 'Live' : status}
              </span>
            </div>
            <div className="brand-sub">Real-time match centre · AI commentary &amp; Q&amp;A</div>
          </div>
        </div>

        <div className="topbar-actions">
          {visibleMatches.length > 0 && (
            <>
              <label htmlFor="match-picker" className="sr-only">Select live match</label>
              <select
                id="match-picker"
                className="select-match"
                value={matchId}
                onChange={(e) => handleMatchSelect(e.target.value)}
              >
                {visibleMatches.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.title}
                  </option>
                ))}
              </select>
            </>
          )}

          {latencyMs !== null && status === 'live' && (
            <span className={`chip tabular ${latencyMs < 1000 ? 'ok' : 'warn'}`} title="End-to-end delivery latency">
              {latencyMs} ms
            </span>
          )}

          <button
            type="button"
            className={`btn btn-sm btn-icon ${notifEnabled ? 'active' : ''}`}
            onClick={toggleNotifications}
            aria-label={notifEnabled ? 'Mute wicket alerts' : 'Enable wicket alerts'}
            title="Wicket notifications"
          >
            {notifEnabled ? '🔔' : '🔕'}
          </button>

          {authState.user ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span className={`chip ${authState.user.role === 'admin' ? 'role-admin' : ''}`}>
                {authState.user.name} · {authState.user.role}
              </span>
              <button type="button" className="btn btn-sm" onClick={handleLogout}>
                Log out
              </button>
            </div>
          ) : (
            <button type="button" className="btn btn-sm btn-primary" onClick={() => setShowAuth(true)}>
              Log in
            </button>
          )}
        </div>
      </header>

      <main id="main-content">
        {/* Men's / Women's Cricket Section Switcher + Country-Map Fixture Strip */}
        <section className="category-bar" aria-label="Cricket category switcher">
          <div className="category-toggle" role="tablist" aria-label="Men's or Women's cricket">
            <button
              type="button"
              role="tab"
              aria-selected={category === 'men'}
              className={`cat-btn ${category === 'men' ? 'active men' : ''}`}
              onClick={() => handleCategorySwitch('men')}
            >
              Men&apos;s Cricket
              <span className="cat-count tabular">{menMatches.length}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={category === 'women'}
              className={`cat-btn ${category === 'women' ? 'active women' : ''}`}
              onClick={() => handleCategorySwitch('women')}
            >
              Women&apos;s Cricket
              <span className="cat-count tabular">{womenMatches.length}</span>
            </button>
          </div>

          {visibleMatches.length > 0 && (
            <div className="crex-matches-row" aria-label={`${category === 'women' ? "Women's" : "Men's"} live matches`}>
              {visibleMatches.map((m) => {
                const isSelected = m.id === matchId;
                const sc = isSelected && scorecard ? scorecard : m.scorecard;
                const inn1 = sc?.innings?.[0];
                const inn2 = sc?.innings?.[1];
                const isBatA = sc?.battingTeam === m.teamA;
                const isBatB = sc?.battingTeam === m.teamB;
                const hasInn1 = Boolean(inn1 && (inn1.legalBalls > 0 || inn1.runs > 0));
                const hasInn2 = Boolean(inn2 && (inn2.legalBalls > 0 || inn2.runs > 0));
                const footerText =
                  sc?.resultText ||
                  (sc?.target !== null && sc?.status !== 'completed'
                    ? `${sc.battingTeam} need ${sc.runsRemaining} off ${sc.ballsRemaining}`
                    : `${m.teamA} live · ${m.format}`);

                return (
                  <button
                    key={m.id}
                    type="button"
                    className={`crex-match-card ${isSelected ? 'selected' : ''} ${category === 'women' ? 'is-women' : ''}`}
                    onClick={() => handleMatchSelect(m.id)}
                  >
                    <div className="crex-card-top">
                      <span>{m.format}, {m.venue}</span>
                    </div>
                    <div className="crex-card-body">
                      <div className="crex-card-teams">
                        <div className="crex-team-row">
                          <CountryMap team={m.teamA} size={24} live={m.isDemo} active={isSelected && isBatA} />
                          <span className="crex-team-code">{m.teamA}</span>
                          {hasInn1 ? (
                            <span className={`crex-team-score tabular ${isBatA ? 'batting' : ''}`}>
                              {inn1.runs}-{inn1.wickets}
                              <span className="crex-team-ov"> {inn1.overs}</span>
                            </span>
                          ) : (
                            <span className="crex-team-yet">Yet to bat</span>
                          )}
                          {isBatA && <span className="crex-bat-icon" aria-hidden="true">🏏</span>}
                        </div>
                        <div className="crex-team-row">
                          <CountryMap team={m.teamB} size={24} live={m.isDemo} active={isSelected && isBatB} />
                          <span className="crex-team-code">{m.teamB}</span>
                          {hasInn2 ? (
                            <span className={`crex-team-score tabular ${isBatB ? 'batting' : ''}`}>
                              {inn2.runs}-{inn2.wickets}
                              <span className="crex-team-ov"> {inn2.overs}</span>
                            </span>
                          ) : (
                            <span className="crex-team-yet">Yet to bat</span>
                          )}
                          {isBatB && <span className="crex-bat-icon" aria-hidden="true">🏏</span>}
                        </div>
                      </div>
                      <div className="crex-card-status">
                        {m.isDemo ? (
                          <span className="crex-live-tag">
                            <span className="crex-live-dot" aria-hidden="true" />
                            Live
                          </span>
                        ) : (
                          <span className="crex-ready-tag">Ready</span>
                        )}
                      </div>
                    </div>
                    <div className="crex-card-foot">{footerText}</div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {(status === 'offline' || isOfflineData) && (
          <div className="banner banner-offline" role="status">
            <span>You are viewing the offline cached scorecard snapshot. Live feed resumes automatically when back online.</span>
          </div>
        )}

        {bootError && (
          <div className="banner banner-error" role="alert">
            <span>Could not refresh match list: {bootError}</span>
          </div>
        )}

        <Scoreboard
          scorecard={scorecard}
          matchInfo={currentMatchInfo}
          status={status}
          isOfflineData={isOfflineData}
        />

        {authState.user?.role === 'admin' && (
          <AdminBar
            matchId={matchId}
            token={authState.token}
            onNotice={(msg, kind) => pushToast(msg, kind === 'error' ? 'wicket' : 'info')}
          />
        )}

        <nav className="tabs" role="tablist" aria-label="Match centre sections">
          {TABS.map((t, idx) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              id={`tab-${t.id}`}
              aria-selected={activeTab === t.id}
              aria-controls={`panel-${t.id}`}
              tabIndex={activeTab === t.id ? 0 : -1}
              className="tab-btn"
              onClick={() => setActiveTab(t.id)}
              onKeyDown={(e) => handleTabKeyDown(e, idx)}
            >
              <span aria-hidden="true">{t.icon}</span>
              {t.label}
              {t.id === 'chat' && chatMessages.length > 0 && (
                <span className="chip tabular" style={{ padding: '0 6px', fontSize: 10 }}>
                  {chatMessages.length}
                </span>
              )}
            </button>
          ))}
        </nav>

        <div className="layout-grid">
          <div
            key={activeTab}
            className="tab-panel-anim"
            role="tabpanel"
            id={`panel-${activeTab}`}
            aria-labelledby={`tab-${activeTab}`}
          >
            {activeTab === 'feed' && (
              <BallFeed balls={balls} currentCycle={scorecard?.cycle} />
            )}
            {activeTab === 'predict' && (
              <Predictions
                matchId={matchId}
                scorecard={scorecard}
                user={authState.user}
                token={authState.token}
                leaderboard={leaderboard}
                onRequireAuth={() => setShowAuth(true)}
                onLeaderboardRefresh={refreshLeaderboard}
              />
            )}
            {activeTab === 'chat' && (
              <FanChat
                matchId={matchId}
                messages={chatMessages}
                user={authState.user}
                token={authState.token}
                onRequireAuth={() => setShowAuth(true)}
              />
            )}
            {activeTab === 'ask' && (
              <AskMatch matchId={matchId} token={authState.token} />
            )}
            {activeTab === 'summary' && (
              <InningsSummary summaries={summaries} scorecard={scorecard} />
            )}
          </div>

          {/* Persistent Desktop Side Rail: Momentum Chart + Mini Scorecard + Quick Leaderboard */}
          <aside style={{ display: 'flex', flexDirection: 'column', gap: 14 }} aria-label="Live match snapshot">
            {activeInn && <OverMomentumChart innings={activeInn} />}
            <div className="card">
              <div className="card-header">
                <h2 className="card-title">Current Innings</h2>
                {activeInn && (
                  <span className="chip tabular">{activeInn.battingTeam} {activeInn.runs}/{activeInn.wickets}</span>
                )}
              </div>
              {!activeInn || activeInn.batters.length === 0 ? (
                <div className="empty-state" style={{ padding: 14 }}>Waiting for innings data…</div>
              ) : (
                <>
                  <table className="mini-table" aria-label="Live batters">
                    <thead>
                      <tr>
                        <th>Batter</th>
                        <th className="num">R</th>
                        <th className="num">B</th>
                        <th className="num">SR</th>
                      </tr>
                    </thead>
                    <tbody>
                      {activeInn.batters.slice(0, 5).map((b, idx) => (
                        <tr key={b.name}>
                          <td>
                            <div className="player-cell">
                              <PlayerAvatar
                                name={b.name}
                                team={activeInn.battingTeam}
                                role="batter"
                                gender={scorecard?.category || category}
                                size={30}
                                out={b.out}
                                active={!b.out && idx === 0}
                              />
                              <span className="player-name">
                                {b.name}
                                {!b.out && <span className="player-notout">*</span>}
                              </span>
                            </div>
                          </td>
                          <td className="num tabular" style={{ fontWeight: 800 }}>{b.runs}</td>
                          <td className="num tabular">{b.balls}</td>
                          <td className="num tabular">{b.strikeRate}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {activeInn.bowlers.length > 0 && (
                    <table className="mini-table" style={{ marginTop: 10 }} aria-label="Live bowlers">
                      <thead>
                        <tr>
                          <th>Bowler</th>
                          <th className="num">O</th>
                          <th className="num">R</th>
                          <th className="num">W</th>
                        </tr>
                      </thead>
                      <tbody>
                        {activeInn.bowlers.slice(0, 4).map((bw, idx) => (
                          <tr key={bw.name}>
                            <td>
                              <div className="player-cell">
                                <PlayerAvatar
                                  name={bw.name}
                                  team={activeInn.bowlingTeam}
                                  role="bowler"
                                  gender={scorecard?.category || category}
                                  size={30}
                                  active={idx === 0 && bw.wickets > 0}
                                />
                                <span className="player-name">{bw.name}</span>
                              </div>
                            </td>
                            <td className="num tabular">{bw.overs}</td>
                            <td className="num tabular">{bw.runs}</td>
                            <td className="num tabular" style={{ fontWeight: 800 }}>{bw.wickets}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </>
              )}
            </div>

            <div className="card">
              <div className="card-header">
                <h2 className="card-title">Top Predictors</h2>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => setActiveTab('predict')}
                >
                  Predict
                </button>
              </div>
              {leaderboard.length === 0 ? (
                <div className="empty-state" style={{ padding: 14 }}>
                  No points yet — predict the next over to climb the board!
                </div>
              ) : (
                leaderboard.slice(0, 5).map((e) => (
                  <div key={e.userId} className={`lb-row ${authState.user?.id === e.userId ? 'me' : ''}`}>
                    <span className="lb-rank tabular">#{e.rank}</span>
                    <span style={{ fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {e.name}
                    </span>
                    <span className="lb-pts tabular">{e.points} pts</span>
                  </div>
                ))
              )}
            </div>

            {summaries.length > 0 && activeTab !== 'summary' && (
              <div className="card">
                <div className="card-header">
                  <h2 className="card-title">Latest Innings Highlights</h2>
                </div>
                <div style={{ fontSize: 13 }}>
                  <strong>{summaries[summaries.length - 1].summary}</strong>
                  <ul style={{ margin: '6px 0 0 18px', padding: 0, color: '#cbd5e1' }}>
                    {summaries[summaries.length - 1].highlights?.map((h, i) => (
                      <li key={i} style={{ marginBottom: 4 }}>{h}</li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </aside>
        </div>

        <footer className="footer-note">
          Krikbuzz Live · Offline-ready PWA · Monotonic seq replay · Grounded AI · WebSocket fan-out
        </footer>
      </main>

      {showAuth && (
        <AuthModal onClose={() => setShowAuth(false)} onSuccess={handleAuthSuccess} />
      )}

      <ToastStack
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </div>
  );
}
