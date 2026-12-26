import React, { useEffect, useRef, useState } from 'react';
import { api } from '../api.js';

export default function FanChat({ matchId, messages, user, token, onRequireAuth }) {
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const endRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length]);

  async function handleSend(e) {
    e.preventDefault();
    if (!user || !token) {
      onRequireAuth();
      return;
    }
    const clean = text.trim();
    if (!clean) return;

    setSending(true);
    setFeedback(null);
    try {
      await api.sendChat(matchId, clean, token);
      setText('');
    } catch (err) {
      const label =
        err.status === 422
          ? `Blocked by moderation: ${err.data?.reason || err.message}`
          : err.status === 429
          ? err.message
          : err.message;
      setFeedback({ type: 'error', text: label });
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="card">
      <div className="card-header">
        <div>
          <h2 className="card-title">Live Fan Chat</h2>
          <div className="card-sub">Rate limit: 5 msgs / 10s · AI moderation blocks abuse (HTTP 422)</div>
        </div>
        <span className="chip tabular">{messages.length} msgs</span>
      </div>

      <div className="messages-box" role="log" aria-live="polite" aria-label="Fan chat messages">
        {messages.length === 0 ? (
          <div className="empty-state">
            Stadium is quiet! Say hello and cheer your team.
          </div>
        ) : (
          messages.map((m) => (
            <div
              key={m.id}
              className={`chat-bubble ${user?.id === m.userId ? 'mine' : ''}`}
            >
              <div className="chat-meta">
                <span>
                  <span className="chat-user">{m.userName}</span>
                  {m.userRole === 'admin' && <span className="ai-tag" style={{ color: '#f9a8d4', background: 'rgba(244,114,182,0.16)' }}>ADMIN</span>}
                </span>
                <time dateTime={m.timestamp}>
                  {new Date(m.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </time>
              </div>
              <div className="chat-text">{m.text}</div>
            </div>
          ))
        )}
        <div ref={endRef} />
      </div>

      <form className="compose-row" onSubmit={handleSend}>
        <label htmlFor="chat-input" className="sr-only">Fan chat message</label>
        <input
          id="chat-input"
          className="text-input"
          type="text"
          maxLength={400}
          placeholder={user ? 'Drop a cheer for the squad…' : 'Log in to join the chat…'}
          value={text}
          onChange={(e) => setText(e.target.value)}
          disabled={sending}
        />
        <button type="submit" className="btn btn-primary" disabled={sending || (user && !text.trim())}>
          {!user ? 'Log in' : sending ? '…' : 'Send'}
        </button>
      </form>

      {feedback && (
        <div className={`status-note ${feedback.type}`} role="alert">
          {feedback.text}
        </div>
      )}
    </div>
  );
}
