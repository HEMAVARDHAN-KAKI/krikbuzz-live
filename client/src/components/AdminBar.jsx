import React, { useState } from 'react';
import { api } from '../api.js';

export default function AdminBar({ matchId, token, onNotice }) {
  const [busy, setBusy] = useState(false);

  async function trigger(payload, label) {
    setBusy(true);
    try {
      await api.simulate(matchId, payload, token);
      onNotice?.(label);
    } catch (err) {
      onNotice?.(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="admin-bar" role="region" aria-label="Admin match simulator controls">
      <span className="admin-bar-label">Admin Controls · /simulate</span>
      <div className="admin-actions">
        <button type="button" className="btn btn-sm" disabled={busy} onClick={() => trigger({ action: 'ball' }, 'Simulated 1 ball')}>
          +1 Ball
        </button>
        <button type="button" className="btn btn-sm" disabled={busy} onClick={() => trigger({ action: 'ball', outcome: '6' }, 'Simulated SIX!')}>
          SIX
        </button>
        <button type="button" className="btn btn-sm btn-danger" disabled={busy} onClick={() => trigger({ action: 'ball', outcome: 'wicket' }, 'Simulated WICKET!')}>
          Wicket
        </button>
        <button type="button" className="btn btn-sm" disabled={busy} onClick={() => trigger({ action: 'ball', outcome: 'wide' }, 'Simulated Wide')}>
          Wide
        </button>
        <button type="button" className="btn btn-sm" disabled={busy} onClick={() => trigger({ action: 'over' }, 'Simulated full over')}>
          +1 Over
        </button>
        <button type="button" className="btn btn-sm" disabled={busy} onClick={() => trigger({ action: 'reset' }, 'Started new cycle')}>
          New Cycle
        </button>
      </div>
    </div>
  );
}
