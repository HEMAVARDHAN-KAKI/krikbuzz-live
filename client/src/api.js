const TOKEN_KEY = 'krikbuzz_token';
const USER_KEY = 'krikbuzz_user';
const SNAPSHOT_PREFIX = 'krikbuzz_snapshot_';

// Optional external backend origin when frontend is hosted on Vercel.
// Uses VITE_API_URL if set; on *.vercel.app falls back to the live Render backend.
const DEFAULT_RENDER_BACKEND = 'https://krikbuzz-live-8rjy.onrender.com';
const isVercelHost =
  typeof window !== 'undefined' && /\.vercel\.app$/i.test(window.location.hostname);

export const API_BASE = (
  import.meta.env.VITE_API_URL || (isVercelHost ? DEFAULT_RENDER_BACKEND : '')
).replace(/\/+$/, '');

export function getWsBaseUrl() {
  const explicit = (import.meta.env.VITE_WS_URL || '').replace(/\/+$/, '');
  if (explicit) return explicit;
  if (API_BASE) {
    return API_BASE.replace(/^http/i, (m) => (m.toLowerCase() === 'https' ? 'wss' : 'ws'));
  }
  const proto = window.location.protocol === 'https:' ? 'wss' : 'ws';
  return `${proto}://${window.location.host}`;
}

export function getStoredAuth() {
  try {
    const token = localStorage.getItem(TOKEN_KEY);
    const rawUser = localStorage.getItem(USER_KEY);
    return { token: token || null, user: rawUser ? JSON.parse(rawUser) : null };
  } catch {
    return { token: null, user: null };
  }
}

export function setStoredAuth(token, user) {
  if (token && user) {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  } else {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  }
}

export function saveOfflineSnapshot(matchId, scorecard) {
  try {
    if (!matchId || !scorecard) return;
    localStorage.setItem(
      `${SNAPSHOT_PREFIX}${matchId}`,
      JSON.stringify({ savedAt: Date.now(), scorecard })
    );
  } catch {
    // ignore storage quota errors
  }
}

export function loadOfflineSnapshot(matchId) {
  try {
    const raw = localStorage.getItem(`${SNAPSHOT_PREFIX}${matchId}`);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export async function apiRequest(path, { method = 'GET', body, token } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const targetUrl = path.startsWith('http') ? path : `${API_BASE}${path}`;
  const res = await fetch(targetUrl, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }

  if (!res.ok) {
    const err = new Error(data?.error || `Request failed (HTTP ${res.status})`);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

export const api = {
  health: () => apiRequest('/api/health'),
  signup: (payload) => apiRequest('/api/auth/signup', { method: 'POST', body: payload }),
  login: (payload) => apiRequest('/api/auth/login', { method: 'POST', body: payload }),
  me: (token) => apiRequest('/api/auth/me', { token }),
  listMatches: () => apiRequest('/api/matches'),
  getMatch: (id) => apiRequest(`/api/matches/${encodeURIComponent(id)}`),
  getBallsSince: (id, since = 0) => apiRequest(`/api/matches/${encodeURIComponent(id)}/balls?since=${since}`),
  getLeaderboard: (id) => apiRequest(`/api/matches/${encodeURIComponent(id)}/leaderboard`),
  getMyPredictions: (id, token) => apiRequest(`/api/matches/${encodeURIComponent(id)}/predictions/me`, { token }),
  submitPrediction: (id, payload, token) =>
    apiRequest(`/api/matches/${encodeURIComponent(id)}/predictions`, { method: 'POST', body: payload, token }),
  getChat: (id) => apiRequest(`/api/matches/${encodeURIComponent(id)}/chat`),
  sendChat: (id, text, token) =>
    apiRequest(`/api/matches/${encodeURIComponent(id)}/chat`, { method: 'POST', body: { text }, token }),
  askMatch: (id, question, token) =>
    apiRequest(`/api/matches/${encodeURIComponent(id)}/ask`, { method: 'POST', body: { question }, token }),
  simulate: (id, payload, token) =>
    apiRequest(`/api/matches/${encodeURIComponent(id)}/simulate`, { method: 'POST', body: payload, token }),
  getVapidPublicKey: () => apiRequest('/api/push/vapid-public-key'),
  savePushSub: (id, sub, token) =>
    apiRequest(`/api/matches/${encodeURIComponent(id)}/push-subscribe`, { method: 'POST', body: sub, token }),
  sendTestPush: (id, sub) =>
    apiRequest(`/api/matches/${encodeURIComponent(id)}/push-test`, { method: 'POST', body: sub }),
  unsubscribePush: (endpoint) =>
    apiRequest('/api/push/unsubscribe', { method: 'POST', body: { endpoint } }),
};
