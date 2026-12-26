import React, { useState } from 'react';
import { api } from '../api.js';

export default function AuthModal({ onClose, onSuccess }) {
  const [mode, setMode] = useState('login'); // login | signup
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  async function handleSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res =
        mode === 'signup'
          ? await api.signup({ name: name.trim(), email: email.trim(), password })
          : await api.login({ email: email.trim(), password });
      onSuccess(res.token, res.user);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function fillAdminDemo() {
    setMode('login');
    setEmail('admin@krikbuzz.live');
    setPassword('Admin@123!');
  }

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-card">
        <div className="card-header" style={{ marginBottom: 14 }}>
          <h2 id="auth-modal-title" className="card-title" style={{ fontSize: 18 }}>
            {mode === 'login' ? 'Log in to Krikbuzz Live' : 'Create Fan Account'}
          </h2>
          <button type="button" className="toast-close" onClick={onClose} aria-label="Close modal">
            ×
          </button>
        </div>

        <div style={{ display: 'flex', gap: 6, marginBottom: 14 }}>
          <button
            type="button"
            className={`btn btn-sm ${mode === 'login' ? 'btn-primary' : ''}`}
            style={{ flex: 1 }}
            onClick={() => { setMode('login'); setError(null); }}
          >
            Log in
          </button>
          <button
            type="button"
            className={`btn btn-sm ${mode === 'signup' ? 'btn-primary' : ''}`}
            style={{ flex: 1 }}
            onClick={() => { setMode('signup'); setError(null); }}
          >
            Sign up (Fan)
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          {mode === 'signup' && (
            <div className="form-field">
              <label htmlFor="auth-name">Display name</label>
              <input
                id="auth-name"
                className="text-input"
                type="text"
                required
                minLength={2}
                placeholder="e.g. Aarav"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
          )}

          <div className="form-field">
            <label htmlFor="auth-email">Email</label>
            <input
              id="auth-email"
              className="text-input"
              type="email"
              required
              autoComplete="email"
              placeholder="fan@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className="form-field">
            <label htmlFor="auth-password">Password</label>
            <input
              id="auth-password"
              className="text-input"
              type="password"
              required
              minLength={6}
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
              placeholder="Min 6 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          {error && (
            <div className="status-note error" role="alert" style={{ marginBottom: 10 }}>
              {error}
            </div>
          )}

          <button type="submit" className="btn btn-emerald" style={{ width: '100%' }} disabled={busy}>
            {busy ? 'Please wait…' : mode === 'login' ? 'Log in' : 'Create Account'}
          </button>
        </form>

        <div className="card-sub" style={{ marginTop: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <span>Demo admin: <code>admin@krikbuzz.live</code></span>
          <button type="button" className="btn btn-sm" onClick={fillAdminDemo}>
            Fill Admin
          </button>
        </div>
      </div>
    </div>
  );
}
