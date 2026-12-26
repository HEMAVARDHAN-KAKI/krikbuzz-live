import React from 'react';

/**
 * Crisp, offline-ready SVG country & franchise flags (3:2 aspect ratio)
 * with subtle broadcast gloss and live pulsing ring.
 * Works 100% offline in the PWA with zero external image dependencies.
 */
function IndiaFlag({ id }) {
  const spokes = Array.from({ length: 24 }, (_, i) => (i * 360) / 24);
  return (
    <g>
      <rect width="60" height="13.34" y="0" fill="#FF9933" />
      <rect width="60" height="13.34" y="13.33" fill="#FFFFFF" />
      <rect width="60" height="13.34" y="26.66" fill="#138808" />
      <circle cx="30" cy="20" r="5.1" fill="none" stroke="#000080" strokeWidth="1" />
      <circle cx="30" cy="20" r="0.9" fill="#000080" />
      {spokes.map((deg) => (
        <line
          key={`${id}-${deg}`}
          x1="30"
          y1="20"
          x2="30"
          y2="15.2"
          stroke="#000080"
          strokeWidth="0.45"
          transform={`rotate(${deg} 30 20)`}
        />
      ))}
    </g>
  );
}

function AustraliaFlag() {
  const star = (cx, cy, r = 1.6) => (
    <polygon
      points={Array.from({ length: 10 }, (_, i) => {
        const ang = (i * Math.PI) / 5 - Math.PI / 2;
        const rad = i % 2 === 0 ? r : r * 0.45;
        return `${(cx + Math.cos(ang) * rad).toFixed(1)},${(cy + Math.sin(ang) * rad).toFixed(1)}`;
      }).join(' ')}
      fill="#FFFFFF"
    />
  );

  return (
    <g>
      {/* Royal Blue field */}
      <rect width="60" height="40" fill="#00008B" />
      {/* Union Jack canton (top-left 30x20) */}
      <rect width="30" height="20" fill="#012169" />
      <path d="M0 0 L30 20 M30 0 L0 20" stroke="#FFFFFF" strokeWidth="3.8" />
      <path d="M0 0 L30 20 M30 0 L0 20" stroke="#C8102E" strokeWidth="2" />
      <path d="M15 0 V20 M0 10 H30" stroke="#FFFFFF" strokeWidth="6" />
      <path d="M15 0 V20 M0 10 H30" stroke="#C8102E" strokeWidth="3.4" />
      {/* Commonwealth Star (7-point stylized) */}
      {star(15, 30, 4.1)}
      {/* Southern Cross */}
      {star(45, 9, 2.3)}
      {star(39, 17, 2.1)}
      {star(51, 15.5, 2.0)}
      {star(45.5, 31, 2.4)}
      {star(48.5, 22.5, 1.3)}
    </g>
  );
}

function EnglandFlag() {
  return (
    <g>
      <rect width="60" height="40" fill="#FFFFFF" />
      <rect x="26" y="0" width="8" height="40" fill="#CE1124" />
      <rect x="0" y="16" width="60" height="8" fill="#CE1124" />
    </g>
  );
}

function ClubFlag({ top, bottom, stripe, label, textColor = '#FFFFFF' }) {
  return (
    <g>
      <rect width="60" height="40" fill={top} />
      <polygon points="0,40 60,12 60,40" fill={bottom} />
      <polygon points="0,33 60,5 60,12 0,40" fill={stripe} opacity="0.92" />
      <text
        x="30"
        y="25.5"
        textAnchor="middle"
        fill={textColor}
        fontSize="15"
        fontWeight="900"
        fontFamily="system-ui, sans-serif"
        letterSpacing="0.8"
      >
        {label}
      </text>
    </g>
  );
}

const FLAG_META = {
  IND: { country: 'India', city: 'Mumbai', render: (id) => <IndiaFlag id={id} /> },
  AUS: { country: 'Australia', city: 'Sydney', render: () => <AustraliaFlag /> },
  ENG: { country: 'England', city: 'London', render: () => <EnglandFlag /> },
  MI: {
    country: 'Mumbai (India)',
    city: 'Mumbai',
    render: () => <ClubFlag top="#004BA0" bottom="#00316E" stripe="#D1AB3E" label="MI" />,
  },
  CSK: {
    country: 'Chennai (India)',
    city: 'Chennai',
    render: () => <ClubFlag top="#F9CD05" bottom="#EAB308" stripe="#1D4ED8" label="CSK" textColor="#1E3A8A" />,
  },
  RCB: {
    country: 'Bengaluru (India)',
    city: 'Bengaluru',
    render: () => <ClubFlag top="#111827" bottom="#DC2626" stripe="#FACC15" label="RCB" />,
  },
};

function resolveFlag(teamCode = '') {
  const clean = String(teamCode).toUpperCase().replace(/-W$/, '');
  return FLAG_META[clean] || FLAG_META.IND;
}

export default function CountryMap({
  team = 'IND',
  size = 34,
  showLabel = false,
  showCity = false,
  live = false,
  active = false,
}) {
  const cfg = resolveFlag(team);
  const safeId = `flg-${String(team).replace(/[^a-zA-Z0-9]/g, '')}-${size}`;
  const width = Math.round(size * 1.42);
  const height = Math.round(size * 0.95);

  return (
    <span
      className={`country-map-wrap country-flag-wrap ${active ? 'is-active' : ''} ${live ? 'is-live' : ''}`}
      title={`${cfg.country}${showCity ? ` · ${cfg.city}` : ''}`}
    >
      <svg
        viewBox="0 0 60 40"
        width={width}
        height={height}
        className="country-flag-svg"
        role="img"
        aria-label={`${cfg.country} flag`}
      >
        <defs>
          <clipPath id={`${safeId}-clip`}>
            <rect width="60" height="40" rx="6" ry="6" />
          </clipPath>
          <linearGradient id={`${safeId}-gloss`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.24" />
            <stop offset="45%" stopColor="#ffffff" stopOpacity="0.02" />
            <stop offset="100%" stopColor="#000000" stopOpacity="0.18" />
          </linearGradient>
        </defs>

        <g clipPath={`url(#${safeId}-clip)`}>
          {cfg.render(safeId)}
          {/* Subtle broadcast gloss & waving sheen */}
          <rect width="60" height="40" fill={`url(#${safeId}-gloss)`} />
          {live && <rect className="flag-wave-sheen" width="24" height="40" x="-24" y="0" fill="rgba(255,255,255,0.22)" />}
        </g>

        <rect
          x="0.75"
          y="0.75"
          width="58.5"
          height="38.5"
          rx="5.5"
          ry="5.5"
          fill="none"
          stroke={active ? 'rgba(255,255,255,0.75)' : 'rgba(255,255,255,0.25)'}
          strokeWidth={active ? '1.8' : '1.1'}
        />
      </svg>

      {showLabel && (
        <span className="cmap-text">
          <span className="cmap-country">{cfg.country}</span>
          {showCity && <span className="cmap-city">{cfg.city}</span>}
        </span>
      )}
    </span>
  );
}
