import React from 'react';

/**
 * Krikbuzz Live brand crest:
 * Iconic stylish wristy flick-shot silhouette (KL Rahul-inspired follow-through)
 * with India-blue batting silhouette, sweeping golden arc, crimson ball, and live beacon dot.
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
        <linearGradient id="kb-fl-bg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#0b1528" />
          <stop offset="60%" stopColor="#12284a" />
          <stop offset="100%" stopColor="#0a1222" />
        </linearGradient>
        <linearGradient id="kb-fl-rim" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#38bdf8" />
          <stop offset="50%" stopColor="#60a5fa" />
          <stop offset="100%" stopColor="#f59e0b" />
        </linearGradient>
        <linearGradient id="kb-fl-arc" x1="0%" y1="100%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.15" />
          <stop offset="60%" stopColor="#fde047" stopOpacity="0.92" />
          <stop offset="100%" stopColor="#ffffff" />
        </linearGradient>
        <radialGradient id="kb-fl-ball" cx="35%" cy="32%" r="70%">
          <stop offset="0%" stopColor="#f87171" />
          <stop offset="55%" stopColor="#dc2626" />
          <stop offset="100%" stopColor="#7f1d1d" />
        </radialGradient>
      </defs>

      {/* Rounded stadium crest */}
      <rect x="2" y="2" width="60" height="60" rx="16" fill="url(#kb-fl-bg)" stroke="url(#kb-fl-rim)" strokeWidth="2.2" />

      {/* Subtle stadium floodlight halo */}
      <ellipse cx="32" cy="54" rx="20" ry="4" fill="#38bdf8" opacity="0.18" />

      {/* Wristy flick-shot golden trajectory arc */}
      <path
        d="M27 39 Q39 30 50 17"
        fill="none"
        stroke="url(#kb-fl-arc)"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeDasharray="2 0"
      />
      <path
        d="M28 43 Q42 35 51 22"
        fill="none"
        stroke="#38bdf8"
        strokeWidth="1.2"
        strokeLinecap="round"
        opacity="0.55"
      />

      {/* Batter silhouette in classic high-elbow wristy flick follow-through */}
      <g>
        {/* Back leg braced */}
        <path d="M23 39 L15 51 L19 52 L26 42 Z" fill="#e2e8f0" />
        {/* Front leg lunging/pivoting gracefully */}
        <path d="M27 39 L33 49 L38 52 L34 54 L28 49 L25 41 Z" fill="#f8fafc" />
        {/* Batting pads highlight */}
        <path d="M29 45 L33 52" stroke="#38bdf8" strokeWidth="1.2" strokeLinecap="round" opacity="0.8" />

        {/* Torso tilted with elegant rotation */}
        <path
          d="M22 26 C26 24, 31 26, 31 32 L29 41 L21 40 Z"
          fill="#2563eb"
          stroke="#93c5fd"
          strokeWidth="0.8"
        />
        {/* Subtle jersey shoulder stripe */}
        <path d="M22 27 L30 28" stroke="#f97316" strokeWidth="1.8" strokeLinecap="round" />

        {/* Helmeted head focused down the line */}
        <circle cx="29" cy="18.5" r="5.2" fill="#1e40af" stroke="#e2e8f0" strokeWidth="0.9" />
        {/* Helmet visor peak */}
        <path d="M32 17 L36.5 18.2 L33 20.5 Z" fill="#93c5fd" />

        {/* High front elbow & arms whipping bat through flick */}
        <path
          d="M28 26 L36 22 L39 27"
          fill="none"
          stroke="#fde68a"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M24 27 L31 30 L38 27"
          fill="none"
          stroke="#f8fafc"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Classic bat swung high across square leg (flick follow-through) */}
        <g transform="rotate(-38 38 27)">
          {/* Handle */}
          <rect x="37" y="25" width="3" height="9" rx="1.2" fill="#0f172a" stroke="#e2e8f0" strokeWidth="0.6" />
          {/* Willow blade */}
          <rect x="35.3" y="8.5" width="6.4" height="17" rx="1.8" fill="#f5d08a" stroke="#92400e" strokeWidth="0.9" />
          <line x1="38.5" y1="10" x2="38.5" y2="24" stroke="#b45309" strokeWidth="0.8" opacity="0.65" />
        </g>
      </g>

      {/* Crimson cricket ball flying off the flick */}
      <circle cx="50.5" cy="16.5" r="4.6" fill="url(#kb-fl-ball)" stroke="#fff" strokeWidth="0.7" />
      <path d="M47.2 14.3 Q50.5 16.5 53.8 18.7" fill="none" stroke="#fef3c7" strokeWidth="0.9" strokeDasharray="1.4 1.2" />

      {/* Live pulsing green dot */}
      <circle cx="54" cy="52" r="5" fill="#10b981" stroke="#0b1528" strokeWidth="1.8" className="logo-live-dot" />
    </svg>
  );
}
