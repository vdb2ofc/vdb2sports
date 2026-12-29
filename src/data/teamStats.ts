import { resolveEdition } from './seedData';
import type { Competition, FormChar, Match, ResolvedEdition, Team, UniverseData } from '../types/sports';

export interface TeamMatchRecord {
  match: Match;
  ed: ResolvedEdition;
  isHome: boolean;
  opponentId: string | null;
  gf: number | null;
  ga: number | null;
  result: FormChar | null;
}

export interface AutoTrophy {
  compId: string;
  compName: string;
  year: number;
  compColor: string;
}

export interface PlayerTeamStat {
  name: string;
  number?: number;
  position?: 'GR' | 'DEF' | 'MED' | 'AV';
  goals: number;
  redCards: number;
}

export interface TeamCareerStats {
  matches: TeamMatchRecord[];
  played: number;
  wins: number;
  draws: number;
  losses: number;
  gf: number;
  ga: number;
  gd: number;
  cleanSheets: number;
  redCards: number;
  winPct: number;
  form: FormChar[];
  autoTrophies: AutoTrophy[];
  biggestWin: { score: string; opponentName: string; compName: string; year: number } | null;
  lastMatch: TeamMatchRecord | null;
  nextMatch: TeamMatchRecord | null;
  playerStats: PlayerTeamStat[];
}

export function computeTeamCareerStats(
  universe: UniverseData,
  team: Team
): TeamCareerStats {
  const matches: TeamMatchRecord[] = [];
  const autoTrophies: AutoTrophy[] = [];
  const goalsByPlayer = new Map<string, number>();
  const redsByPlayer = new Map<string, number>();

  universe.competitions.forEach((comp: Competition) => {
    comp.years.forEach((year) => {
      const ed = resolveEdition(universe, comp, year);
      if (ed.champion === team.id && ed.finished) {
        autoTrophies.push({
          compId: comp.id,
          compName: comp.name,
          year,
          compColor: comp.colors[0] ?? '#FFC72C',
        });
      }

      ed.matches.forEach((m) => {
        if (m.home !== team.id && m.away !== team.id) return;
        const isHome = m.home === team.id;
        const opponentId = isHome ? m.away : m.home;
        let gf: number | null = null;
        let ga: number | null = null;
        let result: FormChar | null = null;

        if (m.played && m.hg !== null && m.ag !== null) {
          gf = isHome ? m.hg : m.ag;
          ga = isHome ? m.ag : m.hg;
          if (gf > ga) result = 'w';
          else if (gf < ga) result = 'l';
          else if (m.pens) {
            const pFor = isHome ? m.pens[0] : m.pens[1];
            const pAg = isHome ? m.pens[1] : m.pens[0];
            result = pFor > pAg ? 'w' : pFor < pAg ? 'l' : 'd';
          } else {
            result = 'd';
          }

          m.goals.forEach((g) => {
            if (g.team === team.id) {
              goalsByPlayer.set(g.player, (goalsByPlayer.get(g.player) ?? 0) + 1);
            }
          });
          (m.redCards ?? []).forEach((rc) => {
            if (rc.team === team.id) {
              redsByPlayer.set(rc.player, (redsByPlayer.get(rc.player) ?? 0) + 1);
            }
          });
        }

        matches.push({ match: m, ed, isHome, opponentId, gf, ga, result });
      });
    });
  });

  matches.sort(
    (a, b) => new Date(b.match.date).getTime() - new Date(a.match.date).getTime()
  );

  const playedList = matches.filter((x) => x.match.played && x.gf !== null && x.ga !== null);
  const upcomingList = matches
    .filter((x) => !x.match.played)
    .slice()
    .sort((a, b) => new Date(a.match.date).getTime() - new Date(b.match.date).getTime());

  let wins = 0;
  let draws = 0;
  let losses = 0;
  let gf = 0;
  let ga = 0;
  let cleanSheets = 0;
  let redCards = 0;
  let bestDiff = -1;
  let biggestWin: TeamCareerStats['biggestWin'] = null;

  playedList.forEach((rec) => {
    const f = rec.gf ?? 0;
    const a = rec.ga ?? 0;
    gf += f;
    ga += a;
    if (a === 0) cleanSheets++;
    redCards += (rec.match.redCards ?? []).filter((rc) => rc.team === team.id).length;

    if (rec.result === 'w') wins++;
    else if (rec.result === 'l') losses++;
    else draws++;

    const diff = f - a;
    if (diff > 0 && diff > bestDiff) {
      bestDiff = diff;
      const oppName = rec.opponentId ? rec.ed.byId[rec.opponentId]?.name ?? rec.opponentId : 'TBD';
      biggestWin = {
        score: `${f}–${a}`,
        opponentName: oppName,
        compName: rec.ed.comp.name,
        year: rec.ed.year,
      };
    }
  });

  const form = playedList
    .slice(0, 5)
    .map((x) => x.result)
    .filter((r): r is FormChar => Boolean(r))
    .reverse();

  // Merge squadDetails, squad[], and any players with recorded goals/red cards
  const byName = new Map<string, PlayerTeamStat>();
  (team.squadDetails ?? []).forEach((sd) => {
    const key = sd.name.trim();
    if (!key) return;
    byName.set(key, {
      name: key,
      number: sd.number,
      position: sd.position,
      goals: goalsByPlayer.get(key) ?? 0,
      redCards: redsByPlayer.get(key) ?? 0,
    });
  });
  team.squad.forEach((name) => {
    const key = name.trim();
    if (!key || byName.has(key)) return;
    byName.set(key, {
      name: key,
      goals: goalsByPlayer.get(key) ?? 0,
      redCards: redsByPlayer.get(key) ?? 0,
    });
  });
  goalsByPlayer.forEach((g, name) => {
    if (!byName.has(name)) {
      byName.set(name, { name, goals: g, redCards: redsByPlayer.get(name) ?? 0 });
    }
  });
  redsByPlayer.forEach((rc, name) => {
    if (!byName.has(name)) {
      byName.set(name, { name, goals: goalsByPlayer.get(name) ?? 0, redCards: rc });
    }
  });

  const posRank: Record<string, number> = { GR: 0, DEF: 1, MED: 2, AV: 3 };
  const playerStats = Array.from(byName.values()).sort((a, b) => {
    const pa = a.position ? posRank[a.position] ?? 4 : 4;
    const pb = b.position ? posRank[b.position] ?? 4 : 4;
    if (pa !== pb) return pa - pb;
    if ((a.number ?? 999) !== (b.number ?? 999)) return (a.number ?? 999) - (b.number ?? 999);
    if (b.goals !== a.goals) return b.goals - a.goals;
    return a.name.localeCompare(b.name);
  });

  autoTrophies.sort((a, b) => b.year - a.year);

  return {
    matches,
    played: playedList.length,
    wins,
    draws,
    losses,
    gf,
    ga,
    gd: gf - ga,
    cleanSheets,
    redCards,
    winPct: playedList.length > 0 ? Math.round((wins / playedList.length) * 100) : 0,
    form,
    autoTrophies,
    biggestWin,
    lastMatch: playedList[0] ?? null,
    nextMatch: upcomingList[0] ?? null,
    playerStats,
  };
}
