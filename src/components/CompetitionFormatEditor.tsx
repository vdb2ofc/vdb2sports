import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Layers,
  ListOrdered,
  MapPin,
  Palette,
  Plus,
  Shield,
  Shuffle,
  Sparkles,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  createPresetFormatConfig,
  defaultKoStageConfig,
  getEffectiveFormatConfig,
  KO_STAGE_ORDER,
} from '../data/formatUtils';
import { TRANSLATIONS } from '../i18n/translations';
import type {
  CompCategory,
  Competition,
  CompetitionFormatConfig,
  FormatPreset,
  KnockoutStageConfig,
  KoKey,
  Lang,
  QualificationZone,
  Stadium,
  Team,
  TiebreakerKey,
} from '../types/sports';
import { CompLogo, TeamBadge } from './Badges';
import { LogoUploader } from './LogoUploader';

export type FormatEditorTab = 'identity' | 'structure' | 'groups' | 'scoring' | 'zones' | 'stadiums';

interface CompetitionFormatEditorProps {
  competition: Competition;
  isNew: boolean;
  canDelete: boolean;
  lang: Lang;
  currentYear?: number;
  allTeams?: Team[];
  initialGroups?: string[][] | null;
  initialTab?: FormatEditorTab;
  onSave: (updated: Competition, applyStructureYear?: number, customGroups?: string[][]) => void;
  onDelete?: (compId: string) => void;
  onClose: () => void;
}

type EditorTab = FormatEditorTab;

const COPY = {
  pt: {
    editTitle: 'Personalizar formato da competição',
    newTitle: 'Criar nova competição',
    tabs: {
      identity: 'Identidade',
      structure: 'Estrutura',
      scoring: 'Pontuação e desempate',
      zones: 'Zonas e regras',
    },
    name: 'Nome da competição',
    abbr: 'Sigla',
    cat: 'Categoria',
    logo: 'Logo da competição',
    years: 'Anos / Épocas (separados por vírgula)',
    color1: 'Cor principal',
    color2: 'Cor secundária',
    color3: '3.ª cor (opcional)',
    seasonLabel: 'Formato época dupla (ex: 2026/27)',
    presetTitle: 'Predefinição de formato',
    presets: {
      league: 'Liga',
      groups_knockout: 'Grupos + Mata-Mata',
      knockout_only: 'Só Mata-Mata',
      league_knockout: 'Liga + Play-off',
      swiss_knockout: 'Fase Suíça + Mata-Mata',
      custom: 'Personalizado',
    },
    groupPhase: 'Fase regular / de grupos',
    groupPhaseHint: 'Inclui tabela de classificação (única ou por grupos) com pontuação configurável.',
    groupCount: 'N.º de grupos (1 = liga única)',
    teamsPerGroup: 'Equipas por grupo',
    roundLegs: 'Voltas / Turnos',
    swissMatches: 'Jogos por equipa (Suíço)',
    qualifyPerGroup: 'Apuram por grupo',
    bestThirds: 'Melhores 3.ºs apurados',
    koPhase: 'Fase eliminatória / mata-mata',
    koPhaseHint: 'Adiciona, remove, reordena e dá o nome que quiseres a cada eliminatória.',
    stageLabelPlaceholder: 'Nome personalizado (opcional)',
    singleLeg: '1 mão',
    twoLegs: '2 mãos',
    extraTime: 'Prorr.',
    penalties: 'Pen.',
    awayGoals: 'Golos fora',
    addKoStage: 'Adicionar eliminatória',
    ptsWin: 'Pontos por vitória',
    ptsDraw: 'Pontos por empate',
    ptsLoss: 'Pontos por derrota',
    bonusCs: 'Bónus baliza a zero',
    bonusGThresh: 'Bónus ofensivo: golos mínimos',
    bonusGVal: 'Bónus ofensivo: pontos extra',
    tiebreakersTitle: 'Ordem de critérios de desempate',
    tiebreakersHint: 'O primeiro critério tem prioridade máxima.',
    tiebreakers: {
      pts: 'Pontos',
      gd: 'Saldo de golos (DG)',
      gf: 'Golos marcados (GM)',
      wins: 'Número de vitórias',
      h2h: 'Confronto direto',
      ga_asc: 'Menos golos sofridos',
    },
    zonesTitle: 'Zonas de qualificação / descida',
    zonesDesc: 'Cria zonas com cor e nome livres para usar na classificação.',
    newZonePlaceholder: 'Ex: Auraleth Cup, Play-off, Descida...',
    addZone: 'Adicionar',
    autoZonesTitle: 'Contagem automática (quando não há atribuição manual)',
    promoteCount: 'Lugares de qualificação/topo',
    playoffCount: 'Lugares de play-off',
    relegateCount: 'Lugares de descida',
    matchRulesTitle: 'Regras gerais de jogo',
    matchMinutes: 'Duração do jogo (min)',
    neutralFinal: 'Final em campo neutro',
    customRulesNote: 'Notas / regulamento personalizado',
    customRulesPlaceholder: 'Ex: Substituições livres, cartão azul, desempate por penáltis ao fim dos 90 minutos...',
    applyStructureLabel: 'Reconstruir grupos/eliminatórias da época {y} com este formato (substitui o calendário dessa época)',
    save: 'Guardar formato',
    cancel: 'Cancelar',
    delete: 'Apagar competição',
    confirmDelete: 'Confirmar eliminação',
  },
  en: {
    editTitle: 'Customize competition format',
    newTitle: 'Create new competition',
    tabs: {
      identity: 'Identity',
      structure: 'Structure',
      scoring: 'Scoring & tiebreakers',
      zones: 'Zones & rules',
    },
    name: 'Competition name',
    abbr: 'Code',
    cat: 'Category',
    logo: 'Competition logo',
    years: 'Years / Editions (comma-separated)',
    color1: 'Primary color',
    color2: 'Secondary color',
    color3: 'Third color (optional)',
    seasonLabel: 'Split season label (e.g. 2026/27)',
    presetTitle: 'Format preset',
    presets: {
      league: 'League',
      groups_knockout: 'Groups + Knockout',
      knockout_only: 'Knockout only',
      league_knockout: 'League + Play-offs',
      swiss_knockout: 'Swiss + Knockout',
      custom: 'Custom',
    },
    groupPhase: 'League / group stage',
    groupPhaseHint: 'Includes a single table or multi-group tables with configurable points.',
    groupCount: 'Groups (1 = single table)',
    teamsPerGroup: 'Teams per group',
    roundLegs: 'Round-robin legs',
    swissMatches: 'Matches per team (Swiss)',
    qualifyPerGroup: 'Advance per group',
    bestThirds: 'Best 3rd-place qualifiers',
    koPhase: 'Knockout stage',
    koPhaseHint: 'Add, remove, reorder, and rename every knockout round.',
    stageLabelPlaceholder: 'Custom name (optional)',
    singleLeg: '1 leg',
    twoLegs: '2 legs',
    extraTime: 'ET',
    penalties: 'Pens',
    awayGoals: 'Away goals',
    addKoStage: 'Add round',
    ptsWin: 'Points for win',
    ptsDraw: 'Points for draw',
    ptsLoss: 'Points for loss',
    bonusCs: 'Clean sheet bonus',
    bonusGThresh: 'Attack bonus: min goals',
    bonusGVal: 'Attack bonus: extra pts',
    tiebreakersTitle: 'Tiebreaker priority order',
    tiebreakersHint: 'First rule takes highest priority.',
    tiebreakers: {
      pts: 'Points',
      gd: 'Goal difference (GD)',
      gf: 'Goals scored (GF)',
      wins: 'Total wins',
      h2h: 'Head-to-head',
      ga_asc: 'Fewest goals conceded',
    },
    zonesTitle: 'Qualification / relegation zones',
    zonesDesc: 'Create custom color-coded zones to assign on standings tables.',
    newZonePlaceholder: 'e.g. Auraleth Cup, Play-off, Relegation...',
    addZone: 'Add',
    autoZonesTitle: 'Automatic zone counts (fallback without manual picks)',
    promoteCount: 'Top / qualification spots',
    playoffCount: 'Play-off spots',
    relegateCount: 'Relegation spots',
    matchRulesTitle: 'General match rules',
    matchMinutes: 'Match duration (min)',
    neutralFinal: 'Neutral venue final',
    customRulesNote: 'Custom regulations / notes',
    customRulesPlaceholder: 'e.g. Rolling subs, golden goal, shootout after 90 min...',
    applyStructureLabel: 'Rebuild {y} groups/knockout bracket using this format (replaces that season fixtures)',
    save: 'Save format',
    cancel: 'Cancel',
    delete: 'Delete competition',
    confirmDelete: 'Confirm delete',
  },
  es: {
    editTitle: 'Personalizar formato de competición',
    newTitle: 'Crear nueva competición',
    tabs: {
      identity: 'Identidad',
      structure: 'Estructura',
      scoring: 'Puntos y desempate',
      zones: 'Zonas y reglas',
    },
    name: 'Nombre de la competición',
    abbr: 'Sigla',
    cat: 'Categoría',
    logo: 'Logo de la competición',
    years: 'Años / Ediciones (separados por coma)',
    color1: 'Color principal',
    color2: 'Color secundario',
    color3: 'Tercer color (opcional)',
    seasonLabel: 'Etiqueta doble (ej. 2026/27)',
    presetTitle: 'Plantilla de formato',
    presets: {
      league: 'Liga',
      groups_knockout: 'Grupos + Eliminatorias',
      knockout_only: 'Solo Eliminatorias',
      league_knockout: 'Liga + Play-off',
      swiss_knockout: 'Fase Suiza + Eliminatorias',
      custom: 'Personalizado',
    },
    groupPhase: 'Fase regular / de grupos',
    groupPhaseHint: 'Incluye tabla única o varios grupos con puntuación configurable.',
    groupCount: 'N.º de grupos (1 = tabla única)',
    teamsPerGroup: 'Equipos por grupo',
    roundLegs: 'Vueltas',
    swissMatches: 'Partidos por equipo (Suizo)',
    qualifyPerGroup: 'Clasifican por grupo',
    bestThirds: 'Mejores 3.ºs clasificados',
    koPhase: 'Fase eliminatoria',
    koPhaseHint: 'Añade, elimina, reordena y renombra cada ronda eliminatoria.',
    stageLabelPlaceholder: 'Nombre personalizado (opcional)',
    singleLeg: '1 partido',
    twoLegs: 'Ida y vuelta',
    extraTime: 'Prórroga',
    penalties: 'Pen.',
    awayGoals: 'Gol visitante',
    addKoStage: 'Añadir ronda',
    ptsWin: 'Puntos por victoria',
    ptsDraw: 'Puntos por empate',
    ptsLoss: 'Puntos por derrota',
    bonusCs: 'Bono portería a cero',
    bonusGThresh: 'Bono ofensivo: goles mín.',
    bonusGVal: 'Bono ofensivo: puntos extra',
    tiebreakersTitle: 'Orden de desempate',
    tiebreakersHint: 'El primer criterio tiene máxima prioridad.',
    tiebreakers: {
      pts: 'Puntos',
      gd: 'Diferencia de goles (DG)',
      gf: 'Goles a favor (GF)',
      wins: 'Número de victorias',
      h2h: 'Enfrentamiento directo',
      ga_asc: 'Menos goles en contra',
    },
    zonesTitle: 'Zonas de clasificación / descenso',
    zonesDesc: 'Crea zonas personalizadas con color y nombre para la tabla.',
    newZonePlaceholder: 'Ej: Copa Auraleth, Play-off, Descenso...',
    addZone: 'Añadir',
    autoZonesTitle: 'Conteo automático (sin asignación manual)',
    promoteCount: 'Plazas de clasificación',
    playoffCount: 'Plazas de play-off',
    relegateCount: 'Plazas de descenso',
    matchRulesTitle: 'Reglas generales de partido',
    matchMinutes: 'Duración (min)',
    neutralFinal: 'Final en campo neutro',
    customRulesNote: 'Notas / reglamento personalizado',
    customRulesPlaceholder: 'Ej: Cambios ilimitados, gol de oro, penaltis tras los 90 min...',
    applyStructureLabel: 'Reconstruir grupos/eliminatorias de {y} con este formato (reemplaza partidos de esa temporada)',
    save: 'Guardar formato',
    cancel: 'Cancelar',
    delete: 'Eliminar competición',
    confirmDelete: 'Confirmar eliminación',
  },
};

const ALL_TIEBREAKERS: TiebreakerKey[] = ['pts', 'gd', 'gf', 'wins', 'h2h', 'ga_asc'];
const PRESETS: FormatPreset[] = [
  'league',
  'groups_knockout',
  'knockout_only',
  'league_knockout',
  'swiss_knockout',
  'custom',
];

export function CompetitionFormatEditor({
  competition,
  isNew,
  canDelete,
  lang,
  currentYear,
  allTeams = [],
  initialGroups,
  initialTab,
  onSave,
  onDelete,
  onClose,
}: CompetitionFormatEditorProps) {
  const C = COPY[lang];
  const L = TRANSLATIONS[lang];

  const [tab, setTab] = useState<EditorTab>(initialTab ?? 'structure');
  const [comp, setComp] = useState<Competition>(() => ({
    ...competition,
    colors: [...competition.colors],
    years: [...competition.years],
    qualifications: competition.qualifications
      ? competition.qualifications.map((q) => ({ ...q }))
      : [],
  }));
  const [yearsText, setYearsText] = useState(competition.years.join(', '));
  const [cfg, setCfg] = useState<CompetitionFormatConfig>(() =>
    getEffectiveFormatConfig(competition)
  );
  const [newZoneLabel, setNewZoneLabel] = useState('');
  const [newZoneColor, setNewZoneColor] = useState('#19C3E6');
  const [newVenueName, setNewVenueName] = useState('');
  const [newVenueCity, setNewVenueCity] = useState('');
  const [newVenueCap, setNewVenueCap] = useState('');
  const [newVenueSurface, setNewVenueSurface] = useState('');
  const [applyToCurrentYear, setApplyToCurrentYear] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);

  const [groupPoolScope, setGroupPoolScope] = useState<'all' | 'clubs' | 'nations'>(() => {
    if (competition.pool === 'nations' || competition.cat === 'nations') return 'nations';
    if (competition.pool === 'clubs' || competition.cat === 'leagues') return 'clubs';
    return 'all';
  });
  const [groupSearch, setGroupSearch] = useState('');
  const [groupsTouched, setGroupsTouched] = useState(false);
  const [customGroups, setCustomGroups] = useState<string[][]>(() => {
    const initCfg = getEffectiveFormatConfig(competition);
    const gCount = Math.max(2, Math.min(8, initCfg.groupCount || 4));
    const base = Array.from({ length: gCount }, (_, gi) =>
      initialGroups?.[gi] ? initialGroups[gi].slice() : []
    );
    // Preserve any teams beyond gCount if initialGroups had more groups (e.g. migrating 3x4 -> 4x3)
    if (initialGroups && initialGroups.length > gCount) {
      const extras = initialGroups.slice(gCount).flat();
      extras.forEach((id, i) => base[i % gCount].push(id));
    }
    return base;
  });

  const resizeGroups = (prev: string[][], nextCount: number): string[][] => {
    const gCount = Math.max(2, Math.min(8, nextCount));
    const next = Array.from({ length: gCount }, (_, gi) => (prev[gi] ? prev[gi].slice() : []));
    if (prev.length > gCount) {
      prev
        .slice(gCount)
        .flat()
        .forEach((id, i) => {
          next[i % gCount].push(id);
        });
    }
    return next;
  };

  const updateCustomGroups = (next: string[][]) => {
    setCustomGroups(next);
    setGroupsTouched(true);
    if (!isNew && currentYear) {
      setApplyToCurrentYear(true);
    }
  };

  const handleAddTeamToGroup = (groupIdx: number, teamId: string) => {
    if (!teamId) return;
    const next = customGroups.map((g, gi) => {
      const cleaned = g.filter((id) => id !== teamId);
      if (gi === groupIdx) return [...cleaned, teamId];
      return cleaned;
    });
    updateCustomGroups(next);
  };

  const handleRemoveTeamFromGroup = (groupIdx: number, teamId: string) => {
    const next = customGroups.map((g, gi) =>
      gi === groupIdx ? g.filter((id) => id !== teamId) : g
    );
    updateCustomGroups(next);
  };

  const handleMoveTeamGroup = (fromIdx: number, toIdx: number, teamId: string) => {
    if (fromIdx === toIdx) return;
    const next = customGroups.map((g, gi) => {
      const cleaned = g.filter((id) => id !== teamId);
      if (gi === toIdx) return [...cleaned, teamId];
      return cleaned;
    });
    updateCustomGroups(next);
  };

  const handleAutoFillGroups = () => {
    const gCount = Math.max(2, Math.min(8, cfg.groupCount || 4));
    const perG = Math.max(2, cfg.teamsPerGroup || 4);
    const next = resizeGroups(customGroups, gCount);
    const used = new Set(next.flat());
    const candidates = allTeams.filter((t) => {
      if (used.has(t.id)) return false;
      if (groupPoolScope === 'clubs') return t.lg !== 'nations';
      if (groupPoolScope === 'nations') return t.lg === 'nations';
      return true;
    });
    let ci = 0;
    for (let g = 0; g < gCount; g++) {
      while (next[g].length < perG && ci < candidates.length) {
        next[g].push(candidates[ci++].id);
      }
    }
    updateCustomGroups(next);
  };

  const handleShuffleGroups = () => {
    const gCount = Math.max(2, Math.min(8, cfg.groupCount || 4));
    const pool = customGroups.flat();
    if (pool.length < 2) return;
    const arr = pool.slice();
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    const next = Array.from({ length: gCount }, () => [] as string[]);
    arr.forEach((id, idx) => next[idx % gCount].push(id));
    updateCustomGroups(next);
  };

  const handleClearGroups = () => {
    const gCount = Math.max(2, Math.min(8, cfg.groupCount || 4));
    updateCustomGroups(Array.from({ length: gCount }, () => [] as string[]));
  };

  const structKeyOf = (c: CompetitionFormatConfig) =>
    JSON.stringify({
      g: c.hasGroupOrLeaguePhase,
      gc: c.groupCount,
      tpg: c.teamsPerGroup,
      rl: c.roundLegs,
      k: c.hasKnockoutPhase,
      ks: c.koStages.map((s) => `${s.key}:${s.legs}`),
    });

  const [initialStructKey] = useState(() => structKeyOf(getEffectiveFormatConfig(competition)));

  const patchCfg = (patch: Partial<CompetitionFormatConfig>) => {
    const next = { ...cfg, ...patch };
    setCfg(next);
    if (patch.groupCount !== undefined && patch.groupCount > 1) {
      setCustomGroups((prev) => resizeGroups(prev, patch.groupCount!));
    }
    if (!isNew && currentYear && structKeyOf(next) !== initialStructKey) {
      setApplyToCurrentYear(true);
    }
  };

  const handleSelectPreset = (preset: FormatPreset) => {
    const next = createPresetFormatConfig(preset, cfg);
    setCfg(next);
    if (next.groupCount > 1) {
      setCustomGroups((prev) => resizeGroups(prev, next.groupCount));
    }
    if (!isNew && currentYear) {
      setApplyToCurrentYear(true);
    }
  };

  const handleMoveKo = (idx: number, dir: -1 | 1) => {
    const next = cfg.koStages.slice();
    const target = idx + dir;
    if (target < 0 || target >= next.length) return;
    [next[idx], next[target]] = [next[target], next[idx]];
    patchCfg({ koStages: next, preset: 'custom' });
  };

  const handleUpdateKo = (idx: number, patch: Partial<KnockoutStageConfig>) => {
    const next = cfg.koStages.map((s, i) => (i === idx ? { ...s, ...patch } : s));
    patchCfg({ koStages: next });
  };

  const handleRemoveKo = (idx: number) => {
    patchCfg({ koStages: cfg.koStages.filter((_, i) => i !== idx) });
  };

  const handleAddKo = (key: KoKey) => {
    patchCfg({
      hasKnockoutPhase: true,
      koStages: [...cfg.koStages, defaultKoStageConfig(key, key === 'f' || key === 'tp' ? 1 : 1)],
    });
  };

  const handleMoveTiebreaker = (idx: number, dir: -1 | 1) => {
    const next = cfg.tiebreakers.slice();
    const target = idx + dir;
    if (target < 0 || target >= next.length) return;
    [next[idx], next[target]] = [next[target], next[idx]];
    patchCfg({ tiebreakers: next });
  };

  const handleToggleTiebreaker = (key: TiebreakerKey) => {
    const exists = cfg.tiebreakers.includes(key);
    if (exists && cfg.tiebreakers.length <= 1) return;
    const next = exists
      ? cfg.tiebreakers.filter((k) => k !== key)
      : [...cfg.tiebreakers, key];
    patchCfg({ tiebreakers: next });
  };

  const handleAddZone = () => {
    const label = newZoneLabel.trim();
    if (!label) return;
    const zone: QualificationZone = {
      id: `q-${Date.now().toString(36)}`,
      label,
      color: newZoneColor,
    };
    setComp((prev) => ({
      ...prev,
      qualifications: [...(prev.qualifications ?? []), zone],
    }));
    setNewZoneLabel('');
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!comp.name.trim()) return;
    const parsedYears = yearsText
      .split(',')
      .map((s) => parseInt(s.trim(), 10))
      .filter((n) => !Number.isNaN(n) && n > 1900 && n < 2200);
    const years =
      parsedYears.length > 0 ? Array.from(new Set(parsedYears)).sort((a, b) => a - b) : [2026];

    const derivedFmt =
      (cfg.hasGroupOrLeaguePhase && cfg.groupCount > 1) ||
      (cfg.hasKnockoutPhase && !cfg.hasGroupOrLeaguePhase)
        ? 'cup'
        : 'league';

    const cleanCfg: CompetitionFormatConfig = {
      ...cfg,
      hasThirdPlaceMatch: cfg.koStages.some((k) => k.key === 'tp'),
    };

    const syncedN =
      cleanCfg.hasGroupOrLeaguePhase && cleanCfg.groupCount > 1
        ? cleanCfg.groupCount * Math.max(2, cleanCfg.teamsPerGroup || 4)
        : cleanCfg.hasGroupOrLeaguePhase
          ? Math.max(2, cleanCfg.teamsPerGroup || comp.n || 10)
          : comp.n;

    const updated: Competition = {
      ...comp,
      name: comp.name.trim(),
      abbr: (comp.abbr.trim() || comp.name.slice(0, 3)).toUpperCase().slice(0, 4),
      years,
      fmt: derivedFmt,
      double: cleanCfg.roundLegs >= 2,
      groups: cleanCfg.hasGroupOrLeaguePhase && cleanCfg.groupCount > 1 ? cleanCfg.groupCount : undefined,
      n: syncedN,
      formatConfig: cleanCfg,
      stadiums: comp.stadiums && comp.stadiums.length > 0 ? comp.stadiums : undefined,
      isCustom: true,
    };

    const shouldPassGroups =
      cleanCfg.hasGroupOrLeaguePhase &&
      cleanCfg.groupCount > 1 &&
      groupsTouched &&
      customGroups.flat().length >= 2;
    const normalizedGroups = shouldPassGroups
      ? resizeGroups(customGroups, cleanCfg.groupCount)
      : undefined;

    onSave(
      updated,
      applyToCurrentYear || groupsTouched ? currentYear : undefined,
      normalizedGroups
    );
  };

  const handleAddStadium = () => {
    const name = newVenueName.trim();
    if (!name) return;
    const cap = parseInt(newVenueCap, 10);
    const venue: Stadium = {
      id: `st-${Date.now().toString(36)}`,
      name,
      city: newVenueCity.trim() || undefined,
      capacity: !Number.isNaN(cap) && cap > 0 ? cap : undefined,
      surface: newVenueSurface.trim() || undefined,
    };
    setComp((prev) => ({
      ...prev,
      stadiums: [...(prev.stadiums ?? []), venue],
    }));
    setNewVenueName('');
    setNewVenueCity('');
    setNewVenueCap('');
    setNewVenueSurface('');
  };

  const hasMultiGroupTab = cfg.hasGroupOrLeaguePhase && cfg.groupCount > 1 && allTeams.length > 0;
  const groupsTabLabel = lang === 'en' ? 'Groups' : 'Grupos';
  const stadiumsTabLabel = lang === 'en' ? 'Venues' : lang === 'es' ? 'Estadios' : 'Estádios';

  const tabs: { key: EditorTab; label: string; icon: React.ReactNode }[] = [
    { key: 'identity', label: C.tabs.identity, icon: <Palette className="h-3.5 w-3.5" /> },
    { key: 'structure', label: C.tabs.structure, icon: <Layers className="h-3.5 w-3.5" /> },
    ...(hasMultiGroupTab
      ? [{ key: 'groups' as EditorTab, label: groupsTabLabel, icon: <Users className="h-3.5 w-3.5" /> }]
      : []),
    { key: 'scoring', label: C.tabs.scoring, icon: <ListOrdered className="h-3.5 w-3.5" /> },
    { key: 'zones', label: C.tabs.zones, icon: <Shield className="h-3.5 w-3.5" /> },
    { key: 'stadiums', label: stadiumsTabLabel, icon: <MapPin className="h-3.5 w-3.5" /> },
  ];

  const activeTab: EditorTab =
    tab === 'groups' && !hasMultiGroupTab ? 'structure' : tab;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 sm:p-5 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <form
        onSubmit={handleSave}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-[var(--line)] bg-[var(--surface)] shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[var(--line)] px-5 py-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <CompLogo comp={comp} size="sm" />
            <h2 className="truncate font-display text-xl font-extrabold text-[var(--ink)]">
              {isNew ? C.newTitle : C.editTitle}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--line)] text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Sub-tabs */}
        <div className="flex gap-1 overflow-x-auto border-b border-[var(--line)] px-4 sm:px-6 thin-scroll">
          {tabs.map((t) => {
            const active = activeTab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                className={`-mb-px inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap border-b-[3px] px-3 py-2.5 text-xs font-bold transition-colors cursor-pointer ${
                  active
                    ? 'border-[var(--orange)] text-[var(--ink)]'
                    : 'border-transparent text-[var(--muted)] hover:text-[var(--ink)]'
                }`}
              >
                {t.icon}
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5 thin-scroll">
          {tab === 'identity' && (
            <div className="space-y-4">
              <LogoUploader
                label={C.logo}
                value={comp.logoUrl}
                onChange={(logoUrl) => setComp({ ...comp, logoUrl })}
                lang={lang}
                fallbackContent={<CompLogo comp={{ ...comp, logoUrl: undefined }} size="sm" />}
              />

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)] sm:col-span-2">
                  <span>{C.name}</span>
                  <input
                    required
                    type="text"
                    value={comp.name}
                    onChange={(e) => setComp({ ...comp, name: e.target.value })}
                    className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--ink)]"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                  <span>{C.abbr}</span>
                  <input
                    type="text"
                    maxLength={4}
                    value={comp.abbr}
                    onChange={(e) => setComp({ ...comp, abbr: e.target.value.toUpperCase() })}
                    className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 font-mono-num text-sm uppercase text-[var(--ink)]"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                  <span>{C.cat}</span>
                  <select
                    value={comp.cat}
                    onChange={(e) => setComp({ ...comp, cat: e.target.value as CompCategory })}
                    className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--ink)]"
                  >
                    <option value="nations">{L.cat.nations}</option>
                    <option value="leagues">{L.cat.leagues}</option>
                    <option value="continental">{L.cat.continental}</option>
                  </select>
                </label>
              </div>

              <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                <span>{C.years}</span>
                <input
                  type="text"
                  value={yearsText}
                  onChange={(e) => setYearsText(e.target.value)}
                  placeholder="2023, 2024, 2025, 2026"
                  className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 font-mono-num text-sm text-[var(--ink)]"
                />
              </label>

              <div className="grid grid-cols-3 gap-3 max-w-md">
                <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                  <span>{C.color1}</span>
                  <input
                    type="color"
                    value={comp.colors[0] ?? '#FFC72C'}
                    onChange={(e) =>
                      setComp({
                        ...comp,
                        colors: [
                          e.target.value,
                          comp.colors[1] ?? '#FFFFFF',
                          ...(comp.colors[2] ? [comp.colors[2]] : []),
                        ],
                      })
                    }
                    className="h-10 w-full cursor-pointer rounded-xl border border-[var(--line)] bg-[var(--bg)] p-1"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                  <span>{C.color2}</span>
                  <input
                    type="color"
                    value={comp.colors[1] ?? '#FFFFFF'}
                    onChange={(e) =>
                      setComp({
                        ...comp,
                        colors: [
                          comp.colors[0] ?? '#FFC72C',
                          e.target.value,
                          ...(comp.colors[2] ? [comp.colors[2]] : []),
                        ],
                      })
                    }
                    className="h-10 w-full cursor-pointer rounded-xl border border-[var(--line)] bg-[var(--bg)] p-1"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                  <span>{C.color3}</span>
                  <input
                    type="color"
                    value={comp.colors[2] ?? comp.colors[0] ?? '#2B2113'}
                    onChange={(e) =>
                      setComp({
                        ...comp,
                        colors: [
                          comp.colors[0] ?? '#FFC72C',
                          comp.colors[1] ?? '#FFFFFF',
                          e.target.value,
                        ],
                      })
                    }
                    className="h-10 w-full cursor-pointer rounded-xl border border-[var(--line)] bg-[var(--bg)] p-1"
                  />
                </label>
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--ink)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(comp.seasonLabel)}
                  onChange={(e) => setComp({ ...comp, seasonLabel: e.target.checked })}
                  className="h-4 w-4 accent-[var(--orange)]"
                />
                <span>{C.seasonLabel}</span>
              </label>
            </div>
          )}

          {tab === 'structure' && (
            <div className="space-y-5">
              {/* Format Presets */}
              <div className="space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--ink)]">
                  <Sparkles className="h-3.5 w-3.5 text-[var(--orange)]" />
                  <span>{C.presetTitle}</span>
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {PRESETS.map((preset) => {
                    const active = cfg.preset === preset;
                    return (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => handleSelectPreset(preset)}
                        className={`rounded-xl border px-3 py-2.5 text-xs font-bold transition-colors cursor-pointer ${
                          active
                            ? 'border-[var(--orange)] bg-[var(--yellow)] text-[var(--on-accent)]'
                            : 'border-[var(--line)] bg-[var(--bg)] text-[var(--ink)] hover:border-[var(--orange)]'
                        }`}
                      >
                        {C.presets[preset]}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Group / League Stage */}
              <section className="space-y-3 rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-4">
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={cfg.hasGroupOrLeaguePhase}
                    onChange={(e) =>
                      patchCfg({ hasGroupOrLeaguePhase: e.target.checked, preset: 'custom' })
                    }
                    className="mt-0.5 h-4 w-4 accent-[var(--orange)]"
                  />
                  <div>
                    <div className="text-sm font-bold text-[var(--ink)]">{C.groupPhase}</div>
                    <div className="text-xs text-[var(--muted)]">{C.groupPhaseHint}</div>
                  </div>
                </label>

                {cfg.hasGroupOrLeaguePhase && (
                  <div className="grid grid-cols-2 gap-3 pt-1 sm:grid-cols-3">
                    <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                      <span>{C.groupCount}</span>
                      <input
                        type="number"
                        min={1}
                        max={8}
                        value={cfg.groupCount}
                        onChange={(e) =>
                          patchCfg({
                            groupCount: Math.max(1, Math.min(8, parseInt(e.target.value, 10) || 1)),
                          })
                        }
                        className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 font-mono-num text-sm text-[var(--ink)]"
                      />
                    </label>

                    <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                      <span>{C.teamsPerGroup}</span>
                      <input
                        type="number"
                        min={2}
                        max={32}
                        value={cfg.teamsPerGroup}
                        onChange={(e) =>
                          patchCfg({
                            teamsPerGroup: Math.max(
                              2,
                              Math.min(32, parseInt(e.target.value, 10) || 4)
                            ),
                          })
                        }
                        className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 font-mono-num text-sm text-[var(--ink)]"
                      />
                    </label>

                    {cfg.preset === 'swiss_knockout' ? (
                      <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                        <span>{C.swissMatches}</span>
                        <input
                          type="number"
                          min={1}
                          max={20}
                          value={cfg.swissMatchesPerTeam ?? 6}
                          onChange={(e) =>
                            patchCfg({
                              swissMatchesPerTeam: Math.max(
                                1,
                                Math.min(20, parseInt(e.target.value, 10) || 6)
                              ),
                            })
                          }
                          className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 font-mono-num text-sm text-[var(--ink)]"
                        />
                      </label>
                    ) : (
                      <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                        <span>{C.roundLegs}</span>
                        <select
                          value={cfg.roundLegs}
                          onChange={(e) =>
                            patchCfg({ roundLegs: Math.max(1, parseInt(e.target.value, 10) || 1) })
                          }
                          className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--ink)]"
                        >
                          <option value={1}>1</option>
                          <option value={2}>2</option>
                          <option value={3}>3</option>
                          <option value={4}>4</option>
                        </select>
                      </label>
                    )}

                    <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                      <span>{C.qualifyPerGroup}</span>
                      <input
                        type="number"
                        min={0}
                        max={16}
                        value={cfg.qualifyPerGroup}
                        onChange={(e) =>
                          patchCfg({
                            qualifyPerGroup: Math.max(0, parseInt(e.target.value, 10) || 0),
                          })
                        }
                        className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 font-mono-num text-sm text-[var(--ink)]"
                      />
                    </label>

                    <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                      <span>{C.bestThirds}</span>
                      <input
                        type="number"
                        min={0}
                        max={8}
                        value={cfg.bestThirdsCount ?? 0}
                        onChange={(e) =>
                          patchCfg({
                            bestThirdsCount: Math.max(0, parseInt(e.target.value, 10) || 0),
                          })
                        }
                        className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 font-mono-num text-sm text-[var(--ink)]"
                      />
                    </label>
                  </div>
                )}

                {cfg.hasGroupOrLeaguePhase && cfg.groupCount > 1 && (
                  <p className="rounded-xl bg-[var(--tint)] px-3 py-2 text-xs font-bold text-[var(--ink)] tabular-nums">
                    {lang === 'en'
                      ? `Total: ${cfg.groupCount} groups × ${cfg.teamsPerGroup} teams = ${cfg.groupCount * cfg.teamsPerGroup} teams`
                      : lang === 'es'
                        ? `Total: ${cfg.groupCount} grupos × ${cfg.teamsPerGroup} equipos = ${cfg.groupCount * cfg.teamsPerGroup} equipos`
                        : `Total: ${cfg.groupCount} grupos × ${cfg.teamsPerGroup} equipas = ${cfg.groupCount * cfg.teamsPerGroup} equipas`}
                  </p>
                )}
              </section>

              {/* Knockout Stage Builder */}
              <section className="space-y-3 rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-4">
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={cfg.hasKnockoutPhase}
                    onChange={(e) =>
                      patchCfg({ hasKnockoutPhase: e.target.checked, preset: 'custom' })
                    }
                    className="mt-0.5 h-4 w-4 accent-[var(--orange)]"
                  />
                  <div>
                    <div className="text-sm font-bold text-[var(--ink)]">{C.koPhase}</div>
                    <div className="text-xs text-[var(--muted)]">{C.koPhaseHint}</div>
                  </div>
                </label>

                {cfg.hasKnockoutPhase && (
                  <div className="space-y-2.5 pt-1">
                    {cfg.koStages.map((ks, idx) => (
                      <div
                        key={`${ks.key}-${idx}`}
                        className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--surface)] p-2.5"
                      >
                        <div className="flex flex-col gap-0.5">
                          <button
                            type="button"
                            onClick={() => handleMoveKo(idx, -1)}
                            disabled={idx === 0}
                            className="rounded p-0.5 text-[var(--muted)] hover:text-[var(--ink)] disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleMoveKo(idx, 1)}
                            disabled={idx === cfg.koStages.length - 1}
                            className="rounded p-0.5 text-[var(--muted)] hover:text-[var(--ink)] disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <select
                          value={ks.key}
                          onChange={(e) =>
                            handleUpdateKo(idx, { key: e.target.value as KoKey })
                          }
                          className="rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2 py-1.5 text-xs font-bold text-[var(--ink)]"
                        >
                          {KO_STAGE_ORDER.map((k) => (
                            <option key={k} value={k}>
                              {L.st[k]}
                            </option>
                          ))}
                        </select>

                        <input
                          type="text"
                          value={ks.label ?? ''}
                          onChange={(e) =>
                            handleUpdateKo(idx, { label: e.target.value || undefined })
                          }
                          placeholder={C.stageLabelPlaceholder}
                          className="min-w-[140px] flex-1 rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2.5 py-1.5 text-xs text-[var(--ink)]"
                        />

                        <select
                          value={ks.legs}
                          onChange={(e) =>
                            handleUpdateKo(idx, { legs: Number(e.target.value) === 2 ? 2 : 1 })
                          }
                          className="rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2 py-1.5 text-xs font-semibold text-[var(--ink)]"
                        >
                          <option value={1}>{C.singleLeg}</option>
                          <option value={2}>{C.twoLegs}</option>
                        </select>

                        <label className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--muted)] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={ks.extraTime}
                            onChange={(e) =>
                              handleUpdateKo(idx, { extraTime: e.target.checked })
                            }
                            className="h-3.5 w-3.5 accent-[var(--orange)]"
                          />
                          <span>{C.extraTime}</span>
                        </label>

                        <label className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--muted)] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={ks.penalties}
                            onChange={(e) =>
                              handleUpdateKo(idx, { penalties: e.target.checked })
                            }
                            className="h-3.5 w-3.5 accent-[var(--orange)]"
                          />
                          <span>{C.penalties}</span>
                        </label>

                        {ks.legs === 2 && (
                          <label className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--muted)] cursor-pointer">
                            <input
                              type="checkbox"
                              checked={Boolean(ks.awayGoalsRule)}
                              onChange={(e) =>
                                handleUpdateKo(idx, { awayGoalsRule: e.target.checked })
                              }
                              className="h-3.5 w-3.5 accent-[var(--orange)]"
                            />
                            <span>{C.awayGoals}</span>
                          </label>
                        )}

                        <button
                          type="button"
                          onClick={() => handleRemoveKo(idx)}
                          aria-label="Remove stage"
                          className="rounded-lg p-1 text-[var(--muted)] hover:bg-[var(--tint2)] hover:text-[var(--orange-ink)] cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}

                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {KO_STAGE_ORDER.map((k) => (
                        <button
                          key={k}
                          type="button"
                          onClick={() => handleAddKo(k)}
                          className="inline-flex items-center gap-1 rounded-lg border border-dashed border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5 text-[11px] font-bold text-[var(--ink)] hover:border-[var(--orange)] cursor-pointer"
                        >
                          <Plus className="h-3 w-3" />
                          <span>{L.sSt[k]} · {L.st[k]}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </section>
            </div>
          )}

          {tab === 'scoring' && (
            <div className="space-y-5">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                  <span>{C.ptsWin}</span>
                  <input
                    type="number"
                    min={-10}
                    max={20}
                    value={cfg.pointsWin}
                    onChange={(e) =>
                      patchCfg({ pointsWin: parseInt(e.target.value, 10) || 0 })
                    }
                    className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 font-mono-num text-sm font-bold text-[var(--ink)]"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                  <span>{C.ptsDraw}</span>
                  <input
                    type="number"
                    min={-10}
                    max={20}
                    value={cfg.pointsDraw}
                    onChange={(e) =>
                      patchCfg({ pointsDraw: parseInt(e.target.value, 10) || 0 })
                    }
                    className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 font-mono-num text-sm font-bold text-[var(--ink)]"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                  <span>{C.ptsLoss}</span>
                  <input
                    type="number"
                    min={-10}
                    max={20}
                    value={cfg.pointsLoss}
                    onChange={(e) =>
                      patchCfg({ pointsLoss: parseInt(e.target.value, 10) || 0 })
                    }
                    className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 font-mono-num text-sm font-bold text-[var(--ink)]"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                  <span>{C.bonusCs}</span>
                  <input
                    type="number"
                    min={0}
                    max={5}
                    value={cfg.bonusCleanSheet ?? 0}
                    onChange={(e) =>
                      patchCfg({ bonusCleanSheet: Math.max(0, parseInt(e.target.value, 10) || 0) })
                    }
                    className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 font-mono-num text-sm text-[var(--ink)]"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                  <span>{C.bonusGThresh}</span>
                  <input
                    type="number"
                    min={0}
                    max={15}
                    value={cfg.bonusGoalsThreshold ?? 0}
                    onChange={(e) =>
                      patchCfg({
                        bonusGoalsThreshold: Math.max(0, parseInt(e.target.value, 10) || 0),
                      })
                    }
                    className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 font-mono-num text-sm text-[var(--ink)]"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                  <span>{C.bonusGVal}</span>
                  <input
                    type="number"
                    min={0}
                    max={5}
                    value={cfg.bonusGoalsValue ?? 0}
                    onChange={(e) =>
                      patchCfg({
                        bonusGoalsValue: Math.max(0, parseInt(e.target.value, 10) || 0),
                      })
                    }
                    className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 font-mono-num text-sm text-[var(--ink)]"
                  />
                </label>
              </div>

              {/* Tiebreakers */}
              <section className="space-y-3 rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-4">
                <div>
                  <h3 className="text-sm font-bold text-[var(--ink)]">{C.tiebreakersTitle}</h3>
                  <p className="text-xs text-[var(--muted)]">{C.tiebreakersHint}</p>
                </div>

                <div className="space-y-1.5">
                  {cfg.tiebreakers.map((tk, idx) => (
                    <div
                      key={tk}
                      className="flex items-center justify-between gap-2 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-[var(--tint)] font-mono-num text-[11px] font-bold text-[var(--ink)]">
                          {idx + 1}
                        </span>
                        <span className="text-xs font-bold text-[var(--ink)]">
                          {C.tiebreakers[tk]}
                        </span>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleMoveTiebreaker(idx, -1)}
                          disabled={idx === 0}
                          className="rounded p-1 text-[var(--muted)] hover:text-[var(--ink)] disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMoveTiebreaker(idx, 1)}
                          disabled={idx === cfg.tiebreakers.length - 1}
                          className="rounded p-1 text-[var(--muted)] hover:text-[var(--ink)] disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleTiebreaker(tk)}
                          disabled={cfg.tiebreakers.length <= 1}
                          className="rounded p-1 text-[var(--muted)] hover:text-[var(--orange-ink)] disabled:opacity-30 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {ALL_TIEBREAKERS.some((k) => !cfg.tiebreakers.includes(k)) && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {ALL_TIEBREAKERS.filter((k) => !cfg.tiebreakers.includes(k)).map((k) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => handleToggleTiebreaker(k)}
                        className="inline-flex items-center gap-1 rounded-lg border border-dashed border-[var(--line)] bg-[var(--surface)] px-2.5 py-1 text-[11px] font-bold text-[var(--muted)] hover:border-[var(--orange)] hover:text-[var(--ink)] cursor-pointer"
                      >
                        <Plus className="h-3 w-3" />
                        <span>{C.tiebreakers[k]}</span>
                      </button>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {tab === 'zones' && (
            <div className="space-y-5">
              {/* Custom Qualification Zones */}
              <section className="space-y-3 rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-4">
                <div>
                  <h3 className="text-sm font-bold text-[var(--ink)]">{C.zonesTitle}</h3>
                  <p className="text-xs text-[var(--muted)]">{C.zonesDesc}</p>
                </div>

                <div className="space-y-2">
                  {(comp.qualifications ?? []).map((q) => (
                    <div
                      key={q.id}
                      className="flex items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2"
                    >
                      <input
                        type="color"
                        value={q.color}
                        onChange={(e) =>
                          setComp((prev) => ({
                            ...prev,
                            qualifications: (prev.qualifications ?? []).map((z) =>
                              z.id === q.id ? { ...z, color: e.target.value } : z
                            ),
                          }))
                        }
                        className="h-8 w-10 cursor-pointer rounded-lg border border-[var(--line)] bg-transparent p-0.5"
                      />
                      <input
                        type="text"
                        value={q.label}
                        onChange={(e) =>
                          setComp((prev) => ({
                            ...prev,
                            qualifications: (prev.qualifications ?? []).map((z) =>
                              z.id === q.id ? { ...z, label: e.target.value } : z
                            ),
                          }))
                        }
                        className="flex-1 rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2.5 py-1.5 text-sm font-semibold text-[var(--ink)]"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setComp((prev) => ({
                            ...prev,
                            qualifications: (prev.qualifications ?? []).filter((z) => z.id !== q.id),
                          }))
                        }
                        className="rounded-lg p-1.5 text-[var(--muted)] hover:bg-[var(--tint2)] hover:text-[var(--orange-ink)] cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="color"
                    value={newZoneColor}
                    onChange={(e) => setNewZoneColor(e.target.value)}
                    className="h-9 w-11 cursor-pointer rounded-xl border border-[var(--line)] bg-[var(--surface)] p-0.5"
                  />
                  <input
                    type="text"
                    value={newZoneLabel}
                    onChange={(e) => setNewZoneLabel(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddZone();
                      }
                    }}
                    placeholder={C.newZonePlaceholder}
                    className="min-w-[180px] flex-1 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--ink)]"
                  />
                  <button
                    type="button"
                    onClick={handleAddZone}
                    className="inline-flex items-center gap-1 rounded-xl bg-[var(--yellow)] px-3.5 py-2 text-xs font-bold text-[var(--on-accent)] cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>{C.addZone}</span>
                  </button>
                </div>
              </section>

              {/* Auto Zone Counts */}
              <div className="space-y-2">
                <h3 className="text-xs font-bold text-[var(--muted)]">{C.autoZonesTitle}</h3>
                <div className="grid grid-cols-3 gap-3">
                  <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                    <span>{C.promoteCount}</span>
                    <input
                      type="number"
                      min={0}
                      max={16}
                      value={cfg.promoteCount ?? 0}
                      onChange={(e) =>
                        patchCfg({ promoteCount: Math.max(0, parseInt(e.target.value, 10) || 0) })
                      }
                      className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 font-mono-num text-sm text-[var(--ink)]"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                    <span>{C.playoffCount}</span>
                    <input
                      type="number"
                      min={0}
                      max={16}
                      value={cfg.playoffCount ?? 0}
                      onChange={(e) =>
                        patchCfg({ playoffCount: Math.max(0, parseInt(e.target.value, 10) || 0) })
                      }
                      className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 font-mono-num text-sm text-[var(--ink)]"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                    <span>{C.relegateCount}</span>
                    <input
                      type="number"
                      min={0}
                      max={16}
                      value={cfg.relegateCount ?? 0}
                      onChange={(e) =>
                        patchCfg({ relegateCount: Math.max(0, parseInt(e.target.value, 10) || 0) })
                      }
                      className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 font-mono-num text-sm text-[var(--ink)]"
                    />
                  </label>
                </div>
              </div>

              {/* Match rules */}
              <div className="space-y-3">
                <h3 className="text-xs font-bold text-[var(--muted)]">{C.matchRulesTitle}</h3>
                <div className="flex flex-wrap items-center gap-4">
                  <label className="flex items-center gap-2 text-xs font-semibold text-[var(--muted)]">
                    <span>{C.matchMinutes}</span>
                    <input
                      type="number"
                      min={10}
                      max={180}
                      value={cfg.defaultMatchMinutes ?? 90}
                      onChange={(e) =>
                        patchCfg({
                          defaultMatchMinutes: Math.max(10, parseInt(e.target.value, 10) || 90),
                        })
                      }
                      className="w-20 rounded-xl border border-[var(--line)] bg-[var(--bg)] px-2.5 py-1.5 font-mono-num text-sm text-[var(--ink)]"
                    />
                  </label>

                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--ink)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(cfg.neutralFinal)}
                      onChange={(e) => patchCfg({ neutralFinal: e.target.checked })}
                      className="h-4 w-4 accent-[var(--orange)]"
                    />
                    <span>{C.neutralFinal}</span>
                  </label>
                </div>

                <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                  <span>{C.customRulesNote}</span>
                  <textarea
                    rows={3}
                    value={cfg.customRulesNote ?? ''}
                    onChange={(e) => patchCfg({ customRulesNote: e.target.value || undefined })}
                    placeholder={C.customRulesPlaceholder}
                    className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--ink)]"
                  />
                </label>
              </div>
            </div>
          )}

          {tab === 'stadiums' && (
            <div className="space-y-4">
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-[var(--ink)]">
                  {lang === 'en'
                    ? 'Tournament host stadiums (default)'
                    : lang === 'es'
                      ? 'Estadios sede del torneo (por defecto)'
                      : 'Estádios-sede da competição (por defeito)'}
                </h3>
                <p className="text-xs text-[var(--muted)]">
                  {lang === 'en'
                    ? 'Used for matches when no edition-specific stadiums are set. You can also customize stadiums per edition (e.g. KWC 2026 vs KWC 2027).'
                    : lang === 'es'
                      ? 'Se usan en los partidos cuando no hay estadios propios de la edición. También puedes editar estadios por edición.'
                      : 'Usados nos jogos quando não existem estádios próprios da edição. Também podes personalizar estádios por edição (ex.: KWC 2026 vs KWC 2027).'}
                </p>
              </div>

              <div className="space-y-2">
                {(comp.stadiums ?? []).length === 0 ? (
                  <p className="rounded-xl border border-dashed border-[var(--line)] bg-[var(--bg)] px-4 py-5 text-center text-xs text-[var(--muted)]">
                    {lang === 'en'
                      ? 'No host stadiums added yet.'
                      : lang === 'es'
                        ? 'Aún no hay estadios añadidos.'
                        : 'Ainda não adicionaste estádios a esta competição.'}
                  </p>
                ) : (
                  (comp.stadiums ?? []).map((st) => (
                    <div
                      key={st.id}
                      className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--bg)] p-3"
                    >
                      <input
                        type="text"
                        value={st.name}
                        onChange={(e) =>
                          setComp((prev) => ({
                            ...prev,
                            stadiums: (prev.stadiums ?? []).map((v) =>
                              v.id === st.id ? { ...v, name: e.target.value } : v
                            ),
                          }))
                        }
                        placeholder="Nome do estádio"
                        className="min-w-[160px] flex-1 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5 text-sm font-semibold text-[var(--ink)]"
                      />
                      <input
                        type="text"
                        value={st.city ?? ''}
                        onChange={(e) =>
                          setComp((prev) => ({
                            ...prev,
                            stadiums: (prev.stadiums ?? []).map((v) =>
                              v.id === st.id ? { ...v, city: e.target.value || undefined } : v
                            ),
                          }))
                        }
                        placeholder="Cidade"
                        className="w-32 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5 text-xs text-[var(--ink)]"
                      />
                      <input
                        type="number"
                        min={0}
                        value={st.capacity ?? ''}
                        onChange={(e) => {
                          const n = parseInt(e.target.value, 10);
                          setComp((prev) => ({
                            ...prev,
                            stadiums: (prev.stadiums ?? []).map((v) =>
                              v.id === st.id
                                ? { ...v, capacity: !Number.isNaN(n) && n > 0 ? n : undefined }
                                : v
                            ),
                          }));
                        }}
                        placeholder="Lotação"
                        className="w-24 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5 font-mono-num text-xs text-[var(--ink)]"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setComp((prev) => ({
                            ...prev,
                            stadiums: (prev.stadiums ?? []).filter((v) => v.id !== st.id),
                          }))
                        }
                        className="rounded-lg p-1.5 text-[var(--muted)] hover:bg-[var(--tint2)] hover:text-[var(--orange-ink)] cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))
                )}
              </div>

              <div className="grid grid-cols-1 gap-2 rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-3.5 sm:grid-cols-[1.4fr_1fr_100px_1fr_auto]">
                <input
                  type="text"
                  value={newVenueName}
                  onChange={(e) => setNewVenueName(e.target.value)}
                  placeholder={lang === 'en' ? 'Stadium name' : lang === 'es' ? 'Nombre del estadio' : 'Nome do estádio'}
                  className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-xs text-[var(--ink)]"
                />
                <input
                  type="text"
                  value={newVenueCity}
                  onChange={(e) => setNewVenueCity(e.target.value)}
                  placeholder={lang === 'en' ? 'City' : lang === 'es' ? 'Ciudad' : 'Cidade'}
                  className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-xs text-[var(--ink)]"
                />
                <input
                  type="number"
                  min={0}
                  value={newVenueCap}
                  onChange={(e) => setNewVenueCap(e.target.value)}
                  placeholder={lang === 'en' ? 'Capacity' : lang === 'es' ? 'Aforo' : 'Lotação'}
                  className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 font-mono-num text-xs text-[var(--ink)]"
                />
                <input
                  type="text"
                  value={newVenueSurface}
                  onChange={(e) => setNewVenueSurface(e.target.value)}
                  placeholder={lang === 'en' ? 'Surface' : lang === 'es' ? 'Césped' : 'Relvado'}
                  className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-xs text-[var(--ink)]"
                />
                <button
                  type="button"
                  onClick={handleAddStadium}
                  className="inline-flex items-center justify-center gap-1 rounded-xl bg-[var(--yellow)] px-3.5 py-2 text-xs font-bold text-[var(--on-accent)] cursor-pointer whitespace-nowrap"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{C.addZone}</span>
                </button>
              </div>
            </div>
          )}

          {activeTab === 'groups' && hasMultiGroupTab && (() => {
            const gCount = Math.max(2, Math.min(8, cfg.groupCount || 4));
            const perG = Math.max(2, cfg.teamsPerGroup || 4);
            const displayGroups = resizeGroups(customGroups, gCount);
            const assignedIds = new Set(displayGroups.flat());
            const teamById = new Map<string, Team>();
            allTeams.forEach((t) => teamById.set(t.id, t));
            const q = groupSearch.trim().toLowerCase();
            const availableTeams = allTeams
              .filter((t) => {
                if (assignedIds.has(t.id)) return false;
                if (groupPoolScope === 'clubs' && t.lg === 'nations') return false;
                if (groupPoolScope === 'nations' && t.lg !== 'nations') return false;
                if (q && !t.name.toLowerCase().includes(q) && !t.short.toLowerCase().includes(q)) {
                  return false;
                }
                return true;
              })
              .sort((a, b) => a.name.localeCompare(b.name));

            return (
              <div className="space-y-4">
                <div className="space-y-1">
                  <h3 className="text-sm font-bold text-[var(--ink)]">
                    {lang === 'en'
                      ? 'Assign clubs & nations to each group'
                      : lang === 'es'
                        ? 'Asigna clubes y selecciones a cada grupo'
                        : 'Personalizar equipas em cada grupo'}
                  </h3>
                  <p className="text-xs text-[var(--muted)]">
                    {lang === 'en'
                      ? `Pick the exact teams for all ${gCount} groups (${perG} per group). Saving will rebuild the group stage fixtures for this edition.`
                      : lang === 'es'
                        ? `Elige los equipos exactos de los ${gCount} grupos (${perG} por grupo). Al guardar se reconstruirán los partidos de la fase de grupos.`
                        : `Escolhe exatamente os clubes ou seleções dos ${gCount} grupos (${perG} por grupo). Ao guardar, o calendário da fase de grupos é atualizado com estas equipas.`}
                  </p>
                </div>

                {/* Controls Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        ['all', lang === 'en' ? 'All' : lang === 'es' ? 'Todos' : 'Todas'],
                        ['clubs', lang === 'en' ? 'Clubs' : lang === 'es' ? 'Clubes' : 'Clubes'],
                        ['nations', lang === 'en' ? 'Nations' : lang === 'es' ? 'Selecciones' : 'Seleções'],
                      ] as const
                    ).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setGroupPoolScope(key)}
                        className={`rounded-lg border px-2.5 py-1 text-xs font-bold cursor-pointer ${
                          groupPoolScope === key
                            ? 'border-[var(--yellow)] bg-[var(--yellow)] text-[var(--on-accent)]'
                            : 'border-[var(--line)] bg-[var(--surface)] text-[var(--muted)] hover:text-[var(--ink)]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                    <input
                      type="search"
                      value={groupSearch}
                      onChange={(e) => setGroupSearch(e.target.value)}
                      placeholder={lang === 'en' ? 'Filter list...' : lang === 'es' ? 'Filtrar...' : 'Filtrar lista...'}
                      className="w-36 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1 text-xs text-[var(--ink)]"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleAutoFillGroups}
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-bold text-[var(--ink)] hover:border-[var(--orange)] cursor-pointer whitespace-nowrap"
                    >
                      <Plus className="h-3.5 w-3.5 text-[var(--orange)]" />
                      <span>{lang === 'en' ? 'Auto-fill' : lang === 'es' ? 'Autocompletar' : 'Preencher'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleShuffleGroups}
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-bold text-[var(--ink)] hover:border-[var(--orange)] cursor-pointer whitespace-nowrap"
                    >
                      <Shuffle className="h-3.5 w-3.5 text-[var(--orange)]" />
                      <span>{lang === 'en' ? 'Shuffle' : lang === 'es' ? 'Sortear' : 'Sortear'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleClearGroups}
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-bold text-[var(--muted)] hover:text-[var(--orange-ink)] cursor-pointer whitespace-nowrap"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>{lang === 'en' ? 'Clear' : lang === 'es' ? 'Vaciar' : 'Limpar'}</span>
                    </button>
                  </div>
                </div>

                {/* Group Cards */}
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  {displayGroups.map((memberIds, gi) => {
                    const letter = String.fromCharCode(65 + gi);
                    const isOver = memberIds.length > perG;
                    const isFull = memberIds.length === perG;
                    return (
                      <section
                        key={gi}
                        className="flex flex-col gap-2.5 rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-3.5"
                      >
                        <div className="flex items-center justify-between">
                          <h4 className="font-display text-sm font-extrabold text-[var(--ink)]">
                            {L.group} {letter}
                          </h4>
                          <span
                            className={`font-mono-num text-[11px] font-bold ${
                              isOver
                                ? 'text-[var(--orange-ink)]'
                                : isFull
                                  ? 'text-[var(--ok)]'
                                  : 'text-[var(--muted)]'
                            }`}
                          >
                            {memberIds.length}/{perG}
                          </span>
                        </div>

                        {memberIds.length === 0 ? (
                          <p className="rounded-xl border border-dashed border-[var(--line)] px-3 py-3 text-center text-xs text-[var(--muted)]">
                            {lang === 'en' ? 'Empty group' : lang === 'es' ? 'Grupo vacío' : 'Grupo vazio'}
                          </p>
                        ) : (
                          <ul className="space-y-1.5">
                            {memberIds.map((tid) => {
                              const tm = teamById.get(tid);
                              return (
                                <li
                                  key={tid}
                                  className="flex items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5"
                                >
                                  <TeamBadge team={tm} size="sm" />
                                  <span className="min-w-0 flex-1 truncate text-xs font-semibold text-[var(--ink)]">
                                    {tm?.name ?? tid}
                                  </span>
                                  <select
                                    value={gi}
                                    onChange={(e) =>
                                      handleMoveTeamGroup(gi, Number(e.target.value), tid)
                                    }
                                    aria-label={L.group}
                                    className="rounded-md border border-[var(--line)] bg-[var(--bg)] px-1.5 py-0.5 text-[11px] font-bold text-[var(--muted)] cursor-pointer"
                                  >
                                    {displayGroups.map((_, targetIdx) => (
                                      <option key={targetIdx} value={targetIdx}>
                                        {String.fromCharCode(65 + targetIdx)}
                                      </option>
                                    ))}
                                  </select>
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveTeamFromGroup(gi, tid)}
                                    aria-label="Remove team"
                                    className="rounded p-0.5 text-[var(--muted)] hover:bg-[var(--tint2)] hover:text-[var(--orange-ink)] cursor-pointer"
                                  >
                                    <X className="h-3.5 w-3.5" />
                                  </button>
                                </li>
                              );
                            })}
                          </ul>
                        )}

                        <select
                          value=""
                          onChange={(e) => {
                            if (e.target.value) handleAddTeamToGroup(gi, e.target.value);
                          }}
                          className="mt-auto rounded-xl border border-dashed border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-semibold text-[var(--ink)] cursor-pointer hover:border-[var(--orange)]"
                        >
                          <option value="">
                            {lang === 'en'
                              ? `+ Add team to Group ${letter}...`
                              : lang === 'es'
                                ? `+ Añadir equipo al Grupo ${letter}...`
                                : `+ Adicionar equipa ao Grupo ${letter}...`}
                          </option>
                          {availableTeams.map((tm) => (
                            <option key={tm.id} value={tm.id}>
                              {tm.name} ({tm.short})
                            </option>
                          ))}
                        </select>
                      </section>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--muted)]">
                  <span>
                    {lang === 'en'
                      ? `${assignedIds.size} assigned · ${availableTeams.length} available`
                      : lang === 'es'
                        ? `${assignedIds.size} asignados · ${availableTeams.length} disponibles`
                        : `${assignedIds.size} atribuídas · ${availableTeams.length} disponíveis`}
                  </span>
                  {assignedIds.size !== gCount * perG && (
                    <span className="font-semibold text-[var(--orange-ink)]">
                      {lang === 'en'
                        ? `Target: ${gCount * perG} teams (${gCount} × ${perG})`
                        : lang === 'es'
                          ? `Objetivo: ${gCount * perG} equipos (${gCount} × ${perG})`
                          : `Total esperado: ${gCount * perG} equipas (${gCount} × ${perG})`}
                    </span>
                  )}
                </div>
              </div>
            );
          })()}

          {/* Optional apply structure toggle when editing existing competition */}
          {!isNew && currentYear && (
            <label className="flex items-start gap-2.5 rounded-xl border border-[var(--orange)]/40 bg-[var(--tint2)] px-3.5 py-2.5 text-xs font-semibold text-[var(--orange-ink)] cursor-pointer">
              <input
                type="checkbox"
                checked={applyToCurrentYear}
                onChange={(e) => setApplyToCurrentYear(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[var(--orange)]"
              />
              <span>{C.applyStructureLabel.replace('{y}', String(currentYear))}</span>
            </label>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--line)] px-5 py-4 sm:px-6">
          <div>
            {!isNew && canDelete && onDelete && (
              <button
                type="button"
                onClick={() => {
                  if (!confirmDel) {
                    setConfirmDel(true);
                    window.setTimeout(() => setConfirmDel(false), 3500);
                    return;
                  }
                  onDelete(comp.id);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--line)] px-3 py-2 text-xs font-bold text-[var(--orange-ink)] hover:bg-[var(--tint2)] cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{confirmDel ? C.confirmDelete : C.delete}</span>
              </button>
            )}
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[var(--line)] px-4 py-2 text-sm font-semibold text-[var(--muted)] cursor-pointer"
            >
              {C.cancel}
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[var(--yellow)] px-5 py-2 text-sm font-bold text-[var(--on-accent)] hover:brightness-95 cursor-pointer"
            >
              {C.save}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
