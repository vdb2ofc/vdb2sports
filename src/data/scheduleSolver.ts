import type {
  Competition,
  GoalEvent,
  Match,
  Stage,
  StandingRow,
  Team,
} from '../types/sports';
import { roundRobinPairs } from './seedData';

export interface GenerationReport {
  matchCount: number;
  exactWdlTeams: number;
  exactGoalTeams: number;
  totalTeams: number;
  wdlDiffTotal: number;
  goalDiffTotal: number;
}

interface SimPair {
  home: string;
  away: string;
  round: number;
  /** 'H' = home win, 'D' = draw, 'A' = away win */
  outcome: 'H' | 'D' | 'A';
  hg: number;
  ag: number;
}

function hashSeed(str: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  let a = h >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildGoalsForTeam(
  rng: () => number,
  team: Team | undefined,
  teamId: string,
  count: number
): GoalEvent[] {
  const squad =
    team && team.squad.length > 0 ? team.squad : ['Jogador 1', 'Jogador 2', 'Jogador 3'];
  const out: GoalEvent[] = [];
  for (let i = 0; i < count; i++) {
    const r = rng();
    const idx =
      squad.length >= 3
        ? r < 0.48
          ? 0
          : r < 0.78
            ? 1
            : 2 + Math.floor(rng() * (squad.length - 2))
        : Math.floor(r * squad.length);
    out.push({
      team: teamId,
      player: squad[Math.min(idx, squad.length - 1)],
      min: 1 + Math.floor(rng() * 90),
    });
  }
  return out;
}

/**
 * Generates a realistic list of played (and optional unplayed) fixtures
 * that matches the provided standings rows (W, D, L, GF, GA) as closely
 * as mathematically possible.
 */
export function generateMatchesFromStandings(
  comp: Competition,
  year: number,
  teams: Team[],
  rows: StandingRow[],
  options?: { doubleRound?: boolean }
): { stages: Stage[]; matches: Match[]; report: GenerationReport } {
  const rng = hashSeed(`${comp.id}-${year}-solver-${Date.now().toString(36)}`);
  const byId: Record<string, Team> = {};
  teams.forEach((t) => {
    byId[t.id] = t;
  });

  const ids = teams.map((t) => t.id);
  const target: Record<string, { p: number; w: number; d: number; l: number; gf: number; ga: number }> = {};
  let maxTargetP = 0;
  rows.forEach((r) => {
    const w = Math.max(0, r.w);
    const d = Math.max(0, r.d);
    const l = Math.max(0, r.l);
    const p = Math.max(w + d + l, r.p);
    target[r.id] = { p, w, d, l, gf: Math.max(0, r.gf), ga: Math.max(0, r.ga) };
    if (p > maxTargetP) maxTargetP = p;
  });
  ids.forEach((id) => {
    if (!target[id]) target[id] = { p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0 };
  });

  const singleRounds = roundRobinPairs(ids);
  const configuredLegs = comp.formatConfig?.roundLegs;
  const legCount = Math.max(
    1,
    Math.min(
      4,
      configuredLegs ??
        (options?.doubleRound || comp.double || maxTargetP > singleRounds.length ? 2 : 1)
    )
  );
  const totalRoundsAvailable = singleRounds.length * legCount;
  const allRounds: [string, string][][] = [];
  for (let l = 0; l < legCount; l++) {
    const flip = l % 2 === 1;
    singleRounds.forEach((rd) => {
      allRounds.push(rd.map(([h, a]) => (flip ? [a, h] : [h, a])));
    });
  }

  // 1. Select played fixture pairs matching each team's target played count P
  const playedRemaining: Record<string, number> = {};
  ids.forEach((id) => {
    playedRemaining[id] = target[id].p;
  });

  const selectedPairs: SimPair[] = [];
  const scheduledPairs: { home: string; away: string; round: number }[] = [];

  allRounds.forEach((rd, ri) => {
    const roundNum = ri + 1;
    rd.forEach(([home, away]) => {
      if (playedRemaining[home] > 0 && playedRemaining[away] > 0) {
        selectedPairs.push({ home, away, round: roundNum, outcome: 'D', hg: 0, ag: 0 });
        playedRemaining[home]--;
        playedRemaining[away]--;
      } else {
        scheduledPairs.push({ home, away, round: roundNum });
      }
    });
  });

  // If any teams still have remaining played games beyond standard round-robin (rare custom tables)
  let guard = 0;
  let extraRound = totalRoundsAvailable + 1;
  while (guard < 400) {
    guard++;
    const needing = ids
      .filter((id) => playedRemaining[id] > 0)
      .sort((a, b) => playedRemaining[b] - playedRemaining[a]);
    if (needing.length < 2) break;
    const h = needing[0];
    const a = needing[1];
    selectedPairs.push({ home: h, away: a, round: extraRound, outcome: 'D', hg: 0, ag: 0 });
    playedRemaining[h]--;
    playedRemaining[a]--;
    if (selectedPairs.length % Math.max(1, Math.floor(ids.length / 2)) === 0) {
      extraRound++;
    }
  }

  // Helper to count current W/D/L for every team
  const tallyOutcomes = (pairs: SimPair[]) => {
    const cur: Record<string, { w: number; d: number; l: number }> = {};
    ids.forEach((id) => {
      cur[id] = { w: 0, d: 0, l: 0 };
    });
    pairs.forEach((m) => {
      if (m.outcome === 'H') {
        cur[m.home].w++;
        cur[m.away].l++;
      } else if (m.outcome === 'A') {
        cur[m.away].w++;
        cur[m.home].l++;
      } else {
        cur[m.home].d++;
        cur[m.away].d++;
      }
    });
    return cur;
  };

  const wdlCost = (cur: Record<string, { w: number; d: number; l: number }>) => {
    let cost = 0;
    ids.forEach((id) => {
      const t = target[id];
      const c = cur[id];
      cost += Math.abs(c.w - t.w) + Math.abs(c.d - t.d) + Math.abs(c.l - t.l);
    });
    return cost;
  };

  // 2. Greedy initialization + multi-start hill climbing / swap optimization for exact W/D/L
  const outcomeChoices: ('H' | 'D' | 'A')[] = ['H', 'D', 'A'];
  let bestOutcomes: ('H' | 'D' | 'A')[] = selectedPairs.map(() => 'D');
  let bestWdlCost = Infinity;

  const attempts = selectedPairs.length <= 120 ? 12 : 4;
  for (let att = 0; att < attempts; att++) {
    const curPairs = selectedPairs.map((p) => ({ ...p }));
    // Initialize greedily in shuffled order
    const order = curPairs.map((_, i) => i);
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }

    const remW: Record<string, number> = {};
    const remD: Record<string, number> = {};
    const remL: Record<string, number> = {};
    ids.forEach((id) => {
      remW[id] = target[id].w;
      remD[id] = target[id].d;
      remL[id] = target[id].l;
    });

    for (const idx of order) {
      const m = curPairs[idx];
      let bestO: 'H' | 'D' | 'A' = 'D';
      let bestScore = -9999;
      for (const o of outcomeChoices) {
        let score = rng() * 0.05;
        if (o === 'H') score += (remW[m.home] > 0 ? 2 : -2) + (remL[m.away] > 0 ? 2 : -2);
        else if (o === 'A') score += (remW[m.away] > 0 ? 2 : -2) + (remL[m.home] > 0 ? 2 : -2);
        else score += (remD[m.home] > 0 ? 2 : -2) + (remD[m.away] > 0 ? 2 : -2);
        if (score > bestScore) {
          bestScore = score;
          bestO = o;
        }
      }
      m.outcome = bestO;
      if (bestO === 'H') {
        remW[m.home]--;
        remL[m.away]--;
      } else if (bestO === 'A') {
        remW[m.away]--;
        remL[m.home]--;
      } else {
        remD[m.home]--;
        remD[m.away]--;
      }
    }

    // Local search: flip single match outcomes to strictly reduce W/D/L error
    let cur = tallyOutcomes(curPairs);
    let cost = wdlCost(cur);
    let improved = true;
    let passes = 0;
    while (improved && cost > 0 && passes < 40) {
      improved = false;
      passes++;
      for (let i = 0; i < curPairs.length && cost > 0; i++) {
        const m = curPairs[i];
        const orig = m.outcome;
        for (const o of outcomeChoices) {
          if (o === orig) continue;
          // Apply delta
          const test = {
            ...cur,
            [m.home]: { ...cur[m.home] },
            [m.away]: { ...cur[m.away] },
          };
          if (orig === 'H') { test[m.home].w--; test[m.away].l--; }
          else if (orig === 'A') { test[m.away].w--; test[m.home].l--; }
          else { test[m.home].d--; test[m.away].d--; }

          if (o === 'H') { test[m.home].w++; test[m.away].l++; }
          else if (o === 'A') { test[m.away].w++; test[m.home].l++; }
          else { test[m.home].d++; test[m.away].d++; }

          const newCost = wdlCost(test);
          if (newCost < cost) {
            m.outcome = o;
            cur = test;
            cost = newCost;
            improved = true;
            break;
          }
        }
      }
    }

    if (cost < bestWdlCost) {
      bestWdlCost = cost;
      bestOutcomes = curPairs.map((p) => p.outcome);
      if (bestWdlCost === 0) break;
    }
  }

  selectedPairs.forEach((p, i) => {
    p.outcome = bestOutcomes[i];
  });

  // 3. Initialize minimal valid scores for each outcome
  selectedPairs.forEach((m) => {
    if (m.outcome === 'H') {
      m.hg = 1;
      m.ag = 0;
    } else if (m.outcome === 'A') {
      m.hg = 0;
      m.ag = 1;
    } else {
      m.hg = 0;
      m.ag = 0;
    }
  });

  // Track current GF/GA
  const gfCur: Record<string, number> = {};
  const gaCur: Record<string, number> = {};
  ids.forEach((id) => {
    gfCur[id] = 0;
    gaCur[id] = 0;
  });
  selectedPairs.forEach((m) => {
    gfCur[m.home] += m.hg;
    gaCur[m.home] += m.ag;
    gfCur[m.away] += m.ag;
    gaCur[m.away] += m.hg;
  });

  // 4. Add goals iteratively where BOTH scorer's GF is short AND opponent's GA is short
  const canIncreaseHome = (m: SimPair) => {
    if (m.outcome === 'A') return m.hg + 1 < m.ag;
    if (m.outcome === 'D') return false;
    return true; // 'H'
  };
  const canIncreaseAway = (m: SimPair) => {
    if (m.outcome === 'H') return m.ag + 1 < m.hg;
    if (m.outcome === 'D') return false;
    return true; // 'A'
  };

  let goalPasses = 0;
  while (goalPasses < 2500) {
    goalPasses++;
    let progressed = false;

    // Step A: draw goals (+1 to both sides) when both teams need GF & GA
    const drawCandidates = selectedPairs.filter(
      (m) =>
        m.outcome === 'D' &&
        gfCur[m.home] < target[m.home].gf &&
        gaCur[m.home] < target[m.home].ga &&
        gfCur[m.away] < target[m.away].gf &&
        gaCur[m.away] < target[m.away].ga
    );
    if (drawCandidates.length > 0) {
      drawCandidates.sort((a, b) => a.hg - b.hg || rng() - 0.5);
      const m = drawCandidates[0];
      m.hg++;
      m.ag++;
      gfCur[m.home]++;
      gaCur[m.home]++;
      gfCur[m.away]++;
      gaCur[m.away]++;
      progressed = true;
      continue;
    }

    // Step B: winner/loser goals where scorer needs GF and opponent needs GA
    const sideCandidates: { m: SimPair; side: 'home' | 'away'; score: number }[] = [];
    selectedPairs.forEach((m) => {
      const hRemGF = target[m.home].gf - gfCur[m.home];
      const aRemGA = target[m.away].ga - gaCur[m.away];
      if (canIncreaseHome(m) && hRemGF > 0 && aRemGA > 0) {
        sideCandidates.push({
          m,
          side: 'home',
          score: Math.min(hRemGF, aRemGA) * 2 - m.hg * 0.4 + rng() * 0.1,
        });
      }
      const aRemGF = target[m.away].gf - gfCur[m.away];
      const hRemGA = target[m.home].ga - gaCur[m.home];
      if (canIncreaseAway(m) && aRemGF > 0 && hRemGA > 0) {
        sideCandidates.push({
          m,
          side: 'away',
          score: Math.min(aRemGF, hRemGA) * 2 - m.ag * 0.4 + rng() * 0.1,
        });
      }
    });

    if (sideCandidates.length > 0) {
      sideCandidates.sort((a, b) => b.score - a.score);
      const pick = sideCandidates[0];
      if (pick.side === 'home') {
        pick.m.hg++;
        gfCur[pick.m.home]++;
        gaCur[pick.m.away]++;
      } else {
        pick.m.ag++;
        gfCur[pick.m.away]++;
        gaCur[pick.m.home]++;
      }
      progressed = true;
      continue;
    }

    // Step C: if a team STILL needs GF (or opponent needs GA) on a losing side, bump BOTH winner and loser by +1 to keep outcome sign valid
    const pairBumpCandidates = selectedPairs.filter((m) => {
      if (m.outcome === 'D') return false;
      const hDiffGF = target[m.home].gf - gfCur[m.home];
      const aDiffGF = target[m.away].gf - gfCur[m.away];
      const hDiffGA = target[m.home].ga - gaCur[m.home];
      const aDiffGA = target[m.away].ga - gaCur[m.away];
      const gain =
        (hDiffGF > 0 ? 1 : -1) +
        (aDiffGF > 0 ? 1 : -1) +
        (hDiffGA > 0 ? 1 : -1) +
        (aDiffGA > 0 ? 1 : -1);
      return gain > 0;
    });

    if (pairBumpCandidates.length > 0) {
      pairBumpCandidates.sort((a, b) => a.hg + a.ag - (b.hg + b.ag));
      const m = pairBumpCandidates[0];
      m.hg++;
      m.ag++;
      gfCur[m.home]++;
      gaCur[m.home]++;
      gfCur[m.away]++;
      gaCur[m.away]++;
      progressed = true;
      continue;
    }

    if (!progressed) break;
  }

  // 5. Build Stage[] and Match[] sorted by round
  const roundNumbers = Array.from(
    new Set([
      ...selectedPairs.map((p) => p.round),
      ...scheduledPairs.map((p) => p.round),
    ])
  ).sort((a, b) => a - b);

  const stages: Stage[] = roundNumbers.map((n) => ({
    id: `r${n}`,
    kind: 'round',
    n,
  }));

  const DAY = 864e5;
  const startMs = Date.UTC(year, 8, 12);
  const slots: [number, number][] = [
    [15, 0],
    [17, 30],
    [19, 0],
    [20, 45],
  ];

  const matches: Match[] = [];
  const stamp = Date.now().toString(36).slice(-3);

  selectedPairs.forEach((m, i) => {
    const [hh, mm] = slots[i % slots.length];
    const date = new Date(
      startMs + (m.round - 1) * 7 * DAY + (i % 2) * DAY + (hh * 60 + mm) * 6e4
    );
    const goals = [
      ...buildGoalsForTeam(rng, byId[m.home], m.home, m.hg),
      ...buildGoalsForTeam(rng, byId[m.away], m.away, m.ag),
    ].sort((a, b) => a.min - b.min);

    matches.push({
      id: `${comp.id}-${year}-gen-${m.round}-${i}-${stamp}`,
      stage: `r${m.round}`,
      round: m.round,
      group: null,
      home: m.home,
      away: m.away,
      date: date.toISOString(),
      played: true,
      hg: m.hg,
      ag: m.ag,
      pens: null,
      goals,
    });
  });

  scheduledPairs.forEach((m, i) => {
    const [hh, mm] = slots[i % slots.length];
    const date = new Date(
      startMs + (m.round - 1) * 7 * DAY + (i % 2) * DAY + (hh * 60 + mm) * 6e4
    );
    matches.push({
      id: `${comp.id}-${year}-sch-${m.round}-${i}-${stamp}`,
      stage: `r${m.round}`,
      round: m.round,
      group: null,
      home: m.home,
      away: m.away,
      date: date.toISOString(),
      played: false,
      hg: null,
      ag: null,
      pens: null,
      goals: [],
    });
  });

  matches.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  // 6. Compute accuracy report
  const finalWdl = tallyOutcomes(selectedPairs);
  let exactWdlTeams = 0;
  let exactGoalTeams = 0;
  let goalDiffTotal = 0;
  ids.forEach((id) => {
    const t = target[id];
    const fw = finalWdl[id];
    if (fw.w === t.w && fw.d === t.d && fw.l === t.l) exactWdlTeams++;
    const gdErr = Math.abs(gfCur[id] - t.gf) + Math.abs(gaCur[id] - t.ga);
    goalDiffTotal += gdErr;
    if (gdErr === 0) exactGoalTeams++;
  });

  return {
    stages,
    matches,
    report: {
      matchCount: selectedPairs.length,
      exactWdlTeams,
      exactGoalTeams,
      totalTeams: ids.length,
      wdlDiffTotal: wdlCost(finalWdl),
      goalDiffTotal,
    },
  };
}
