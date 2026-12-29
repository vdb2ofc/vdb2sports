import { TRANSLATIONS } from '../i18n/translations';
import type {
  Competition,
  CompetitionFormatConfig,
  FormatPreset,
  KnockoutStageConfig,
  KoKey,
  Lang,
  Match,
  Stage,
  Team,
  TiebreakerKey,
} from '../types/sports';
import { roundRobinPairs } from './seedData';

export const DEFAULT_TIEBREAKERS: TiebreakerKey[] = ['pts', 'gd', 'gf', 'wins', 'h2h', 'ga_asc'];

export const KO_STAGE_ORDER: KoKey[] = ['r32', 'r16', 'qf', 'sf', 'tp', 'f'];

export function defaultKoStageConfig(key: KoKey, legs: 1 | 2 = 1): KnockoutStageConfig {
  return {
    key,
    legs: key === 'f' || key === 'tp' ? 1 : legs,
    extraTime: true,
    penalties: true,
    awayGoalsRule: false,
  };
}

export function getEffectiveFormatConfig(comp: Competition): CompetitionFormatConfig {
  if (comp.formatConfig) {
    return {
      ...comp.formatConfig,
      tiebreakers:
        comp.formatConfig.tiebreakers && comp.formatConfig.tiebreakers.length > 0
          ? comp.formatConfig.tiebreakers
          : DEFAULT_TIEBREAKERS,
      koStages: comp.formatConfig.koStages ?? [],
    };
  }

  if (comp.fmt === 'cup') {
    const groupCount = Math.max(1, Math.min(8, comp.groups ?? 2));
    const koStages: KnockoutStageConfig[] =
      groupCount >= 4
        ? [defaultKoStageConfig('qf'), defaultKoStageConfig('sf'), defaultKoStageConfig('f')]
        : [defaultKoStageConfig('sf'), defaultKoStageConfig('f')];
    return {
      preset: 'groups_knockout',
      pointsWin: 3,
      pointsDraw: 1,
      pointsLoss: 0,
      hasGroupOrLeaguePhase: true,
      roundLegs: 1,
      groupCount,
      teamsPerGroup: 4,
      qualifyPerGroup: 2,
      bestThirdsCount: 0,
      promoteCount: 2,
      playoffCount: 0,
      relegateCount: 0,
      tiebreakers: ['pts', 'gd', 'gf', 'wins', 'h2h', 'ga_asc'],
      hasKnockoutPhase: true,
      koStages,
      defaultMatchMinutes: 90,
      hasExtraTime: true,
      hasPenalties: true,
      hasThirdPlaceMatch: false,
      neutralFinal: true,
    };
  }

  return {
    preset: 'league',
    pointsWin: 3,
    pointsDraw: 1,
    pointsLoss: 0,
    hasGroupOrLeaguePhase: true,
    roundLegs: comp.double ? 2 : 1,
    groupCount: 1,
    teamsPerGroup: comp.n ?? 10,
    qualifyPerGroup: 0,
    bestThirdsCount: 0,
    promoteCount: comp.cat === 'leagues' ? 2 : 1,
    playoffCount: 0,
    relegateCount: comp.cat === 'leagues' ? 1 : 0,
    tiebreakers: ['pts', 'gd', 'gf', 'wins', 'h2h', 'ga_asc'],
    hasKnockoutPhase: false,
    koStages: [],
    defaultMatchMinutes: 90,
    hasExtraTime: false,
    hasPenalties: false,
    hasThirdPlaceMatch: false,
    neutralFinal: false,
  };
}

export function createPresetFormatConfig(
  preset: FormatPreset,
  base: CompetitionFormatConfig
): CompetitionFormatConfig {
  switch (preset) {
    case 'league':
      return {
        ...base,
        preset,
        hasGroupOrLeaguePhase: true,
        groupCount: 1,
        roundLegs: base.roundLegs >= 1 ? base.roundLegs : 2,
        hasKnockoutPhase: false,
        koStages: [],
      };
    case 'groups_knockout':
      return {
        ...base,
        preset,
        hasGroupOrLeaguePhase: true,
        groupCount: Math.max(2, base.groupCount || 4),
        teamsPerGroup: Math.max(2, base.teamsPerGroup || 4),
        roundLegs: 1,
        qualifyPerGroup: 2,
        hasKnockoutPhase: true,
        koStages: [
          defaultKoStageConfig('qf', 1),
          defaultKoStageConfig('sf', 1),
          defaultKoStageConfig('f', 1),
        ],
        hasExtraTime: true,
        hasPenalties: true,
      };
    case 'knockout_only':
      return {
        ...base,
        preset,
        hasGroupOrLeaguePhase: false,
        groupCount: 1,
        qualifyPerGroup: 0,
        hasKnockoutPhase: true,
        koStages: [
          defaultKoStageConfig('r16', 1),
          defaultKoStageConfig('qf', 1),
          defaultKoStageConfig('sf', 1),
          defaultKoStageConfig('f', 1),
        ],
        hasExtraTime: true,
        hasPenalties: true,
      };
    case 'league_knockout':
      return {
        ...base,
        preset,
        hasGroupOrLeaguePhase: true,
        groupCount: 1,
        roundLegs: 2,
        qualifyPerGroup: 4,
        hasKnockoutPhase: true,
        koStages: [defaultKoStageConfig('sf', 2), defaultKoStageConfig('f', 1)],
        hasExtraTime: true,
        hasPenalties: true,
      };
    case 'swiss_knockout':
      return {
        ...base,
        preset,
        hasGroupOrLeaguePhase: true,
        groupCount: 1,
        roundLegs: 1,
        swissMatchesPerTeam: base.swissMatchesPerTeam ?? 6,
        qualifyPerGroup: 8,
        hasKnockoutPhase: true,
        koStages: [
          defaultKoStageConfig('r16', 2),
          defaultKoStageConfig('qf', 2),
          defaultKoStageConfig('sf', 2),
          defaultKoStageConfig('f', 1),
        ],
        hasExtraTime: true,
        hasPenalties: true,
      };
    case 'custom':
    default:
      return { ...base, preset: 'custom' };
  }
}

export function formatSummaryChips(comp: Competition, lang: Lang): string[] {
  const cfg = getEffectiveFormatConfig(comp);
  const L = TRANSLATIONS[lang];
  const chips: string[] = [];

  const presetLabels: Record<Lang, Record<FormatPreset, string>> = {
    pt: {
      league: 'Liga',
      groups_knockout: 'Grupos + Mata-Mata',
      knockout_only: 'Só Mata-Mata',
      league_knockout: 'Liga + Play-off',
      swiss_knockout: 'Fase Suíça + Mata-Mata',
      custom: 'Formato personalizado',
    },
    en: {
      league: 'League',
      groups_knockout: 'Groups + Knockout',
      knockout_only: 'Knockout only',
      league_knockout: 'League + Play-offs',
      swiss_knockout: 'Swiss + Knockout',
      custom: 'Custom format',
    },
    es: {
      league: 'Liga',
      groups_knockout: 'Grupos + Eliminatorias',
      knockout_only: 'Solo Eliminatorias',
      league_knockout: 'Liga + Play-off',
      swiss_knockout: 'Fase Suiza + Eliminatorias',
      custom: 'Formato personalizado',
    },
  };

  chips.push(presetLabels[lang][cfg.preset]);

  if (cfg.hasGroupOrLeaguePhase) {
    if (cfg.groupCount > 1) {
      chips.push(
        lang === 'en'
          ? `${cfg.groupCount} groups`
          : `${cfg.groupCount} grupos`
      );
    }
    if (cfg.preset === 'swiss_knockout' && cfg.swissMatchesPerTeam) {
      chips.push(
        lang === 'en'
          ? `${cfg.swissMatchesPerTeam} matches/team`
          : `${cfg.swissMatchesPerTeam} jogos/equipa`
      );
    } else {
      chips.push(
        lang === 'en'
          ? `${cfg.roundLegs} leg${cfg.roundLegs > 1 ? 's' : ''}`
          : lang === 'es'
            ? `${cfg.roundLegs} vuelta${cfg.roundLegs > 1 ? 's' : ''}`
            : `${cfg.roundLegs} volta${cfg.roundLegs > 1 ? 's' : ''}`
      );
    }
    chips.push(`${cfg.pointsWin}/${cfg.pointsDraw}/${cfg.pointsLoss} pts`);
  }

  if (cfg.hasKnockoutPhase && cfg.koStages.length > 0) {
    const first = cfg.koStages[0];
    const firstName = first.label || L.sSt[first.key];
    const last = cfg.koStages[cfg.koStages.length - 1];
    const lastName = last.label || L.st[last.key];
    chips.push(cfg.koStages.length > 1 ? `${firstName} → ${lastName}` : lastName);
  }

  if (cfg.defaultMatchMinutes && cfg.defaultMatchMinutes !== 90) {
    chips.push(`${cfg.defaultMatchMinutes}'`);
  }

  return chips;
}

export function buildMultiLegRounds(ids: string[], legs: number): [string, string][][] {
  const base = roundRobinPairs(ids);
  if (base.length === 0) return [];
  const totalLegs = Math.max(1, Math.min(4, Math.floor(legs || 1)));
  const out: [string, string][][] = [];
  for (let l = 0; l < totalLegs; l++) {
    const flip = l % 2 === 1;
    base.forEach((rd) => {
      out.push(rd.map(([h, a]) => (flip ? [a, h] : [h, a])));
    });
  }
  return out;
}

export function scaffoldEditionFromFormat(
  comp: Competition,
  year: number,
  teams: Team[],
  editionStadiums?: { name: string }[],
  customGroups?: string[][]
): {
  stages: Stage[];
  groups: string[][] | null;
  koKeys: KoKey[];
  matches: Match[];
  teamIds: string[];
} {
  const cfg = getEffectiveFormatConfig(comp);
  const DAY = 864e5;
  const startMs = Date.UTC(year, 8, 12);
  const stamp = Date.now().toString(36).slice(-3);
  const stages: Stage[] = [];
  const matches: Match[] = [];
  const koKeys: KoKey[] = [];
  let groups: string[][] | null = null;
  let dayOffset = 0;

  const activeVenues =
    editionStadiums && editionStadiums.length > 0
      ? editionStadiums
      : comp.stadiums && comp.stadiums.length > 0
        ? comp.stadiums
        : [];
  const byId = new Map<string, Team>();
  teams.forEach((t) => byId.set(t.id, t));
  let venueIdx = 0;
  const pickVenue = (homeId: string | null): string | undefined => {
    if (activeVenues.length > 0) return activeVenues[venueIdx++ % activeVenues.length].name;
    if (homeId) return byId.get(homeId)?.stadium;
    return undefined;
  };

  let activeTeams = teams;
  if (cfg.hasGroupOrLeaguePhase && cfg.groupCount > 1 && !customGroups) {
    const desired = Math.max(2, cfg.groupCount) * Math.max(2, cfg.teamsPerGroup || 4);
    activeTeams = teams.slice(0, desired);
  }

  if (cfg.hasGroupOrLeaguePhase && (activeTeams.length >= 2 || (customGroups && customGroups.length > 0))) {
    if (cfg.groupCount > 1) {
      const gCount = Math.max(2, Math.min(8, cfg.groupCount));
      const perGroup = Math.max(2, cfg.teamsPerGroup || 4);
      if (customGroups && customGroups.length > 0) {
        const seen = new Set<string>();
        groups = Array.from({ length: gCount }, (_, gi) => {
          const raw = customGroups[gi] ?? [];
          return raw.filter((id) => {
            if (!byId.has(id) || seen.has(id)) return false;
            seen.add(id);
            return true;
          });
        });
        activeTeams = Array.from(seen)
          .map((id) => byId.get(id))
          .filter((t): t is Team => Boolean(t));
      } else {
        groups = Array.from({ length: gCount }, () => [] as string[]);
        activeTeams.slice(0, gCount * perGroup).forEach((t, idx) => {
          groups![idx % gCount].push(t.id);
        });
      }

      const roundsPerGroup = groups.map((ids) => buildMultiLegRounds(ids, cfg.roundLegs));
      const maxRounds = Math.max(0, ...roundsPerGroup.map((r) => r.length));
      for (let r = 0; r < maxRounds; r++) {
        const stId = `g${r + 1}`;
        stages.push({ id: stId, kind: 'md', n: r + 1 });
        groups.forEach((_, gi) => {
          const letter = String.fromCharCode(65 + gi);
          const pairs = roundsPerGroup[gi][r] ?? [];
          pairs.forEach(([home, away], pi) => {
            matches.push({
              id: `${comp.id}-${year}-${stId}-${letter}-${pi}-${stamp}`,
              stage: stId,
              round: r + 1,
              group: letter,
              home,
              away,
              date: new Date(startMs + dayOffset * DAY + (15 + (pi % 4) * 2) * 36e5).toISOString(),
              played: false,
              hg: null,
              ag: null,
              pens: null,
              goals: [],
              stadium: pickVenue(home),
            });
          });
        });
        dayOffset += 7;
      }
    } else if (cfg.preset === 'swiss_knockout') {
      const totalRounds = Math.max(
        1,
        Math.min(activeTeams.length - 1, cfg.swissMatchesPerTeam ?? 6)
      );
      const fullRounds = buildMultiLegRounds(
        activeTeams.map((t) => t.id),
        Math.ceil(totalRounds / Math.max(1, activeTeams.length - 1))
      ).slice(0, totalRounds);
      fullRounds.forEach((pairs, ri) => {
        const n = ri + 1;
        stages.push({ id: `r${n}`, kind: 'round', n });
        pairs.forEach(([home, away], pi) => {
          matches.push({
            id: `${comp.id}-${year}-sw${n}-${pi}-${stamp}`,
            stage: `r${n}`,
            round: n,
            group: null,
            home,
            away,
            date: new Date(startMs + dayOffset * DAY + (15 + (pi % 4) * 2) * 36e5).toISOString(),
            played: false,
            hg: null,
            ag: null,
            pens: null,
            goals: [],
            stadium: pickVenue(home),
          });
        });
        dayOffset += 7;
      });
    } else {
      const rounds = buildMultiLegRounds(
        activeTeams.map((t) => t.id),
        cfg.roundLegs
      );
      rounds.forEach((pairs, ri) => {
        const n = ri + 1;
        stages.push({ id: `r${n}`, kind: 'round', n });
        pairs.forEach(([home, away], pi) => {
          matches.push({
            id: `${comp.id}-${year}-r${n}-${pi}-${stamp}`,
            stage: `r${n}`,
            round: n,
            group: null,
            home,
            away,
            date: new Date(startMs + dayOffset * DAY + (15 + (pi % 4) * 2) * 36e5).toISOString(),
            played: false,
            hg: null,
            ag: null,
            pens: null,
            goals: [],
            stadium: pickVenue(home),
          });
        });
        dayOffset += 7;
      });
    }
  }

  if (cfg.hasKnockoutPhase && cfg.koStages.length > 0) {
    const tieCountMap: Record<KoKey, number> = {
      r32: 16,
      r16: 8,
      qf: 4,
      sf: 2,
      tp: 1,
      f: 1,
    };
    cfg.koStages.forEach((ks, ki) => {
      if (!koKeys.includes(ks.key)) koKeys.push(ks.key);
      stages.push({
        id: ks.key,
        kind: 'ko',
        key: ks.key,
        customLabel: ks.label,
        legs: ks.legs,
      });
      const count = tieCountMap[ks.key] ?? 1;
      for (let i = 0; i < count; i++) {
        const home =
          !cfg.hasGroupOrLeaguePhase && ki === 0 ? activeTeams[i * 2]?.id ?? null : null;
        const away =
          !cfg.hasGroupOrLeaguePhase && ki === 0 ? activeTeams[i * 2 + 1]?.id ?? null : null;

        matches.push({
          id: `${comp.id}-${year}-${ks.key}-${i}-l1-${stamp}`,
          stage: ks.key,
          round: ki + 1,
          group: null,
          home,
          away,
          date: new Date(startMs + dayOffset * DAY + (17 + (i % 2) * 2) * 36e5).toISOString(),
          played: false,
          hg: null,
          ag: null,
          pens: null,
          goals: [],
          stadium: pickVenue(home),
        });

        if (ks.legs === 2) {
          matches.push({
            id: `${comp.id}-${year}-${ks.key}-${i}-l2-${stamp}`,
            stage: ks.key,
            round: ki + 1,
            group: null,
            home: away,
            away: home,
            date: new Date(
              startMs + (dayOffset + 7) * DAY + (17 + (i % 2) * 2) * 36e5
            ).toISOString(),
            played: false,
            hg: null,
            ag: null,
            pens: null,
            goals: [],
            stadium: pickVenue(away),
          });
        }
      }
      dayOffset += ks.legs === 2 ? 14 : 7;
    });
  }

  return {
    stages,
    groups,
    koKeys,
    matches,
    teamIds: activeTeams.map((t) => t.id),
  };
}
