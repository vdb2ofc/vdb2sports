import { fill, LOCALE_MAP, TRANSLATIONS } from '../i18n/translations';
import type {
  Competition,
  DisplayNewsItem,
  Lang,
  Match,
  ResolvedEdition,
  ScorerRow,
  Stage,
  StandingRow,
  Team,
  UniverseData,
} from '../types/sports';
import {
  resolveEdition,
  roundRobinPairs,
  sortStandings,
  tallyMatches,
} from './seedData';

export function textOn(hex: string): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#2B2113';
  const n = parseInt(clean, 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.6 ? '#2B2113' : '#FFFFFF';
}

export function editionLabel(comp: Competition, year: number): string {
  return comp.seasonLabel ? `${year}/${String((year + 1) % 100).padStart(2, '0')}` : String(year);
}

export function formatShortDate(date: Date | string, lang: Lang): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return new Intl.DateTimeFormat(LOCALE_MAP[lang], {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(d);
}

export function formatFullDate(date: Date | string, lang: Lang): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return new Intl.DateTimeFormat(LOCALE_MAP[lang], {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(d);
}

export function formatTime(date: Date | string, lang: Lang): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return new Intl.DateTimeFormat(LOCALE_MAP[lang], {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'UTC',
  }).format(d);
}

export function stageLabel(match: Match, ed: ResolvedEdition, lang: Lang): string {
  const L = TRANSLATIONS[lang];
  const st = ed.stages.find((s) => s.id === match.stage);
  if (!st) return `${L.round} ${match.round}`;
  if (st.customLabel) return st.customLabel;
  if (st.kind === 'round') return `${L.round} ${st.n ?? match.round}`;
  if (st.kind === 'md') return `${L.group} ${match.group ?? 'A'} · ${L.round} ${st.n ?? match.round}`;
  return st.key ? L.st[st.key] : match.stage;
}

export function stageChipLabel(st: Stage, lang: Lang): string {
  const L = TRANSLATIONS[lang];
  if (st.customLabel) return st.customLabel;
  if (st.kind === 'round') return `${L.sRound}${st.n}`;
  if (st.kind === 'md') return `${L.sGroup} ${L.sRound}${st.n}`;
  return st.key ? L.sSt[st.key] : st.id;
}

function applyTableOverrides(
  rows: StandingRow[],
  overrides?: ResolvedEdition['tableOverrides'],
  ptsW = 3,
  ptsD = 1,
  ptsL = 0
): StandingRow[] {
  if (!overrides) return rows;
  return rows.map((row) => {
    const ov = overrides[row.id];
    if (!ov) return row;
    const w = ov.w ?? row.w;
    const d = ov.d ?? row.d;
    const l = ov.l ?? row.l;
    const p = ov.p ?? w + d + l;
    const gf = ov.gf ?? row.gf;
    const ga = ov.ga ?? row.ga;
    const pts = ov.pts ?? w * ptsW + d * ptsD + l * ptsL;
    const cs = ov.cs ?? row.cs;
    const form = ov.form ?? row.form;
    return {
      ...row,
      p,
      w,
      d,
      l,
      gf,
      ga,
      gd: gf - ga,
      pts,
      cs,
      form,
      isManual: true,
    };
  });
}

export function leagueRows(ed: ResolvedEdition): StandingRow[] {
  const cfg = ed.comp.formatConfig;
  const base = tallyMatches(
    ed.teams.map((t) => t.id),
    ed.matches,
    cfg
  );
  return sortStandings(
    applyTableOverrides(
      base,
      ed.tableOverrides,
      cfg?.pointsWin ?? 3,
      cfg?.pointsDraw ?? 1,
      cfg?.pointsLoss ?? 0
    ),
    ed.byId,
    cfg,
    ed.matches
  );
}

export function groupRows(ed: ResolvedEdition, groupIdx: number): StandingRow[] {
  const cfg = ed.comp.formatConfig;
  const groupIds = ed.groups?.[groupIdx] ?? [];
  const letter = String.fromCharCode(65 + groupIdx);
  const gMatches = ed.matches.filter((m) => m.group === letter);
  const base = tallyMatches(groupIds, gMatches, cfg);
  return sortStandings(
    applyTableOverrides(
      base,
      ed.tableOverrides,
      cfg?.pointsWin ?? 3,
      cfg?.pointsDraw ?? 1,
      cfg?.pointsLoss ?? 0
    ),
    ed.byId,
    cfg,
    gMatches
  );
}

export function allRows(ed: ResolvedEdition): StandingRow[] {
  const cfg = ed.comp.formatConfig;
  const base = tallyMatches(
    ed.teams.map((t) => t.id),
    ed.matches,
    cfg
  );
  return applyTableOverrides(
    base,
    ed.tableOverrides,
    cfg?.pointsWin ?? 3,
    cfg?.pointsDraw ?? 1,
    cfg?.pointsLoss ?? 0
  );
}

export function topScorers(ed: ResolvedEdition): ScorerRow[] {
  const map: Record<string, ScorerRow> = {};
  ed.matches
    .filter((m) => m.played)
    .forEach((m) => {
      m.goals.forEach((g) => {
        const key = `${g.team}|${g.player}`;
        if (!map[key]) {
          map[key] = { team: g.team, player: g.player, g: 0 };
        }
        map[key].g++;
      });
    });
  return Object.values(map).sort((a, b) => b.g - a.g || a.player.localeCompare(b.player));
}

export function nextMatchOf(ed: ResolvedEdition): Match | null {
  return (
    ed.matches
      .filter((m) => !m.played)
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())[0] ?? null
  );
}

export function lastPlayedOf(ed: ResolvedEdition): Match | null {
  return (
    ed.matches
      .filter((m) => m.played)
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())[0] ?? null
  );
}

export function buildAllNews(
  universe: UniverseData,
  lang: Lang,
  includeHidden = false
): DisplayNewsItem[] {
  const L = TRANSLATIONS[lang];
  const tpl = L.newsTemplates;
  const DAY = 864e5;
  const items: DisplayNewsItem[] = [];
  const hiddenSet = new Set(includeHidden ? [] : universe.hiddenAutoNewsIds ?? []);

  // Custom user-written news first
  universe.customNews.forEach((item) => {
    const comp = universe.competitions.find((c) => c.id === item.compId) ?? universe.competitions[0];
    if (!comp) return;
    items.push({
      id: `custom-${item.id}`,
      comp,
      date: new Date(item.date),
      title: item.title,
      body: item.body,
      imageUrl: item.imageUrl,
      isCustom: true,
    });
  });

  if (universe.disableAutoNews && !includeHidden) {
    return items.sort((a, b) => b.date.getTime() - a.date.getTime());
  }

  universe.competitions.forEach((comp) => {
    if (!comp.years.length) return;
    const latestYear = Math.max(...comp.years);
    const ed = resolveEdition(universe, comp, latestYear);
    const lp = lastPlayedOf(ed);
    if (!lp) return;

    const lastMs = new Date(lp.date).getTime();
    const nm = (id: string | null) => (id && ed.byId[id] ? ed.byId[id].name : L.tbd);

    // Top 2 results from last played stage
    const stageMatches = ed.matches
      .filter((m) => m.played && m.stage === lp.stage && m.home && m.away && m.hg !== null && m.ag !== null)
      .sort(
        (a, b) =>
          Math.abs(b.hg! - b.ag!) * 2 +
          b.hg! +
          b.ag! -
          (Math.abs(a.hg! - a.ag!) * 2 + a.hg! + a.ag!)
      )
      .slice(0, 2);

    stageMatches.forEach((m, idx) => {
      const hg = m.hg!;
      const ag = m.ag!;
      const diff = hg - ag;
      const stText = stageLabel(m, ed, lang);
      if (diff === 0) {
        const s = `${hg}–${ag}`;
        items.push({
          id: `${comp.id}-m-${m.id}-${idx}`,
          comp,
          date: new Date(m.date),
          title: fill(tpl.draw.h, { w: nm(m.home), l: nm(m.away), s }),
          body: fill(tpl.draw.b, { comp: comp.name, st: stText, w: nm(m.home), l: nm(m.away), s }),
        });
      } else {
        const w = diff > 0 ? nm(m.home) : nm(m.away);
        const l = diff > 0 ? nm(m.away) : nm(m.home);
        const s = `${Math.max(hg, ag)}–${Math.min(hg, ag)}`;
        const key = Math.abs(diff) >= 3 ? 'rout' : 'win';
        items.push({
          id: `${comp.id}-m-${m.id}-${idx}`,
          comp,
          date: new Date(m.date),
          title: fill(tpl[key].h, { w, l, s }),
          body: fill(tpl[key].b, { comp: comp.name, st: stText, w, l, s }),
        });
      }
    });

    // Leader / Qualifier / Champion
    if (comp.fmt === 'league') {
      const rows = leagueRows(ed);
      if (!ed.champion && rows.length >= 2) {
        const a = rows[0];
        const b = rows[1];
        if (a.pts > b.pts) {
          items.push({
            id: `${comp.id}-lead`,
            comp,
            date: new Date(lastMs + DAY / 2),
            title: fill(tpl.leaderGap.h, { t: nm(a.id), comp: comp.name }),
            body: fill(tpl.leaderGap.b, {
              t: nm(a.id),
              t2: nm(b.id),
              pts: a.pts,
              p: a.p,
              g: a.pts - b.pts,
            }),
          });
        } else {
          items.push({
            id: `${comp.id}-lead`,
            comp,
            date: new Date(lastMs + DAY / 2),
            title: fill(tpl.leaderTie.h, { t: nm(a.id), comp: comp.name }),
            body: fill(tpl.leaderTie.b, {
              t: nm(a.id),
              t2: nm(b.id),
              pts: a.pts,
              p: a.p,
            }),
          });
        }
      } else if (ed.champion) {
        items.push({
          id: `${comp.id}-champ-${latestYear}`,
          comp,
          date: new Date(lastMs + DAY / 2),
          title: fill(tpl.champion.h, {
            t: nm(ed.champion),
            comp: comp.name,
            y: editionLabel(comp, latestYear),
          }),
          body: fill(tpl.champion.b, {
            t: nm(ed.champion),
            comp: comp.name,
            y: editionLabel(comp, latestYear),
          }),
        });
      }
    } else if (ed.champion) {
      items.push({
        id: `${comp.id}-champ-${latestYear}`,
        comp,
        date: new Date(lastMs + DAY / 2),
        title: fill(tpl.champion.h, {
          t: nm(ed.champion),
          comp: comp.name,
          y: editionLabel(comp, latestYear),
        }),
        body: fill(tpl.champion.b, {
          t: nm(ed.champion),
          comp: comp.name,
          y: editionLabel(comp, latestYear),
        }),
      });
    } else if (ed.koKeys.length > 0 && ed.koPlayed < ed.koKeys.length) {
      const nextKey = ed.koKeys[ed.koPlayed];
      let qualifierId: string | null = null;
      if (ed.koPlayed === 0) {
        qualifierId = groupRows(ed, 0)[0]?.id ?? null;
      } else {
        const prevStage = ed.koKeys[ed.koPlayed - 1];
        const wm = ed.matches.find((m) => m.stage === prevStage && m.played && m.home && m.away);
        if (wm) {
          qualifierId =
            (wm.hg ?? 0) > (wm.ag ?? 0) || (wm.pens && wm.pens[0] > wm.pens[1])
              ? wm.home
              : wm.away;
        }
      }
      if (qualifierId) {
        items.push({
          id: `${comp.id}-reach-${nextKey}`,
          comp,
          date: new Date(lastMs + DAY / 2),
          title: fill(tpl.reach.h, { t: nm(qualifierId), to: L.to[nextKey] }),
          body: fill(tpl.reach.b, { comp: comp.name, t: nm(qualifierId), to: L.to[nextKey] }),
        });
      }
    }

    // Top scorer
    const sc = topScorers(ed)[0];
    if (sc && sc.g > 0) {
      items.push({
        id: `${comp.id}-scorer`,
        comp,
        date: new Date(lastMs + DAY / 3),
        title: fill(tpl.scorer.h, { pl: sc.player, comp: comp.name }),
        body: fill(tpl.scorer.b, {
          pl: sc.player,
          t: nm(sc.team),
          g: sc.g,
          y: editionLabel(comp, latestYear),
        }),
      });
    }

    // Preview next match
    const nx = ed.matches
      .filter((m) => !m.played && m.home && m.away)
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())[0];
    if (nx) {
      items.push({
        id: `${comp.id}-prev`,
        comp,
        date: new Date(lastMs + DAY / 4),
        title: fill(tpl.preview.h, { w: nm(nx.home), l: nm(nx.away) }),
        body: fill(tpl.preview.b, {
          comp: comp.name,
          st: stageLabel(nx, ed, lang),
          w: nm(nx.home),
          l: nm(nx.away),
          d: formatShortDate(nx.date, lang),
          tm: formatTime(nx.date, lang),
        }),
      });
    }
  });

  return items
    .filter((item) => item.isCustom || !hiddenSet.has(item.id))
    .sort((a, b) => b.date.getTime() - a.date.getTime());
}

export function generateLeagueSchedule(
  comp: Competition,
  year: number,
  teams: Team[],
  doubleRound: boolean
): { stages: Stage[]; matches: Match[] } {
  const ids = teams.map((t) => t.id);
  const base = roundRobinPairs(ids);
  const legCount = Math.max(
    1,
    Math.min(4, comp.formatConfig?.roundLegs ?? (doubleRound ? 2 : 1))
  );
  let rounds: [string, string][][] = [];
  for (let l = 0; l < legCount; l++) {
    const flip = l % 2 === 1;
    rounds = rounds.concat(base.map((rd) => rd.map(([h, a]) => (flip ? [a, h] : [h, a]))));
  }
  const DAY = 864e5;
  const startMs = Date.UTC(year, 8, 12);
  const stages: Stage[] = [];
  const matches: Match[] = [];
  const slots: [number, number][] = [
    [15, 0],
    [17, 30],
    [19, 0],
    [20, 45],
  ];

  rounds.forEach((rd, ri) => {
    const n = ri + 1;
    stages.push({ id: `r${n}`, kind: 'round', n });
    rd.forEach(([home, away], i) => {
      const [h, min] = slots[i % slots.length];
      const dayOff = i % 2;
      const date = new Date(startMs + ri * 7 * DAY + dayOff * DAY + (h * 60 + min) * 6e4);
      matches.push({
        id: `${comp.id}-${year}-r${n}-${i}-${Date.now().toString(36).slice(-3)}`,
        stage: `r${n}`,
        round: n,
        group: null,
        home,
        away,
        date: date.toISOString(),
        played: false,
        hg: null,
        ag: null,
        pens: null,
        goals: [],
      });
    });
  });

  return { stages, matches };
}

export function toDatetimeLocalValue(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '2026-12-20T15:00';
  return d.toISOString().slice(0, 16);
}

export function fromDatetimeLocalValue(val: string): string {
  if (!val) return new Date().toISOString();
  const withZ = val.endsWith('Z') ? val : `${val}:00.000Z`;
  const d = new Date(withZ);
  return Number.isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
}
