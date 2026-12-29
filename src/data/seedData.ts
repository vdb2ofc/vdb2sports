import type {
  Competition,
  CompetitionFormatConfig,
  GoalEvent,
  KoKey,
  Match,
  ResolvedEdition,
  Stage,
  StandingRow,
  StoredEdition,
  Team,
  TiebreakerKey,
  UniverseData,
} from '../types/sports';

export const CURRENT_YEAR = 2026;
const DAY = 864e5;

const range = (a: number, b: number) =>
  Array.from({ length: b - a + 1 }, (_, i) => a + i);

function hashStr(s: string): number {
  let h = 2166136261;
  const str = String(s);
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const unit = (s: string) => hashStr(s) / 4294967296;

function mulberry32(s: string): () => number {
  let a = hashStr(s);
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function poisson(r: () => number, lambda: number): number {
  const L = Math.exp(-lambda);
  let k = 0;
  let p = 1;
  do {
    k++;
    p *= r();
  } while (p > L);
  return k - 1;
}

function shuffle<T>(arr: T[], r: () => number): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    const tmp = a[i];
    a[i] = a[j];
    a[j] = tmp;
  }
  return a;
}

function hslToHex(h: number, s: number, l: number): string {
  const sn = s / 100;
  const ln = l / 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = sn * Math.min(ln, 1 - ln);
  const f = (n: number) =>
    ln - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  const hex = (v: number) =>
    Math.round(255 * v)
      .toString(16)
      .padStart(2, '0');
  return `#${hex(f(0))}${hex(f(8))}${hex(f(4))}`;
}

const FIRST_NAMES = [
  'Tiago', 'Nuno', 'Iara', 'Rui', 'Lena', 'Caio', 'Ícaro', 'Bruna', 'Otávio', 'Dário',
  'Mara', 'Júlio', 'Samuel', 'Nadia', 'Vasco', 'Alma', 'Pedro', 'Cleo', 'Hugo', 'Sofia',
  'Leo', 'Elias', 'Vera', 'Gil', 'Marta', 'Ben', 'Kai', 'Yara', 'Teo', 'Lia',
];

const LAST_NAMES = [
  'Alvar', 'Madrugada', 'Brandão', 'Saibro', 'Duarte', 'Miragem', 'Lavas', 'Cinza',
  'Magma', 'Faísca', 'Ardente', 'Tição', 'Resende', 'Ocre', 'Tronco', 'Zumbido',
  'Néctar', 'Vermelhão', 'Rubra', 'Cinabre', 'Topázio', 'Lume', 'Prisma', 'Corvo',
  'Valente', 'Norte', 'Brisa', 'Estrela', 'Moreira', 'Falcão',
];

function generateSquad(id: string): string[] {
  const r = mulberry32(`pl${id}`);
  const out: string[] = [];
  while (out.length < 3) {
    const name = `${FIRST_NAMES[Math.floor(r() * FIRST_NAMES.length)]} ${
      LAST_NAMES[Math.floor(r() * LAST_NAMES.length)]
    }`;
    if (!out.includes(name)) out.push(name);
  }
  return out;
}

interface LeagueSeed {
  id: string;
  abbr: string;
  name: string;
  colors: string[];
  clubs: [string, string][];
}

const LEAGUE_SEEDS: LeagueSeed[] = [
  {
    id: 'petalas',
    abbr: 'LPR',
    name: 'Liga das Pétalas Reais',
    colors: ['#FFD23F', '#FFFFFF'],
    clubs: [
      ['Girassol Real FC', 'GIR'],
      ['Margarida City', 'MGA'],
      ['Lírio Dourado', 'LIR'],
      ['Dente-de-Leão SC', 'DEN'],
      ['Jasmim Atlético', 'JAS'],
      ['Acácia United', 'ACA'],
      ['Narciso FC', 'NAR'],
      ['Camomila Rovers', 'CAM'],
    ],
  },
  {
    id: 'entritis',
    abbr: 'EPL',
    name: 'Entritis Premier League',
    colors: ['#D62839', '#FFFFFF'],
    clubs: [
      ['Redmoor FC', 'RED'],
      ['Northgate United', 'NOR'],
      ['Crimson Albion', 'CRI'],
      ['Harbourside City', 'HAR'],
      ['Kingsford Town', 'KIN'],
      ['Ashbury Wanderers', 'ASH'],
      ['Stonebridge FC', 'STO'],
      ['Westfell Athletic', 'WES'],
    ],
  },
  {
    id: 'imperial',
    abbr: 'LIM',
    name: 'Liga Imperial',
    colors: ['#F57C00', '#5B3A1E'],
    clubs: [
      ['Imperial Águias', 'AGU'],
      ['Forte Castanho', 'FOR'],
      ['Dragões do Império', 'DRA'],
      ['Legião Âmbar', 'LEG'],
      ['Muralha FC', 'MUR'],
      ['Cetro Atlético', 'CET'],
      ['Trono SC', 'TRO'],
      ['Coroa United', 'CRU'],
    ],
  },
  {
    id: 'snow',
    abbr: 'SNL',
    name: 'Snow Nevers League',
    colors: ['#8E99A4', '#FFFFFF'],
    clubs: [
      ['Frostholm FC', 'FRO'],
      ['Glacier Peaks', 'GLA'],
      ['Nevers Rovers', 'NEV'],
      ['Whiteout FC', 'WHI'],
      ['Slate City', 'SLA'],
      ['Avalanche United', 'AVA'],
      ['Tundra Town', 'TUN'],
      ['Icebourne Athletic', 'ICE'],
    ],
  },
  {
    id: 'originals',
    abbr: 'OL',
    name: 'Originals League',
    colors: ['#FF7A1A', '#FFFFFF'],
    clubs: [
      ['Origin FC', 'ORI'],
      ['Pioneer City', 'PIO'],
      ['Prime Athletic', 'PRI'],
      ['Alpha United', 'ALP'],
      ['Genesis SC', 'GEN'],
      ['Vanguard Town', 'VAN'],
      ['First Light FC', 'FIR'],
      ['Core Rovers', 'CRV'],
    ],
  },
  {
    id: 'premiere',
    abbr: 'PL',
    name: 'Premiére Ligue',
    colors: ['#111111', '#FFFFFF'],
    clubs: [
      ['Olympique Noirmont', 'OLN'],
      ['Racing Blanchard', 'RAB'],
      ['Étoile Sombre', 'ETS'],
      ['Union Lumière', 'UNL'],
      ['FC Marais', 'FCM'],
      ['AS Corbeau', 'ASC'],
      ['Stade Minuit', 'STM'],
      ['Athlétic Ardoise', 'ARD'],
    ],
  },
];

const NATION_NAMES = [
  'Aurelia', 'Nordheim', 'Vesperia', 'Karthos', 'Solenne', 'Brumel', 'Zephyria', 'Oldamar',
  'Kaelith', 'Marenta', 'Tolvaria', 'Quenlith', 'Draskovia', 'Ilmara', 'Belgoran', 'Sundria',
  'Pyrelia', 'Corvanta', 'Halvoria', 'Lumenor', 'Thessara', 'Ravenmark', 'Yoldara', 'Vaelin',
];

export const SEED_COMPETITIONS: Competition[] = [
  {
    id: 'kwc',
    abbr: 'KWC',
    name: 'KWC',
    cat: 'nations',
    fmt: 'cup',
    groups: 4,
    pool: 'nations',
    n: 16,
    years: [2018, 2022, 2026],
    colors: ['#FFC72C', '#2B2113'],
    playedKO: 1,
  },
  {
    id: 'aura',
    abbr: 'AUR',
    name: 'Aura',
    cat: 'nations',
    fmt: 'cup',
    groups: 2,
    pool: 'nations',
    n: 8,
    years: [2022, 2024, 2026],
    colors: ['#0F9D8F', '#FFFFFF'],
    playedKO: 1,
  },
  ...LEAGUE_SEEDS.map<Competition>((l) => ({
    id: l.id,
    abbr: l.abbr,
    name: l.name,
    colors: l.colors,
    cat: 'leagues',
    fmt: 'league',
    double: true,
    curPlayed: 11,
    years: range(2022, 2026),
    seasonLabel: true,
    pool: 'self',
  })),
  {
    id: 'auraleth',
    abbr: 'ACP',
    name: 'Auraleth Cup',
    cat: 'continental',
    fmt: 'cup',
    groups: 2,
    pool: 'clubs',
    n: 8,
    years: range(2022, 2026),
    colors: ['#0B2A5B', '#19C3E6', '#FFFFFF'],
    playedKO: 0,
  },
  {
    id: 'nyvaris',
    abbr: 'NYV',
    name: 'Nyvaris League',
    cat: 'continental',
    fmt: 'league',
    double: false,
    pool: 'clubs',
    n: 8,
    curPlayed: 5,
    years: range(2023, 2026),
    colors: ['#7C838C', '#C9A227'],
  },
];

export const SEED_TEAMS: Team[] = [
  ...LEAGUE_SEEDS.flatMap((lg) => {
    const cs = lg.colors;
    const sets =
      cs.length > 2
        ? [[0, 1], [1, 2], [2, 0], [0, 2], [1, 0], [2, 1]]
        : [[0, 1], [1, 0]];
    return lg.clubs.map((cl, i) => {
      const v = sets[i % sets.length];
      const id = `${lg.id}:${cl[1]}`;
      return {
        id,
        name: cl[0],
        short: cl[1],
        c1: cs[v[0]],
        c2: cs[v[1]],
        lg: lg.id,
        squad: generateSquad(id),
      };
    });
  }),
  ...NATION_NAMES.map((name) => {
    const h = Math.floor(unit(`nat${name}`) * 360);
    const id = `n:${name}`;
    return {
      id,
      name,
      short: name.slice(0, 3).toUpperCase(),
      c1: hslToHex(h, 62, 46),
      c2: hslToHex((h + 150) % 360, 70, 62),
      lg: 'nations',
      squad: generateSquad(id),
    };
  }),
];

export function roundRobinPairs(ids: string[]): [string, string][][] {
  if (ids.length < 2) return [];
  const list = ids.slice();
  if (list.length % 2 === 1) list.push('__BYE__');
  const n = list.length;
  const fixed = list[0];
  const rest = list.slice(1);
  const out: [string, string][][] = [];
  for (let r = 0; r < n - 1; r++) {
    const rot = rest.map((_, i) => rest[(i - r + (n - 1)) % (n - 1)]);
    const order = [fixed, ...rot];
    const pairs: [string, string][] = [];
    for (let i = 0; i < n / 2; i++) {
      let h = order[i];
      let a = order[n - 1 - i];
      if ((r + i) % 2) {
        const tmp = h;
        h = a;
        a = tmp;
      }
      if (h !== '__BYE__' && a !== '__BYE__') {
        pairs.push([h, a]);
      }
    }
    out.push(pairs);
  }
  return out;
}

function teamStrength(t: Team, year: number): number {
  return (0.8 + unit(`s${t.id}`) * 1.1) * (0.85 + unit(`y${t.id}${year}`) * 0.3);
}

function simGoals(r: () => number, team: Team, count: number): GoalEvent[] {
  const pl = team.squad.length > 0 ? team.squad : ['Jogador 1', 'Jogador 2', 'Jogador 3'];
  const weights = [0.5, 0.3, 0.2];
  const out: GoalEvent[] = [];
  for (let i = 0; i < count; i++) {
    let x = r();
    let j = 0;
    while (j < pl.length - 1 && j < weights.length - 1 && x > weights[j]) {
      x -= weights[j];
      j++;
    }
    out.push({
      team: team.id,
      player: pl[j % pl.length],
      min: 1 + Math.floor(r() * 90),
    });
  }
  return out.sort((a, b) => a.min - b.min);
}

function simMatch(
  r: () => number,
  th: Team,
  ta: Team,
  year: number,
  neutral: boolean
): { hg: number; ag: number; goals: GoalEvent[] } {
  const sh = teamStrength(th, year);
  const sa = teamStrength(ta, year);
  const hg = poisson(r, 1.3 * Math.sqrt(sh / sa) * (neutral ? 1 : 1.1));
  const ag = poisson(r, 1.3 * Math.sqrt(sa / sh) * (neutral ? 1 : 0.9));
  return {
    hg,
    ag,
    goals: [...simGoals(r, th, hg), ...simGoals(r, ta, ag)].sort((a, b) => a.min - b.min),
  };
}

function slotIso(baseMs: number, dayOff: number, h: number, m: number): string {
  return new Date(baseMs + dayOff * DAY + (h * 60 + m) * 6e4).toISOString();
}

export function tallyMatches(
  ids: string[],
  matches: Match[],
  formatConfig?: CompetitionFormatConfig
): StandingRow[] {
  const ptsW = formatConfig?.pointsWin ?? 3;
  const ptsD = formatConfig?.pointsDraw ?? 1;
  const ptsL = formatConfig?.pointsLoss ?? 0;
  const bonusCs = formatConfig?.bonusCleanSheet ?? 0;
  const bonusGThresh = formatConfig?.bonusGoalsThreshold ?? 0;
  const bonusGVal = formatConfig?.bonusGoalsValue ?? 0;

  const stats: Record<string, StandingRow> = {};
  ids.forEach((id) => {
    stats[id] = { id, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, gd: 0, pts: 0, cs: 0, form: [] };
  });

  matches
    .filter((m) => m.played && m.hg !== null && m.ag !== null && m.home && m.away)
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
    .forEach((m) => {
      const H = stats[m.home!];
      const A = stats[m.away!];
      if (!H || !A) return;
      const hg = m.hg!;
      const ag = m.ag!;
      H.p++;
      A.p++;
      H.gf += hg;
      H.ga += ag;
      A.gf += ag;
      A.ga += hg;
      if (ag === 0) {
        H.cs++;
        if (bonusCs) H.pts += bonusCs;
      }
      if (hg === 0) {
        A.cs++;
        if (bonusCs) A.pts += bonusCs;
      }
      if (bonusGThresh > 0 && bonusGVal !== 0) {
        if (hg >= bonusGThresh) H.pts += bonusGVal;
        if (ag >= bonusGThresh) A.pts += bonusGVal;
      }
      if (hg > ag) {
        H.w++;
        A.l++;
        H.pts += ptsW;
        A.pts += ptsL;
        H.form.push('w');
        A.form.push('l');
      } else if (hg < ag) {
        A.w++;
        H.l++;
        A.pts += ptsW;
        H.pts += ptsL;
        A.form.push('w');
        H.form.push('l');
      } else {
        H.d++;
        A.d++;
        H.pts += ptsD;
        A.pts += ptsD;
        H.form.push('d');
        A.form.push('d');
      }
    });

  return Object.values(stats).map((row) => ({
    ...row,
    gd: row.gf - row.ga,
    form: row.form.slice(-5),
  }));
}

function h2hScore(
  idA: string,
  idB: string,
  matches: Match[] | undefined,
  ptsW: number,
  ptsD: number
): number {
  if (!matches || matches.length === 0) return 0;
  let ptsA = 0;
  let ptsB = 0;
  let gdA = 0;
  matches.forEach((m) => {
    if (!m.played || m.hg === null || m.ag === null) return;
    if (m.home === idA && m.away === idB) {
      gdA += m.hg - m.ag;
      if (m.hg > m.ag) ptsA += ptsW;
      else if (m.hg < m.ag) ptsB += ptsW;
      else { ptsA += ptsD; ptsB += ptsD; }
    } else if (m.home === idB && m.away === idA) {
      gdA += m.ag - m.hg;
      if (m.ag > m.hg) ptsA += ptsW;
      else if (m.ag < m.hg) ptsB += ptsW;
      else { ptsA += ptsD; ptsB += ptsD; }
    }
  });
  if (ptsB !== ptsA) return ptsB - ptsA;
  return -gdA;
}

export function sortStandings(
  rows: StandingRow[],
  byId: Record<string, Team>,
  formatConfig?: CompetitionFormatConfig,
  matches?: Match[]
): StandingRow[] {
  const order: TiebreakerKey[] =
    formatConfig?.tiebreakers && formatConfig.tiebreakers.length > 0
      ? formatConfig.tiebreakers
      : ['pts', 'gd', 'gf', 'wins', 'h2h', 'ga_asc'];
  const ptsW = formatConfig?.pointsWin ?? 3;
  const ptsD = formatConfig?.pointsDraw ?? 1;

  return rows.slice().sort((a, b) => {
    for (const key of order) {
      let diff = 0;
      if (key === 'pts') diff = b.pts - a.pts;
      else if (key === 'gd') diff = b.gd - a.gd;
      else if (key === 'gf') diff = b.gf - a.gf;
      else if (key === 'wins') diff = b.w - a.w;
      else if (key === 'ga_asc') diff = a.ga - b.ga;
      else if (key === 'h2h') diff = h2hScore(a.id, b.id, matches, ptsW, ptsD);
      if (diff !== 0) return diff;
    }
    const nameA = byId[a.id]?.name ?? a.id;
    const nameB = byId[b.id]?.name ?? b.id;
    return nameA.localeCompare(nameB);
  });
}

function getLeaguePool(comp: Competition, allTeams: Team[], year: number, r: () => number): Team[] {
  if (comp.pool === 'clubs') {
    const clubs = allTeams.filter((t) => t.lg !== 'nations');
    return shuffle(clubs, r).slice(0, comp.n ?? 8);
  }
  const own = allTeams.filter((t) => t.lg === comp.id);
  return own;
}

export function generateSampleEdition(
  comp: Competition,
  year: number,
  allTeams: Team[]
): ResolvedEdition {
  const r = mulberry32(`${comp.id}${year}`);

  if (comp.fmt === 'league') {
    const teams = getLeaguePool(comp, allTeams, year, r);
    const byId: Record<string, Team> = {};
    teams.forEach((t) => {
      byId[t.id] = t;
    });
    const ids = teams.map((t) => t.id);
    let rounds = roundRobinPairs(ids);
    if (comp.double) {
      rounds = rounds.concat(rounds.map((rd) => rd.map((p) => [p[1], p[0]])));
    }
    const maxYear = Math.max(...comp.years);
    const curPlayed =
      year === maxYear && year === CURRENT_YEAR
        ? Math.min(comp.curPlayed ?? rounds.length, rounds.length)
        : rounds.length;
    const baseMs = Date.UTC(year, 11, 19);
    const slots: [number, number, number][] = [
      [0, 15, 0],
      [0, 17, 30],
      [1, 15, 0],
      [1, 17, 30],
    ];
    const matches: Match[] = [];
    const stages: Stage[] = [];

    rounds.forEach((rd, ri) => {
      const n = ri + 1;
      stages.push({ id: `r${n}`, kind: 'round', n });
      rd.forEach((pair, i) => {
        const sl = slots[i % 4];
        const played = n <= curPlayed;
        const sim = simMatch(r, byId[pair[0]], byId[pair[1]], year, false);
        matches.push({
          id: `${comp.id}-${year}-r${n}-${i}`,
          stage: `r${n}`,
          round: n,
          group: null,
          home: pair[0],
          away: pair[1],
          date: slotIso(baseMs + (n - curPlayed) * 7 * DAY, sl[0], sl[1], sl[2]),
          played,
          hg: played ? sim.hg : null,
          ag: played ? sim.ag : null,
          pens: null,
          goals: played ? sim.goals : [],
        });
      });
    });

    const done = rounds.length > 0 && curPlayed >= rounds.length;
    const champion = done ? sortStandings(tallyMatches(ids, matches), byId)[0]?.id ?? null : null;

    return {
      comp,
      year,
      teams,
      byId,
      matches,
      stages,
      groups: null,
      koKeys: [],
      koPlayed: 0,
      champion,
      total: rounds.length,
      curPlayed,
      finished: done,
      isCustom: false,
    };
  }

  // Cup format — respect custom formatConfig when provided
  const fmtCfg = comp.formatConfig;
  const hasGroupStage = fmtCfg ? fmtCfg.hasGroupOrLeaguePhase : true;
  const groupCount = hasGroupStage
    ? Math.max(
        1,
        Math.min(
          8,
          fmtCfg?.groupCount ?? comp.groups ?? ((comp.n ?? 8) >= 16 ? 4 : 2)
        )
      )
    : 1;
  const teamsPerGroup = Math.max(2, Math.min(16, fmtCfg?.teamsPerGroup ?? 4));
  const desiredTotal = hasGroupStage
    ? groupCount > 1
      ? groupCount * teamsPerGroup
      : Math.max(2, fmtCfg?.teamsPerGroup ?? comp.n ?? 8)
    : Math.max(2, comp.n ?? 8);

  const poolTeams =
    comp.pool === 'clubs'
      ? allTeams.filter((t) => t.lg !== 'nations')
      : comp.pool === 'nations'
        ? allTeams.filter((t) => t.lg === 'nations')
        : allTeams;
  const fallbackPool = poolTeams.length >= desiredTotal ? poolTeams : allTeams;
  const teams = shuffle(fallbackPool, r).slice(0, desiredTotal);
  const byId: Record<string, Team> = {};
  teams.forEach((t) => {
    byId[t.id] = t;
  });

  const configuredKoKeys: KoKey[] =
    fmtCfg?.hasKnockoutPhase && fmtCfg.koStages.length > 0
      ? fmtCfg.koStages.map((s) => s.key)
      : groupCount >= 4
        ? ['qf', 'sf', 'f']
        : ['sf', 'f'];
  const koKeys: KoKey[] =
    fmtCfg && !fmtCfg.hasKnockoutPhase ? [] : configuredKoKeys;
  const koLen = koKeys.length;
  const maxYear = Math.max(...comp.years);
  const n =
    year === maxYear && year === CURRENT_YEAR
      ? Math.min(comp.playedKO ?? koLen, koLen)
      : koLen;
  const dec12 = Date.UTC(year, 11, 12);
  const koDate = (j: number) => dec12 + 14 * (j - Math.max(0, n - 1)) * DAY;
  const venues = comp.stadiums ?? [];
  const pickVenue = (idx: number, homeTeam?: Team): string | undefined => {
    if (venues.length > 0) return venues[idx % venues.length].name;
    return homeTeam?.stadium;
  };

  const shuffled = shuffle(teams, r);
  const letters = 'ABCDEFGH';
  const matches: Match[] = [];
  const stages: Stage[] = [];
  let groups: string[][] | null = null;
  let venueIdx = 0;

  let currentPairs: [string, string][] = [];

  if (hasGroupStage && groupCount > 1) {
    groups = [];
    for (let g = 0; g < groupCount; g++) {
      const slice = shuffled.slice(g * teamsPerGroup, (g + 1) * teamsPerGroup).map((t) => t.id);
      if (slice.length > 0) groups.push(slice);
    }

    const roundLegs = Math.max(1, Math.min(4, fmtCfg?.roundLegs ?? 1));
    const gRounds = groups.map((ids) => {
      const base = roundRobinPairs(ids);
      const out: [string, string][][] = [];
      for (let l = 0; l < roundLegs; l++) {
        const flip = l % 2 === 1;
        base.forEach((rd) => {
          out.push(rd.map(([h, a]) => (flip ? [a, h] : [h, a])));
        });
      }
      return out;
    });
    const maxGroupRounds = Math.max(0, ...gRounds.map((gr) => gr.length));

    for (let k = 0; k < maxGroupRounds; k++) {
      stages.push({ id: `g${k + 1}`, kind: 'md', n: k + 1 });
    }
    koKeys.forEach((key) => {
      const stMeta = fmtCfg?.koStages.find((s) => s.key === key);
      stages.push({ id: key, kind: 'ko', key, customLabel: stMeta?.label, legs: stMeta?.legs });
    });

    for (let k = 0; k < maxGroupRounds; k++) {
      let idx = 0;
      gRounds.forEach((rds, g) => {
        const roundPairs = rds[k] ?? [];
        roundPairs.forEach((pair, pi) => {
          const hr = [12, 15, 18, 21][Math.floor(idx / 2) % 4];
          const sim = simMatch(r, byId[pair[0]], byId[pair[1]], year, true);
          matches.push({
            id: `${comp.id}-${year}-g${k + 1}-${letters[g]}-${pi}`,
            stage: `g${k + 1}`,
            round: k + 1,
            group: letters[g],
            home: pair[0],
            away: pair[1],
            date: slotIso(koDate(0) - 7 * Math.max(1, maxGroupRounds - k) * DAY, idx % 2, hr, 0),
            played: true,
            hg: sim.hg,
            ag: sim.ag,
            pens: null,
            goals: sim.goals,
            stadium: pickVenue(venueIdx++, byId[pair[0]]),
          });
          idx++;
        });
      });
    }

    const winnersList: string[] = [];
    const runnersList: string[] = [];
    groups.forEach((ids, g) => {
      const rows = sortStandings(
        tallyMatches(ids, matches.filter((m) => m.group === letters[g]), fmtCfg),
        byId,
        fmtCfg,
        matches
      );
      if (rows[0]) winnersList.push(rows[0].id);
      if (rows[1]) runnersList.push(rows[1].id);
    });

    if (groups.length === 4 && winnersList.length >= 4 && runnersList.length >= 4) {
      currentPairs = [
        [winnersList[0], runnersList[1]],
        [winnersList[2], runnersList[3]],
        [winnersList[1], runnersList[0]],
        [winnersList[3], runnersList[2]],
      ];
    } else if (winnersList.length >= 2 && runnersList.length >= 2) {
      const cross: [string, string][] = [];
      for (let i = 0; i < winnersList.length; i++) {
        const oppIdx = (i + 1) % runnersList.length;
        cross.push([winnersList[i], runnersList[oppIdx]]);
      }
      currentPairs = cross;
    }
  } else {
    koKeys.forEach((key) => {
      const stMeta = fmtCfg?.koStages.find((s) => s.key === key);
      stages.push({ id: key, kind: 'ko', key, customLabel: stMeta?.label, legs: stMeta?.legs });
    });
    const seedPairs: [string, string][] = [];
    for (let i = 0; i + 1 < shuffled.length; i += 2) {
      seedPairs.push([shuffled[i].id, shuffled[i + 1].id]);
    }
    currentPairs = seedPairs;
  }

  let champion: string | null = null;
  koKeys.forEach((key, j) => {
    const roundWinners: string[] = [];
    const cnt = currentPairs.length;
    currentPairs.forEach((pair, i) => {
      const th = byId[pair[0]];
      const ta = byId[pair[1]];
      if (!th || !ta) return;
      const sim = simMatch(r, th, ta, year, true);
      let pens: [number, number] | null = null;
      let win: string;
      if (sim.hg === sim.ag) {
        const w = 3 + Math.floor(r() * 3);
        const l = Math.max(0, w - 1 - Math.floor(r() * 2));
        const homeWins = r() < 0.5;
        pens = homeWins ? [w, l] : [l, w];
        win = homeWins ? pair[0] : pair[1];
      } else {
        win = sim.hg > sim.ag ? pair[0] : pair[1];
      }
      roundWinners.push(win);
      const known = j <= n;
      const played = j < n;
      const sl: [number, number, number] =
        cnt === 1
          ? [1, 18, 0]
          : (
              [
                [0, 15, 0],
                [0, 17, 30],
                [1, 15, 0],
                [1, 17, 30],
              ] as [number, number, number][]
            )[cnt === 2 ? (i ? 3 : 0) : i % 4];
      matches.push({
        id: `${comp.id}-${year}-${key}-${i}`,
        stage: key,
        round: j + 1,
        group: null,
        home: known ? pair[0] : null,
        away: known ? pair[1] : null,
        date: slotIso(koDate(j), sl[0], sl[1], sl[2]),
        played,
        hg: played ? sim.hg : null,
        ag: played ? sim.ag : null,
        pens: played ? pens : null,
        goals: played ? sim.goals : [],
        stadium: pickVenue(venueIdx++, th),
      });
      if (j === koLen - 1 && played) champion = win;
    });

    const nextPairs: [string, string][] = [];
    for (let i = 0; i < roundWinners.length; i += 2) {
      if (roundWinners[i] && roundWinners[i + 1]) {
        nextPairs.push([roundWinners[i], roundWinners[i + 1]]);
      }
    }
    currentPairs = nextPairs;
  });

  return {
    comp,
    year,
    teams,
    byId,
    matches,
    stages,
    groups,
    koKeys,
    koPlayed: n,
    champion,
    total: koLen,
    curPlayed: null,
    finished: Boolean(champion),
    stadiums: comp.stadiums,
    isCustom: false,
  };
}

export function resolveEdition(
  universe: UniverseData,
  comp: Competition,
  year: number
): ResolvedEdition {
  const key = `${comp.id}-${year}`;
  const stored: StoredEdition | undefined = universe.editions[key];

  if (stored) {
    const byId: Record<string, Team> = {};
    universe.teams.forEach((t) => {
      byId[t.id] = t;
    });
    const teams = stored.teamIds.map((id) => byId[id]).filter(Boolean);
    const localById: Record<string, Team> = {};
    teams.forEach((t) => {
      localById[t.id] = t;
    });
    const koPlayed =
      comp.fmt === 'cup' || stored.koKeys.length > 0
        ? stored.koKeys.filter((k) => {
            const ms = stored.matches.filter((m) => m.stage === k);
            return ms.length > 0 && ms.every((m) => m.played);
          }).length
        : 0;

    const autoFinished =
      comp.fmt === 'league'
        ? stored.matches.length > 0 && stored.matches.every((m) => m.played)
        : stored.matches.some((m) => m.stage === 'f' && m.played);
    const isFinished =
      stored.finished !== undefined ? stored.finished : autoFinished;

    const ptsW = comp.formatConfig?.pointsWin ?? 3;
    const ptsD = comp.formatConfig?.pointsDraw ?? 1;
    let champion = stored.champion;
    if (!stored.championOverride) {
      if (!isFinished) {
        champion = null;
      } else if (comp.fmt === 'league' && !stored.koKeys.includes('f')) {
        const rows = sortStandings(
          tallyMatches(
            teams.map((t) => t.id),
            stored.matches,
            comp.formatConfig
          ),
          localById,
          comp.formatConfig,
          stored.matches
        );
        // Apply tableOverrides if present so champion respects manual table
        if (stored.tableOverrides) {
          const overridden = rows.map((r) => {
            const ov = stored.tableOverrides?.[r.id];
            if (!ov) return r;
            const w = ov.w ?? r.w;
            const d = ov.d ?? r.d;
            const gf = ov.gf ?? r.gf;
            const ga = ov.ga ?? r.ga;
            return { ...r, gf, ga, gd: gf - ga, pts: ov.pts ?? w * ptsW + d * ptsD };
          });
          champion = sortStandings(overridden, localById, comp.formatConfig, stored.matches)[0]?.id ?? null;
        } else {
          champion = rows[0]?.id ?? null;
        }
      } else if (comp.fmt === 'cup' || stored.koKeys.includes('f')) {
        const finals = stored.matches.filter((m) => m.stage === 'f' && m.played && m.home && m.away);
        if (finals[0]) {
          const fm = finals[0];
          if ((fm.hg ?? 0) > (fm.ag ?? 0)) champion = fm.home;
          else if ((fm.ag ?? 0) > (fm.hg ?? 0)) champion = fm.away;
          else if (fm.pens) champion = fm.pens[0] > fm.pens[1] ? fm.home : fm.away;
        }
      }
    }

    return {
      comp,
      year,
      teams,
      byId: localById,
      matches: stored.matches,
      stages: stored.stages,
      groups: stored.groups,
      koKeys: stored.koKeys,
      koPlayed,
      champion,
      total: comp.fmt === 'cup' ? stored.koKeys.length : stored.stages.length,
      curPlayed:
        comp.fmt === 'league'
          ? stored.stages.filter((st) => {
              const ms = stored.matches.filter((m) => m.stage === st.id);
              return ms.length > 0 && ms.every((m) => m.played);
            }).length
          : null,
      tableOverrides: stored.tableOverrides,
      championOverride: stored.championOverride,
      finished: isFinished,
      teamQualifications: stored.teamQualifications,
      stadiums: stored.stadiums ?? comp.stadiums,
      isCustom: true,
    };
  }

  return generateSampleEdition(comp, year, universe.teams);
}

export function snapshotEditionToStored(ed: ResolvedEdition): StoredEdition {
  return {
    compId: ed.comp.id,
    year: ed.year,
    teamIds: ed.teams.map((t) => t.id),
    matches: ed.matches.map((m) => ({
      ...m,
      pens: m.pens ? [m.pens[0], m.pens[1]] : null,
      goals: m.goals.map((g) => ({ ...g })),
      redCards: m.redCards ? m.redCards.map((rc) => ({ ...rc })) : undefined,
    })),
    stages: ed.stages.map((s) => ({ ...s })),
    groups: ed.groups ? ed.groups.map((g) => g.slice()) : null,
    koKeys: ed.koKeys.slice(),
    champion: ed.champion,
    tableOverrides: ed.tableOverrides ? { ...ed.tableOverrides } : undefined,
    championOverride: ed.championOverride,
    finished: ed.finished,
    teamQualifications: ed.teamQualifications
      ? Object.fromEntries(
          Object.entries(ed.teamQualifications).map(([k, v]) => [k, v.slice()])
        )
      : undefined,
    stadiums: ed.stadiums ? ed.stadiums.map((s) => ({ ...s })) : undefined,
    isCustom: true,
    updatedAt: new Date().toISOString(),
  };
}
