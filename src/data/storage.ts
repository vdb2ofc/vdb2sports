import committedUniverseRaw from './universe.json';
import { scaffoldEditionFromFormat } from './formatUtils';
import { SEED_COMPETITIONS, SEED_TEAMS } from './seedData';
import type { Competition, Team, UniverseData } from '../types/sports';

const STORAGE_KEY = 'mundo-desportivo-universe-v1';
const RESTORE_MARKER_KEY = 'mundo-desportivo-restored-petalas-2026';

function cloneComp(c: Competition): Competition {
  return {
    ...c,
    colors: [...c.colors],
    years: [...c.years],
    qualifications: c.qualifications ? c.qualifications.map((q) => ({ ...q })) : undefined,
    stadiums: c.stadiums ? c.stadiums.map((s) => ({ ...s })) : undefined,
    formatConfig: c.formatConfig
      ? {
          ...c.formatConfig,
          tiebreakers: [...c.formatConfig.tiebreakers],
          koStages: c.formatConfig.koStages.map((k) => ({ ...k })),
        }
      : undefined,
  };
}

function cloneTeam(t: Team): Team {
  return {
    ...t,
    squad: [...t.squad],
    squadDetails: t.squadDetails ? t.squadDetails.map((s) => ({ ...s })) : undefined,
    honours: t.honours ? t.honours.map((h) => ({ ...h })) : undefined,
    tactics: t.tactics
      ? {
          ...t.tactics,
          lineup: t.tactics.lineup.map((s) => ({ ...s })),
        }
      : undefined,
  };
}

function cloneEdition(ed: UniverseData['editions'][string]): UniverseData['editions'][string] {
  return {
    ...ed,
    teamIds: [...ed.teamIds],
    matches: ed.matches.map((m) => ({
      ...m,
      pens: m.pens ? [m.pens[0], m.pens[1]] : null,
      goals: m.goals.map((g) => ({ ...g })),
      redCards: m.redCards ? m.redCards.map((rc) => ({ ...rc })) : undefined,
    })),
    stages: ed.stages.map((s) => ({ ...s })),
    groups: ed.groups ? ed.groups.map((g) => [...g]) : null,
    koKeys: [...ed.koKeys],
    stadiums: ed.stadiums ? ed.stadiums.map((s) => ({ ...s })) : undefined,
    tableOverrides: ed.tableOverrides
      ? Object.fromEntries(
          Object.entries(ed.tableOverrides).map(([k, v]) => [
            k,
            { ...v, form: v.form ? [...v.form] : undefined },
          ])
        )
      : undefined,
    teamQualifications: ed.teamQualifications
      ? Object.fromEntries(
          Object.entries(ed.teamQualifications).map(([k, v]) => [k, [...v]])
        )
      : undefined,
  };
}

function normName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}

function mergeSeedWithCommitted(
  seedComps: Competition[],
  seedTeams: Team[],
  committed: Partial<UniverseData>
): { competitions: Competition[]; teams: Team[]; editions: UniverseData['editions'] } {
  const committedComps = Array.isArray(committed.competitions)
    ? (committed.competitions as Competition[])
    : [];
  const committedTeams = Array.isArray(committed.teams) ? (committed.teams as Team[]) : [];

  const compMap = new Map<string, Competition>();
  seedComps.forEach((c) => compMap.set(c.id, cloneComp(c)));
  committedComps.forEach((c) => {
    const existing = compMap.get(c.id);
    compMap.set(c.id, existing ? { ...existing, ...cloneComp(c) } : cloneComp(c));
  });

  // Replace placeholder clubs for leagues explicitly defined in universe.json
  const replacedLeagues = new Set(
    committedTeams
      .map((t) => t.lg)
      .filter((lg): lg is string => Boolean(lg && lg !== 'nations'))
  );
  const teamMap = new Map<string, Team>();
  seedTeams.forEach((t) => {
    if (!t.lg || !replacedLeagues.has(t.lg)) {
      teamMap.set(t.id, cloneTeam(t));
    }
  });
  committedTeams.forEach((t) => {
    teamMap.set(t.id, cloneTeam(t));
  });

  const editions: UniverseData['editions'] = {};
  if (committed.editions && typeof committed.editions === 'object') {
    Object.entries(committed.editions).forEach(([k, v]) => {
      if (v) editions[k] = cloneEdition(v);
    });
  }

  return {
    competitions: Array.from(compMap.values()),
    teams: Array.from(teamMap.values()),
    editions,
  };
}

function isNationTeam(t: Team): boolean {
  return t.lg === 'nations';
}

function teamRichnessScore(t: Team): number {
  let score = 0;
  if (t.logoUrl) score += 20;
  if (t.stadium) score += 5;
  if (t.stadiumImageUrl) score += 5;
  if (t.city) score += 2;
  if (t.coach) score += 2;
  if (t.bio) score += 2;
  if (t.founded) score += 1;
  if (t.motto) score += 1;
  score += Math.min(10, t.squad.length);
  score += Math.min(10, (t.squadDetails?.length ?? 0) * 2);
  score += Math.min(10, (t.honours?.length ?? 0) * 2);
  return score;
}

function mergeTwoTeams(primary: Team, duplicate: Team): Team {
  const honoursMap = new Map<string, NonNullable<Team['honours']>[number]>();
  [...(primary.honours ?? []), ...(duplicate.honours ?? [])].forEach((h) => {
    const k = `${normName(h.title)}|${(h.year ?? '').trim()}`;
    if (!honoursMap.has(k)) honoursMap.set(k, { ...h });
  });
  const mergedHonours = Array.from(honoursMap.values());

  const mergedSquad =
    primary.squad.length > 0 ? [...primary.squad] : [...duplicate.squad];
  const mergedSquadDetails =
    primary.squadDetails && primary.squadDetails.length > 0
      ? primary.squadDetails.map((s) => ({ ...s }))
      : duplicate.squadDetails && duplicate.squadDetails.length > 0
        ? duplicate.squadDetails.map((s) => ({ ...s }))
        : undefined;

  return {
    ...duplicate,
    ...primary,
    c1: primary.c1 || duplicate.c1,
    c2: primary.c2 || duplicate.c2,
    lg: primary.lg || duplicate.lg,
    logoUrl: primary.logoUrl || duplicate.logoUrl,
    founded: primary.founded ?? duplicate.founded,
    city: primary.city || duplicate.city,
    coach: primary.coach || duplicate.coach,
    stadium: primary.stadium || duplicate.stadium,
    stadiumCity: primary.stadiumCity || duplicate.stadiumCity,
    stadiumCapacity: primary.stadiumCapacity ?? duplicate.stadiumCapacity,
    stadiumSurface: primary.stadiumSurface || duplicate.stadiumSurface,
    stadiumImageUrl: primary.stadiumImageUrl || duplicate.stadiumImageUrl,
    bio: primary.bio || duplicate.bio,
    motto: primary.motto || duplicate.motto,
    squad: mergedSquad,
    squadDetails: mergedSquadDetails,
    honours: mergedHonours.length > 0 ? mergedHonours : undefined,
  };
}

export function deduplicateTeams(data: UniverseData): { data: UniverseData; changed: boolean } {
  const committed = committedUniverseRaw as Partial<UniverseData>;
  const preferredIds = new Set<string>();
  if (committed.editions) {
    Object.values(committed.editions).forEach((ed) => {
      ed?.teamIds?.forEach((id) => preferredIds.add(id));
    });
  }

  // Count how often each team ID is referenced across stored editions
  const refCount = new Map<string, number>();
  const bump = (id?: string | null) => {
    if (!id) return;
    refCount.set(id, (refCount.get(id) ?? 0) + 1);
  };
  Object.values(data.editions).forEach((ed) => {
    if (!ed) return;
    ed.teamIds.forEach(bump);
    bump(ed.champion);
    ed.matches.forEach((m) => {
      bump(m.home);
      bump(m.away);
    });
  });

  // Step 1: Collapse exact duplicate team IDs
  const byId = new Map<string, Team>();
  let changed = false;
  data.teams.forEach((t) => {
    const existing = byId.get(t.id);
    if (!existing) {
      byId.set(t.id, cloneTeam(t));
    } else {
      byId.set(t.id, mergeTwoTeams(existing, t));
      changed = true;
    }
  });

  // Step 2: Collapse clubs/nations sharing the exact same normalized name within the same bucket (club vs nation)
  const buckets = new Map<string, Team[]>();
  Array.from(byId.values()).forEach((t) => {
    const bucketKey = `${normName(t.name)}|${isNationTeam(t) ? 'nations' : 'club'}`;
    const list = buckets.get(bucketKey);
    if (list) list.push(t);
    else buckets.set(bucketKey, [t]);
  });

  const remap = new Map<string, string>();
  const finalTeams: Team[] = [];

  buckets.forEach((list) => {
    if (list.length === 1) {
      finalTeams.push(list[0]);
      return;
    }
    changed = true;
    const sorted = list.slice().sort((a, b) => {
      const prefDiff = Number(preferredIds.has(b.id)) - Number(preferredIds.has(a.id));
      if (prefDiff !== 0) return prefDiff;
      const richDiff = teamRichnessScore(b) - teamRichnessScore(a);
      if (richDiff !== 0) return richDiff;
      return (refCount.get(b.id) ?? 0) - (refCount.get(a.id) ?? 0);
    });
    let merged = sorted[0];
    for (let i = 1; i < sorted.length; i++) {
      const dup = sorted[i];
      remap.set(dup.id, merged.id);
      merged = mergeTwoTeams(merged, dup);
    }
    finalTeams.push(merged);
  });

  if (!changed && remap.size === 0) {
    return { data, changed: false };
  }

  const mapId = (id: string) => remap.get(id) ?? id;
  const dedupArr = (ids: string[]) => Array.from(new Set(ids.map(mapId)));

  const nextEditions: UniverseData['editions'] = {};
  Object.entries(data.editions).forEach(([key, ed]) => {
    if (!ed) return;
    const nextTeamIds = dedupArr(ed.teamIds);
    const nextGroups = ed.groups
      ? ed.groups.map((g) => dedupArr(g)).filter((g) => g.length > 0)
      : null;
    const nextChampion = ed.champion ? mapId(ed.champion) : ed.champion;
    const nextMatches = ed.matches.map((m) => ({
      ...m,
      home: m.home ? mapId(m.home) : m.home,
      away: m.away ? mapId(m.away) : m.away,
      goals: m.goals.map((g) => ({ ...g, team: mapId(g.team) })),
      redCards: m.redCards ? m.redCards.map((rc) => ({ ...rc, team: mapId(rc.team) })) : undefined,
    }));

    let nextOverrides = ed.tableOverrides;
    if (ed.tableOverrides) {
      nextOverrides = {};
      Object.entries(ed.tableOverrides).forEach(([tid, ov]) => {
        const mapped = mapId(tid);
        if (!nextOverrides![mapped] || tid === mapped) {
          nextOverrides![mapped] = { ...ov, form: ov.form ? [...ov.form] : undefined };
        }
      });
    }

    let nextQuals = ed.teamQualifications;
    if (ed.teamQualifications) {
      nextQuals = {};
      Object.entries(ed.teamQualifications).forEach(([tid, list]) => {
        const mapped = mapId(tid);
        const merged = Array.from(new Set([...(nextQuals![mapped] ?? []), ...list]));
        if (merged.length > 0) nextQuals![mapped] = merged;
      });
    }

    nextEditions[key] = {
      ...ed,
      teamIds: nextTeamIds,
      groups: nextGroups,
      champion: nextChampion,
      matches: nextMatches,
      tableOverrides: nextOverrides,
      teamQualifications: nextQuals,
    };
  });

  return {
    data: {
      ...data,
      teams: finalTeams,
      editions: nextEditions,
    },
    changed: true,
  };
}

/** Rebuilds unplayed cup editions whose stored group count contradicts the competition's formatConfig. */
export function reconcileGroupsWithFormat(data: UniverseData): { data: UniverseData; changed: boolean } {
  let changed = false;
  const nextEditions: UniverseData['editions'] = { ...data.editions };
  const teamById = new Map<string, Team>();
  data.teams.forEach((t) => teamById.set(t.id, t));

  data.competitions.forEach((comp) => {
    const cfg = comp.formatConfig;
    if (!cfg || !cfg.hasGroupOrLeaguePhase || cfg.groupCount <= 1) return;
    const expectedG = Math.max(2, Math.min(8, cfg.groupCount));
    const expectedPerG = Math.max(2, cfg.teamsPerGroup || 4);
    const desiredTotal = expectedG * expectedPerG;

    comp.years.forEach((year) => {
      const key = `${comp.id}-${year}`;
      const stored = nextEditions[key];
      if (!stored || !stored.groups) return;
      const groupsMatch =
        stored.groups.length === expectedG &&
        stored.groups.every((g) => g.length <= expectedPerG) &&
        stored.groups.reduce((s, g) => s + g.length, 0) === Math.min(desiredTotal, stored.teamIds.length);
      if (groupsMatch) return;

      // Only auto-rebuild when no group-stage matches have been played yet
      const hasPlayedGroup = stored.matches.some((m) => Boolean(m.group) && m.played);
      if (hasPlayedGroup) return;

      let teamPool = stored.teamIds.map((id) => teamById.get(id)).filter((t): t is Team => Boolean(t));
      if (teamPool.length > desiredTotal) {
        teamPool = teamPool.slice(0, desiredTotal);
      } else if (teamPool.length < desiredTotal) {
        const seen = new Set(teamPool.map((t) => t.id));
        const candidates = data.teams.filter((t) => {
          if (seen.has(t.id)) return false;
          if (comp.pool === 'clubs') return t.lg !== 'nations';
          if (comp.pool === 'nations') return t.lg === 'nations';
          return true;
        });
        teamPool = [...teamPool, ...candidates.slice(0, desiredTotal - teamPool.length)];
      }

      if (teamPool.length < 2) return;
      const scaffold = scaffoldEditionFromFormat(
        comp,
        year,
        teamPool,
        stored.stadiums ?? comp.stadiums
      );
      nextEditions[key] = {
        ...stored,
        teamIds: scaffold.teamIds,
        stages: scaffold.stages,
        groups: scaffold.groups,
        koKeys: scaffold.koKeys,
        matches: scaffold.matches,
        updatedAt: new Date().toISOString(),
      };
      changed = true;
    });
  });

  if (!changed) return { data, changed: false };
  return {
    data: {
      ...data,
      editions: nextEditions,
    },
    changed: true,
  };
}

function backfillCommittedEditions(
  existing: UniverseData,
  committed: Partial<UniverseData>
): { data: UniverseData; changed: boolean } {
  const committedComps = Array.isArray(committed.competitions)
    ? (committed.competitions as Competition[])
    : [];
  const committedTeams = Array.isArray(committed.teams) ? (committed.teams as Team[]) : [];
  const committedEditions =
    committed.editions && typeof committed.editions === 'object' ? committed.editions : {};

  let changed = false;
  let alreadyRestored = false;
  try {
    alreadyRestored = localStorage.getItem(RESTORE_MARKER_KEY) === '1';
  } catch {
    alreadyRestored = false;
  }

  const competitions = existing.competitions.map((c) => cloneComp(c));
  const teams = existing.teams.map((t) => cloneTeam(t));
  const editions: UniverseData['editions'] = { ...existing.editions };

  // Backfill any missing committed competitions or missing qualification definitions
  committedComps.forEach((cc) => {
    const idx = competitions.findIndex((c) => c.id === cc.id);
    if (idx === -1) {
      competitions.push(cloneComp(cc));
      changed = true;
    } else if (
      cc.qualifications &&
      cc.qualifications.length > 0 &&
      (!competitions[idx].qualifications || competitions[idx].qualifications!.length === 0)
    ) {
      competitions[idx] = {
        ...competitions[idx],
        qualifications: cc.qualifications.map((q) => ({ ...q })),
      };
      changed = true;
    }
  });

  // Backfill missing committed editions (or restore petalas-2026 once if lost/reset)
  Object.entries(committedEditions).forEach(([key, committedEd]) => {
    if (!committedEd) return;
    const currentEd = editions[key];
    const shouldRestorePetalas =
      key === 'petalas-2026' &&
      !alreadyRestored &&
      (!currentEd ||
        !currentEd.tableOverrides ||
        Object.keys(currentEd.tableOverrides).length === 0 ||
        currentEd.teamIds.length < 10);

    if (!currentEd || shouldRestorePetalas) {
      const committedTeamById = new Map<string, Team>();
      committedTeams.forEach((t) => committedTeamById.set(t.id, t));
      const idRemap = new Map<string, string>();

      committedEd.teamIds.forEach((tid) => {
        const ct = committedTeamById.get(tid);
        if (!ct) return;
        const byIdIdx = teams.findIndex((t) => t.id === tid);
        if (byIdIdx !== -1) {
          return;
        }
        // Reuse existing team with same normalized name & bucket (never duplicate!)
        const byNameIdx = teams.findIndex(
          (t) =>
            normName(t.name) === normName(ct.name) &&
            isNationTeam(t) === isNationTeam(ct)
        );
        if (byNameIdx !== -1) {
          const existingTeam = teams[byNameIdx];
          teams[byNameIdx] = mergeTwoTeams(existingTeam, ct);
          idRemap.set(tid, existingTeam.id);
        } else {
          teams.push(cloneTeam(ct));
        }
      });

      const cloned = cloneEdition(committedEd);
      if (idRemap.size > 0) {
        const mapId = (id: string) => idRemap.get(id) ?? id;
        cloned.teamIds = Array.from(new Set(cloned.teamIds.map(mapId)));
        if (cloned.champion) cloned.champion = mapId(cloned.champion);
        if (cloned.tableOverrides) {
          const nextOv: typeof cloned.tableOverrides = {};
          Object.entries(cloned.tableOverrides).forEach(([tid, ov]) => {
            nextOv[mapId(tid)] = ov;
          });
          cloned.tableOverrides = nextOv;
        }
        if (cloned.teamQualifications) {
          const nextQ: typeof cloned.teamQualifications = {};
          Object.entries(cloned.teamQualifications).forEach(([tid, list]) => {
            nextQ[mapId(tid)] = list;
          });
          cloned.teamQualifications = nextQ;
        }
      }

      editions[key] = cloned;
      changed = true;
    }
  });

  if (!alreadyRestored && committedEditions['petalas-2026']) {
    try {
      localStorage.setItem(RESTORE_MARKER_KEY, '1');
    } catch {
      // Ignore storage issues
    }
  }

  return {
    data: {
      ...existing,
      competitions,
      teams,
      editions,
    },
    changed,
  };
}

export function buildDefaultUniverse(): UniverseData {
  const committed = committedUniverseRaw as Partial<UniverseData>;
  const merged = mergeSeedWithCommitted(SEED_COMPETITIONS, SEED_TEAMS, committed);

  return deduplicateTeams({
    version: 1,
    updatedAt: committed.updatedAt ?? new Date().toISOString(),
    competitions: merged.competitions,
    teams: merged.teams,
    editions: merged.editions,
    customNews: Array.isArray(committed.customNews) ? committed.customNews : [],
    hiddenAutoNewsIds: Array.isArray(committed.hiddenAutoNewsIds)
      ? committed.hiddenAutoNewsIds
      : [],
    disableAutoNews: Boolean(committed.disableAutoNews),
    branding: committed.branding,
  }).data;
}

export function loadUniverse(): UniverseData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return buildDefaultUniverse();
    const parsed = JSON.parse(raw) as Partial<UniverseData>;
    if (
      !parsed ||
      !Array.isArray(parsed.competitions) ||
      !Array.isArray(parsed.teams) ||
      typeof parsed.editions !== 'object' ||
      parsed.editions === null
    ) {
      return buildDefaultUniverse();
    }
    const committed = committedUniverseRaw as Partial<UniverseData>;
    const committedTs = committed.updatedAt ? Date.parse(committed.updatedAt) : NaN;
    const localTs = parsed.updatedAt ? Date.parse(parsed.updatedAt) : NaN;
    if (
      Number.isFinite(committedTs) &&
      Array.isArray(committed.teams) &&
      committed.teams.length > 0 &&
      (!Number.isFinite(localTs) || committedTs > localTs)
    ) {
      const refreshed = buildDefaultUniverse();
      saveUniverse(refreshed, true);
      return refreshed;
    }

    const hydrated: UniverseData = {
      version: parsed.version ?? 1,
      updatedAt: parsed.updatedAt ?? new Date().toISOString(),
      competitions: parsed.competitions,
      teams: parsed.teams,
      editions: parsed.editions ?? {},
      customNews: Array.isArray(parsed.customNews) ? parsed.customNews : [],
      hiddenAutoNewsIds: Array.isArray(parsed.hiddenAutoNewsIds)
        ? parsed.hiddenAutoNewsIds
        : [],
      disableAutoNews: Boolean(parsed.disableAutoNews),
      branding: parsed.branding,
    };
    const backfill = backfillCommittedEditions(
      hydrated,
      committedUniverseRaw as Partial<UniverseData>
    );
    const dedup = deduplicateTeams(backfill.data);
    const reconciled = reconcileGroupsWithFormat(dedup.data);
    if (backfill.changed || dedup.changed || reconciled.changed) {
      saveUniverse(reconciled.data);
    }
    return reconciled.data;
  } catch {
    return buildDefaultUniverse();
  }
}

export function saveUniverse(data: UniverseData, preserveTimestamp = false): void {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        ...data,
        updatedAt: preserveTimestamp && data.updatedAt ? data.updatedAt : new Date().toISOString(),
      })
    );
  } catch {
    // Ignore storage quota issues
  }
}

export function clearUniverseStorage(): UniverseData {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage issues
  }
  return {
    version: 1,
    updatedAt: new Date().toISOString(),
    competitions: SEED_COMPETITIONS.map((c) => ({
      ...c,
      colors: [...c.colors],
      years: [...c.years],
    })),
    teams: SEED_TEAMS.map((t) => ({ ...t, squad: [...t.squad] })),
    editions: {},
    customNews: [],
    hiddenAutoNewsIds: [],
    disableAutoNews: false,
    branding: { siteName: 'Mundo Desportivo' },
  };
}

export function validateImportedUniverse(raw: string): UniverseData | null {
  try {
    const parsed = JSON.parse(raw) as Partial<UniverseData>;
    if (
      !parsed ||
      !Array.isArray(parsed.competitions) ||
      parsed.competitions.length === 0 ||
      !Array.isArray(parsed.teams) ||
      typeof parsed.editions !== 'object' ||
      parsed.editions === null
    ) {
      return null;
    }
    const hydrated: UniverseData = {
      version: 1,
      updatedAt: new Date().toISOString(),
      competitions: parsed.competitions as Competition[],
      teams: parsed.teams as Team[],
      editions: parsed.editions as UniverseData['editions'],
      customNews: Array.isArray(parsed.customNews) ? parsed.customNews : [],
      hiddenAutoNewsIds: Array.isArray(parsed.hiddenAutoNewsIds)
        ? parsed.hiddenAutoNewsIds
        : [],
      disableAutoNews: Boolean(parsed.disableAutoNews),
      branding: parsed.branding,
    };
    return reconcileGroupsWithFormat(deduplicateTeams(hydrated).data).data;
  } catch {
    return null;
  }
}

export function downloadUniverseJson(data: UniverseData): void {
  const payload = JSON.stringify({ ...data, updatedAt: new Date().toISOString() }, null, 2);
  const blob = new Blob([payload], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'universe.json';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
