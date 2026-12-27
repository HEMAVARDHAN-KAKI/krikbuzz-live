/**
 * Structured format-wise rankings data for Men's & Women's cricket across:
 *   T20 (T20I), ODI, WTC (World Test Championship), BBL (Big Bash League), and SA20.
 *
 * NOTE: Reference snapshots are clearly marked in the UI as illustrative
 * season snapshots; live match ratings from the active simulator are shown separately.
 */
export const RANKING_YEARS = ['2026', '2025', '2024', '2023', '2022', '2021', '2020', '2019', '2018'];

// Deterministic historical rotation presets so every year (2018-2026)
// displays realistic season shifts across Teams, Batters, and Bowlers.
const YEAR_OFFSETS = {
  '2026': { shift: 0, ratingDelta: 0 },
  '2025': { shift: 1, ratingDelta: -6 },
  '2024': { shift: 2, ratingDelta: -12 },
  '2023': { shift: 3, ratingDelta: -18 },
  '2022': { shift: 4, ratingDelta: -22 },
  '2021': { shift: 5, ratingDelta: -26 },
  '2020': { shift: 6, ratingDelta: -30 },
  '2019': { shift: 7, ratingDelta: -34 },
  '2018': { shift: 8, ratingDelta: -38 },
};

// Explicit IPL champion-first ordering overrides by season
const IPL_CHAMPION_ORDER = {
  '2026': ['KKR', 'SRH', 'RR', 'RCB', 'CSK', 'DC', 'LSG', 'GT', 'PBKS', 'MI'],
  '2025': ['RCB', 'MI', 'PBKS', 'GT', 'DC', 'SRH', 'KKR', 'LSG', 'RR', 'CSK'],
  '2024': ['KKR', 'SRH', 'RR', 'RCB', 'CSK', 'DC', 'LSG', 'GT', 'PBKS', 'MI'],
  '2023': ['CSK', 'GT', 'MI', 'LSG', 'RR', 'RCB', 'KKR', 'PBKS', 'DC', 'SRH'],
  '2022': ['GT', 'RR', 'RCB', 'LSG', 'DC', 'PBKS', 'KKR', 'SRH', 'CSK', 'MI'],
  '2021': ['CSK', 'KKR', 'DC', 'RCB', 'MI', 'PBKS', 'RR', 'SRH', 'GT', 'LSG'],
  '2020': ['MI', 'DC', 'SRH', 'RCB', 'KKR', 'PBKS', 'CSK', 'RR', 'GT', 'LSG'],
  '2019': ['MI', 'CSK', 'DC', 'SRH', 'KKR', 'PBKS', 'RR', 'RCB', 'GT', 'LSG'],
  '2018': ['CSK', 'SRH', 'KKR', 'RR', 'MI', 'RCB', 'PBKS', 'DC', 'GT', 'LSG'],
};

const WPL_CHAMPION_ORDER = {
  '2026': ['DC-W', 'MI-W', 'RCB-W', 'UPW', 'GG'],
  '2025': ['MI-W', 'DC-W', 'RCB-W', 'GG', 'UPW'],
  '2024': ['RCB-W', 'DC-W', 'MI-W', 'UPW', 'GG'],
  '2023': ['MI-W', 'DC-W', 'UPW', 'RCB-W', 'GG'],
};

function rotateList(arr, shift) {
  if (!arr.length || shift === 0) return arr;
  const s = shift % arr.length;
  return [...arr.slice(s), ...arr.slice(0, s)];
}

export function getRankingsForYear(category = 'men', formatId = 'T20', year = '2026') {
  const base = FORMAT_RANKINGS[category]?.[formatId] || FORMAT_RANKINGS.men.T20;
  if (year === '2026') return base;

  const { shift, ratingDelta } = YEAR_OFFSETS[year] || YEAR_OFFSETS['2026'];
  const yNum = Number(year);

  let orderedTeams = rotateList(base.teams, shift);
  if (formatId === 'IPL') {
    const order = category === 'women' ? WPL_CHAMPION_ORDER[year] : IPL_CHAMPION_ORDER[year];
    if (order) {
      orderedTeams = order
        .map((code) => base.teams.find((t) => t.code === code))
        .filter(Boolean);
    }
  }

  const teams = orderedTeams.map((t, idx) => {
    const rank = idx + 1;
    const prevRank = t.rank;
    const delta = prevRank - rank;
    if (base.isWTC) {
      const pctNum = Math.max(22, Math.min(88, 72 - idx * 6.4 + (yNum % 3)));
      return {
        ...t,
        rank,
        pct: `${pctNum.toFixed(2)}%`,
        rating: Number(pctNum.toFixed(1)),
        delta,
      };
    }
    if (base.isLeague) {
      const basePts = formatId === 'IPL' && category === 'men' ? 20 : formatId === 'SA20' ? 30 : 14;
      const pts = Math.max(4, basePts - idx * 2 + (idx === 0 ? 0 : (yNum % 2)));
      return {
        ...t,
        rank,
        rating: pts,
        nrr: `${idx < Math.ceil(orderedTeams.length / 2) ? '+' : '-'}${(0.15 + Math.abs(idx - orderedTeams.length / 2) * 0.24).toFixed(2)}`,
        delta,
      };
    }
    return {
      ...t,
      rank,
      rating: Math.max(60, t.rating + ratingDelta + (idx === 0 ? 8 : -idx * 2)),
      points: t.points ? Math.max(1500, t.points - shift * 140 - idx * 90) : t.points,
      delta,
    };
  });

  const adjustPlayers = (list, isBowler) =>
    rotateList(list, shift + (isBowler ? 1 : 0)).map((p, idx) => {
      const rank = idx + 1;
      const rating = base.isLeague
        ? Math.max(isBowler ? 8 : 220, Number(p.rating) - idx * (isBowler ? 1 : 28) + (yNum % 3) * (isBowler ? 1 : 12))
        : Math.max(580, Number(p.rating) + ratingDelta - idx * 8 + (idx === 0 ? 18 : 0));
      return { ...p, rank, rating, delta: p.rank - rank };
    });

  return {
    ...base,
    teams,
    batters: adjustPlayers(base.batters, false),
    bowlers: adjustPlayers(base.bowlers, true),
  };
}

export const FORMAT_TABS = [
  { id: 'T20', label: 'T20', full: 'T20 Internationals', badge: 'INTL' },
  { id: 'ODI', label: 'ODI', full: 'One Day Internationals', badge: 'INTL' },
  { id: 'WTC', label: 'WTC', full: 'World Test Championship', badge: 'TEST' },
  { id: 'IPL', label: 'IPL', full: 'Indian Premier League', badge: 'LEAGUE' },
  { id: 'BBL', label: 'BBL', full: 'Big Bash League', badge: 'LEAGUE' },
  { id: 'SA20', label: 'SA20', full: 'SA20 League (South Africa)', badge: 'LEAGUE' },
];

export const FORMAT_RANKINGS = {
  men: {
    T20: {
      teams: [
        { rank: 1, code: 'IND', name: 'India', matches: 38, points: 10248, rating: 270, delta: 0 },
        { rank: 2, code: 'AUS', name: 'Australia', matches: 32, points: 8210, rating: 257, delta: 1 },
        { rank: 3, code: 'ENG', name: 'England', matches: 30, points: 7590, rating: 253, delta: -1 },
        { rank: 4, code: 'SA', name: 'South Africa', matches: 29, points: 7192, rating: 248, delta: 1 },
        { rank: 5, code: 'NZ', name: 'New Zealand', matches: 34, points: 8364, rating: 246, delta: -1 },
        { rank: 6, code: 'WI', name: 'West Indies', matches: 35, points: 8400, rating: 240, delta: 0 },
        { rank: 7, code: 'PAK', name: 'Pakistan', matches: 33, points: 7788, rating: 236, delta: 0 },
        { rank: 8, code: 'SL', name: 'Sri Lanka', matches: 31, points: 7130, rating: 230, delta: 0 },
      ],
      batters: [
        { rank: 1, name: 'T. Head', team: 'AUS', rating: 856, delta: 0 },
        { rank: 2, name: 'S. Yadav', team: 'IND', rating: 829, delta: 0 },
        { rank: 3, name: 'P. Salt', team: 'ENG', rating: 814, delta: 1 },
        { rank: 4, name: 'Y. Jaiswal', team: 'IND', rating: 785, delta: 2 },
        { rank: 5, name: 'N. Pooran', team: 'WI', rating: 762, delta: -2 },
      ],
      bowlers: [
        { rank: 1, name: 'A. Rashid', team: 'ENG', rating: 718, delta: 0 },
        { rank: 2, name: 'A. Zampa', team: 'AUS', rating: 695, delta: 1 },
        { rank: 3, name: 'A. Singh', team: 'IND', rating: 682, delta: 2 },
        { rank: 4, name: 'J. Bumrah', team: 'IND', rating: 676, delta: 0 },
        { rank: 5, name: 'W. Hasaranga', team: 'SL', rating: 660, delta: -2 },
      ],
    },
    ODI: {
      teams: [
        { rank: 1, code: 'IND', name: 'India', matches: 42, points: 5040, rating: 120, delta: 0 },
        { rank: 2, code: 'AUS', name: 'Australia', matches: 38, points: 4332, rating: 114, delta: 0 },
        { rank: 3, code: 'SA', name: 'South Africa', matches: 34, points: 3672, rating: 108, delta: 1 },
        { rank: 4, code: 'PAK', name: 'Pakistan', matches: 32, points: 3392, rating: 106, delta: -1 },
        { rank: 5, code: 'NZ', name: 'New Zealand', matches: 36, points: 3636, rating: 101, delta: 0 },
        { rank: 6, code: 'ENG', name: 'England', matches: 35, points: 3395, rating: 97, delta: 0 },
        { rank: 7, code: 'SL', name: 'Sri Lanka', matches: 39, points: 3627, rating: 93, delta: 1 },
        { rank: 8, code: 'BAN', name: 'Bangladesh', matches: 33, points: 2805, rating: 85, delta: -1 },
      ],
      batters: [
        { rank: 1, name: 'S. Gill', team: 'IND', rating: 816, delta: 1 },
        { rank: 2, name: 'B. Azam', team: 'PAK', rating: 801, delta: -1 },
        { rank: 3, name: 'R. Sharma', team: 'IND', rating: 778, delta: 0 },
        { rank: 4, name: 'V. Kohli', team: 'IND', rating: 762, delta: 0 },
        { rank: 5, name: 'D. Mitchell', team: 'NZ', rating: 741, delta: 1 },
      ],
      bowlers: [
        { rank: 1, name: 'M. Siraj', team: 'IND', rating: 694, delta: 0 },
        { rank: 2, name: 'J. Hazlewood', team: 'AUS', rating: 688, delta: 1 },
        { rank: 3, name: 'K. Yadav', team: 'IND', rating: 676, delta: -1 },
        { rank: 4, name: 'S. Afridi', team: 'PAK', rating: 669, delta: 0 },
        { rank: 5, name: 'M. Starc', team: 'AUS', rating: 652, delta: 0 },
      ],
    },
    WTC: {
      isWTC: true,
      teams: [
        { rank: 1, code: 'SA', name: 'South Africa', matches: 12, record: '8W-3L-1D', pct: '69.44%', rating: 69.4, delta: 1 },
        { rank: 2, code: 'AUS', name: 'Australia', matches: 15, record: '9W-4L-2D', pct: '62.50%', rating: 62.5, delta: -1 },
        { rank: 3, code: 'IND', name: 'India', matches: 16, record: '9W-6L-1D', pct: '58.33%', rating: 58.3, delta: 0 },
        { rank: 4, code: 'NZ', name: 'New Zealand', matches: 14, record: '7W-6L-1D', pct: '52.38%', rating: 52.4, delta: 1 },
        { rank: 5, code: 'ENG', name: 'England', matches: 19, record: '10W-8L-1D', pct: '50.00%', rating: 50.0, delta: -1 },
        { rank: 6, code: 'SL', name: 'Sri Lanka', matches: 11, record: '5W-6L-0D', pct: '45.45%', rating: 45.5, delta: 0 },
        { rank: 7, code: 'PAK', name: 'Pakistan', matches: 12, record: '4W-8L-0D', pct: '33.33%', rating: 33.3, delta: 0 },
        { rank: 8, code: 'BAN', name: 'Bangladesh', matches: 10, record: '3W-7L-0D', pct: '30.00%', rating: 30.0, delta: 0 },
      ],
      batters: [
        { rank: 1, name: 'J. Root', team: 'ENG', rating: 895, delta: 0 },
        { rank: 2, name: 'H. Brook', team: 'ENG', rating: 874, delta: 1 },
        { rank: 3, name: 'K. Williamson', team: 'NZ', rating: 862, delta: -1 },
        { rank: 4, name: 'Y. Jaiswal', team: 'IND', rating: 847, delta: 0 },
        { rank: 5, name: 'T. Head', team: 'AUS', rating: 825, delta: 1 },
      ],
      bowlers: [
        { rank: 1, name: 'J. Bumrah', team: 'IND', rating: 904, delta: 0 },
        { rank: 2, name: 'K. Rabada', team: 'SA', rating: 860, delta: 1 },
        { rank: 3, name: 'P. Cummins', team: 'AUS', rating: 848, delta: -1 },
        { rank: 4, name: 'J. Hazlewood', team: 'AUS', rating: 836, delta: 0 },
        { rank: 5, name: 'M. Henry', team: 'NZ', rating: 798, delta: 1 },
      ],
    },
    IPL: {
      isLeague: true,
      teams: [
        { rank: 1, code: 'KKR', name: 'KKR', matches: 14, record: '9W-3L-2NR', nrr: '+1.42', rating: 20, delta: 0 },
        { rank: 2, code: 'SRH', name: 'SRH', matches: 14, record: '8W-5L-1NR', nrr: '+0.41', rating: 17, delta: 1 },
        { rank: 3, code: 'RR', name: 'RR', matches: 14, record: '8W-5L-1NR', nrr: '+0.27', rating: 17, delta: -1 },
        { rank: 4, code: 'RCB', name: 'RCB', matches: 14, record: '7W-7L', nrr: '+0.46', rating: 14, delta: 2 },
        { rank: 5, code: 'CSK', name: 'CSK', matches: 14, record: '7W-7L', nrr: '+0.39', rating: 14, delta: -1 },
        { rank: 6, code: 'DC', name: 'DC', matches: 14, record: '7W-7L', nrr: '-0.38', rating: 14, delta: 0 },
        { rank: 7, code: 'LSG', name: 'LSG', matches: 14, record: '7W-7L', nrr: '-0.67', rating: 14, delta: -1 },
        { rank: 8, code: 'GT', name: 'GT', matches: 14, record: '5W-7L-2NR', nrr: '-1.06', rating: 12, delta: 0 },
        { rank: 9, code: 'PBKS', name: 'PBKS', matches: 14, record: '5W-9L', nrr: '-0.35', rating: 10, delta: 0 },
        { rank: 10, code: 'MI', name: 'MI', matches: 14, record: '4W-10L', nrr: '-0.32', rating: 8, delta: 0 },
      ],
      batters: [
        { rank: 1, name: 'V. Kohli', team: 'RCB', rating: 741, delta: 0 },
        { rank: 2, name: 'R. Gaikwad', team: 'CSK', rating: 583, delta: 1 },
        { rank: 3, name: 'T. Head', team: 'SRH', rating: 567, delta: 1 },
        { rank: 4, name: 'S. Samson', team: 'RR', rating: 531, delta: -2 },
        { rank: 5, name: 'S. Narine', team: 'KKR', rating: 488, delta: 0 },
      ],
      bowlers: [
        { rank: 1, name: 'H. Patel', team: 'PBKS', rating: 24, delta: 0 },
        { rank: 2, name: 'V. Chakaravarthy', team: 'KKR', rating: 21, delta: 1 },
        { rank: 3, name: 'J. Bumrah', team: 'MI', rating: 20, delta: -1 },
        { rank: 4, name: 'T. Natarajan', team: 'SRH', rating: 19, delta: 0 },
        { rank: 5, name: 'A. Singh', team: 'PBKS', rating: 19, delta: 1 },
      ],
    },
    BBL: {
      isLeague: true,
      teams: [
        { rank: 1, code: 'SYS', name: 'Sydney Sixers', matches: 10, record: '7W-2L-1NR', nrr: '+0.84', rating: 15, delta: 0 },
        { rank: 2, code: 'SCO', name: 'Perth Scorchers', matches: 10, record: '7W-3L', nrr: '+0.62', rating: 14, delta: 1 },
        { rank: 3, code: 'BRH', name: 'Brisbane Heat', matches: 10, record: '6W-4L', nrr: '+0.35', rating: 12, delta: -1 },
        { rank: 4, code: 'STA', name: 'Melbourne Stars', matches: 10, record: '5W-5L', nrr: '+0.11', rating: 10, delta: 1 },
        { rank: 5, code: 'HBH', name: 'Hobart Hurricanes', matches: 10, record: '4W-6L', nrr: '-0.22', rating: 8, delta: -1 },
        { rank: 6, code: 'STR', name: 'Adelaide Strikers', matches: 10, record: '3W-7L', nrr: '-0.49', rating: 6, delta: 0 },
      ],
      batters: [
        { rank: 1, name: 'J. Vince', team: 'SYS', rating: 398, delta: 0 },
        { rank: 2, name: 'G. Maxwell', team: 'STA', rating: 364, delta: 1 },
        { rank: 3, name: 'C. Connolly', team: 'SCO', rating: 342, delta: 1 },
        { rank: 4, name: 'M. Short', team: 'STR', rating: 318, delta: -2 },
        { rank: 5, name: 'M. Renshaw', team: 'BRH', rating: 295, delta: 0 },
      ],
      bowlers: [
        { rank: 1, name: 'X. Bartlett', team: 'BRH', rating: 17, delta: 0 },
        { rank: 2, name: 'S. Abbott', team: 'SYS', rating: 15, delta: 1 },
        { rank: 3, name: 'J. Behrendorff', team: 'SCO', rating: 14, delta: -1 },
        { rank: 4, name: 'L. Pope', team: 'STR', rating: 13, delta: 0 },
        { rank: 5, name: 'B. Dwarshuis', team: 'SYS', rating: 12, delta: 1 },
      ],
    },
    SA20: {
      isLeague: true,
      teams: [
        { rank: 1, code: 'SEC', name: 'Sunrisers Eastern Cape', matches: 10, record: '7W-3L', nrr: '+0.91', rating: 31, delta: 0 },
        { rank: 2, code: 'DSG', name: 'Durban Super Giants', matches: 10, record: '6W-4L', nrr: '+0.54', rating: 28, delta: 1 },
        { rank: 3, code: 'PC', name: 'Pretoria Capitals', matches: 10, record: '5W-5L', nrr: '+0.18', rating: 23, delta: -1 },
        { rank: 4, code: 'JSK', name: 'Joburg Super Kings', matches: 10, record: '5W-5L', nrr: '-0.06', rating: 21, delta: 0 },
        { rank: 5, code: 'MICT', name: 'MI Cape Town', matches: 10, record: '4W-6L', nrr: '-0.31', rating: 18, delta: 1 },
        { rank: 6, code: 'PR', name: 'Paarl Royals', matches: 10, record: '3W-7L', nrr: '-0.62', rating: 14, delta: -1 },
      ],
      batters: [
        { rank: 1, name: 'R. Rickelton', team: 'MICT', rating: 432, delta: 0 },
        { rank: 2, name: 'H. Klaasen', team: 'DSG', rating: 410, delta: 1 },
        { rank: 3, name: 'A. Markram', team: 'SEC', rating: 386, delta: -1 },
        { rank: 4, name: 'F. du Plessis', team: 'JSK', rating: 358, delta: 0 },
        { rank: 5, name: 'W. Jacks', team: 'PC', rating: 334, delta: 1 },
      ],
      bowlers: [
        { rank: 1, name: 'M. Jansen', team: 'SEC', rating: 19, delta: 0 },
        { rank: 2, name: 'K. Rabada', team: 'MICT', rating: 16, delta: 1 },
        { rank: 3, name: 'O. Baartman', team: 'SEC', rating: 15, delta: -1 },
        { rank: 4, name: 'K. Maharaj', team: 'DSG', rating: 14, delta: 0 },
        { rank: 5, name: 'N. Burger', team: 'JSK', rating: 12, delta: 0 },
      ],
    },
  },

  women: {
    T20: {
      teams: [
        { rank: 1, code: 'AUS-W', name: 'Australia Women', matches: 30, points: 8940, rating: 298, delta: 0 },
        { rank: 2, code: 'ENG-W', name: 'England Women', matches: 28, points: 7952, rating: 284, delta: 0 },
        { rank: 3, code: 'IND-W', name: 'India Women', matches: 32, points: 8448, rating: 264, delta: 0 },
        { rank: 4, code: 'NZ-W', name: 'New Zealand Women', matches: 27, points: 6912, rating: 256, delta: 1 },
        { rank: 5, code: 'SA-W', name: 'South Africa Women', matches: 26, points: 6500, rating: 250, delta: -1 },
        { rank: 6, code: 'WI-W', name: 'West Indies Women', matches: 25, points: 5950, rating: 238, delta: 0 },
      ],
      batters: [
        { rank: 1, name: 'B. Mooney', team: 'AUS-W', rating: 769, delta: 0 },
        { rank: 2, name: 'S. Mandhana', team: 'IND-W', rating: 752, delta: 1 },
        { rank: 3, name: 'T. McGrath', team: 'AUS-W', rating: 744, delta: -1 },
        { rank: 4, name: 'H. Kaur', team: 'IND-W', rating: 708, delta: 0 },
        { rank: 5, name: 'L. Wolvaardt', team: 'SA-W', rating: 696, delta: 1 },
      ],
      bowlers: [
        { rank: 1, name: 'S. Ecclestone', team: 'ENG-W', rating: 774, delta: 0 },
        { rank: 2, name: 'D. Sharma', team: 'IND-W', rating: 738, delta: 1 },
        { rank: 3, name: 'M. Schutt', team: 'AUS-W', rating: 721, delta: -1 },
        { rank: 4, name: 'A. Gardner', team: 'AUS-W', rating: 702, delta: 0 },
        { rank: 5, name: 'R. Singh', team: 'IND-W', rating: 689, delta: 1 },
      ],
    },
    ODI: {
      teams: [
        { rank: 1, code: 'AUS-W', name: 'Australia Women', matches: 29, points: 4843, rating: 167, delta: 0 },
        { rank: 2, code: 'ENG-W', name: 'England Women', matches: 26, points: 3328, rating: 128, delta: 0 },
        { rank: 3, code: 'IND-W', name: 'India Women', matches: 28, points: 3136, rating: 112, delta: 1 },
        { rank: 4, code: 'SA-W', name: 'South Africa Women', matches: 24, points: 2568, rating: 107, delta: -1 },
        { rank: 5, code: 'NZ-W', name: 'New Zealand Women', matches: 25, points: 2450, rating: 98, delta: 0 },
        { rank: 6, code: 'SL-W', name: 'Sri Lanka Women', matches: 22, points: 1936, rating: 88, delta: 0 },
      ],
      batters: [
        { rank: 1, name: 'L. Wolvaardt', team: 'SA-W', rating: 768, delta: 0 },
        { rank: 2, name: 'S. Mandhana', team: 'IND-W', rating: 749, delta: 1 },
        { rank: 3, name: 'N. Sciver-Brunt', team: 'ENG-W', rating: 734, delta: -1 },
        { rank: 4, name: 'E. Perry', team: 'AUS-W', rating: 716, delta: 0 },
        { rank: 5, name: 'B. Mooney', team: 'AUS-W', rating: 702, delta: 0 },
      ],
      bowlers: [
        { rank: 1, name: 'S. Ecclestone', team: 'ENG-W', rating: 778, delta: 0 },
        { rank: 2, name: 'A. Gardner', team: 'AUS-W', rating: 726, delta: 0 },
        { rank: 3, name: 'M. Schutt', team: 'AUS-W', rating: 712, delta: 1 },
        { rank: 4, name: 'D. Sharma', team: 'IND-W', rating: 699, delta: -1 },
        { rank: 5, name: 'A. King', team: 'AUS-W', rating: 678, delta: 1 },
      ],
    },
    WTC: {
      isWTC: true,
      teams: [
        { rank: 1, code: 'AUS-W', name: 'Australia Women', matches: 6, record: '5W-1L-0D', pct: '83.33%', rating: 83.3, delta: 0 },
        { rank: 2, code: 'IND-W', name: 'India Women', matches: 5, record: '3W-1L-1D', pct: '66.67%', rating: 66.7, delta: 1 },
        { rank: 3, code: 'ENG-W', name: 'England Women', matches: 6, record: '3W-2L-1D', pct: '55.56%', rating: 55.6, delta: -1 },
        { rank: 4, code: 'SA-W', name: 'South Africa Women', matches: 4, record: '1W-3L-0D', pct: '25.00%', rating: 25.0, delta: 0 },
      ],
      batters: [
        { rank: 1, name: 'E. Perry', team: 'AUS-W', rating: 742, delta: 0 },
        { rank: 2, name: 'S. Verma', team: 'IND-W', rating: 718, delta: 1 },
        { rank: 3, name: 'A. Sutherland', team: 'AUS-W', rating: 702, delta: 1 },
        { rank: 4, name: 'S. Mandhana', team: 'IND-W', rating: 688, delta: -2 },
      ],
      bowlers: [
        { rank: 1, name: 'D. Sharma', team: 'IND-W', rating: 734, delta: 0 },
        { rank: 2, name: 'A. Gardner', team: 'AUS-W', rating: 722, delta: 0 },
        { rank: 3, name: 'S. Ecclestone', team: 'ENG-W', rating: 715, delta: 1 },
        { rank: 4, name: 'A. King', team: 'AUS-W', rating: 676, delta: -1 },
      ],
    },
    IPL: {
      isLeague: true,
      subtitle: "WPL Standings (Women's Premier League)",
      teams: [
        { rank: 1, code: 'DC-W', name: 'DC-W', matches: 8, record: '6W-2L', nrr: '+0.85', rating: 12, delta: 0 },
        { rank: 2, code: 'MI-W', name: 'MI-W', matches: 8, record: '5W-3L', nrr: '+0.32', rating: 10, delta: 0 },
        { rank: 3, code: 'RCB-W', name: 'RCB-W', matches: 8, record: '4W-4L', nrr: '+0.31', rating: 8, delta: 1 },
        { rank: 4, code: 'UPW', name: 'UPW', matches: 8, record: '3W-5L', nrr: '-0.37', rating: 6, delta: -1 },
        { rank: 5, code: 'GG', name: 'GG', matches: 8, record: '2W-6L', nrr: '-1.16', rating: 4, delta: 0 },
      ],
      batters: [
        { rank: 1, name: 'E. Perry', team: 'RCB-W', rating: 347, delta: 0 },
        { rank: 2, name: 'M. Lanning', team: 'DC-W', rating: 331, delta: 0 },
        { rank: 3, name: 'S. Verma', team: 'DC-W', rating: 309, delta: 1 },
        { rank: 4, name: 'S. Mandhana', team: 'RCB-W', rating: 300, delta: -1 },
        { rank: 5, name: 'H. Kaur', team: 'MI-W', rating: 268, delta: 0 },
      ],
      bowlers: [
        { rank: 1, name: 'S. Patil', team: 'RCB-W', rating: 13, delta: 0 },
        { rank: 2, name: 'A. Sobhana', team: 'RCB-W', rating: 12, delta: 1 },
        { rank: 3, name: 'S. Molineux', team: 'RCB-W', rating: 12, delta: 1 },
        { rank: 4, name: 'M. Kapp', team: 'DC-W', rating: 11, delta: -2 },
        { rank: 5, name: 'S. Ismail', team: 'MI-W', rating: 10, delta: 0 },
      ],
    },
    BBL: {
      isLeague: true,
      subtitle: 'WBBL Standings (Women\'s Big Bash League)',
      teams: [
        { rank: 1, code: 'SYS', name: 'Sydney Sixers W', matches: 10, record: '7W-3L', nrr: '+0.71', rating: 14, delta: 0 },
        { rank: 2, code: 'BRH', name: 'Brisbane Heat W', matches: 10, record: '6W-4L', nrr: '+0.48', rating: 12, delta: 1 },
        { rank: 3, code: 'SCO', name: 'Perth Scorchers W', matches: 10, record: '6W-4L', nrr: '+0.26', rating: 12, delta: -1 },
        { rank: 4, code: 'STA', name: 'Melbourne Stars W', matches: 10, record: '5W-5L', nrr: '-0.05', rating: 10, delta: 0 },
      ],
      batters: [
        { rank: 1, name: 'E. Perry', team: 'SYS', rating: 404, delta: 0 },
        { rank: 2, name: 'B. Mooney', team: 'SCO', rating: 382, delta: 1 },
        { rank: 3, name: 'G. Harris', team: 'BRH', rating: 356, delta: -1 },
        { rank: 4, name: 'A. Healy', team: 'SYS', rating: 329, delta: 0 },
      ],
      bowlers: [
        { rank: 1, name: 'A. Gardner', team: 'SYS', rating: 18, delta: 0 },
        { rank: 2, name: 'A. King', team: 'SCO', rating: 15, delta: 1 },
        { rank: 3, name: 'M. Schutt', team: 'STR', rating: 14, delta: -1 },
        { rank: 4, name: 'A. Sutherland', team: 'STA', rating: 13, delta: 0 },
      ],
    },
    SA20: {
      isLeague: true,
      subtitle: 'WPL & Franchise T20 Spotlight',
      teams: [
        { rank: 1, code: 'MI-W', name: 'Mumbai Women', matches: 8, record: '6W-2L', nrr: '+0.82', rating: 12, delta: 0 },
        { rank: 2, code: 'RCB-W', name: 'Bengaluru Women', matches: 8, record: '5W-3L', nrr: '+0.44', rating: 10, delta: 1 },
        { rank: 3, code: 'SEC', name: 'Eastern Cape W', matches: 8, record: '4W-4L', nrr: '+0.09', rating: 8, delta: -1 },
        { rank: 4, code: 'PC', name: 'Pretoria W', matches: 8, record: '3W-5L', nrr: '-0.38', rating: 6, delta: 0 },
      ],
      batters: [
        { rank: 1, name: 'S. Mandhana', team: 'RCB-W', rating: 368, delta: 0 },
        { rank: 2, name: 'H. Matthews', team: 'MI-W', rating: 341, delta: 1 },
        { rank: 3, name: 'N. Sciver-Brunt', team: 'MI-W', rating: 328, delta: -1 },
        { rank: 4, name: 'E. Perry', team: 'RCB-W', rating: 314, delta: 0 },
      ],
      bowlers: [
        { rank: 1, name: 'S. Ismail', team: 'MI-W', rating: 15, delta: 0 },
        { rank: 2, name: 'R. Singh', team: 'RCB-W', rating: 14, delta: 1 },
        { rank: 3, name: 'A. Kerr', team: 'MI-W', rating: 13, delta: -1 },
        { rank: 4, name: 'S. Patil', team: 'RCB-W', rating: 12, delta: 0 },
      ],
    },
  },
};
