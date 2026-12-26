import React from 'react';

export default function ToastStack({ toasts, onDismiss }) {
  if (!toasts.length) return null;
  return (
    <div className="toast-stack" aria-live="assertive" aria-atomic="true">
      {toasts.map((t) => (
        <div key={t.id} className={`toast ${t.kind === 'wicket' ? 'wicket' : ''}`} role="status">
          <div>
            {t.title && <div style={{ fontWeight: 800, marginBottom: 2 }}>{t.title}</div>}
            <div>{t.body}</div>
          </div>
          <button
            type="button"
            className="toast-close"
            onClick={() => onDismiss(t.id)}
            aria-label="Dismiss notification"
          >
            ×
          </button>
        </div>
      ))}
    </div>
  );
}
