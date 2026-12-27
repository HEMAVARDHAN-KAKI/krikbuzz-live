import React from 'react';

/**
 * CREX-style crisp circular SVG country & club flags (100% offline, zero external URLs).
 */
function IndiaFlagCircle({ id }) {
  const spokes = Array.from({ length: 24 }, (_, i) => (i * 360) / 24);
  return (
    <g>
      <rect x="0" y="0" width="40" height="13.5" fill="#FF9933" />
      <rect x="0" y="13.3" width="40" height="13.4" fill="#FFFFFF" />
      <rect x="0" y="26.5" width="40" height="13.5" fill="#138808" />
      <circle cx="20" cy="20" r="5.3" fill="none" stroke="#000080" strokeWidth="1" />
      <circle cx="20" cy="20" r="0.9" fill="#000080" />
      {spokes.map((deg) => (
        <line
          key={`${id}-${deg}`}
          x1="20"
          y1="20"
          x2="20"
          y2="15.0"
          stroke="#000080"
          strokeWidth="0.45"
          transform={`rotate(${deg} 20 20)`}
        />
      ))}
    </g>
  );
}

function AustraliaFlagCircle() {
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
      <rect width="40" height="40" fill="#012169" />
      {/* Union Jack top-left quadrant */}
      <path d="M0 0 L22 20 M22 0 L0 20" stroke="#FFFFFF" strokeWidth="3.8" />
      <path d="M0 0 L22 20 M22 0 L0 20" stroke="#C8102E" strokeWidth="2" />
      <path d="M11 0 V20 M0 10 H22" stroke="#FFFFFF" strokeWidth="6" />
      <path d="M11 0 V20 M0 10 H22" stroke="#C8102E" strokeWidth="3.4" />
      {/* Commonwealth star */}
      {star(11.5, 29.5, 3.6)}
      {/* Southern Cross */}
      {star(30, 9.5, 2.2)}
      {star(25.5, 17.5, 1.9)}
      {star(34.5, 16, 1.9)}
      {star(30.5, 30.5, 2.3)}
      {star(32.8, 23, 1.2)}
    </g>
  );
}

function EnglandFlagCircle() {
  return (
    <g>
      <rect width="40" height="40" fill="#FFFFFF" />
      <rect x="16.5" y="0" width="7" height="40" fill="#CE1124" />
      <rect x="0" y="16.5" width="40" height="7" fill="#CE1124" />
    </g>
  );
}

function SouthAfricaFlagCircle() {
  return (
    <g>
      <rect width="40" height="20" y="0" fill="#E03C31" />
      <rect width="40" height="20" y="20" fill="#001489" />
      <path d="M0 0 L19 20 L0 40" fill="none" stroke="#FFFFFF" strokeWidth="10" />
      <path d="M17 20 H40" stroke="#FFFFFF" strokeWidth="10" />
      <path d="M0 0 L19 20 L0 40" fill="none" stroke="#007749" strokeWidth="6.5" />
      <path d="M17 20 H40" stroke="#007749" strokeWidth="6.5" />
      <polygon points="0,7 12,20 0,33" fill="#FFB81C" />
      <polygon points="0,11 8.5,20 0,29" fill="#000000" />
    </g>
  );
}

function NewZealandFlagCircle() {
  const star = (cx, cy, r = 2.1) => (
    <polygon
      points={Array.from({ length: 10 }, (_, i) => {
        const ang = (i * Math.PI) / 5 - Math.PI / 2;
        const rad = i % 2 === 0 ? r : r * 0.45;
        return `${(cx + Math.cos(ang) * rad).toFixed(1)},${(cy + Math.sin(ang) * rad).toFixed(1)}`;
      }).join(' ')}
      fill="#C8102E"
      stroke="#FFFFFF"
      strokeWidth="0.6"
    />
  );
  return (
    <g>
      <rect width="40" height="40" fill="#012169" />
      <path d="M0 0 L22 20 M22 0 L0 20" stroke="#FFFFFF" strokeWidth="3.6" />
      <path d="M0 0 L22 20 M22 0 L0 20" stroke="#C8102E" strokeWidth="1.9" />
      <path d="M11 0 V20 M0 10 H22" stroke="#FFFFFF" strokeWidth="5.6" />
      <path d="M11 0 V20 M0 10 H22" stroke="#C8102E" strokeWidth="3.1" />
      {star(30, 10, 2.2)}
      {star(25, 19, 2.0)}
      {star(35, 17, 1.9)}
      {star(30.5, 30, 2.4)}
    </g>
  );
}

function ClubCrestCircle({ bg, ring, accent, label, textColor = '#FFFFFF' }) {
  return (
    <g>
      <rect width="40" height="40" fill={bg} />
      <path d="M0 28 Q20 18 40 28 L40 40 L0 40 Z" fill={accent} opacity="0.92" />
      <circle cx="20" cy="20" r="18" fill="none" stroke={ring} strokeWidth="2.5" opacity="0.85" />
      <text
        x="20"
        y="24"
        textAnchor="middle"
        fill={textColor}
        fontSize={label.length >= 3 ? '11.5' : '14'}
        fontWeight="900"
        fontFamily="system-ui, sans-serif"
        letterSpacing="0.4"
      >
        {label}
      </text>
    </g>
  );
}

const FLAG_META = {
  IND: { country: 'India', city: 'Mumbai', render: (id) => <IndiaFlagCircle id={id} /> },
  AUS: { country: 'Australia', city: 'Sydney', render: () => <AustraliaFlagCircle /> },
  ENG: { country: 'England', city: 'London', render: () => <EnglandFlagCircle /> },
  SA: { country: 'South Africa', city: 'Centurion', render: () => <SouthAfricaFlagCircle /> },
  NZ: { country: 'New Zealand', city: 'Auckland', render: () => <NewZealandFlagCircle /> },
  MI: {
    country: 'Mumbai (India)',
    city: 'Mumbai',
    render: () => <ClubCrestCircle bg="#004BA0" ring="#D1AB3E" accent="#00316E" label="MI" />,
  },
  CSK: {
    country: 'Chennai (India)',
    city: 'Chennai',
    render: () => <ClubCrestCircle bg="#FACC15" ring="#1D4ED8" accent="#EAB308" label="CSK" textColor="#1E3A8A" />,
  },
  RCB: {
    country: 'Bengaluru (India)',
    city: 'Bengaluru',
    render: () => <ClubCrestCircle bg="#111827" ring="#FACC15" accent="#DC2626" label="RCB" />,
  },
  // Additional international flags for T20 / ODI / WTC rankings
  PAK: {
    country: 'Pakistan',
    city: 'Lahore',
    render: () => (
      <g>
        <rect width="11" height="40" fill="#FFFFFF" />
        <rect x="11" width="29" height="40" fill="#01411C" />
        <circle cx="25.5" cy="20" r="8" fill="#FFFFFF" />
        <circle cx="28" cy="18.5" r="6.8" fill="#01411C" />
        <circle cx="30" cy="16" r="2.1" fill="#FFFFFF" />
      </g>
    ),
  },
  SL: {
    country: 'Sri Lanka',
    city: 'Colombo',
    render: () => (
      <g>
        <rect width="40" height="40" fill="#FFBE29" />
        <rect x="3" y="4" width="7" height="32" fill="#00534E" />
        <rect x="10" y="4" width="7" height="32" fill="#EB7400" />
        <rect x="17" y="4" width="20" height="32" fill="#8D153A" />
        <circle cx="27" cy="20" r="5" fill="#FFBE29" />
      </g>
    ),
  },
  BAN: {
    country: 'Bangladesh',
    city: 'Dhaka',
    render: () => (
      <g>
        <rect width="40" height="40" fill="#006A4E" />
        <circle cx="18" cy="20" r="9.5" fill="#F42A41" />
      </g>
    ),
  },
  WI: {
    country: 'West Indies',
    city: 'Bridgetown',
    render: () => <ClubCrestCircle bg="#7B1F2E" ring="#FACC15" accent="#581421" label="WI" />,
  },
  // BBL circular crests
  SYS: { country: 'Sydney Sixers', city: 'Sydney', render: () => <ClubCrestCircle bg="#EC4899" ring="#FFFFFF" accent="#BE185D" label="SYS" /> },
  SCO: { country: 'Perth Scorchers', city: 'Perth', render: () => <ClubCrestCircle bg="#EA580C" ring="#111827" accent="#9A3412" label="SCO" /> },
  BRH: { country: 'Brisbane Heat', city: 'Brisbane', render: () => <ClubCrestCircle bg="#0891B2" ring="#E0F2FE" accent="#0E7490" label="BRH" /> },
  STA: { country: 'Melbourne Stars', city: 'Melbourne', render: () => <ClubCrestCircle bg="#16A34A" ring="#DCFCE7" accent="#15803D" label="STA" /> },
  HBH: { country: 'Hobart Hurricanes', city: 'Hobart', render: () => <ClubCrestCircle bg="#7E22CE" ring="#F3E8FF" accent="#581C87" label="HBH" /> },
  STR: { country: 'Adelaide Strikers', city: 'Adelaide', render: () => <ClubCrestCircle bg="#0284C7" ring="#BAE6FD" accent="#0369A1" label="STR" /> },
  // SA20 circular crests
  SEC: { country: 'Sunrisers EC', city: 'Gqeberha', render: () => <ClubCrestCircle bg="#F97316" ring="#111827" accent="#C2410C" label="SEC" /> },
  DSG: { country: 'Durban SG', city: 'Durban', render: () => <ClubCrestCircle bg="#0369A1" ring="#38BDF8" accent="#0C4A6E" label="DSG" /> },
  PC:  { country: 'Pretoria Capitals', city: 'Centurion', render: () => <ClubCrestCircle bg="#1D4ED8" ring="#FACC15" accent="#1E3A8A" label="PC" /> },
  JSK: { country: 'Joburg SK', city: 'Johannesburg', render: () => <ClubCrestCircle bg="#EAB308" ring="#1E3A8A" accent="#CA8A04" label="JSK" textColor="#1E3A8A" /> },
  MICT:{ country: 'MI Cape Town', city: 'Cape Town', render: () => <ClubCrestCircle bg="#004BA0" ring="#FACC15" accent="#00316E" label="MICT" /> },
  PR:  { country: 'Paarl Royals', city: 'Paarl', render: () => <ClubCrestCircle bg="#DB2777" ring="#38BDF8" accent="#1E3A8A" label="PR" /> },
  // IPL & WPL circular franchise crests
  KKR:  { country: 'Kolkata Knight Riders', city: 'Kolkata', render: () => <ClubCrestCircle bg="#3B0764" ring="#FACC15" accent="#581C87" label="KKR" textColor="#FDE047" /> },
  SRH:  { country: 'Sunrisers Hyderabad', city: 'Hyderabad', render: () => <ClubCrestCircle bg="#EA580C" ring="#111827" accent="#9A3412" label="SRH" /> },
  RR:   { country: 'Rajasthan Royals', city: 'Jaipur', render: () => <ClubCrestCircle bg="#EC4899" ring="#1D4ED8" accent="#BE185D" label="RR" /> },
  DC:   { country: 'Delhi Capitals', city: 'Delhi', render: () => <ClubCrestCircle bg="#1D4ED8" ring="#EF4444" accent="#1E3A8A" label="DC" /> },
  PBKS: { country: 'Punjab Kings', city: 'Mohali', render: () => <ClubCrestCircle bg="#DC2626" ring="#E2E8F0" accent="#991B1B" label="PBKS" /> },
  LSG:  { country: 'Lucknow Super Giants', city: 'Lucknow', render: () => <ClubCrestCircle bg="#0284C7" ring="#F97316" accent="#0C4A6E" label="LSG" /> },
  GT:   { country: 'Gujarat Titans', city: 'Ahmedabad', render: () => <ClubCrestCircle bg="#0F172A" ring="#FACC15" accent="#1E3A8A" label="GT" textColor="#FDE047" /> },
  UPW:  { country: 'UP Warriorz', city: 'Lucknow', render: () => <ClubCrestCircle bg="#7E22CE" ring="#FACC15" accent="#581C87" label="UPW" textColor="#FDE047" /> },
  GG:   { country: 'Gujarat Giants', city: 'Ahmedabad', render: () => <ClubCrestCircle bg="#EA580C" ring="#FACC15" accent="#B45309" label="GG" /> },
};

function resolveFlag(teamCode = '') {
  const clean = String(teamCode).toUpperCase().replace(/-W$/, '');
  return FLAG_META[clean] || FLAG_META.IND;
}

export default function CountryMap({
  team = 'IND',
  size = 28,
  showLabel = false,
  showCity = false,
  live = false,
  active = false,
}) {
  const cfg = resolveFlag(team);
  const safeId = `cflg-${String(team).replace(/[^a-zA-Z0-9]/g, '')}-${size}`;

  return (
    <span
      className={`crex-flag-wrap ${active ? 'is-active' : ''} ${live ? 'is-live' : ''}`}
      title={`${cfg.country}${showCity ? ` · ${cfg.city}` : ''}`}
    >
      <svg
        viewBox="0 0 40 40"
        width={size}
        height={size}
        className="crex-flag-svg"
        role="img"
        aria-label={`${cfg.country} flag`}
      >
        <defs>
          <clipPath id={`${safeId}-clip`}>
            <circle cx="20" cy="20" r="19" />
          </clipPath>
          <radialGradient id={`${safeId}-gloss`} cx="35%" cy="28%" r="72%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.28" />
            <stop offset="55%" stopColor="#FFFFFF" stopOpacity="0.02" />
            <stop offset="100%" stopColor="#000000" stopOpacity="0.22" />
          </radialGradient>
        </defs>

        <g clipPath={`url(#${safeId}-clip)`}>
          {cfg.render(safeId)}
          <circle cx="20" cy="20" r="19" fill={`url(#${safeId}-gloss)`} />
          {live && (
            <rect
              className="flag-wave-sheen"
              width="14"
              height="44"
              x="-16"
              y="-2"
              fill="rgba(255,255,255,0.22)"
            />
          )}
        </g>

        <circle
          cx="20"
          cy="20"
          r="19"
          fill="none"
          stroke={active ? 'rgba(255,255,255,0.85)' : 'rgba(255,255,255,0.32)'}
          strokeWidth={active ? '1.8' : '1.2'}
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
