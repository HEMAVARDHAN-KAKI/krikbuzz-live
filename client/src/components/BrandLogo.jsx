import React from 'react';

/**
 * Krikbuzz Live brand crest:
 * Iconic action emblem — blazing crimson cricket ball slamming into wooden wickets,
 * shattering middle stump, flying bails, golden impact sparks, and emerald live dot.
 */
export default function BrandLogo({ size = 38 }) {
  return (
    <svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      className="brand-logo-svg"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="wk-bg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#081221" />
          <stop offset="55%" stopColor="#122643" />
          <stop offset="100%" stopColor="#070e1a" />
        </linearGradient>
        <linearGradient id="wk-rim" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#38bdf8" />
          <stop offset="55%" stopColor="#10b981" />
          <stop offset="100%" stopColor="#f59e0b" />
        </linearGradient>
        <linearGradient id="wk-wood" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#fde68a" />
          <stop offset="55%" stopColor="#eab308" />
          <stop offset="100%" stopColor="#b45309" />
        </linearGradient>
        <radialGradient id="wk-ball" cx="35%" cy="32%" r="70%">
          <stop offset="0%" stopColor="#fca5a5" />
          <stop offset="45%" stopColor="#dc2626" />
          <stop offset="100%" stopColor="#7f1d1d" />
        </radialGradient>
        <linearGradient id="wk-speed" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#ef4444" stopOpacity="0" />
          <stop offset="100%" stopColor="#fde047" stopOpacity="0.95" />
        </linearGradient>
      </defs>

      {/* Rounded stadium crest */}
      <rect x="2" y="2" width="60" height="60" rx="16" fill="url(#wk-bg)" stroke="url(#wk-rim)" strokeWidth="2.3" />

      {/* Ground crease line */}
      <line x1="18" y1="53" x2="54" y2="53" stroke="#38bdf8" strokeWidth="1.6" strokeLinecap="round" opacity="0.45" />

      {/* Wooden stumps (middle stump knocked back by impact!) */}
      <g>
        {/* Left stump slightly jolted */}
        <rect x="28" y="20" width="4.6" height="33" rx="2.2" fill="url(#wk-wood)" transform="rotate(-7 30 53)" />
        {/* Right stump jolted */}
        <rect x="44" y="20" width="4.6" height="33" rx="2.2" fill="url(#wk-wood)" transform="rotate(8 46 53)" />
        {/* Middle stump knocked sharply back */}
        <rect x="36" y="19" width="4.8" height="34" rx="2.2" fill="url(#wk-wood)" transform="rotate(24 38 53)" />
      </g>

      {/* Both bails flying up into the air */}
      <g>
        <rect x="20" y="12" width="11" height="3.2" rx="1.6" fill="#fef08a" stroke="#92400e" strokeWidth="0.7" transform="rotate(-32 25.5 13.6)" />
        <rect x="37" y="9.5" width="11" height="3.2" rx="1.6" fill="#fef08a" stroke="#92400e" strokeWidth="0.7" transform="rotate(38 42.5 11.1)" />
      </g>

      {/* Speed streaks trailing behind incoming ball */}
      <line x1="6" y1="31" x2="21" y2="33" stroke="url(#wk-speed)" strokeWidth="2.6" strokeLinecap="round" />
      <line x1="8" y1="37" x2="22" y2="36.5" stroke="#38bdf8" strokeWidth="1.5" strokeLinecap="round" opacity="0.65" />

      {/* Golden impact starburst right at collision point */}
      <g transform="translate(31 33)">
        <path
          d="M0 -9 L2.2 -3 L8.5 -5 L4 -0.3 L9 4 L2.6 3.5 L1.2 9.5 L-1.8 3.6 L-8 6 L-4.5 0.5 L-8.5 -4.5 L-2.4 -2.8 Z"
          fill="#fef08a"
          opacity="0.92"
        />
      </g>

      {/* Blazing crimson cricket ball hitting the wickets */}
      <circle cx="24" cy="34.5" r="7.6" fill="url(#wk-ball)" stroke="#fff" strokeWidth="0.9" />
      <path d="M18.6 30.2 Q24 34.5 29.4 38.8" fill="none" stroke="#fef3c7" strokeWidth="1.3" strokeDasharray="2.1 1.6" strokeLinecap="round" />

      {/* Live pulsing green dot */}
      <circle cx="53.5" cy="11.5" r="4.8" fill="#10b981" stroke="#081221" strokeWidth="1.8" className="logo-live-dot" />
    </svg>
  );
}
