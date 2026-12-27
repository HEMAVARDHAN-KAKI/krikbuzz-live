import React from 'react';

/**
 * Custom Krikbuzz Live brand crest:
 * Crimson cricket ball with stitched seam, electric live lightning bolt, and glowing live dot.
 */
export default function BrandLogo({ size = 36 }) {
  return (
    <svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      className="brand-logo-svg"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="kb-bg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#0f172a" />
          <stop offset="100%" stopColor="#1e293b" />
        </linearGradient>
        <radialGradient id="kb-ball" cx="35%" cy="30%" r="72%">
          <stop offset="0%" stopColor="#f87171" />
          <stop offset="48%" stopColor="#dc2626" />
          <stop offset="100%" stopColor="#7f1d1d" />
        </radialGradient>
        <linearGradient id="kb-bolt" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="100%" stopColor="#f59e0b" />
        </linearGradient>
      </defs>

      {/* Rounded badge container */}
      <rect x="2" y="2" width="60" height="60" rx="16" fill="url(#kb-bg)" stroke="#38bdf8" strokeOpacity="0.45" strokeWidth="2.2" />

      {/* Cricket ball */}
      <circle cx="31" cy="33" r="19.5" fill="url(#kb-ball)" />

      {/* Stitched cricket ball seam */}
      <path
        d="M17 20 C24 28, 24 38, 17 46"
        fill="none"
        stroke="#fef3c7"
        strokeWidth="2"
        strokeDasharray="3 2.5"
        strokeLinecap="round"
        opacity="0.92"
      />
      <path
        d="M45 20 C38 28, 38 38, 45 46"
        fill="none"
        stroke="#fef3c7"
        strokeWidth="2"
        strokeDasharray="3 2.5"
        strokeLinecap="round"
        opacity="0.92"
      />

      {/* Electric live bolt cutting across center */}
      <path
        d="M34.5 16 L24 34 H31.5 L28 50 L40 31 H32.2 Z"
        fill="url(#kb-bolt)"
        stroke="#0f172a"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />

      {/* Live pulsing beacon dot */}
      <circle cx="51" cy="13" r="6" fill="#10b981" stroke="#0f172a" strokeWidth="2" className="logo-live-dot" />
    </svg>
  );
}
