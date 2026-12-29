import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  Users,
  Wand2,
} from 'lucide-react';
import { groupRows, leagueRows, textOn } from '../data/engine';
import { generateMatchesFromStandings, type GenerationReport } from '../data/scheduleSolver';
import { snapshotEditionToStored } from '../data/seedData';
import type {
  FormChar,
  Lang,
  QualificationZone,
  ResolvedEdition,
  StandingOverride,
  StandingRow,
  UniverseData,
} from '../types/sports';
import { TeamBadge } from './Badges';
import { getEffectiveQualifications } from './StandingsTable';

interface TableEditorPanelProps {
  universe: UniverseData;
  ed: ResolvedEdition;
  lang: Lang;
  onUpdateUniverse: (next: UniverseData) => void;
  onNotify: (msg: string) => void;
}

const LABELS = {
  pt: {
    intro:
      'Edita o estado da época, as equipas participantes nesta temporada, as qualificatórias por clube e os números da classificação. Quando quiseres, gera automaticamente os jogos respeitando exatamente a tabela.',
    seasonStatus: 'Estado da época',
    ongoing: 'Em curso',
    finished: 'Terminada',
    group: 'Grupo',
    saveTable: 'Guardar tabela',
    resetAuto: 'Repor automático',
    championLabel: 'Campeão desta edição',
    championAuto: 'Automático (pelos resultados / tabela)',
    championNone: 'Sem campeão',
    manualBadge: 'Manual',
    autoBadge: 'Auto',
    cols: {
      p: 'J',
      w: 'V',
      d: 'E',
      l: 'D',
      gf: 'GM',
      ga: 'GS',
      gd: 'DG',
      pts: 'Pts',
      form: 'Forma',
      quals: 'Qualificatória',
    },
    saved: 'Tabela e qualificatórias guardadas.',
    resetDone: 'Cálculo automático reposto.',
    formHint: 'Forma: usa V, E, D (até 5 jogos).',
    // Season teams
    seasonTeamsTitle: 'Equipas desta temporada',
    seasonTeamsCount: '{n} equipas selecionadas',
    manageSeasonTeams: 'Alterar equipas da época',
    saveSeasonTeams: 'Aplicar equipas',
    minTeamsError: 'Seleciona pelo menos 2 equipas para esta temporada.',
    seasonTeamsSaved: 'Lista de equipas desta temporada atualizada.',
    // Qualifications
    qualsTitle: 'Qualificatórias da competição',
    qualsDesc: 'Cria ou remove zonas de qualificação (ex: Champions Auraleth, Play-off, Descida) e atribui-as a qualquer clube na tabela abaixo.',
    newQualPlaceholder: 'Nome da qualificatória...',
    addQual: 'Adicionar',
    noQual: 'Nenhuma',
    // Match generator
    genBtn: 'Gerar jogos pela tabela',
    genHint: 'Cria jogos realizados (e marcadores) que reproduzem os valores de J, V, E, D, GM e GS desta tabela.',
    genExact: '{m} jogos gerados · 100% fiel à tabela ({t}/{t} equipas com V/E/D e golos exatos).',
    genApprox: '{m} jogos gerados · {w}/{t} equipas com V/E/D exatos e {g}/{t} com golos exatos (ajuste residual: {diff} golos / {wdl} resultados).',
    genNeedLeague: 'A geração automática pela tabela funciona para competições de formato Liga (ou mínimo 2 equipas).',
  },
  en: {
    intro:
      'Edit the season status, participating teams for this specific edition, per-club qualifications and standings numbers. You can also auto-generate realistic fixtures matching this table.',
    seasonStatus: 'Season status',
    ongoing: 'In progress',
    finished: 'Finished',
    group: 'Group',
    saveTable: 'Save table',
    resetAuto: 'Reset automatic',
    championLabel: 'Edition champion',
    championAuto: 'Automatic (from results / table)',
    championNone: 'No champion',
    manualBadge: 'Manual',
    autoBadge: 'Auto',
    cols: {
      p: 'P',
      w: 'W',
      d: 'D',
      l: 'L',
      gf: 'GF',
      ga: 'GA',
      gd: 'GD',
      pts: 'Pts',
      form: 'Form',
      quals: 'Qualification',
    },
    saved: 'Table and qualifications saved.',
    resetDone: 'Automatic calculation restored.',
    formHint: 'Form: use W, D, L (up to 5 matches).',
    seasonTeamsTitle: 'Teams in this season',
    seasonTeamsCount: '{n} teams selected',
    manageSeasonTeams: 'Edit season teams',
    saveSeasonTeams: 'Apply teams',
    minTeamsError: 'Select at least 2 teams for this season.',
    seasonTeamsSaved: 'Season team list updated.',
    qualsTitle: 'Competition qualifications',
    qualsDesc: 'Create or remove qualification zones (e.g. Auraleth Cup, Play-off, Relegation) and assign them to any club in the table below.',
    newQualPlaceholder: 'Qualification name...',
    addQual: 'Add',
    noQual: 'None',
    genBtn: 'Generate matches from table',
    genHint: 'Builds played fixtures (with goalscorers) that match P, W, D, L, GF and GA from this table.',
    genExact: '{m} matches generated · 100% exact match ({t}/{t} teams on W/D/L and goals).',
    genApprox: '{m} matches generated · {w}/{t} teams exact on W/D/L and {g}/{t} on goals (residual delta: {diff} goals / {wdl} outcomes).',
    genNeedLeague: 'Automatic table-to-matches generation requires at least 2 teams in a league format.',
  },
  es: {
    intro:
      'Edita el estado de la temporada, los equipos participantes en esta edición, las clasificatorias por club y los números de la tabla. También puedes generar partidos automáticamente según la tabla.',
    seasonStatus: 'Estado de la temporada',
    ongoing: 'En curso',
    finished: 'Finalizada',
    group: 'Grupo',
    saveTable: 'Guardar tabla',
    resetAuto: 'Restablecer automático',
    championLabel: 'Campeón de esta edición',
    championAuto: 'Automático (por resultados / tabla)',
    championNone: 'Sin campeón',
    manualBadge: 'Manual',
    autoBadge: 'Auto',
    cols: {
      p: 'PJ',
      w: 'G',
      d: 'E',
      l: 'P',
      gf: 'GF',
      ga: 'GC',
      gd: 'DG',
      pts: 'Pts',
      form: 'Racha',
      quals: 'Clasificatoria',
    },
    saved: 'Tabla y clasificatorias guardadas.',
    resetDone: 'Cálculo automático restablecido.',
    formHint: 'Racha: usa G, E, P (hasta 5 partidos).',
    seasonTeamsTitle: 'Equipos de esta temporada',
    seasonTeamsCount: '{n} equipos seleccionados',
    manageSeasonTeams: 'Cambiar equipos de la temporada',
    saveSeasonTeams: 'Aplicar equipos',
    minTeamsError: 'Selecciona al menos 2 equipos para esta temporada.',
    seasonTeamsSaved: 'Lista de equipos actualizada.',
    qualsTitle: 'Clasificatorias de la competición',
    qualsDesc: 'Crea o elimina zonas de clasificación (ej: Copa Auraleth, Play-off, Descenso) y asígnalas a cualquier club en la tabla.',
    newQualPlaceholder: 'Nombre de la clasificatoria...',
    addQual: 'Añadir',
    noQual: 'Ninguna',
    genBtn: 'Generar partidos desde tabla',
    genHint: 'Crea partidos jugados (con goleadores) que reproducen PJ, G, E, P, GF y GC de esta tabla.',
    genExact: '{m} partidos generados · coincidencia exacta ({t}/{t} equipos en G/E/P y goles).',
    genApprox: '{m} partidos generados · {w}/{t} equipos exactos en G/E/P y {g}/{t} en goles (diferencia residual: {diff} goles / {wdl} resultados).',
    genNeedLeague: 'La generación automática desde la tabla requiere formato Liga y al menos 2 equipos.',
  },
};

function formToString(form: FormChar[], lang: Lang): string {
  const map: Record<FormChar, string> =
    lang === 'en'
      ? { w: 'W', d: 'D', l: 'L' }
      : lang === 'es'
        ? { w: 'G', d: 'E', l: 'P' }
        : { w: 'V', d: 'E', l: 'D' };
  return form.map((f) => map[f]).join('');
}

function stringToForm(raw: string, lang: Lang): FormChar[] {
  const out: FormChar[] = [];
  for (const ch of raw.toUpperCase()) {
    if (lang === 'en') {
      if (ch === 'W') out.push('w');
      else if (ch === 'D') out.push('d');
      else if (ch === 'L') out.push('l');
    } else if (lang === 'es') {
      if (ch === 'G' || ch === 'W') out.push('w');
      else if (ch === 'E') out.push('d');
      else if (ch === 'P' || ch === 'L') out.push('l');
    } else {
      if (ch === 'V' || ch === 'W') out.push('w');
      else if (ch === 'E') out.push('d');
      else if (ch === 'D' || ch === 'L') out.push('l');
    }
  }
  return out.slice(-5);
}

interface EditableRow {
  id: string;
  p: string;
  w: string;
  d: string;
  l: string;
  gf: string;
  ga: string;
  pts: string;
  form: string;
  quals: string[];
  isManual: boolean;
}

function toEditable(
  row: StandingRow,
  lang: Lang,
  teamQuals?: Record<string, string[]>
): EditableRow {
  return {
    id: row.id,
    p: String(row.p),
    w: String(row.w),
    d: String(row.d),
    l: String(row.l),
    gf: String(row.gf),
    ga: String(row.ga),
    pts: String(row.pts),
    form: formToString(row.form, lang),
    quals: teamQuals?.[row.id] ? teamQuals[row.id].slice() : [],
    isManual: Boolean(row.isManual),
  };
}

export function TableEditorPanel({
  universe,
  ed,
  lang,
  onUpdateUniverse,
  onNotify,
}: TableEditorPanelProps) {
  const L = LABELS[lang];
  const isCup = ed.comp.fmt === 'cup' && Boolean(ed.groups && ed.groups.length > 0);
  const [groupIdx, setGroupIdx] = useState(0);

  const [drafts, setDrafts] = useState<EditableRow[]>([]);
  const [finished, setFinished] = useState<boolean>(ed.finished);
  const [champMode, setChampMode] = useState<string>(
    ed.championOverride ? (ed.champion ?? '__NONE__') : '__AUTO__'
  );

  // Season teams selector state
  const [teamsPanelOpen, setTeamsPanelOpen] = useState(false);
  const [selectedTeamIds, setSelectedTeamIds] = useState<string[]>(() =>
    ed.teams.map((t) => t.id)
  );
  const [teamPanelError, setTeamPanelError] = useState<string | null>(null);

  // Qualifications manager state
  const [qualsPanelOpen, setQualsPanelOpen] = useState(false);
  const [newQualLabel, setNewQualLabel] = useState('');
  const [newQualColor, setNewQualColor] = useState('#1E9E6B');

  // Solver report feedback
  const [genReport, setGenReport] = useState<GenerationReport | null>(null);

  const qualZones = useMemo(() => getEffectiveQualifications(ed, lang), [ed, lang]);

  useEffect(() => {
    const safeG = isCup && ed.groups ? Math.min(groupIdx, ed.groups.length - 1) : 0;
    const rows = isCup ? groupRows(ed, safeG) : leagueRows(ed);
    setDrafts(rows.map((r) => toEditable(r, lang, ed.teamQualifications)));
    setFinished(ed.finished);
    setChampMode(ed.championOverride ? (ed.champion ?? '__NONE__') : '__AUTO__');
    setSelectedTeamIds(ed.teams.map((t) => t.id));
    setTeamPanelError(null);
  }, [ed, groupIdx, isCup, lang]);

  // All candidate teams from the universe to allow expanding/shrinking a league per season
  const candidateTeams = useMemo(() => {
    const pool =
      ed.comp.cat === 'nations'
        ? universe.teams.filter((t) => t.lg === 'nations')
        : universe.teams.filter((t) => t.lg !== 'nations');
    return pool.slice().sort((a, b) => {
      const aOwn = a.lg === ed.comp.id ? 0 : 1;
      const bOwn = b.lg === ed.comp.id ? 0 : 1;
      return aOwn - bOwn || a.name.localeCompare(b.name);
    });
  }, [universe.teams, ed.comp.cat, ed.comp.id]);

  const updateField = (
    teamId: string,
    field: keyof Omit<EditableRow, 'id' | 'isManual' | 'quals'>,
    value: string
  ) => {
    setDrafts((prev) =>
      prev.map((row) => (row.id === teamId ? { ...row, [field]: value } : row))
    );
  };

  const toggleTeamQual = (teamId: string, qualId: string) => {
    setDrafts((prev) =>
      prev.map((row) => {
        if (row.id !== teamId) return row;
        const has = row.quals.includes(qualId);
        return {
          ...row,
          quals: has ? row.quals.filter((q) => q !== qualId) : [...row.quals, qualId],
        };
      })
    );
  };

  const handleAddQualification = (e: React.FormEvent) => {
    e.preventDefault();
    const label = newQualLabel.trim();
    if (!label) return;
    const baseZones =
      ed.comp.qualifications && ed.comp.qualifications.length > 0
        ? ed.comp.qualifications
        : qualZones;
    const nextZone: QualificationZone = {
      id: `q-${Date.now().toString(36)}`,
      label,
      color: newQualColor,
    };
    const nextComps = universe.competitions.map((c) =>
      c.id === ed.comp.id
        ? { ...c, qualifications: [...baseZones, nextZone], isCustom: true }
        : c
    );
    onUpdateUniverse({
      ...universe,
      updatedAt: new Date().toISOString(),
      competitions: nextComps,
    });
    setNewQualLabel('');
    onNotify(L.saved);
  };

  const handleRemoveQualification = (qualId: string) => {
    const baseZones =
      ed.comp.qualifications && ed.comp.qualifications.length > 0
        ? ed.comp.qualifications
        : qualZones;
    const nextZones = baseZones.filter((q) => q.id !== qualId);
    const nextComps = universe.competitions.map((c) =>
      c.id === ed.comp.id ? { ...c, qualifications: nextZones, isCustom: true } : c
    );
    // Clean removed qualification ID from current edition's teamQualifications
    const key = `${ed.comp.id}-${ed.year}`;
    let nextEditions = universe.editions;
    if (universe.editions[key]?.teamQualifications) {
      const cleaned: Record<string, string[]> = {};
      Object.entries(universe.editions[key].teamQualifications!).forEach(([tid, list]) => {
        const filtered = list.filter((id) => id !== qualId);
        if (filtered.length > 0) cleaned[tid] = filtered;
      });
      nextEditions = {
        ...universe.editions,
        [key]: {
          ...universe.editions[key],
          teamQualifications: Object.keys(cleaned).length > 0 ? cleaned : undefined,
        },
      };
    }
    onUpdateUniverse({
      ...universe,
      updatedAt: new Date().toISOString(),
      competitions: nextComps,
      editions: nextEditions,
    });
    onNotify(L.saved);
  };

  const handleUpdateQualLabelOrColor = (
    qualId: string,
    patch: Partial<QualificationZone>
  ) => {
    const baseZones =
      ed.comp.qualifications && ed.comp.qualifications.length > 0
        ? ed.comp.qualifications
        : qualZones;
    const nextZones = baseZones.map((q) => (q.id === qualId ? { ...q, ...patch } : q));
    const nextComps = universe.competitions.map((c) =>
      c.id === ed.comp.id ? { ...c, qualifications: nextZones, isCustom: true } : c
    );
    onUpdateUniverse({
      ...universe,
      updatedAt: new Date().toISOString(),
      competitions: nextComps,
    });
  };

  const handleToggleSeasonTeam = (teamId: string) => {
    setTeamPanelError(null);
    setSelectedTeamIds((prev) =>
      prev.includes(teamId) ? prev.filter((id) => id !== teamId) : [...prev, teamId]
    );
  };

  const handleApplySeasonTeams = () => {
    if (selectedTeamIds.length < 2) {
      setTeamPanelError(L.minTeamsError);
      return;
    }
    const key = `${ed.comp.id}-${ed.year}`;
    const stored = universe.editions[key]
      ? { ...universe.editions[key] }
      : snapshotEditionToStored(ed);

    stored.teamIds = selectedTeamIds.slice();
    // Keep matches involving active teams only
    const activeSet = new Set(selectedTeamIds);
    stored.matches = stored.matches.filter(
      (m) =>
        (!m.home || activeSet.has(m.home)) &&
        (!m.away || activeSet.has(m.away))
    );
    // Prune overrides & quals for removed teams
    if (stored.tableOverrides) {
      const nextOv: Record<string, StandingOverride> = {};
      Object.entries(stored.tableOverrides).forEach(([tid, ov]) => {
        if (activeSet.has(tid)) nextOv[tid] = ov;
      });
      stored.tableOverrides = Object.keys(nextOv).length > 0 ? nextOv : undefined;
    }
    if (stored.teamQualifications) {
      const nextQ: Record<string, string[]> = {};
      Object.entries(stored.teamQualifications).forEach(([tid, list]) => {
        if (activeSet.has(tid)) nextQ[tid] = list;
      });
      stored.teamQualifications = Object.keys(nextQ).length > 0 ? nextQ : undefined;
    }
    // Rebuild cup groups evenly respecting formatConfig groupCount/teamsPerGroup
    const fmtCfg = ed.comp.formatConfig;
    if (ed.comp.fmt === 'cup' || (fmtCfg?.hasGroupOrLeaguePhase && fmtCfg.groupCount > 1)) {
      const configuredGroups = fmtCfg?.groupCount ?? ed.comp.groups ?? 0;
      const perGroup = Math.max(2, fmtCfg?.teamsPerGroup ?? 4);
      const groupCount =
        configuredGroups > 1
          ? Math.max(2, Math.min(8, configuredGroups))
          : Math.max(1, Math.min(8, Math.ceil(selectedTeamIds.length / perGroup)));
      const newGroups: string[][] = Array.from({ length: groupCount }, () => []);
      selectedTeamIds.forEach((tid, idx) => {
        newGroups[idx % groupCount].push(tid);
      });
      stored.groups = newGroups.filter((g) => g.length > 0);
    }
    stored.updatedAt = new Date().toISOString();

    onUpdateUniverse({
      ...universe,
      updatedAt: new Date().toISOString(),
      editions: { ...universe.editions, [key]: stored },
    });
    setTeamsPanelOpen(false);
    setGenReport(null);
    onNotify(L.seasonTeamsSaved);
  };

  const buildDraftStandingRows = (): StandingRow[] =>
    drafts.map((row) => {
      const w = Math.max(0, parseInt(row.w, 10) || 0);
      const d = Math.max(0, parseInt(row.d, 10) || 0);
      const l = Math.max(0, parseInt(row.l, 10) || 0);
      const p = Math.max(0, parseInt(row.p, 10) || w + d + l);
      const gf = Math.max(0, parseInt(row.gf, 10) || 0);
      const ga = Math.max(0, parseInt(row.ga, 10) || 0);
      const pts = Math.max(0, parseInt(row.pts, 10) || 0);
      return {
        id: row.id,
        p,
        w,
        d,
        l,
        gf,
        ga,
        gd: gf - ga,
        pts,
        cs: 0,
        form: stringToForm(row.form, lang),
        isManual: true,
      };
    });

  const handleSave = () => {
    const key = `${ed.comp.id}-${ed.year}`;
    const stored = universe.editions[key]
      ? { ...universe.editions[key] }
      : snapshotEditionToStored(ed);

    const nextOverrides: Record<string, StandingOverride> = {
      ...(stored.tableOverrides ?? {}),
    };
    const nextQuals: Record<string, string[]> = {
      ...(stored.teamQualifications ?? {}),
    };

    drafts.forEach((row) => {
      const p = Math.max(0, parseInt(row.p, 10) || 0);
      const w = Math.max(0, parseInt(row.w, 10) || 0);
      const d = Math.max(0, parseInt(row.d, 10) || 0);
      const l = Math.max(0, parseInt(row.l, 10) || 0);
      const gf = Math.max(0, parseInt(row.gf, 10) || 0);
      const ga = Math.max(0, parseInt(row.ga, 10) || 0);
      const pts = Math.max(0, parseInt(row.pts, 10) || 0);
      nextOverrides[row.id] = {
        p,
        w,
        d,
        l,
        gf,
        ga,
        pts,
        form: stringToForm(row.form, lang),
      };
      if (row.quals.length > 0) {
        nextQuals[row.id] = row.quals.slice();
      } else {
        delete nextQuals[row.id];
      }
    });

    stored.tableOverrides = nextOverrides;
    stored.teamQualifications = Object.keys(nextQuals).length > 0 ? nextQuals : undefined;
    stored.finished = finished;

    if (champMode === '__AUTO__') {
      stored.championOverride = false;
    } else if (champMode === '__NONE__') {
      stored.championOverride = true;
      stored.champion = null;
    } else {
      stored.championOverride = true;
      stored.champion = champMode;
    }
    stored.updatedAt = new Date().toISOString();

    onUpdateUniverse({
      ...universe,
      updatedAt: new Date().toISOString(),
      editions: { ...universe.editions, [key]: stored },
    });
    onNotify(L.saved);
  };

  const handleGenerateMatchesFromTable = () => {
    if (isCup || ed.teams.length < 2) {
      onNotify(L.genNeedLeague);
      return;
    }
    const targetRows = buildDraftStandingRows();
    const { stages, matches, report } = generateMatchesFromStandings(
      ed.comp,
      ed.year,
      ed.teams,
      targetRows,
      { doubleRound: ed.comp.double }
    );

    const key = `${ed.comp.id}-${ed.year}`;
    const stored = universe.editions[key]
      ? { ...universe.editions[key] }
      : snapshotEditionToStored(ed);

    // Save current qualifications & finished status, replace fixtures with solved matches,
    // and clear tableOverrides when the solver achieved an exact match so standings reflect real matches!
    const nextQuals: Record<string, string[]> = { ...(stored.teamQualifications ?? {}) };
    drafts.forEach((row) => {
      if (row.quals.length > 0) nextQuals[row.id] = row.quals.slice();
      else delete nextQuals[row.id];
    });

    const isExact = report.wdlDiffTotal === 0 && report.goalDiffTotal === 0;
    stored.stages = stages;
    stored.matches = matches;
    stored.finished = finished;
    stored.teamQualifications = Object.keys(nextQuals).length > 0 ? nextQuals : undefined;
    stored.tableOverrides = isExact ? undefined : stored.tableOverrides;
    stored.updatedAt = new Date().toISOString();

    if (champMode === '__AUTO__') {
      stored.championOverride = false;
    } else if (champMode === '__NONE__') {
      stored.championOverride = true;
      stored.champion = null;
    } else {
      stored.championOverride = true;
      stored.champion = champMode;
    }

    onUpdateUniverse({
      ...universe,
      updatedAt: new Date().toISOString(),
      editions: { ...universe.editions, [key]: stored },
    });
    setGenReport(report);
    onNotify(
      isExact
        ? L.genExact.replace(/\{m\}/g, String(report.matchCount)).replace(/\{t\}/g, String(report.totalTeams))
        : L.genApprox
            .replace(/\{m\}/g, String(report.matchCount))
            .replace(/\{w\}/g, String(report.exactWdlTeams))
            .replace(/\{g\}/g, String(report.exactGoalTeams))
            .replace(/\{t\}/g, String(report.totalTeams))
            .replace(/\{diff\}/g, String(report.goalDiffTotal))
            .replace(/\{wdl\}/g, String(report.wdlDiffTotal))
    );
  };

  const handleResetAuto = () => {
    const key = `${ed.comp.id}-${ed.year}`;
    if (!universe.editions[key]) return;
    const stored = { ...universe.editions[key] };
    if (isCup && ed.groups) {
      const safeG = Math.min(groupIdx, ed.groups.length - 1);
      const groupIds = ed.groups[safeG] ?? [];
      const nextOv = { ...(stored.tableOverrides ?? {}) };
      groupIds.forEach((id) => delete nextOv[id]);
      stored.tableOverrides = Object.keys(nextOv).length > 0 ? nextOv : undefined;
    } else {
      stored.tableOverrides = undefined;
    }
    stored.championOverride = false;
    stored.updatedAt = new Date().toISOString();

    onUpdateUniverse({
      ...universe,
      updatedAt: new Date().toISOString(),
      editions: { ...universe.editions, [key]: stored },
    });
    setGenReport(null);
    onNotify(L.resetDone);
  };

  const hasOverrides =
    Boolean(ed.tableOverrides && Object.keys(ed.tableOverrides).length > 0) ||
    Boolean(ed.championOverride);

  return (
    <div className="space-y-4">
      <p className="text-sm text-[var(--muted)]">{L.intro}</p>

      {/* Season Controls Bar: Status, Champion, Group, Quick Panels */}
      <div className="flex flex-wrap items-end justify-between gap-4 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4">
        <div className="flex flex-wrap items-end gap-4">
          {/* Season finished toggle */}
          <div className="flex flex-col gap-1">
            <span className="text-xs font-semibold text-[var(--muted)]">{L.seasonStatus}</span>
            <div className="inline-flex rounded-xl bg-[var(--surface-alt)] p-0.5">
              <button
                type="button"
                aria-pressed={!finished}
                onClick={() => setFinished(false)}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  !finished
                    ? 'bg-[var(--surface)] text-[var(--ink)] shadow-xs'
                    : 'text-[var(--muted)] hover:text-[var(--ink)]'
                }`}
              >
                {L.ongoing}
              </button>
              <button
                type="button"
                aria-pressed={finished}
                onClick={() => setFinished(true)}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  finished
                    ? 'bg-[var(--yellow)] text-[var(--on-accent)]'
                    : 'text-[var(--muted)] hover:text-[var(--ink)]'
                }`}
              >
                {L.finished}
              </button>
            </div>
          </div>

          {isCup && ed.groups && (
            <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
              <span>{L.group}</span>
              <select
                value={groupIdx}
                onChange={(e) => setGroupIdx(Number(e.target.value))}
                className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-sm font-semibold text-[var(--ink)]"
              >
                {ed.groups.map((_, gi) => (
                  <option key={gi} value={gi}>
                    {L.group} {String.fromCharCode(65 + gi)}
                  </option>
                ))}
              </select>
            </label>
          )}

          <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
            <span>{L.championLabel}</span>
            <select
              value={champMode}
              onChange={(e) => setChampMode(e.target.value)}
              className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-sm font-semibold text-[var(--ink)]"
            >
              <option value="__AUTO__">{L.championAuto}</option>
              <option value="__NONE__">{L.championNone}</option>
              {ed.teams.map((tm) => (
                <option key={tm.id} value={tm.id}>
                  {tm.name}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setTeamsPanelOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-xs font-bold text-[var(--ink)] hover:border-[var(--orange)] cursor-pointer whitespace-nowrap"
          >
            <Users className="h-3.5 w-3.5" />
            <span>{L.manageSeasonTeams} ({ed.teams.length})</span>
            {teamsPanelOpen ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setQualsPanelOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-xs font-bold text-[var(--ink)] hover:border-[var(--orange)] cursor-pointer whitespace-nowrap"
          >
            <span>{L.qualsTitle} ({qualZones.length})</span>
            {qualsPanelOpen ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Expandable Panel: Season Teams Selector */}
      {teamsPanelOpen && (
        <section className="space-y-4 rounded-2xl border border-[var(--orange)] bg-[var(--surface)] p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-extrabold text-[var(--ink)]">
                {L.seasonTeamsTitle} — {ed.comp.name} {ed.year}
              </h3>
              <p className="text-xs text-[var(--muted)]">
                {L.seasonTeamsCount.replace('{n}', String(selectedTeamIds.length))}
              </p>
            </div>
            <button
              type="button"
              onClick={handleApplySeasonTeams}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--yellow)] px-4 py-2 text-xs font-bold text-[var(--on-accent)] hover:brightness-95 cursor-pointer"
            >
              <Check className="h-3.5 w-3.5" />
              <span>{L.saveSeasonTeams}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 max-h-72 overflow-y-auto pr-1">
            {candidateTeams.map((tm) => {
              const checked = selectedTeamIds.includes(tm.id);
              return (
                <label
                  key={tm.id}
                  className={`flex items-center gap-2.5 rounded-xl border px-3 py-2 text-sm cursor-pointer transition-colors ${
                    checked
                      ? 'border-[var(--orange)] bg-[var(--tint)]/50 font-semibold text-[var(--ink)]'
                      : 'border-[var(--line)] bg-[var(--bg)] text-[var(--muted)] hover:text-[var(--ink)]'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => handleToggleSeasonTeam(tm.id)}
                    className="h-4 w-4 accent-[var(--orange)]"
                  />
                  <TeamBadge team={tm} size="sm" />
                  <span className="truncate">{tm.name}</span>
                </label>
              );
            })}
          </div>

          {teamPanelError && (
            <p className="text-xs font-semibold text-[var(--orange-ink)]">{teamPanelError}</p>
          )}
        </section>
      )}

      {/* Expandable Panel: Competition Qualifications Manager */}
      {qualsPanelOpen && (
        <section className="space-y-4 rounded-2xl border border-[var(--orange)] bg-[var(--surface)] p-5">
          <div>
            <h3 className="font-display text-base font-extrabold text-[var(--ink)]">
              {L.qualsTitle}
            </h3>
            <p className="text-xs text-[var(--muted)]">{L.qualsDesc}</p>
          </div>

          <div className="space-y-2">
            {qualZones.map((q) => (
              <div
                key={q.id}
                className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2"
              >
                <input
                  type="color"
                  value={q.color}
                  onChange={(e) => handleUpdateQualLabelOrColor(q.id, { color: e.target.value })}
                  className="h-8 w-10 shrink-0 cursor-pointer rounded-lg border border-[var(--line)] bg-transparent p-0.5"
                />
                <input
                  type="text"
                  value={q.label}
                  onChange={(e) => handleUpdateQualLabelOrColor(q.id, { label: e.target.value })}
                  className="min-w-[160px] flex-1 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5 text-sm font-semibold text-[var(--ink)]"
                />
                <button
                  type="button"
                  onClick={() => handleRemoveQualification(q.id)}
                  aria-label="Remove qualification"
                  className="rounded-lg p-1.5 text-[var(--muted)] hover:bg-[var(--tint2)] hover:text-[var(--orange-ink)] cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>

          <form onSubmit={handleAddQualification} className="flex flex-wrap items-center gap-2 pt-1">
            <input
              type="color"
              value={newQualColor}
              onChange={(e) => setNewQualColor(e.target.value)}
              className="h-9 w-11 shrink-0 cursor-pointer rounded-xl border border-[var(--line)] bg-[var(--bg)] p-0.5"
            />
            <input
              type="text"
              value={newQualLabel}
              onChange={(e) => setNewQualLabel(e.target.value)}
              placeholder={L.newQualPlaceholder}
              className="min-w-[180px] flex-1 rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--ink)]"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--yellow)] px-4 py-2 text-xs font-bold text-[var(--on-accent)] hover:brightness-95 cursor-pointer whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{L.addQual}</span>
            </button>
          </form>
        </section>
      )}

      {/* Action Buttons Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {!isCup && (
            <button
              type="button"
              onClick={handleGenerateMatchesFromTable}
              title={L.genHint}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--orange)] bg-[var(--tint2)] px-4 py-2 text-xs font-bold text-[var(--orange-ink)] hover:brightness-95 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Wand2 className="h-3.5 w-3.5" />
              <span>{L.genBtn}</span>
            </button>
          )}
          {hasOverrides && (
            <button
              type="button"
              onClick={handleResetAuto}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-xs font-bold text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{L.resetAuto}</span>
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={handleSave}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--yellow)] px-5 py-2 text-xs font-bold text-[var(--on-accent)] hover:brightness-95 cursor-pointer whitespace-nowrap"
        >
          <Save className="h-3.5 w-3.5" />
          <span>{L.saveTable}</span>
        </button>
      </div>

      {genReport && (
        <div
          role="status"
          className={`rounded-2xl border px-4 py-3 text-xs font-semibold ${
            genReport.wdlDiffTotal === 0 && genReport.goalDiffTotal === 0
              ? 'border-[var(--ok)]/40 bg-[var(--ok-bg)] text-[var(--ok)]'
              : 'border-[var(--orange)]/40 bg-[var(--tint2)] text-[var(--orange-ink)]'
          }`}
        >
          {genReport.wdlDiffTotal === 0 && genReport.goalDiffTotal === 0
            ? L.genExact
                .replace(/\{m\}/g, String(genReport.matchCount))
                .replace(/\{t\}/g, String(genReport.totalTeams))
            : L.genApprox
                .replace(/\{m\}/g, String(genReport.matchCount))
                .replace(/\{w\}/g, String(genReport.exactWdlTeams))
                .replace(/\{g\}/g, String(genReport.exactGoalTeams))
                .replace(/\{t\}/g, String(genReport.totalTeams))
                .replace(/\{diff\}/g, String(genReport.goalDiffTotal))
                .replace(/\{wdl\}/g, String(genReport.wdlDiffTotal))}
        </div>
      )}

      {/* Editable Standings Grid */}
      <div className="overflow-x-auto rounded-2xl border border-[var(--line)] bg-[var(--surface)]">
        <table className="w-full border-collapse text-sm tabular-nums">
          <thead>
            <tr className="border-b border-[var(--line)] text-xs font-semibold text-[var(--muted)]">
              <th className="min-w-[175px] px-3 py-3 text-left">
                {lang === 'en' ? 'Team' : lang === 'es' ? 'Equipo' : 'Equipa'}
              </th>
              <th className="w-13 px-1 py-3 text-center">{L.cols.p}</th>
              <th className="w-13 px-1 py-3 text-center">{L.cols.w}</th>
              <th className="w-13 px-1 py-3 text-center">{L.cols.d}</th>
              <th className="w-13 px-1 py-3 text-center">{L.cols.l}</th>
              <th className="w-13 px-1 py-3 text-center">{L.cols.gf}</th>
              <th className="w-13 px-1 py-3 text-center">{L.cols.ga}</th>
              <th className="w-11 px-1 py-3 text-center">{L.cols.gd}</th>
              <th className="w-15 px-1 py-3 text-center font-bold text-[var(--ink)]">{L.cols.pts}</th>
              <th className="min-w-[96px] px-2 py-3 text-center">{L.cols.form}</th>
              <th className="min-w-[180px] px-2.5 py-3 text-left">{L.cols.quals}</th>
            </tr>
          </thead>
          <tbody>
            {drafts.map((row) => {
              const tm = ed.byId[row.id];
              const gd = (parseInt(row.gf, 10) || 0) - (parseInt(row.ga, 10) || 0);
              return (
                <tr key={row.id} className="border-b border-[var(--line)] last:border-b-0">
                  <td className="px-3 py-2.5">
                    <div className="flex items-center gap-2.5">
                      <TeamBadge team={tm} size="sm" />
                      <div className="min-w-0">
                        <div className="truncate font-semibold text-[var(--ink)]">
                          {tm?.name ?? row.id}
                        </div>
                        <div className="text-[10px] font-semibold text-[var(--muted)]">
                          {row.isManual ? L.manualBadge : L.autoBadge}
                        </div>
                      </div>
                    </div>
                  </td>
                  {(['p', 'w', 'd', 'l', 'gf', 'ga'] as const).map((field) => (
                    <td key={field} className="px-1 py-2 text-center">
                      <input
                        type="number"
                        min={0}
                        max={999}
                        value={row[field]}
                        onChange={(e) => updateField(row.id, field, e.target.value)}
                        className="w-12 rounded-lg border border-[var(--line)] bg-[var(--bg)] px-1 py-1 text-center font-mono-num text-xs font-semibold text-[var(--ink)]"
                      />
                    </td>
                  ))}
                  <td className="px-1 py-2 text-center font-mono-num text-xs font-semibold text-[var(--muted)]">
                    {gd > 0 ? `+${gd}` : gd}
                  </td>
                  <td className="px-1 py-2 text-center">
                    <input
                      type="number"
                      min={0}
                      max={999}
                      value={row.pts}
                      onChange={(e) => updateField(row.id, 'pts', e.target.value)}
                      className="w-14 rounded-lg border border-[var(--orange)]/60 bg-[var(--tint)] px-1 py-1 text-center font-mono-num text-xs font-bold text-[var(--ink)]"
                    />
                  </td>
                  <td className="px-2 py-2 text-center">
                    <input
                      type="text"
                      maxLength={5}
                      value={row.form}
                      onChange={(e) => updateField(row.id, 'form', e.target.value.toUpperCase())}
                      className="w-20 rounded-lg border border-[var(--line)] bg-[var(--bg)] px-1.5 py-1 text-center font-mono-num text-xs font-semibold uppercase text-[var(--ink)]"
                    />
                  </td>
                  <td className="px-2.5 py-2">
                    <div className="flex flex-wrap gap-1">
                      {qualZones.map((q) => {
                        const active = row.quals.includes(q.id);
                        return (
                          <button
                            key={q.id}
                            type="button"
                            aria-pressed={active}
                            onClick={() => toggleTeamQual(row.id, q.id)}
                            style={
                              active
                                ? {
                                    backgroundColor: q.color,
                                    color: textOn(q.color),
                                    borderColor: q.color,
                                  }
                                : undefined
                            }
                            className={`rounded-md border px-2 py-0.5 text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                              active
                                ? 'shadow-2xs'
                                : 'border-[var(--line)] bg-[var(--bg)] text-[var(--muted)] hover:border-[var(--orange)] hover:text-[var(--ink)]'
                            }`}
                          >
                            {q.label}
                          </button>
                        );
                      })}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-[var(--muted)]">
        {L.formHint} · {L.genHint}
      </p>
    </div>
  );
}
