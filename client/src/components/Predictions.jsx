import React, { useEffect, useState } from 'react';
import { api } from '../api.js';

const BUCKET_OPTIONS = [
  { id: '0-5', label: '0–5', desc: 'Quiet / wicket over' },
  { id: '6-10', label: '6–10', desc: 'Steady over' },
  { id: '11+', label: '11+', desc: 'Big hitting over' },
];

export default function Predictions({
  matchId,
  scorecard,
  user,
  token,
  leaderboard,
  onRequireAuth,
  onLeaderboardRefresh,
}) {
  const [selectedBucket, setSelectedBucket] = useState('6-10');
  const [myPredictions, setMyPredictions] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const nextTarget = scorecard?.nextPredictable;

  useEffect(() => {
    if (!token || !matchId) {
      setMyPredictions([]);
      return;
    }
    api
      .getMyPredictions(matchId, token)
      .then((res) => setMyPredictions(res.predictions || []))
      .catch(() => {});
  }, [matchId, token, scorecard?.lastSeq, leaderboard]);

  const alreadyPredictedCurrent =
    nextTarget &&
    myPredictions.some((p) => p.innings === nextTarget.innings && p.over === nextTarget.over);

  async function handleSubmit() {
    if (!user || !token) {
      onRequireAuth();
      return;
    }
    if (!nextTarget) return;

    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await api.submitPrediction(
        matchId,
        { innings: nextTarget.innings, over: nextTarget.over, bucket: selectedBucket },
        token
      );
      setMyPredictions((prev) => [res.prediction, ...prev]);
      setFeedback({
        type: 'ok',
        text: `Locked in "${selectedBucket}" for Innings ${nextTarget.innings}, Over ${nextTarget.over}!`,
      });
      onLeaderboardRefresh?.();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Predict the Next Over</h2>
            <div className="card-sub">
              Exact bucket: <strong>10 pts</strong> · Adjacent bucket: <strong>3 pts</strong> · Locks on first ball
            </div>
          </div>
          {nextTarget && (
            <span className="chip ok">
              Inn {nextTarget.innings} · Over {nextTarget.over} OPEN
            </span>
          )}
        </div>

        {!nextTarget ? (
          <div className="empty-state">
            {scorecard?.status === 'completed'
              ? 'Match completed! Next loop opens predictions automatically.'
              : 'All overs in this innings have started. Waiting for next innings.'}
          </div>
        ) : (
          <>
            <div className="bucket-grid" role="radiogroup" aria-label="Select runs bucket">
              {BUCKET_OPTIONS.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  role="radio"
                  aria-checked={selectedBucket === b.id}
                  className={`bucket-btn ${selectedBucket === b.id ? 'selected' : ''}`}
                  disabled={Boolean(alreadyPredictedCurrent) || submitting}
                  onClick={() => setSelectedBucket(b.id)}
                >
                  <span className="bucket-range tabular">{b.label}</span>
                  <span className="bucket-desc">{b.desc}</span>
                </button>
              ))}
            </div>

            {alreadyPredictedCurrent ? (
              <div className="status-note info">
                You already locked your pick for Innings {nextTarget.innings}, Over {nextTarget.over}. Scored automatically when the over ends.
              </div>
            ) : (
              <button
                type="button"
                className="btn btn-emerald"
                style={{ width: '100%' }}
                disabled={submitting}
                onClick={handleSubmit}
              >
                {!user
                  ? 'Log in to Lock Prediction'
                  : submitting
                  ? 'Locking…'
                  : `Lock "${selectedBucket}" for Over ${nextTarget.over}`}
              </button>
            )}

            {feedback && (
              <div className={`status-note ${feedback.type}`} role="status">
                {feedback.text}
              </div>
            )}
          </>
        )}

        {user && myPredictions.length > 0 && (
          <div style={{ marginTop: 14 }}>
            <div className="card-sub" style={{ fontWeight: 700, marginBottom: 6 }}>
              Your predictions (this cycle)
            </div>
            <div className="pred-list">
              {myPredictions.map((p) => (
                <div key={p.id} className="pred-row">
                  <span>
                    Inn {p.innings} · Over {p.over} · Pick <strong>{p.bucket}</strong>
                  </span>
                  {p.scored ? (
                    <span className={`outcome-badge outcome-${p.outcome} tabular`}>
                      {p.actualRuns} runs ({p.actualBucket}) · +{p.points} pts
                    </span>
                  ) : (
                    <span className="outcome-badge outcome-pending">Pending</span>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Live Leaderboard</h2>
            <div className="card-sub">Updated live whenever an over finishes</div>
          </div>
          <span className="chip tabular">{leaderboard.length} fans</span>
        </div>

        {leaderboard.length === 0 ? (
          <div className="empty-state">
            No scored predictions yet. Be the first fan on the board!
          </div>
        ) : (
          <div>
            {leaderboard.map((entry) => (
              <div
                key={entry.userId}
                className={`lb-row ${user?.id === entry.userId ? 'me' : ''}`}
              >
                <span className="lb-rank tabular">#{entry.rank}</span>
                <div>
                  <div style={{ fontWeight: 700 }}>
                    {entry.name} {user?.id === entry.userId && <span className="chip">You</span>}
                  </div>
                  <div className="card-sub tabular">
                    {entry.exactHits} exact · {entry.closeHits} close · {entry.totalPredictions} picks
                  </div>
                </div>
                <span className="lb-pts tabular">{entry.points} pts</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
