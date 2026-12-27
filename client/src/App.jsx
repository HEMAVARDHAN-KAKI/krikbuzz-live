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
import BrandLogo from './components/BrandLogo.jsx';
import SquadsPanel from './components/SquadsPanel.jsx';

const THEME_KEY = 'krikbuzz_theme_v2';
const THEMES = [
  { id: 'dark', label: 'Dark', icon: '🌙' },
  { id: 'light', label: 'Light', icon: '☀️' },
  { id: 'midnight', label: 'Midnight', icon: '🖤' },
];
const THEME_META_COLOR = { dark: '#070d18', light: '#f1f5f9', midnight: '#000000' };

function readInitialTheme() {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'light' || saved === 'midnight' || saved === 'dark') return saved;
  } catch {
    // ignore storage errors
  }
  return 'light';
}
import {
  FeaturedNewsSection,
  SeriesView,
  TeamsView,
  FixturesView,
  StatsCornerView,
  RankingsView,
  UPCOMING_FIXTURES,
  formatCountdown,
} from './components/PortalViews.jsx';

const NAV_ITEMS = [
  { id: 'home', label: 'Home' },
  { id: 'series', label: 'Series' },
  { id: 'teams', label: 'Teams' },
  { id: 'fixtures', label: 'Fixtures' },
  { id: 'stats', label: 'Stats Corner' },
  { id: 'rankings', label: 'Rankings' },
  { id: 'news', label: 'News' },
];

const TABS = [
  { id: 'feed', label: 'Ball Feed', icon: '⚡' },
  { id: 'predict', label: 'Predictions', icon: '🎯' },
  { id: 'chat', label: 'Fan Chat', icon: '💬' },
  { id: 'ask', label: 'Ask AI', icon: '🤖' },
  { id: 'summary', label: 'Scorecard', icon: '📊' },
  { id: 'squads', label: 'Squads', icon: '👥' },
];

const NOTIF_PREF_KEY = 'krikbuzz_notif_enabled';

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = window.atob(base64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) {
    out[i] = raw.charCodeAt(i);
  }
  return out;
}

function uint8ArraysEqual(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

async function ensureServiceWorkerReady(timeoutMs = 5000) {
  if (!('serviceWorker' in navigator)) return null;
  try {
    let reg = await navigator.serviceWorker.getRegistration();
    if (!reg) {
      reg = await navigator.serviceWorker.register('/sw.js');
    }
    const readyPromise = navigator.serviceWorker.ready;
    const timeoutPromise = new Promise((resolve) => setTimeout(() => resolve(reg || null), timeoutMs));
    return (await Promise.race([readyPromise, timeoutPromise])) || reg || null;
  } catch {
    return null;
  }
}

function readNotifPref() {
  try {
    return (
      localStorage.getItem(NOTIF_PREF_KEY) === 'true' &&
      typeof Notification !== 'undefined' &&
      Notification.permission === 'granted'
    );
  } catch {
    return false;
  }
}

export default function App() {
  const [matches, setMatches] = useState([]);
  const [theme, setTheme] = useState(() => readInitialTheme());
  const [navSection, setNavSection] = useState('home'); // home | series | teams | fixtures | stats | rankings | news
  const [category, setCategory] = useState('men'); // 'men' | 'women'
  const [matchId, setMatchId] = useState('demo');
  const [activeTab, setActiveTab] = useState('feed');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [themeMenuOpen, setThemeMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [tickSeconds, setTickSeconds] = useState(0);
  const [authState, setAuthState] = useState(() => getStoredAuth());
  const [showAuth, setShowAuth] = useState(false);
  const [toasts, setToasts] = useState([]);
  const [notifEnabled, setNotifEnabled] = useState(() => readNotifPref());
  const [bootError, setBootError] = useState(null);
  const toastCounter = useRef(0);

  const pushToast = useCallback((body, kind = 'info', title = null) => {
    const id = ++toastCounter.current;
    setToasts((prev) => [...prev.slice(-3), { id, body, kind, title }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, kind === 'wicket' ? 6000 : 3500);
  }, []);

  const pushActiveRef = useRef(false);
  const pushSyncInFlightRef = useRef(null);

  const showBrowserNotification = useCallback(async (title, body, tag, { renotify = true } = {}) => {
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') {
      return { ok: false, reason: 'permission' };
    }
    const options = {
      body,
      icon: `${window.location.origin}/icon-192.png`,
      badge: `${window.location.origin}/icon-192.png`,
      tag,
      renotify,
      vibrate: [200, 100, 200],
      data: { url: '/' },
    };

    // Always prefer ServiceWorkerRegistration.showNotification() — required on Android browsers!
    if ('serviceWorker' in navigator) {
      try {
        const reg = await ensureServiceWorkerReady(4000);
        if (reg && typeof reg.showNotification === 'function') {
          await reg.showNotification(title, options);
          return { ok: true, via: 'sw' };
        }
      } catch (err) {
        console.warn('[notif] SW showNotification failed:', err);
      }
    }

    // Fallback for desktop environments without an active SW
    try {
      new Notification(title, {
        body,
        icon: `${window.location.origin}/icon-192.png`,
        tag,
      });
      return { ok: true, via: 'window' };
    } catch (err) {
      console.warn('[notif] direct Notification failed:', err);
      return { ok: false, reason: err?.message || 'unsupported' };
    }
  }, []);

  const syncWebPushSubscription = useCallback(
    async ({ sendTest = false } = {}) => {
      if (pushSyncInFlightRef.current) {
        const existing = await pushSyncInFlightRef.current;
        if (sendTest && existing?.ok && existing?.subJson) {
          await api.sendTestPush(matchId, { endpoint: existing.subJson.endpoint, keys: existing.subJson.keys });
        }
        return existing;
      }

      const task = (async () => {
        if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
          return { ok: false, reason: 'push-unsupported' };
        }
        const reg = await ensureServiceWorkerReady(6000);
        if (!reg?.pushManager) {
          return { ok: false, reason: 'sw-unavailable' };
        }
        const vapid = await api.getVapidPublicKey();
        if (!vapid?.enabled || !vapid?.publicKey) {
          return { ok: false, reason: 'server-vapid-disabled' };
        }

        const appServerKey = urlBase64ToUint8Array(vapid.publicKey);
        let sub = await reg.pushManager.getSubscription();
        if (sub?.options?.applicationServerKey) {
          const existingKey = new Uint8Array(sub.options.applicationServerKey);
          if (!uint8ArraysEqual(existingKey, appServerKey)) {
            // Server VAPID keys rotated (e.g. fresh container) — re-subscribe automatically
            try {
              await sub.unsubscribe();
            } catch {
              // ignore
            }
            sub = null;
          }
        }

        if (!sub) {
          sub = await reg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: appServerKey,
          });
        }

        const subJson = sub.toJSON();
        await api.savePushSub(
          matchId,
          { endpoint: subJson.endpoint, keys: subJson.keys, scope: 'all' },
          authState.token
        );
        pushActiveRef.current = true;

        if (sendTest) {
          await api.sendTestPush(matchId, { endpoint: subJson.endpoint, keys: subJson.keys });
        }
        return { ok: true, endpoint: subJson.endpoint, subJson };
      })();

      pushSyncInFlightRef.current = task;
      try {
        return await task;
      } finally {
        pushSyncInFlightRef.current = null;
      }
    },
    [matchId, authState.token]
  );

  const handleWicketAlert = useCallback(
    (alert) => {
      pushToast(alert.body, 'wicket', alert.title || 'WICKET!');
      let enabledNow = false;
      try {
        enabledNow = localStorage.getItem(NOTIF_PREF_KEY) === 'true';
      } catch {
        enabledNow = false;
      }
      if (enabledNow && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        // When background Web Push is active and tab is hidden, let the server push fire without double-buzzing
        if (pushActiveRef.current && typeof document !== 'undefined' && document.hidden) {
          return;
        }
        const alertTag = `wicket-${alert.matchId || matchId}-${alert.seq}`;
        void showBrowserNotification(
          alert.title || 'Krikbuzz Live Wicket!',
          alert.body,
          alertTag,
          { renotify: !pushActiveRef.current }
        );
      }
    },
    [matchId, pushToast, showBrowserNotification]
  );

  // Sync mute/unmute preference immediately across all open browser tabs
  useEffect(() => {
    const onStorage = (e) => {
      if (e.key === NOTIF_PREF_KEY) {
        const enabled = readNotifPref();
        setNotifEnabled(enabled);
        if (!enabled) pushActiveRef.current = false;
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  // Keep real Web Push subscription synced on page load if user already opted in
  useEffect(() => {
    if (!notifEnabled) return;
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
    syncWebPushSubscription({ sendTest: false }).catch((err) => {
      console.warn('[push:sync]', err?.message || err);
    });
  }, [notifEnabled, syncWebPushSubscription]);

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
    const fetchMatches = () => {
      api
        .listMatches()
        .then((res) => {
          setMatches(res.matches || []);
          setBootError(null);
        })
        .catch((err) => {
          if (navigator.onLine) setBootError(err.message);
        });
    };
    fetchMatches();
    const id = setInterval(fetchMatches, 8000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    const t = setInterval(() => setTickSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, []);

  // Apply selected appearance theme to document root and persist in localStorage
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // ignore storage errors
    }
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', THEME_META_COLOR[theme] || '#070d18');
  }, [theme]);

  // Sync theme across open tabs
  useEffect(() => {
    const onStorage = (e) => {
      if (e.key === THEME_KEY && (e.newValue === 'dark' || e.newValue === 'light' || e.newValue === 'midnight')) {
        setTheme(e.newValue);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  // Close header dropdown menus on Escape or outside click
  useEffect(() => {
    if (!themeMenuOpen && !accountMenuOpen) return undefined;
    const onDocClick = (e) => {
      if (!e.target.closest?.('.header-menu-wrap')) {
        setThemeMenuOpen(false);
        setAccountMenuOpen(false);
      }
    };
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setThemeMenuOpen(false);
        setAccountMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [themeMenuOpen, accountMenuOpen]);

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
      pushToast('This browser does not support OS notifications. Open in Chrome/Edge for outside-app alerts.', 'error');
      return;
    }
    if (notifEnabled) {
      try {
        localStorage.setItem(NOTIF_PREF_KEY, 'false');
      } catch {
        // ignore storage errors
      }
      setNotifEnabled(false);
      pushActiveRef.current = false;
      // Unsubscribe server-side Web Push so closed-app alerts actually stop
      try {
        if ('serviceWorker' in navigator) {
          const reg = await navigator.serviceWorker.getRegistration();
          const sub = await reg?.pushManager?.getSubscription();
          if (sub) {
            const endpoint = sub.endpoint;
            await sub.unsubscribe().catch(() => {});
            await api.unsubscribePush(endpoint).catch(() => {});
          }
        }
      } catch {
        // ignore unsubscribe cleanup failures
      }
      pushToast('Outside-app notifications turned OFF (in-app alerts remain on).');
      return;
    }

    if (Notification.permission === 'denied') {
      pushToast('Notifications are blocked for this site. Tap the lock/shield icon in the address bar → Allow Notifications.', 'error');
      return;
    }

    let perm = Notification.permission;
    if (perm !== 'granted') {
      perm = await Notification.requestPermission();
    }

    if (perm !== 'granted') {
      try {
        localStorage.setItem(NOTIF_PREF_KEY, 'false');
      } catch {
        // ignore storage errors
      }
      setNotifEnabled(false);
      pushToast('Notification permission was not granted. Allow it in your browser site settings.', 'error');
      return;
    }

    try {
      localStorage.setItem(NOTIF_PREF_KEY, 'true');
    } catch {
      // ignore storage errors
    }
    setNotifEnabled(true);

    // 1. Try real server-side Web Push (works even when app/tab is closed!)
    let pushSent = false;
    try {
      const pushRes = await syncWebPushSubscription({ sendTest: true });
      if (pushRes.ok) {
        pushSent = true;
        pushToast('Background Web Push enabled! Sent a real test alert to your device.', 'info', 'Alerts On');
      } else {
        console.warn('[push:enable]', pushRes.reason);
      }
    } catch (err) {
      console.warn('[push:enable]', err?.message || err);
    }

    // 2. Fallback to immediate Service Worker notification (Android-safe) if Web Push test wasn't sent
    if (!pushSent) {
      const localRes = await showBrowserNotification(
        'Krikbuzz Live Alerts On',
        'You will get notified whenever a wicket falls!',
        'krikbuzz-test'
      );
      if (localRes.ok) {
        pushToast('Wicket alerts enabled via browser notification.', 'info', 'Alerts On');
      } else {
        pushToast(`OS notification blocked (${localRes.reason}). Open in Chrome and check site/phone notification settings.`, 'error');
      }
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
    setNavSection('home');
    setSearchOpen(false);
    const found = matches.find((m) => m.id === id);
    if (found?.category && found.category !== category) {
      setCategory(found.category);
    }
  }

  const upcomingForCategory = UPCOMING_FIXTURES.filter((u) => u.category === category);
  const searchResults = (() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return matches;
    return matches.filter(
      (m) =>
        m.title.toLowerCase().includes(q) ||
        m.teamA.toLowerCase().includes(q) ||
        m.teamB.toLowerCase().includes(q) ||
        m.teamAName.toLowerCase().includes(q) ||
        m.teamBName.toLowerCase().includes(q) ||
        m.venue.toLowerCase().includes(q) ||
        (m.scorecard?.innings || []).some((inn) =>
          [...(inn.batters || []), ...(inn.bowlers || [])].some((p) => p.name.toLowerCase().includes(q))
        )
    );
  })();

  return (
    <div className={`app-shell ${category === 'women' ? 'theme-women' : 'theme-men'}`}>
      <header className="topbar">
        <div className="brand">
          <BrandLogo size={38} />
          <div>
            <div className="brand-title">
              <span className="brand-name-text">Krikbuzz Live</span>
              <span className={`live-pill ${status === 'live' ? '' : 'offline'}`}>
                <span className="live-dot" aria-hidden="true" />
                <span className="live-pill-text">{status === 'live' ? 'Live' : status}</span>
              </span>
            </div>
            <div className="brand-sub">Real-time match centre · AI commentary &amp; Q&amp;A</div>
          </div>
        </div>

        <nav className="crex-top-nav" aria-label="Primary sections">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`crex-nav-link ${navSection === item.id ? 'active' : ''}`}
              onClick={() => setNavSection(item.id)}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="topbar-actions">
          <button
            type="button"
            className="crex-search-pill"
            onClick={() => setSearchOpen((v) => !v)}
            aria-label="Search matches, teams, and players"
          >
            <span aria-hidden="true">🔍</span>
            <span className="mobile-hide-label">Search</span>
          </button>

          <div className="header-menu-wrap">
            <button
              type="button"
              className="btn btn-sm btn-icon theme-symbol-btn"
              aria-haspopup="menu"
              aria-expanded={themeMenuOpen}
              aria-label={`Appearance theme: ${theme}`}
              title={`Theme: ${THEMES.find((t) => t.id === theme)?.label || theme}`}
              onClick={() => {
                setThemeMenuOpen((v) => !v);
                setAccountMenuOpen(false);
              }}
            >
              <span aria-hidden="true">{THEMES.find((t) => t.id === theme)?.icon || '☀️'}</span>
            </button>
            {themeMenuOpen && (
              <div className="header-dropdown-menu align-right" role="menu" aria-label="Appearance theme">
                {THEMES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    role="menuitemradio"
                    aria-checked={theme === t.id}
                    className={`header-menu-item ${theme === t.id ? 'active' : ''}`}
                    onClick={() => {
                      setTheme(t.id);
                      setThemeMenuOpen(false);
                    }}
                  >
                    <span aria-hidden="true">{t.icon}</span>
                    <span>{t.label}</span>
                    {theme === t.id && <span className="menu-check" aria-hidden="true">✓</span>}
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            className={`btn btn-sm btn-icon ${notifEnabled ? 'active' : ''}`}
            onClick={toggleNotifications}
            aria-label={notifEnabled ? 'Turn off outside-app wicket alerts' : 'Turn on outside-app wicket alerts'}
            title={notifEnabled ? 'Desktop wicket alerts ON (click to mute)' : 'Desktop wicket alerts OFF (click to enable)'}
          >
            <span aria-hidden="true">{notifEnabled ? '🔔' : '🔕'}</span>
            <span className="mobile-hide-label">{notifEnabled ? 'Alerts On' : 'Alerts Off'}</span>
          </button>

          {authState.user ? (
            <div className="header-menu-wrap">
              <button
                type="button"
                className={`chip account-pill-btn ${authState.user.role === 'admin' ? 'role-admin' : ''}`}
                aria-haspopup="menu"
                aria-expanded={accountMenuOpen}
                onClick={() => {
                  setAccountMenuOpen((v) => !v);
                  setThemeMenuOpen(false);
                }}
              >
                <span>
                  {authState.user.name}
                  <span className="account-role-suffix"> · {authState.user.role}</span>
                </span>
                <span className="caret-sm" aria-hidden="true">▾</span>
              </button>
              {accountMenuOpen && (
                <div className="header-dropdown-menu align-right" role="menu" aria-label="Account menu">
                  <div className="header-menu-info">
                    <div className="header-menu-name">{authState.user.name}</div>
                    <div className="header-menu-email">{authState.user.email}</div>
                  </div>
                  <div className="header-menu-divider" />
                  <button
                    type="button"
                    role="menuitem"
                    className="header-menu-item danger"
                    onClick={() => {
                      setAccountMenuOpen(false);
                      handleLogout();
                    }}
                  >
                    <span aria-hidden="true">↩</span>
                    <span>Log out</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <button type="button" className="btn btn-sm btn-primary" onClick={() => setShowAuth(true)}>
              Log in
            </button>
          )}
        </div>
      </header>

      {searchOpen && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Search matches, teams, and players"
          onClick={(e) => { if (e.target === e.currentTarget) setSearchOpen(false); }}
        >
          <div className="modal-card" style={{ maxWidth: 520 }}>
            <div className="card-header">
              <h2 className="card-title">Search Matches, Teams &amp; Players</h2>
              <button type="button" className="toast-close" onClick={() => setSearchOpen(false)} aria-label="Close search">×</button>
            </div>
            <input
              type="search"
              autoFocus
              className="text-input"
              style={{ width: '100%', marginBottom: 12 }}
              placeholder="Search e.g. IND-W, Mandhana, Bumrah, Mumbai…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 300, overflowY: 'auto' }}>
              {searchResults.length === 0 ? (
                <div className="empty-state" style={{ padding: 14 }}>No matches found for &ldquo;{searchQuery}&rdquo;.</div>
              ) : (
                searchResults.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    className="search-result-row"
                    onClick={() => handleMatchSelect(m.id)}
                  >
                    <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <CountryMap team={m.teamA} size={24} />
                      <CountryMap team={m.teamB} size={24} />
                      <strong>{m.title}</strong>
                    </span>
                    <span className={`category-pill ${m.category === 'women' ? 'cat-women' : 'cat-men'}`}>
                      {m.category === 'women' ? "WOMEN'S" : "MEN'S"}
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      <main id="main-content">
        {/* Top Matches header bar + Men's/Women's Switcher + Cricket Schedule link */}
        <section className="category-bar" aria-label="Top Matches and category switcher">
          <div className="top-matches-head-row">
            <div className="top-matches-title-line">
              <span className="top-matches-title">
                Top Matches <span className="crex-live-inline">• Live ({matches.filter((m) => m.isDemo).length})</span>
              </span>
              <button type="button" className="crex-link-btn" onClick={() => setNavSection('fixtures')}>
                Cricket Schedule ›
              </button>
            </div>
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

              {/* Upcoming Countdown Match Cards (matches CREX carousel) */}
              {upcomingForCategory.map((u) => (
                <button
                  key={u.id}
                  type="button"
                  className="crex-match-card crex-upcoming-card"
                  onClick={() => setNavSection('fixtures')}
                >
                  <div className="crex-card-top">
                    <span>{u.format}, {u.venue}</span>
                  </div>
                  <div className="crex-card-body">
                    <div className="crex-card-teams">
                      <div className="crex-team-row">
                        <CountryMap team={u.teamA} size={24} />
                        <span className="crex-team-code" style={{ minWidth: 'auto' }}>{u.teamAName}</span>
                      </div>
                      <div className="crex-team-row">
                        <CountryMap team={u.teamB} size={24} />
                        <span className="crex-team-code" style={{ minWidth: 'auto' }}>{u.teamBName}</span>
                      </div>
                    </div>
                    <div className="crex-card-status" style={{ minWidth: 88, flexDirection: 'column', gap: 2 }}>
                      <span className="crex-starting-label">Starting In</span>
                      <span className="crex-countdown tabular">{formatCountdown(u.offsetSeconds - tickSeconds)}</span>
                    </div>
                  </div>
                  <div className="crex-card-foot" style={{ color: '#94a3b8' }}>Upcoming Fixture</div>
                </button>
              ))}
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

        {navSection === 'series' && (
          <SeriesView matches={matches} category={category} onOpenMatch={handleMatchSelect} />
        )}
        {navSection === 'teams' && (
          <TeamsView matches={matches} category={category} onOpenMatch={handleMatchSelect} />
        )}
        {navSection === 'fixtures' && (
          <FixturesView matches={matches} category={category} tickSeconds={tickSeconds} onOpenMatch={handleMatchSelect} />
        )}
        {navSection === 'stats' && (
          <StatsCornerView matches={matches} category={category} />
        )}
        {navSection === 'rankings' && (
          <RankingsView matches={matches} category={category} />
        )}
        {navSection === 'news' && (
          <FeaturedNewsSection matches={matches} onOpenMatch={handleMatchSelect} showAll />
        )}

        {navSection === 'home' && (
          <>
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
            {activeTab === 'squads' && (
              <SquadsPanel scorecard={scorecard} matchInfo={currentMatchInfo} />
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

        <FeaturedNewsSection
          matches={matches}
          onOpenMatch={handleMatchSelect}
          onViewAll={() => setNavSection('news')}
        />
          </>
        )}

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
