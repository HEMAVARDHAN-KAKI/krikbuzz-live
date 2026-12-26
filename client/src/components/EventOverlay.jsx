import React, { useEffect, useRef, useState } from 'react';

const PARTICLES = [
  { x: '-90px', y: '-52px', delay: '0s', color: '#fde047' },
  { x: '96px', y: '-48px', delay: '0.04s', color: '#e879f9' },
  { x: '-115px', y: '8px', delay: '0.02s', color: '#c084fc' },
  { x: '115px', y: '14px', delay: '0.06s', color: '#38bdf8' },
  { x: '-58px', y: '44px', delay: '0.05s', color: '#fde047' },
  { x: '62px', y: '42px', delay: '0.03s', color: '#f472b6' },
  { x: '-30px', y: '-62px', delay: '0.01s', color: '#fff' },
  { x: '34px', y: '-58px', delay: '0.07s', color: '#fde047' },
];

/**
 * CREX-inspired high-impact live event overlay displayed inside the Scoreboard hero.
 * Plays crisp 60fps animations for SIX, FOUR, WICKET, EXTRAS, and regular balls.
 */
export default function EventOverlay({ ball }) {
  const [active, setActive] = useState(null);
  const lastSeqRef = useRef(null);

  useEffect(() => {
    if (!ball?.seq) return undefined;
    // Skip animating the already-played ball on initial page load
    if (lastSeqRef.current === null) {
      lastSeqRef.current = ball.seq;
      return undefined;
    }
    if (ball.seq === lastSeqRef.current) return undefined;
    lastSeqRef.current = ball.seq;

    let kind = 'dot';
    let headline = 'DOT BALL';
    let sub = `${ball.bowler} keeps it tight`;
    let duration = 1200;

    if (ball.isWicket) {
      kind = 'wicket';
      headline = 'WICKET!';
      sub = `${ball.batter} · ${ball.wicketType || 'OUT'} b ${ball.bowler}`;
      duration = 2100;
    } else if (ball.extraType === 'wide') {
      kind = 'extra';
      headline = ball.extras > 1 ? `${ball.extras} WIDES` : 'WIDE BALL';
      sub = `${ball.bowler} · Re-bowl delivery`;
      duration = 1400;
    } else if (ball.extraType === 'noball') {
      kind = 'extra';
      headline = 'NO BALL!';
      sub = `${ball.bowler} · ${ball.totalRuns} extra run${ball.totalRuns === 1 ? '' : 's'}`;
      duration = 1600;
    } else if (ball.runs === 6) {
      kind = 'six';
      headline = 'SIX!';
      sub = `${ball.batter} launches ${ball.bowler} over the ropes`;
      duration = 2100;
    } else if (ball.runs === 4) {
      kind = 'four';
      headline = 'FOUR!';
      sub = `${ball.batter} cracks it to the fence`;
      duration = 1900;
    } else if (ball.runs > 0) {
      kind = 'run';
      headline = `+${ball.runs} RUN${ball.runs === 1 ? '' : 'S'}`;
      sub = `${ball.batter} off ${ball.bowler}`;
      duration = 1100;
    }

    setActive({ seq: ball.seq, kind, headline, sub });
    const t = setTimeout(() => setActive(null), duration);
    return () => clearTimeout(t);
  }, [ball?.seq]);

  if (!active || active.kind === 'dot' || active.kind === 'run') return null;

  return (
    <div
      key={active.seq}
      className={`crex-event-overlay crex-${active.kind}`}
      aria-hidden="true"
    >
      {/* Background motion accents */}
      {active.kind === 'four' && (
        <div className="crex-speed-lines">
          <span /><span /><span /><span />
        </div>
      )}

      {active.kind === 'six' && (
        <>
          <svg className="crex-ball-arc" viewBox="0 0 280 90" fill="none">
            <path
              className="crex-arc-path"
              d="M20 78 Q140 -10 260 68"
              stroke="url(#sixGrad)"
              strokeWidth="3"
              strokeLinecap="round"
              strokeDasharray="6 6"
            />
            <circle className="crex-flying-ball" r="6" fill="#fde047">
              <animateMotion
                dur="0.85s"
                fill="freeze"
                path="M20 78 Q140 -10 260 68"
              />
            </circle>
            <defs>
              <linearGradient id="sixGrad" x1="0" y1="0" x2="280" y2="0" gradientUnits="userSpaceOnUse">
                <stop stopColor="#a855f7" stopOpacity="0.1" />
                <stop offset="0.5" stopColor="#e879f9" />
                <stop offset="1" stopColor="#fde047" />
              </linearGradient>
            </defs>
          </svg>
          <div className="crex-particles">
            {PARTICLES.map((p, idx) => (
              <span
                key={idx}
                style={{
                  '--tx': p.x,
                  '--ty': p.y,
                  '--delay': p.delay,
                  background: p.color,
                }}
              />
            ))}
          </div>
        </>
      )}

      {active.kind === 'wicket' && (
        <div className="crex-stumps" aria-hidden="true">
          <span className="stump s1" />
          <span className="stump s2" />
          <span className="stump s3" />
          <span className="bail b1" />
          <span className="bail b2" />
        </div>
      )}

      <div className="crex-event-content">
        <div className="crex-event-headline">{active.headline}</div>
        <div className="crex-event-sub">{active.sub}</div>
      </div>
    </div>
  );
}
