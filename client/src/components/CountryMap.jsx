import React from 'react';

/**
 * Stylized offline-ready SVG country map silhouettes with team-flag gradients
 * and an animated stadium city pin. Works 100% offline in the PWA.
 */
const INDIA_PATH =
  'M35 8 L45 10 L51 17 L48 25 L55 31 L63 32 L72 34 L77 32 L82 37 L76 42 L70 40 L63 45 L58 51 L55 60 L50 67 L46 76 L41 85 L37 92 L33 84 L29 74 L26 63 L21 56 L17 48 L12 42 L15 35 L22 33 L24 25 L30 19 L31 12 Z';

const AUS_MAIN_PATH =
  'M13 38 L22 29 L36 25 L49 18 L59 17 L64 25 L71 23 L78 34 L86 45 L89 58 L84 68 L74 74 L62 72 L53 67 L41 64 L31 67 L21 69 L14 63 L12 52 Z';
const AUS_TAS_PATH = 'M69 80 L76 80 L75 88 L70 89 Z';

const MAP_CONFIGS = {
  IND: {
    country: 'India',
    label: 'IND',
    pin: { x: 26, y: 58, city: 'Mumbai' },
    grad: ['#f97316', '#f8fafc', '#16a34a'],
    stroke: '#7dd3fc',
    paths: [INDIA_PATH],
  },
  MI: {
    country: 'India',
    label: 'MI',
    pin: { x: 26, y: 58, city: 'Mumbai' },
    grad: ['#0284c7', '#38bdf8', '#facc15'],
    stroke: '#fde047',
    paths: [INDIA_PATH],
  },
  CSK: {
    country: 'India',
    label: 'CSK',
    pin: { x: 43, y: 78, city: 'Chennai' },
    grad: ['#facc15', '#eab308', '#1d4ed8'],
    stroke: '#fef08a',
    paths: [INDIA_PATH],
  },
  RCB: {
    country: 'India',
    label: 'RCB',
    pin: { x: 35, y: 75, city: 'Bengaluru' },
    grad: ['#dc2626', '#1e293b', '#facc15'],
    stroke: '#fca5a5',
    paths: [INDIA_PATH],
  },
  AUS: {
    country: 'Australia',
    label: 'AUS',
    pin: { x: 82, y: 63, city: 'Sydney' },
    grad: ['#15803d', '#eab308', '#166534'],
    stroke: '#fde047',
    paths: [AUS_MAIN_PATH, AUS_TAS_PATH],
  },
  ENG: {
    country: 'England',
    label: 'ENG',
    pin: { x: 52, y: 68, city: 'London' },
    grad: ['#1d4ed8', '#f8fafc', '#dc2626'],
    stroke: '#93c5fd',
    paths: ['M44 12 L54 16 L58 32 L63 45 L66 60 L60 72 L45 78 L34 74 L39 62 L38 48 L34 32 L40 20 Z'],
  },
};

function resolveMap(teamCode = '') {
  const clean = String(teamCode).toUpperCase().replace(/-W$/, '');
  return MAP_CONFIGS[clean] || MAP_CONFIGS.IND;
}

export default function CountryMap({
  team = 'IND',
  size = 42,
  showLabel = false,
  showCity = false,
  live = false,
  active = false,
}) {
  const cfg = resolveMap(team);
  const gradId = `cmap-${String(team).replace(/[^a-zA-Z0-9]/g, '')}-${size}`;

  return (
    <span
      className={`country-map-wrap ${active ? 'is-active' : ''} ${live ? 'is-live' : ''}`}
      title={`${cfg.country}${showCity ? ` · ${cfg.pin.city}` : ''}`}
    >
      <svg
        viewBox="0 0 100 100"
        width={size}
        height={size}
        className="country-map-svg"
        role="img"
        aria-label={`${cfg.country} map`}
      >
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={cfg.grad[0]} />
            <stop offset="50%" stopColor={cfg.grad[1]} />
            <stop offset="100%" stopColor={cfg.grad[2]} />
          </linearGradient>
          <filter id={`${gradId}-glow`} x="-25%" y="-25%" width="150%" height="150%">
            <feGaussianBlur stdDeviation="2.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Subtle radar background circle */}
        <circle cx="50" cy="50" r="46" fill="rgba(15,23,42,0.72)" stroke={cfg.stroke} strokeOpacity="0.28" strokeWidth="1.5" />
        <circle cx="50" cy="50" r="32" fill="none" stroke={cfg.stroke} strokeOpacity="0.1" strokeWidth="1" strokeDasharray="3 4" />

        {/* Country silhouette */}
        <g filter={active ? `url(#${gradId}-glow)` : undefined} className="cmap-shape">
          {cfg.paths.map((d, i) => (
            <path
              key={i}
              d={d}
              fill={`url(#${gradId})`}
              fillOpacity="0.9"
              stroke={cfg.stroke}
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
          ))}
        </g>

        {/* Glowing venue pin */}
        {live && (
          <circle
            cx={cfg.pin.x}
            cy={cfg.pin.y}
            r="5"
            fill="none"
            stroke="#fff"
            strokeWidth="2"
            className="cmap-pin-pulse"
          />
        )}
        <circle cx={cfg.pin.x} cy={cfg.pin.y} r="3.8" fill="#10b981" stroke="#fff" strokeWidth="1.4" />
      </svg>

      {showLabel && (
        <span className="cmap-text">
          <span className="cmap-country">{cfg.country}</span>
          {showCity && <span className="cmap-city">{cfg.pin.city}</span>}
        </span>
      )}
    </span>
  );
}
