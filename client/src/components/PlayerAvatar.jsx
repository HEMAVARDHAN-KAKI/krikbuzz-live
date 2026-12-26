import React from 'react';

const TEAM_COLORS = {
  IND: { jersey: '#1d4ed8', jerseyDark: '#1e3a8a', accent: '#f97316', helmet: '#1e40af', cap: '#1d4ed8', trim: '#38bdf8' },
  AUS: { jersey: '#eab308', jerseyDark: '#a16207', accent: '#16a34a', helmet: '#15803d', cap: '#166534', trim: '#fef08a' },
  MI:  { jersey: '#0284c7', jerseyDark: '#075985', accent: '#facc15', helmet: '#0369a1', cap: '#0c4a6e', trim: '#38bdf8' },
  CSK: { jersey: '#facc15', jerseyDark: '#ca8a04', accent: '#1d4ed8', helmet: '#1d4ed8', cap: '#ca8a04', trim: '#fef08a' },
};

const SKIN_TONES = ['#d6a37a', '#c68b59', '#b07246', '#e2b690', '#9c633b', '#e8c4a0'];
const HAIR_COLORS = ['#111827', '#1f1612', '#271c19', '#0f172a', '#3b2416'];

function hashName(name = '') {
  let h = 0;
  for (let i = 0; i < name.length; i++) {
    h = (h * 31 + name.charCodeAt(i)) >>> 0;
  }
  return h;
}

function resolveTeamPalette(teamCode = '', name = '') {
  const code = String(teamCode).toUpperCase();
  if (TEAM_COLORS[code]) return TEAM_COLORS[code];
  const n = code.toLowerCase();
  if (n.includes('ind')) return TEAM_COLORS.IND;
  if (n.includes('aus')) return TEAM_COLORS.AUS;
  if (n.includes('mum') || n === 'mi') return TEAM_COLORS.MI;
  if (n.includes('che') || n === 'csk') return TEAM_COLORS.CSK;
  // Fallback vibrant palette based on hash
  return hashName(name) % 2 === 0 ? TEAM_COLORS.IND : TEAM_COLORS.AUS;
}

function getInitials(name = 'P') {
  const clean = name.replace(/\./g, ' ').trim().split(/\s+/);
  if (clean.length === 1) return clean[0].slice(0, 2).toUpperCase();
  return `${clean[0][0] || ''}${clean[clean.length - 1][0] || ''}`.toUpperCase();
}

/**
 * CREX-style animated cricket player portrait avatar.
 * Renders a distinct, team-kitted SVG character with live idle/action animations:
 *  - Batter: helmet with grille + gently swinging bat + blinking eyes
 *  - Bowler: team cap + bobbing spinning cricket ball
 *  - Active/highlighted: glowing pulsing stadium aura ring
 *  - Out: muted grayscale portrait
 */
export default function PlayerAvatar({
  name = 'Player',
  team = 'IND',
  role = 'batter', // 'batter' | 'bowler'
  size = 40,
  out = false,
  active = false,
  celebrate = false,
}) {
  const h = hashName(name);
  const palette = resolveTeamPalette(team, name);
  const skin = SKIN_TONES[h % SKIN_TONES.length];
  const hair = HAIR_COLORS[(h >> 3) % HAIR_COLORS.length];
  const hasBeard = (h >> 5) % 3 !== 0;
  const delaySec = ((h % 12) * 0.18).toFixed(2);
  const initials = getInitials(name);
  const safeId = `av-${h}-${role}`;

  return (
    <span
      className={`player-avatar role-${role} ${out ? 'is-out' : 'is-alive'} ${active ? 'is-active' : ''} ${celebrate ? 'is-celebrate' : ''}`}
      style={{
        width: size,
        height: size,
        '--av-delay': `${delaySec}s`,
        '--av-accent': palette.trim,
        '--av-jersey': palette.jersey,
      }}
      title={`${name} (${role})`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 64 64" width={size} height={size} className="player-avatar-svg">
        <defs>
          <radialGradient id={`${safeId}-bg`} cx="50%" cy="35%" r="70%">
            <stop offset="0%" stopColor={palette.trim} stopOpacity="0.32" />
            <stop offset="100%" stopColor="#0b1424" stopOpacity="0.96" />
          </radialGradient>
          <clipPath id={`${safeId}-clip`}>
            <circle cx="32" cy="32" r="30" />
          </clipPath>
        </defs>

        {/* Stadium backdrop */}
        <circle cx="32" cy="32" r="30" fill={`url(#${safeId}-bg)`} />

        <g clipPath={`url(#${safeId}-clip)`}>
          {/* Animated player upper body group (gentle breathing) */}
          <g className="av-body">
            {/* Shoulders & team jersey */}
            <path
              d="M9 65 C10 47, 20 42, 32 42 C44 42, 54 47, 55 65 Z"
              fill={palette.jersey}
            />
            {/* Jersey V-stripe & collar accent */}
            <path d="M24 43 L32 54 L40 43 L36 42 L32 48 L28 42 Z" fill={palette.accent} />
            <path d="M10 58 Q32 52 54 58 L55 65 L9 65 Z" fill={palette.jerseyDark} opacity="0.55" />

            {/* Neck */}
            <rect x="27" y="34" width="10" height="10" rx="3" fill={skin} />

            {/* Head */}
            <ellipse cx="32" cy="27" rx="11.5" ry="12.5" fill={skin} />
            {/* Ears */}
            <circle cx="20.5" cy="28" r="2.6" fill={skin} />
            <circle cx="43.5" cy="28" r="2.6" fill={skin} />

            {/* Hair / sides */}
            <path
              d="M20.5 26 C20 15, 44 15, 43.5 26 C41 20, 23 20, 20.5 26 Z"
              fill={hair}
            />

            {/* Beard variation */}
            {hasBeard && (
              <path
                d="M22.5 31 C24 38, 40 38, 41.5 31 C40 34.5, 24 34.5, 22.5 31 Z"
                fill={hair}
                opacity="0.88"
              />
            )}

            {/* Eyes with animated blink */}
            <g className="av-eyes">
              <ellipse cx="27.8" cy="26.5" rx="1.4" ry="1.6" fill="#0f172a" />
              <ellipse cx="36.2" cy="26.5" rx="1.4" ry="1.6" fill="#0f172a" />
            </g>

            {/* Smile / expression */}
            <path
              d={out ? 'M28.5 33.5 Q32 31.8 35.5 33.5' : 'M28.5 32.2 Q32 34.6 35.5 32.2'}
              fill="none"
              stroke="#4a2c1d"
              strokeWidth="1.4"
              strokeLinecap="round"
            />

            {/* Role-specific headgear */}
            {role === 'batter' ? (
              <g className="av-helmet">
                {/* Batting helmet shell */}
                <path
                  d="M19 25 C19 12.5, 45 12.5, 45 25 L43 24 C40 19.5, 24 19.5, 21 24 Z"
                  fill={palette.helmet}
                />
                {/* Helmet peak */}
                <path d="M21 21 Q32 18 43 21 L45 23.5 Q32 21.5 19 23.5 Z" fill={palette.accent} />
                {/* Protective grille */}
                <path
                  d="M22 29 L42 29 M23.5 32.5 L40.5 32.5 M25 27 L27 36 M39 27 L37 36"
                  stroke="#cbd5e1"
                  strokeWidth="1.15"
                  opacity="0.8"
                  strokeLinecap="round"
                />
              </g>
            ) : (
              <g className="av-cap">
                {/* Team bowling cap */}
                <path
                  d="M19.5 23 C20 12.5, 44 12.5, 44.5 23 Z"
                  fill={palette.cap}
                />
                <path
                  d="M18 22.5 Q32 19 46 22.5 Q39 24.5 32 24.5 Q25 24.5 18 22.5 Z"
                  fill={palette.accent}
                />
              </g>
            )}
          </g>

          {/* Animated prop: Cricket bat (batter) or seam-spinning ball (bowler) */}
          {role === 'batter' ? (
            <g className="av-bat">
              {/* Handle */}
              <rect x="49.5" y="21" width="3.6" height="14" rx="1.6" fill="#0f172a" stroke="#e2e8f0" strokeWidth="0.6" />
              {/* Blade */}
              <rect x="47.2" y="34" width="8.2" height="22" rx="2.4" fill="#e7c28e" stroke="#92400e" strokeWidth="0.8" />
              <line x1="51.3" y1="35" x2="51.3" y2="55" stroke="#b45309" strokeWidth="0.8" opacity="0.6" />
            </g>
          ) : (
            <g className="av-ball">
              <circle cx="51" cy="42" r="6.8" fill="#dc2626" stroke="#7f1d1d" strokeWidth="0.9" />
              <path
                d="M46.2 38.2 Q51 42 55.8 45.8"
                fill="none"
                stroke="#fef3c7"
                strokeWidth="1.2"
                strokeDasharray="2 1.6"
              />
            </g>
          )}
        </g>

        {/* Crisp outer ring */}
        <circle
          cx="32"
          cy="32"
          r="30"
          fill="none"
          stroke={out ? '#64748b' : active ? palette.trim : palette.jersey}
          strokeWidth={active ? '2.8' : '2'}
          opacity={out ? '0.6' : '0.95'}
        />
        {out && (
          <g>
            <rect x="17" y="45" width="30" height="12" rx="6" fill="#991b1b" />
            <text x="32" y="53.6" textAnchor="middle" fill="#fee2e2" fontSize="8" fontWeight="900" fontFamily="system-ui, sans-serif">
              OUT
            </text>
          </g>
        )}
        <desc>{initials}</desc>
      </svg>

      {active && !out && <span className="av-aura" />}
    </span>
  );
}
