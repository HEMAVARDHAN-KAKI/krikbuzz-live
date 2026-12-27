import React from 'react';

/**
 * Krikbuzz Live brand crest:
 * AB de Villiers ("Mr. 360°") IPL-style dynamic crest — obsidian & RCB crimson shield,
 * metallic gold rim, 360° orbital shot arc, explosive lofted/scoop follow-through silhouette,
 * blazing ball trail, and emerald live dot.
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
        <linearGradient id="abd-bg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#14080a" />
          <stop offset="52%" stopColor="#7f1d1d" />
          <stop offset="100%" stopColor="#090d16" />
        </linearGradient>
        <linearGradient id="abd-gold" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="50%" stopColor="#f59e0b" />
          <stop offset="100%" stopColor="#b45309" />
        </linearGradient>
        <linearGradient id="abd-trail" x1="0%" y1="100%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#dc2626" stopOpacity="0.1" />
          <stop offset="55%" stopColor="#facc15" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#ffffff" />
        </linearGradient>
        <radialGradient id="abd-ball" cx="35%" cy="30%" r="72%">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="48%" stopColor="#ef4444" />
          <stop offset="100%" stopColor="#7f1d1d" />
        </radialGradient>
      </defs>

      {/* Rounded IPL-style crimson/black crest with metallic gold rim */}
      <rect x="2" y="2" width="60" height="60" rx="16" fill="url(#abd-bg)" stroke="url(#abd-gold)" strokeWidth="2.4" />

      {/* Subtle 360° orbital shot ring (Mr. 360° signature) */}
      <ellipse
        cx="31"
        cy="34"
        rx="23"
        ry="15"
        fill="none"
        stroke="url(#abd-gold)"
        strokeWidth="1.6"
        strokeDasharray="10 4 4 4"
        opacity="0.65"
        transform="rotate(-22 31 34)"
      />

      {/* Blazing shot arc off the bat */}
      <path
        d="M20 40 Q32 22 50 15"
        fill="none"
        stroke="url(#abd-trail)"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="M24 44 Q39 30 52 21"
        fill="none"
        stroke="#ef4444"
        strokeWidth="1.4"
        strokeLinecap="round"
        opacity="0.7"
      />

      {/* Dynamic ABD-inspired airborne scoop / inside-out follow-through silhouette */}
      <g>
        {/* Back leg planted low */}
        <path d="M26 39 L19 52 L23 53 L29 42 Z" fill="#fef3c7" />
        {/* Front knee bent dynamically */}
        <path d="M29 39 L36 47 L42 49 L39 52.5 L33 49 L27 42 Z" fill="#ffffff" />

        {/* RCB red/black athletic torso twisted in 360° arc */}
        <path
          d="M24 26 C28 23.5, 34 25.5, 33.5 32 L30.5 41.5 L22.5 40 Z"
          fill="#dc2626"
          stroke="url(#abd-gold)"
          strokeWidth="1"
        />
        {/* Subtle gold chest V-stripe */}
        <path d="M25 27 L29 32 L32.5 27" fill="none" stroke="#fde047" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />

        {/* Helmeted head tracking ball skyward */}
        <circle cx="30" cy="18.2" r="5.1" fill="#0f172a" stroke="#facc15" strokeWidth="1.1" />
        <path d="M33.2 16.5 L37.8 16 L34.2 19.6 Z" fill="#fde047" />

        {/* Arms whipping bat high over shoulder in explosive follow-through */}
        <path
          d="M27 26 L20 20 L17 24"
          fill="none"
          stroke="#fde68a"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M32 26 L24 23 L17 24"
          fill="none"
          stroke="#ffffff"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* High whipping cricket bat (signature ABD loft/scoop finish) */}
        <g transform="rotate(42 17 24)">
          <rect x="15.7" y="21" width="2.6" height="8" rx="1.1" fill="#0f172a" stroke="#fde047" strokeWidth="0.5" />
          <rect x="13.9" y="6.5" width="6.2" height="15.5" rx="1.7" fill="url(#abd-gold)" stroke="#78350f" strokeWidth="0.8" />
        </g>
      </g>

      {/* Soaring cricket ball */}
      <circle cx="51" cy="15" r="4.5" fill="url(#abd-ball)" stroke="#fef08a" strokeWidth="0.9" />

      {/* Crisp "360" micro-pill at bottom-left */}
      <rect x="6" y="49" width="22" height="9.5" rx="4.75" fill="#090d16" stroke="#facc15" strokeWidth="0.9" />
      <text
        x="17"
        y="56.1"
        textAnchor="middle"
        fill="#fde047"
        fontSize="6.5"
        fontWeight="900"
        fontFamily="system-ui, sans-serif"
        letterSpacing="0.2"
      >
        360°
      </text>

      {/* Live pulsing green dot */}
      <circle cx="54" cy="52" r="4.8" fill="#10b981" stroke="#090d16" strokeWidth="1.8" className="logo-live-dot" />
    </svg>
  );
}
