import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarPlus,
  Check,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Sliders,
  Trash2,
  Upload,
} from 'lucide-react';
import { useAuth } from '../lib/AuthContext';
import { saveTeamPhilosophyToCloud } from '../lib/coachSync';
import {
  getGitHubSyncStatus,
  syncUniverseToGitHub,
  type GitHubSyncResult,
  type GitHubSyncStatus,
} from '../lib/githubSync';
import {
  buildAllNews,
  editionLabel,
  formatFullDate,
  stageChipLabel,
} from '../data/engine';
import { getEffectiveFormatConfig, scaffoldEditionFromFormat } from '../data/formatUtils';
import { resolveEdition, snapshotEditionToStored } from '../data/seedData';
import {
  clearUniverseStorage,
  downloadUniverseJson,
  validateImportedUniverse,
} from '../data/storage';
import { fill, TRANSLATIONS } from '../i18n/translations';
import type {
  Competition,
  CustomNewsItem,
  Lang,
  Match,
  Team,
  UniverseData,
} from '../types/sports';
import { ClubPhilosophyEditor } from '../components/ClubPhilosophyEditor';
import { CoachAdminPanel } from '../components/CoachAdminPanel';
import { CompInlineTag, CompLogo, TeamBadge } from '../components/Badges';
import { CompetitionFormatEditor } from '../components/CompetitionFormatEditor';
import { LogoUploader } from '../components/LogoUploader';
import { MatchCard } from '../components/MatchCard';
import { MatchEditorModal } from '../components/MatchEditorModal';
import { TableEditorPanel } from '../components/TableEditorPanel';

export type ManagerSubTab = 'matches' | 'tables' | 'teams' | 'coaches' | 'news' | 'github';

const EXTRA_LABELS = {
  pt: {
    tablesTab: 'Tabelas',
    compLogo: 'Logo da competição',
    teamLogo: 'Logo do clube / seleção',
    teamLeague: 'Liga / grupo de origem',
    nationsGroup: 'Seleções Nacionais',
    searchTeams: 'Procurar clube ou seleção...',
    allLeaguesFilter: 'Todas as equipas',
    editNews: 'Editar notícia',
    saveChanges: 'Guardar alterações',
    newsCover: 'Imagem de capa (opcional)',
    newsDate: 'Data de publicação',
    autoNewsSection: 'Notícias geradas automaticamente',
    disableAutoNews: 'Mostrar apenas notícias criadas por mim',
    hide: 'Ocultar',
    show: 'Mostrar',
    convertToCustom: 'Editar cópia',
    deleteComp: 'Apagar competição',
    brandingTitle: 'Identidade do site',
    brandingName: 'Nome do portal',
    brandingLogo: 'Logo do cabeçalho',
    brandingDesc: 'Personaliza o nome e o ícone que aparecem na barra superior e no separador do navegador.',
    saveBranding: 'Guardar identidade',
    customLabel: 'Própria',
    autoLabel: 'Automática',
  },
  en: {
    tablesTab: 'Tables',
    compLogo: 'Competition logo',
    teamLogo: 'Club / nation logo',
    teamLeague: 'League / origin group',
    nationsGroup: 'National Teams',
    searchTeams: 'Search club or nation...',
    allLeaguesFilter: 'All teams',
    editNews: 'Edit article',
    saveChanges: 'Save changes',
    newsCover: 'Cover image (optional)',
    newsDate: 'Publication date',
    autoNewsSection: 'Auto-generated news',
    disableAutoNews: 'Show only my custom news articles',
    hide: 'Hide',
    show: 'Show',
    convertToCustom: 'Edit copy',
    deleteComp: 'Delete competition',
    brandingTitle: 'Site branding',
    brandingName: 'Portal name',
    brandingLogo: 'Header logo',
    brandingDesc: 'Customize the name and emblem shown in the top bar and browser tab.',
    saveBranding: 'Save branding',
    customLabel: 'Custom',
    autoLabel: 'Auto',
  },
  es: {
    tablesTab: 'Tablas',
    compLogo: 'Logo de la competición',
    teamLogo: 'Logo del club / selección',
    teamLeague: 'Liga / grupo de origen',
    nationsGroup: 'Selecciones Nacionales',
    searchTeams: 'Buscar club o selección...',
    allLeaguesFilter: 'Todos los equipos',
    editNews: 'Editar noticia',
    saveChanges: 'Guardar cambios',
    newsCover: 'Imagen de portada (opcional)',
    newsDate: 'Fecha de publicación',
    autoNewsSection: 'Noticias generadas automáticamente',
    disableAutoNews: 'Mostrar solo mis noticias personalizadas',
    hide: 'Ocultar',
    show: 'Mostrar',
    convertToCustom: 'Editar copia',
    deleteComp: 'Eliminar competición',
    brandingTitle: 'Identidad del sitio',
    brandingName: 'Nombre del portal',
    brandingLogo: 'Logo de la cabecera',
    brandingDesc: 'Personaliza el nombre y el emblema de la barra superior y la pestaña del navegador.',
    saveBranding: 'Guardar identidad',
    customLabel: 'Propia',
    autoLabel: 'Automática',
  },
};

interface DataManagerViewProps {
  universe: UniverseData;
  lang: Lang;
  initialSubTab?: ManagerSubTab;
  initialCompId?: string;
  initialYear?: number;
  initialMatchId?: string | null;
  onUpdateUniverse: (next: UniverseData) => void;
  onClearInitialMatch?: () => void;
  onOpenTacticsStudio?: (teamId: string) => void;
  onDirectoryChanged?: () => void;
}

export function DataManagerView({
  universe,
  lang,
  initialSubTab = 'matches',
  initialCompId,
  initialYear,
  initialMatchId = null,
  onUpdateUniverse,
  onClearInitialMatch,
  onOpenTacticsStudio,
  onDirectoryChanged,
}: DataManagerViewProps) {
  const { user } = useAuth();
  const L = TRANSLATIONS[lang];
  const M = L.manager;
  const X = EXTRA_LABELS[lang];

  const [subTab, setSubTab] = useState<ManagerSubTab>(initialSubTab);
  const [compId, setCompId] = useState<string>(
    initialCompId && universe.competitions.some((c) => c.id === initialCompId)
      ? initialCompId
      : universe.competitions.find((c) => c.cat === 'leagues')?.id ??
          universe.competitions[0]?.id ??
          ''
  );

  const selectedComp = useMemo(
    () => universe.competitions.find((c) => c.id === compId) ?? universe.competitions[0],
    [universe.competitions, compId]
  );

  const yearsDesc = useMemo(
    () => (selectedComp ? selectedComp.years.slice().sort((a, b) => b - a) : []),
    [selectedComp]
  );

  const [year, setYear] = useState<number>(
    initialYear && yearsDesc.includes(initialYear) ? initialYear : yearsDesc[0] ?? 2026
  );
  const safeYear = yearsDesc.includes(year) ? year : yearsDesc[0] ?? 2026;

  const ed = useMemo(
    () => (selectedComp ? resolveEdition(universe, selectedComp, safeYear) : null),
    [universe, selectedComp, safeYear]
  );

  const [stageFilter, setStageFilter] = useState<string>('all');
  const [editingMatch, setEditingMatch] = useState<{ match: Match; isNew: boolean } | null>(() => {
    if (initialMatchId && ed) {
      const found = ed.matches.find((m) => m.id === initialMatchId);
      if (found) return { match: found, isNew: false };
    }
    return null;
  });

  const [confirmResetEd, setConfirmResetEd] = useState(false);
  const [confirmResetAll, setConfirmResetAll] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [importFeedback, setImportFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [ghStatus, setGhStatus] = useState<GitHubSyncStatus | null>(null);
  const [ghBusy, setGhBusy] = useState(false);
  const [ghResult, setGhResult] = useState<GitHubSyncResult | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (subTab !== 'github' || !user) return;
    let active = true;
    getGitHubSyncStatus(user).then((st) => {
      if (active) setGhStatus(st);
    });
    return () => {
      active = false;
    };
  }, [subTab, user]);

  const handleTestGitHubSync = async () => {
    if (!user) return;
    setGhBusy(true);
    setGhResult(null);
    try {
      const res = await syncUniverseToGitHub(
        user,
        universe,
        `Teste manual VDB2 Sports (${new Date().toISOString()})`
      );
      setGhResult(res);
      setGhStatus((prev) =>
        prev ? { ...prev, configured: res.configured } : prev
      );
      if (res.ok) notify('Guardado no GitHub!');
    } finally {
      setGhBusy(false);
    }
  };

  const notify = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 2600);
  };

  // --- Match CRUD ---
  const saveMatch = (updated: Match, isNew: boolean) => {
    if (!ed || !selectedComp) return;
    const key = `${selectedComp.id}-${safeYear}`;
    const stored = universe.editions[key]
      ? {
          ...universe.editions[key],
          matches: universe.editions[key].matches.slice(),
          updatedAt: new Date().toISOString(),
        }
      : snapshotEditionToStored(ed);

    if (isNew) {
      stored.matches.push(updated);
    } else {
      const idx = stored.matches.findIndex((m) => m.id === updated.id);
      if (idx >= 0) stored.matches[idx] = updated;
      else stored.matches.push(updated);
    }

    onUpdateUniverse({
      ...universe,
      updatedAt: new Date().toISOString(),
      editions: { ...universe.editions, [key]: stored },
    });
    setEditingMatch(null);
    onClearInitialMatch?.();
    notify(M.savedToast);
  };

  const deleteMatch = (matchId: string) => {
    if (!ed || !selectedComp) return;
    const key = `${selectedComp.id}-${safeYear}`;
    const stored = universe.editions[key]
      ? { ...universe.editions[key] }
      : snapshotEditionToStored(ed);
    stored.matches = stored.matches.filter((m) => m.id !== matchId);
    stored.updatedAt = new Date().toISOString();

    onUpdateUniverse({
      ...universe,
      updatedAt: new Date().toISOString(),
      editions: { ...universe.editions, [key]: stored },
    });
    setEditingMatch(null);
    onClearInitialMatch?.();
    notify(M.savedToast);
  };

  const handleOpenNewMatch = () => {
    if (!ed) return;
    const defaultStage = stageFilter !== 'all' ? stageFilter : ed.stages[0]?.id ?? 'r1';
    const stObj = ed.stages.find((s) => s.id === defaultStage);
    const newMatch: Match = {
      id: `${ed.comp.id}-${ed.year}-custom-${Date.now().toString(36)}`,
      stage: defaultStage,
      round: stObj?.n ?? 1,
      group: stObj?.kind === 'md' ? 'A' : null,
      home: ed.teams[0]?.id ?? null,
      away: ed.teams[1]?.id ?? null,
      date: new Date(Date.UTC(safeYear, 11, 20, 15, 0)).toISOString(),
      played: true,
      hg: 0,
      ag: 0,
      pens: null,
      goals: [],
    };
    setEditingMatch({ match: newMatch, isNew: true });
  };

  const handleGenerateSchedule = () => {
    if (!selectedComp || !ed) return;
    const compTeams = ed.teams.length >= 2
      ? ed.teams
      : selectedComp.pool === 'clubs'
        ? universe.teams.filter((t) => t.lg !== 'nations').slice(0, selectedComp.n ?? 8)
        : universe.teams.filter((t) => t.lg === selectedComp.id);
    if (compTeams.length < 2) return;

    const { stages, groups, koKeys, matches, teamIds } = scaffoldEditionFromFormat(
      selectedComp,
      safeYear,
      compTeams,
      ed.stadiums
    );
    const key = `${selectedComp.id}-${safeYear}`;
    const existing = universe.editions[key];
    onUpdateUniverse({
      ...universe,
      updatedAt: new Date().toISOString(),
      editions: {
        ...universe.editions,
        [key]: {
          compId: selectedComp.id,
          year: safeYear,
          teamIds,
          matches,
          stages,
          groups,
          koKeys,
          champion: existing?.champion ?? null,
          championOverride: existing?.championOverride,
          finished: existing?.finished,
          teamQualifications: existing?.teamQualifications,
          stadiums: existing?.stadiums,
          isCustom: true,
          updatedAt: new Date().toISOString(),
        },
      },
    });
    setStageFilter('all');
    notify(M.savedToast);
  };

  const handleResetEdition = () => {
    if (!selectedComp) return;
    if (!confirmResetEd) {
      setConfirmResetEd(true);
      window.setTimeout(() => setConfirmResetEd(false), 3500);
      return;
    }
    const key = `${selectedComp.id}-${safeYear}`;
    const nextEditions = { ...universe.editions };
    delete nextEditions[key];
    onUpdateUniverse({
      ...universe,
      updatedAt: new Date().toISOString(),
      editions: nextEditions,
    });
    setConfirmResetEd(false);
    notify(M.savedToast);
  };

  // --- Competition & Team Editor State ---
  const [editingComp, setEditingComp] = useState<Competition | null>(null);
  const [editingTeam, setEditingTeam] = useState<Team | null>(null);
  const [teamSquadText, setTeamSquadText] = useState('');
  const [teamSearch, setTeamSearch] = useState('');
  const [teamListScope, setTeamListScope] = useState<string>('selected'); // 'selected' | 'all' | 'nations'

  const openEditComp = (comp: Competition) => {
    setEditingComp({ ...comp, colors: [...comp.colors], years: [...comp.years] });
  };

  const openNewComp = () => {
    const newId = `liga-${Date.now().toString(36).slice(-4)}`;
    setEditingComp({
      id: newId,
      abbr: 'NOV',
      name: '',
      cat: 'leagues',
      fmt: 'league',
      colors: ['#FF7A1A', '#FFFFFF'],
      years: [2026],
      seasonLabel: true,
      double: true,
      pool: 'self',
      isCustom: true,
    });
  };

  const handleSaveCompModal = (
    updated: Competition,
    applyStructureYear?: number,
    customGroups?: string[][]
  ) => {
    const exists = universe.competitions.some((c) => c.id === updated.id);
    const competitions = exists
      ? universe.competitions.map((c) => (c.id === updated.id ? updated : c))
      : [...universe.competitions, updated];

    let nextEditions = universe.editions;
    if (applyStructureYear && ed && ed.comp.id === updated.id) {
      const key = `${updated.id}-${applyStructureYear}`;
      const existing = universe.editions[key] ?? snapshotEditionToStored(ed);
      const uCfg = getEffectiveFormatConfig(updated);
      let teamPool = ed.teams.slice();
      if (customGroups && customGroups.flat().length >= 2) {
        const byId = new Map(universe.teams.map((t) => [t.id, t]));
        const seen = new Set<string>();
        teamPool = [];
        customGroups.flat().forEach((id) => {
          const tm = byId.get(id);
          if (tm && !seen.has(id)) {
            seen.add(id);
            teamPool.push(tm);
          }
        });
      } else if (uCfg.hasGroupOrLeaguePhase && uCfg.groupCount > 1) {
        const desired = uCfg.groupCount * Math.max(2, uCfg.teamsPerGroup || 4);
        if (teamPool.length > desired) {
          teamPool = teamPool.slice(0, desired);
        } else if (teamPool.length < desired) {
          const seen = new Set(teamPool.map((t) => t.id));
          const candidates = universe.teams.filter((t) => {
            if (seen.has(t.id)) return false;
            if (updated.pool === 'clubs') return t.lg !== 'nations';
            if (updated.pool === 'nations') return t.lg === 'nations';
            return true;
          });
          teamPool = [...teamPool, ...candidates.slice(0, desired - teamPool.length)];
        }
      }
      const scaffold = scaffoldEditionFromFormat(
        updated,
        applyStructureYear,
        teamPool,
        existing.stadiums ?? updated.stadiums,
        customGroups
      );
      nextEditions = {
        ...nextEditions,
        [key]: {
          ...existing,
          teamIds: scaffold.teamIds,
          stages: scaffold.stages,
          groups: scaffold.groups,
          koKeys: scaffold.koKeys,
          matches: scaffold.matches,
          updatedAt: new Date().toISOString(),
        },
      };
    }

    onUpdateUniverse({
      ...universe,
      updatedAt: new Date().toISOString(),
      competitions,
      editions: nextEditions,
    });
    setCompId(updated.id);
    setEditingComp(null);
    notify(M.savedToast);
  };

  const handleDeleteComp = (id: string) => {
    if (universe.competitions.length <= 1) return;
    const competitions = universe.competitions.filter((c) => c.id !== id);
    const nextEditions = { ...universe.editions };
    Object.keys(nextEditions).forEach((k) => {
      if (k.startsWith(`${id}-`)) delete nextEditions[k];
    });
    onUpdateUniverse({
      ...universe,
      updatedAt: new Date().toISOString(),
      competitions,
      editions: nextEditions,
    });
    setCompId(competitions[0].id);
    setEditingComp(null);
    notify(M.savedToast);
  };

  const openEditTeam = (team: Team) => {
    setEditingTeam({ ...team, squad: [...team.squad] });
    setTeamSquadText(team.squad.join('\n'));
  };

  const openNewTeam = () => {
    if (!selectedComp) return;
    const ownerLg = selectedComp.cat === 'nations' ? 'nations' : selectedComp.id;
    setEditingTeam({
      id: `${ownerLg}:t-${Date.now().toString(36).slice(-4)}`,
      name: '',
      short: '',
      c1: selectedComp.colors[0] ?? '#FFC72C',
      c2: selectedComp.colors[1] ?? '#FFFFFF',
      lg: ownerLg,
      squad: [],
    });
    setTeamSquadText('');
  };

  const handleSaveTeam = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTeam || !editingTeam.name.trim()) return;
    const squad = teamSquadText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    const updated: Team = {
      ...editingTeam,
      name: editingTeam.name.trim(),
      short: (editingTeam.short.trim() || editingTeam.name.slice(0, 3)).toUpperCase().slice(0, 3),
      squad,
    };

    const exists = universe.teams.some((t) => t.id === updated.id);
    const teams = exists
      ? universe.teams.map((t) => (t.id === updated.id ? updated : t))
      : [...universe.teams, updated];

    let editions = universe.editions;
    if (!exists && selectedComp && selectedComp.fmt === 'league' && updated.lg === selectedComp.id) {
      const key = `${selectedComp.id}-${safeYear}`;
      if (editions[key] && !editions[key].teamIds.includes(updated.id)) {
        editions = {
          ...editions,
          [key]: {
            ...editions[key],
            teamIds: [...editions[key].teamIds, updated.id],
            updatedAt: new Date().toISOString(),
          },
        };
      }
    }

    if (updated.philosophy && user) {
      saveTeamPhilosophyToCloud({
        teamId: updated.id,
        philosophy: updated.philosophy,
        updatedByUid: user.uid,
      }).catch(() => {
        // Non-blocking cloud philosophy sync
      });
    }

    onUpdateUniverse({
      ...universe,
      updatedAt: new Date().toISOString(),
      teams,
      editions,
    });
    setEditingTeam(null);
    notify(M.savedToast);
  };

  const handleDeleteTeam = (teamId: string) => {
    const teams = universe.teams.filter((t) => t.id !== teamId);
    onUpdateUniverse({
      ...universe,
      updatedAt: new Date().toISOString(),
      teams,
    });
    setEditingTeam(null);
    notify(M.savedToast);
  };

  // --- News CRUD + Auto-News Curation ---
  const [editingNewsId, setEditingNewsId] = useState<string | null>(null);
  const [newsCompId, setNewsCompId] = useState<string>(
    selectedComp?.id ?? universe.competitions[0]?.id ?? ''
  );
  const [newsTitle, setNewsTitle] = useState('');
  const [newsBody, setNewsBody] = useState('');
  const [newsDate, setNewsDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [newsImageUrl, setNewsImageUrl] = useState<string | undefined>(undefined);

  const resetNewsForm = () => {
    setEditingNewsId(null);
    setNewsTitle('');
    setNewsBody('');
    setNewsDate(new Date().toISOString().slice(0, 10));
    setNewsImageUrl(undefined);
  };

  const handleStartEditNews = (item: CustomNewsItem) => {
    setEditingNewsId(item.id);
    setNewsCompId(item.compId);
    setNewsTitle(item.title);
    setNewsBody(item.body);
    setNewsDate(item.date.slice(0, 10));
    setNewsImageUrl(item.imageUrl);
  };

  const handleSaveNews = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newsTitle.trim() || !newsBody.trim()) return;
    const isoDate = new Date(`${newsDate || new Date().toISOString().slice(0, 10)}T12:00:00.000Z`).toISOString();

    if (editingNewsId) {
      const updated = universe.customNews.map((n) =>
        n.id === editingNewsId
          ? {
              ...n,
              compId: newsCompId || universe.competitions[0]?.id || '',
              title: newsTitle.trim(),
              body: newsBody.trim(),
              date: isoDate,
              imageUrl: newsImageUrl,
            }
          : n
      );
      onUpdateUniverse({
        ...universe,
        updatedAt: new Date().toISOString(),
        customNews: updated,
      });
    } else {
      const item: CustomNewsItem = {
        id: Date.now().toString(36),
        compId: newsCompId || universe.competitions[0]?.id || '',
        date: isoDate,
        title: newsTitle.trim(),
        body: newsBody.trim(),
        imageUrl: newsImageUrl,
      };
      onUpdateUniverse({
        ...universe,
        updatedAt: new Date().toISOString(),
        customNews: [item, ...universe.customNews],
      });
    }
    resetNewsForm();
    notify(M.savedToast);
  };

  const handleDeleteNews = (id: string) => {
    onUpdateUniverse({
      ...universe,
      updatedAt: new Date().toISOString(),
      customNews: universe.customNews.filter((n) => n.id !== id),
    });
    if (editingNewsId === id) resetNewsForm();
    notify(M.savedToast);
  };

  const hiddenNewsSet = useMemo(
    () => new Set(universe.hiddenAutoNewsIds ?? []),
    [universe.hiddenAutoNewsIds]
  );

  const autoNewsPreview = useMemo(
    () => buildAllNews(universe, lang, true).filter((n) => !n.isCustom).slice(0, 18),
    [universe, lang]
  );

  const toggleHideAutoNews = (id: string) => {
    const next = new Set(universe.hiddenAutoNewsIds ?? []);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onUpdateUniverse({
      ...universe,
      updatedAt: new Date().toISOString(),
      hiddenAutoNewsIds: Array.from(next),
    });
  };

  const convertAutoToCustom = (item: ReturnType<typeof buildAllNews>[number]) => {
    const newItem: CustomNewsItem = {
      id: Date.now().toString(36),
      compId: item.comp.id,
      date: item.date.toISOString(),
      title: item.title,
      body: item.body,
    };
    const nextHidden = Array.from(new Set([...(universe.hiddenAutoNewsIds ?? []), item.id]));
    onUpdateUniverse({
      ...universe,
      updatedAt: new Date().toISOString(),
      customNews: [newItem, ...universe.customNews],
      hiddenAutoNewsIds: nextHidden,
    });
    handleStartEditNews(newItem);
    notify(M.savedToast);
  };

  // --- Site Branding ---
  const [brandName, setBrandName] = useState(universe.branding?.siteName ?? 'Mundo Desportivo');
  const [brandLogo, setBrandLogo] = useState<string | undefined>(universe.branding?.siteLogoUrl);

  const handleSaveBranding = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateUniverse({
      ...universe,
      updatedAt: new Date().toISOString(),
      branding: {
        siteName: brandName.trim() || 'Mundo Desportivo',
        siteLogoUrl: brandLogo,
      },
    });
    notify(M.savedToast);
  };

  // --- Export / Import ---
  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(universe, null, 2));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleImportFile = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const parsed = validateImportedUniverse(text);
      if (!parsed) {
        setImportFeedback({ ok: false, msg: M.importError });
        return;
      }
      onUpdateUniverse(parsed);
      setBrandName(parsed.branding?.siteName ?? 'Mundo Desportivo');
      setBrandLogo(parsed.branding?.siteLogoUrl);
      setImportFeedback({ ok: true, msg: M.importSuccess });
      notify(M.importSuccess);
    };
    reader.readAsText(file);
  };

  const handleResetAll = () => {
    if (!confirmResetAll) {
      setConfirmResetAll(true);
      window.setTimeout(() => setConfirmResetAll(false), 3500);
      return;
    }
    const fresh = clearUniverseStorage();
    onUpdateUniverse(fresh);
    setBrandName('Mundo Desportivo');
    setBrandLogo(undefined);
    setConfirmResetAll(false);
    setImportFeedback(null);
    notify(M.savedToast);
  };

  const totalPossibleEditions = universe.competitions.reduce((sum, c) => sum + c.years.length, 0);
  const customEditionsCount = Object.keys(universe.editions).length;
  const customMatchesCount = Object.values(universe.editions).reduce(
    (sum, e) => sum + e.matches.length,
    0
  );

  const visibleMatches = useMemo(() => {
    if (!ed) return [];
    const list =
      stageFilter === 'all' ? ed.matches : ed.matches.filter((m) => m.stage === stageFilter);
    return list.slice().sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  }, [ed, stageFilter]);

  const ownerTeams = useMemo(() => {
    const q = teamSearch.trim().toLowerCase();
    let base: Team[];
    if (teamListScope === 'all') {
      base = universe.teams;
    } else if (teamListScope === 'nations') {
      base = universe.teams.filter((t) => t.lg === 'nations');
    } else if (!selectedComp) {
      base = [];
    } else if (selectedComp.cat === 'nations') {
      base = universe.teams.filter((t) => t.lg === 'nations');
    } else if (selectedComp.pool === 'clubs') {
      base = universe.teams.filter((t) => t.lg !== 'nations');
    } else {
      base = universe.teams.filter((t) => t.lg === selectedComp.id);
    }

    if (!q) return base;
    return base.filter(
      (t) => t.name.toLowerCase().includes(q) || t.short.toLowerCase().includes(q)
    );
  }, [selectedComp, universe.teams, teamListScope, teamSearch]);

  const leagueOptions = useMemo(
    () => [
      { id: 'nations', name: X.nationsGroup },
      ...universe.competitions
        .filter((c) => c.cat === 'leagues')
        .map((c) => ({ id: c.id, name: c.name })),
    ],
    [universe.competitions, X.nationsGroup]
  );

  const subTabsList: { key: ManagerSubTab; label: string }[] = [
    { key: 'matches', label: M.subTabs.matches },
    { key: 'tables', label: X.tablesTab },
    { key: 'teams', label: M.subTabs.teams },
    { key: 'coaches', label: lang === 'en' ? 'Coaches' : lang === 'es' ? 'Entrenadores' : 'Treinadores' },
    { key: 'news', label: M.subTabs.news },
    { key: 'github', label: M.subTabs.github },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <h1 className="font-display text-3xl font-extrabold tracking-tight text-[var(--ink)]">
            {M.title}
          </h1>
          <p className="mt-1.5 text-sm text-[var(--muted)]">{M.subtitle}</p>
        </div>

        <button
          type="button"
          onClick={() => downloadUniverseJson(universe)}
          className="inline-flex items-center gap-2 rounded-xl bg-[var(--yellow)] px-4 py-2.5 text-sm font-bold text-[var(--on-accent)] hover:brightness-95 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Download className="h-4 w-4" />
          <span>{M.downloadJson}</span>
        </button>
      </div>

      {/* Inline Toast */}
      {toast && (
        <div
          role="status"
          className="inline-flex items-center gap-2 rounded-xl bg-[var(--ok-bg)] px-4 py-2 text-sm font-semibold text-[var(--ok)]"
        >
          <Check className="h-4 w-4" />
          <span>{toast}</span>
        </div>
      )}

      {/* Sub-navigation Tabs */}
      <div
        role="tablist"
        className="flex gap-1 overflow-x-auto border-b border-[var(--line)] thin-scroll"
      >
        {subTabsList.map(({ key, label }) => {
          const active = subTab === key;
          return (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSubTab(key)}
              className={`-mb-px shrink-0 whitespace-nowrap border-b-[3px] px-4 py-2.5 text-sm font-bold transition-colors cursor-pointer ${
                active
                  ? 'border-[var(--orange)] text-[var(--ink)]'
                  : 'border-transparent text-[var(--muted)] hover:text-[var(--ink)]'
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>

      {/* SUBTAB: MATCHES */}
      {subTab === 'matches' && selectedComp && ed && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-4 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4">
            <div className="flex flex-wrap items-end gap-3">
              <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                <span>{M.selectComp}</span>
                <select
                  value={compId}
                  onChange={(e) => {
                    setCompId(e.target.value);
                    setStageFilter('all');
                  }}
                  className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-sm font-semibold text-[var(--ink)]"
                >
                  {universe.competitions.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                <span>{M.selectYear}</span>
                <select
                  value={safeYear}
                  onChange={(e) => {
                    setYear(Number(e.target.value));
                    setStageFilter('all');
                  }}
                  className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-sm font-semibold text-[var(--ink)]"
                >
                  {yearsDesc.map((y) => (
                    <option key={y} value={y}>
                      {editionLabel(selectedComp, y)}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleGenerateSchedule}
                title={M.generateHint}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-xs font-bold text-[var(--ink)] hover:border-[var(--orange)] cursor-pointer whitespace-nowrap"
              >
                <CalendarPlus className="h-3.5 w-3.5" />
                <span>{M.generateSchedule}</span>
              </button>

              {ed.isCustom && (
                <button
                  type="button"
                  onClick={handleResetEdition}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-xs font-bold text-[var(--orange-ink)] hover:bg-[var(--tint2)] cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>{confirmResetEd ? M.resetEditionConfirm : M.resetEdition}</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleOpenNewMatch}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--yellow)] px-3.5 py-2 text-xs font-bold text-[var(--on-accent)] hover:brightness-95 cursor-pointer whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{M.addMatch}</span>
              </button>
            </div>
          </div>

          <p className="text-xs font-medium text-[var(--muted)]">
            {ed.isCustom ? M.usingCustom : M.cloneToCustom}
          </p>

          <div className="flex gap-1.5 overflow-x-auto pb-1 thin-scroll">
            <button
              type="button"
              aria-pressed={stageFilter === 'all'}
              onClick={() => setStageFilter('all')}
              className={`shrink-0 rounded-lg border px-3 py-1.5 text-xs font-bold cursor-pointer ${
                stageFilter === 'all'
                  ? 'border-[var(--yellow)] bg-[var(--yellow)] text-[var(--on-accent)]'
                  : 'border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--orange)]'
              }`}
            >
              {lang === 'en' ? 'All' : 'Todos'} · {ed.matches.length}
            </button>
            {ed.stages.map((st) => (
              <button
                key={st.id}
                type="button"
                aria-pressed={stageFilter === st.id}
                onClick={() => setStageFilter(st.id)}
                className={`shrink-0 whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-bold cursor-pointer ${
                  stageFilter === st.id
                    ? 'border-[var(--yellow)] bg-[var(--yellow)] text-[var(--on-accent)]'
                    : 'border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--orange)]'
                }`}
              >
                {stageChipLabel(st, lang)}
              </button>
            ))}
          </div>

          <div className="grid gap-3">
            {visibleMatches.map((m) => (
              <MatchCard
                key={m.id}
                match={m}
                ed={ed}
                lang={lang}
                onEdit={(mt) => setEditingMatch({ match: mt, isNew: false })}
              />
            ))}
          </div>
        </div>
      )}

      {/* SUBTAB: TABLES */}
      {subTab === 'tables' && selectedComp && ed && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4">
            <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
              <span>{M.selectComp}</span>
              <select
                value={compId}
                onChange={(e) => setCompId(e.target.value)}
                className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-sm font-semibold text-[var(--ink)]"
              >
                {universe.competitions.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
              <span>{M.selectYear}</span>
              <select
                value={safeYear}
                onChange={(e) => setYear(Number(e.target.value))}
                className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-sm font-semibold text-[var(--ink)]"
              >
                {yearsDesc.map((y) => (
                  <option key={y} value={y}>
                    {editionLabel(selectedComp, y)}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <TableEditorPanel
            universe={universe}
            ed={ed}
            lang={lang}
            onUpdateUniverse={onUpdateUniverse}
            onNotify={notify}
          />
        </div>
      )}

      {/* SUBTAB: TEAMS & LEAGUES */}
      {subTab === 'teams' && selectedComp && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4">
            <div className="flex flex-wrap items-end gap-3">
              <div className="flex items-center gap-3">
                <CompLogo comp={selectedComp} size="sm" />
                <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                  <span>{M.selectComp}</span>
                  <select
                    value={compId}
                    onChange={(e) => {
                      setCompId(e.target.value);
                      setTeamListScope('selected');
                    }}
                    className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-sm font-semibold text-[var(--ink)]"
                  >
                    {universe.competitions.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => openEditComp(selectedComp)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3.5 py-2 text-xs font-bold text-[var(--ink)] hover:border-[var(--orange)] cursor-pointer whitespace-nowrap"
              >
                <Pencil className="h-3.5 w-3.5" />
                <span>{M.editComp}</span>
              </button>
              <button
                type="button"
                onClick={openNewComp}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3.5 py-2 text-xs font-bold text-[var(--ink)] hover:border-[var(--orange)] cursor-pointer whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{M.newComp}</span>
              </button>
              <button
                type="button"
                onClick={openNewTeam}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--yellow)] px-3.5 py-2 text-xs font-bold text-[var(--on-accent)] hover:brightness-95 cursor-pointer whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{M.newTeam}</span>
              </button>
            </div>
          </div>

          {/* Competition Format Editor Modal */}
          {editingComp && (
            <CompetitionFormatEditor
              competition={editingComp}
              isNew={!universe.competitions.some((c) => c.id === editingComp.id)}
              canDelete={universe.competitions.length > 1}
              lang={lang}
              currentYear={safeYear}
              allTeams={universe.teams}
              initialGroups={ed?.comp.id === editingComp.id ? ed.groups : null}
              onSave={handleSaveCompModal}
              onDelete={handleDeleteComp}
              onClose={() => setEditingComp(null)}
            />
          )}

          {/* Team Editor Form (with Logo Uploader & League Reassignment!) */}
          {editingTeam && (
            <form
              onSubmit={handleSaveTeam}
              className="space-y-4 rounded-2xl border border-[var(--orange)] bg-[var(--surface)] p-5"
            >
              <h2 className="font-display text-lg font-extrabold text-[var(--ink)]">
                {universe.teams.some((t) => t.id === editingTeam.id) ? editingTeam.name : M.newTeam}
              </h2>

              <LogoUploader
                label={X.teamLogo}
                value={editingTeam.logoUrl}
                onChange={(logoUrl) => setEditingTeam({ ...editingTeam, logoUrl })}
                lang={lang}
                fallbackContent={
                  <TeamBadge team={{ ...editingTeam, logoUrl: undefined }} size="md" />
                }
              />

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)] sm:col-span-2">
                  <span>{M.teamName}</span>
                  <input
                    required
                    type="text"
                    value={editingTeam.name}
                    onChange={(e) => setEditingTeam({ ...editingTeam, name: e.target.value })}
                    className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--ink)]"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                  <span>{M.teamShort}</span>
                  <input
                    type="text"
                    maxLength={3}
                    value={editingTeam.short}
                    onChange={(e) =>
                      setEditingTeam({ ...editingTeam, short: e.target.value.toUpperCase() })
                    }
                    className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 font-mono-num text-sm uppercase text-[var(--ink)]"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                  <span>{X.teamLeague}</span>
                  <select
                    value={editingTeam.lg ?? 'nations'}
                    onChange={(e) => setEditingTeam({ ...editingTeam, lg: e.target.value })}
                    className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--ink)]"
                  >
                    {leagueOptions.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)] sm:col-span-1">
                  <span>{lang === 'en' ? 'Home stadium' : lang === 'es' ? 'Estadio' : 'Estádio'}</span>
                  <input
                    type="text"
                    value={editingTeam.stadium ?? ''}
                    onChange={(e) =>
                      setEditingTeam({ ...editingTeam, stadium: e.target.value || undefined })
                    }
                    className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--ink)]"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                  <span>{lang === 'en' ? 'City' : lang === 'es' ? 'Ciudad' : 'Cidade'}</span>
                  <input
                    type="text"
                    value={editingTeam.city ?? ''}
                    onChange={(e) =>
                      setEditingTeam({ ...editingTeam, city: e.target.value || undefined })
                    }
                    className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--ink)]"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                  <span>{lang === 'en' ? 'Capacity' : lang === 'es' ? 'Aforo' : 'Lotação'}</span>
                  <input
                    type="number"
                    min={0}
                    value={editingTeam.stadiumCapacity ?? ''}
                    onChange={(e) => {
                      const n = parseInt(e.target.value, 10);
                      setEditingTeam({
                        ...editingTeam,
                        stadiumCapacity: !Number.isNaN(n) && n > 0 ? n : undefined,
                      });
                    }}
                    className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 font-mono-num text-sm text-[var(--ink)]"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3 max-w-xs">
                <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                  <span>{M.color1}</span>
                  <input
                    type="color"
                    value={editingTeam.c1}
                    onChange={(e) => setEditingTeam({ ...editingTeam, c1: e.target.value })}
                    className="h-10 w-full cursor-pointer rounded-xl border border-[var(--line)] bg-[var(--bg)] p-1"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                  <span>{M.color2}</span>
                  <input
                    type="color"
                    value={editingTeam.c2}
                    onChange={(e) => setEditingTeam({ ...editingTeam, c2: e.target.value })}
                    className="h-10 w-full cursor-pointer rounded-xl border border-[var(--line)] bg-[var(--bg)] p-1"
                  />
                </label>
              </div>

              <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                <span>{M.playersList}</span>
                <textarea
                  rows={4}
                  value={teamSquadText}
                  onChange={(e) => setTeamSquadText(e.target.value)}
                  className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--ink)]"
                />
              </label>

              <ClubPhilosophyEditor
                team={editingTeam}
                lang={lang}
                value={editingTeam.philosophy}
                onChange={(philosophy) => setEditingTeam({ ...editingTeam, philosophy })}
              />

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  {universe.teams.some((t) => t.id === editingTeam.id) && (
                    <button
                      type="button"
                      onClick={() => handleDeleteTeam(editingTeam.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--line)] px-3 py-2 text-xs font-bold text-[var(--orange-ink)] hover:bg-[var(--tint2)] cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>{M.delete}</span>
                    </button>
                  )}
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingTeam(null)}
                    className="rounded-xl border border-[var(--line)] px-4 py-2 text-sm font-semibold text-[var(--muted)] cursor-pointer"
                  >
                    {M.cancel}
                  </button>
                  <button
                    type="submit"
                    className="rounded-xl bg-[var(--yellow)] px-5 py-2 text-sm font-bold text-[var(--on-accent)] cursor-pointer"
                  >
                    {M.saveTeam}
                  </button>
                </div>
              </div>
            </form>
          )}

          {/* Filter & Search Toolbar for Teams */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 rounded-xl bg-[var(--surface-alt)] p-1">
              {[
                { key: 'selected', label: selectedComp.name },
                { key: 'all', label: X.allLeaguesFilter },
                { key: 'nations', label: X.nationsGroup },
              ].map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setTeamListScope(opt.key)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    teamListScope === opt.key
                      ? 'bg-[var(--surface)] text-[var(--ink)] shadow-xs'
                      : 'text-[var(--muted)] hover:text-[var(--ink)]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="relative min-w-[220px] flex-1 sm:flex-none">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted)]" />
              <input
                type="search"
                value={teamSearch}
                onChange={(e) => setTeamSearch(e.target.value)}
                placeholder={X.searchTeams}
                className="w-full rounded-xl border border-[var(--line)] bg-[var(--surface)] py-2 pl-9 pr-3 text-sm text-[var(--ink)]"
              />
            </div>
          </div>

          {/* Teams Grid */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {ownerTeams.map((tm) => (
              <div
                key={tm.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <TeamBadge team={tm} size="md" />
                  <div className="min-w-0">
                    <div className="truncate font-display text-base font-bold text-[var(--ink)]">
                      {tm.name}
                    </div>
                    <div className="text-xs text-[var(--muted)]">
                      {tm.short} · {tm.squad.length} {L.squad.toLowerCase()}
                    </div>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  {onOpenTacticsStudio && (
                    <button
                      type="button"
                      onClick={() => onOpenTacticsStudio(tm.id)}
                      title="Editar tática padrão e filosofia"
                      aria-label={`Tática e filosofia de ${tm.name}`}
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--line)] text-[var(--orange)] hover:border-[var(--orange)] hover:bg-[var(--tint2)] cursor-pointer"
                    >
                      <Sliders className="h-3.5 w-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openEditTeam(tm)}
                    aria-label={tm.name}
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--line)] text-[var(--muted)] hover:border-[var(--orange)] hover:text-[var(--ink)] cursor-pointer"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SUBTAB: NEWS */}
      {subTab === 'coaches' && (
        <CoachAdminPanel
          lang={lang}
          teams={universe.teams}
          onNotify={notify}
          onCoachAssigned={(teamId, coachName) => {
            onUpdateUniverse({
              ...universe,
              updatedAt: new Date().toISOString(),
              teams: universe.teams.map((t) =>
                t.id === teamId ? { ...t, coach: coachName } : t
              ),
            });
          }}
          onDirectoryChanged={onDirectoryChanged}
        />
      )}

      {subTab === 'news' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_1.15fr]">
            <form
              onSubmit={handleSaveNews}
              className="space-y-4 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 self-start"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-xl font-extrabold text-[var(--ink)]">
                  {editingNewsId ? X.editNews : M.addCustomNews}
                </h2>
                {editingNewsId && (
                  <button
                    type="button"
                    onClick={resetNewsForm}
                    className="text-xs font-semibold text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer"
                  >
                    {M.cancel}
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                  <span>{M.selectComp}</span>
                  <select
                    value={newsCompId}
                    onChange={(e) => setNewsCompId(e.target.value)}
                    className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-sm font-semibold text-[var(--ink)]"
                  >
                    {universe.competitions.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                  <span>{X.newsDate}</span>
                  <input
                    type="date"
                    value={newsDate}
                    onChange={(e) => setNewsDate(e.target.value)}
                    className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 font-mono-num text-sm text-[var(--ink)]"
                  />
                </label>
              </div>

              <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                <span>{M.newsHeadline}</span>
                <input
                  required
                  type="text"
                  value={newsTitle}
                  onChange={(e) => setNewsTitle(e.target.value)}
                  className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--ink)]"
                />
              </label>

              <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                <span>{M.newsBody}</span>
                <textarea
                  required
                  rows={4}
                  value={newsBody}
                  onChange={(e) => setNewsBody(e.target.value)}
                  className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--ink)]"
                />
              </label>

              <LogoUploader
                label={X.newsCover}
                value={newsImageUrl}
                onChange={setNewsImageUrl}
                lang={lang}
                maxSize={960}
                variant="banner"
              />

              <button
                type="submit"
                className="rounded-xl bg-[var(--yellow)] px-5 py-2.5 text-sm font-bold text-[var(--on-accent)] hover:brightness-95 cursor-pointer"
              >
                {editingNewsId ? X.saveChanges : M.addCustomNews}
              </button>
            </form>

            <div className="space-y-3">
              {universe.customNews.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[var(--line)] bg-[var(--surface)] p-8 text-center text-sm text-[var(--muted)]">
                  {M.customNewsEmpty}
                </div>
              ) : (
                universe.customNews.map((item) => {
                  const c =
                    universe.competitions.find((x) => x.id === item.compId) ??
                    universe.competitions[0];
                  return (
                    <article
                      key={item.id}
                      className="flex items-start justify-between gap-3 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="mb-1 flex flex-wrap items-center gap-2 text-xs text-[var(--muted)] tabular-nums">
                          {c && <CompInlineTag comp={c} />}
                          <span aria-hidden="true">·</span>
                          <span>{formatFullDate(item.date, lang)}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-[var(--ok)]">{X.customLabel}</span>
                        </div>
                        <h3 className="font-display text-base font-bold text-[var(--ink)]">
                          {item.title}
                        </h3>
                        <p className="mt-1 text-sm text-[var(--muted)]">{item.body}</p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleStartEditNews(item)}
                          aria-label={X.editNews}
                          className="rounded-lg p-1.5 text-[var(--muted)] hover:bg-[var(--tint)] hover:text-[var(--ink)] cursor-pointer"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteNews(item.id)}
                          aria-label={M.delete}
                          className="rounded-lg p-1.5 text-[var(--muted)] hover:bg-[var(--tint2)] hover:text-[var(--orange-ink)] cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </article>
                  );
                })
              )}
            </div>
          </div>

          {/* Auto-Generated News Curation */}
          <section className="space-y-4 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-lg font-extrabold text-[var(--ink)]">
                {X.autoNewsSection}
              </h2>
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--ink)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(universe.disableAutoNews)}
                  onChange={(e) =>
                    onUpdateUniverse({
                      ...universe,
                      updatedAt: new Date().toISOString(),
                      disableAutoNews: e.target.checked,
                    })
                  }
                  className="h-4 w-4 accent-[var(--orange)]"
                />
                <span>{X.disableAutoNews}</span>
              </label>
            </div>

            {!universe.disableAutoNews && (
              <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                {autoNewsPreview.map((item) => {
                  const isHidden = hiddenNewsSet.has(item.id);
                  return (
                    <div
                      key={item.id}
                      className={`flex items-start justify-between gap-3 rounded-xl border border-[var(--line)] p-3.5 ${
                        isHidden ? 'opacity-55 bg-[var(--surface-alt)]' : 'bg-[var(--bg)]'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 text-[11px] text-[var(--muted)]">
                          <CompInlineTag comp={item.comp} />
                          <span aria-hidden="true">·</span>
                          <span>{X.autoLabel}</span>
                        </div>
                        <div className="mt-1 truncate text-sm font-bold text-[var(--ink)]">
                          {item.title}
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => convertAutoToCustom(item)}
                          title={X.convertToCustom}
                          aria-label={X.convertToCustom}
                          className="rounded-lg p-1.5 text-[var(--muted)] hover:bg-[var(--tint)] hover:text-[var(--ink)] cursor-pointer"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleHideAutoNews(item.id)}
                          title={isHidden ? X.show : X.hide}
                          aria-label={isHidden ? X.show : X.hide}
                          className="rounded-lg p-1.5 text-[var(--muted)] hover:bg-[var(--tint2)] hover:text-[var(--orange-ink)] cursor-pointer"
                        >
                          {isHidden ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* SUBTAB: GITHUB & FILES */}
      {subTab === 'github' && (
        <div className="space-y-6">
          {/* GitHub Auto-Sync Check & Manual Test */}
          <section className="space-y-4 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-xl font-extrabold text-[var(--ink)]">
                  Sincronização automática com o GitHub
                </h2>
                <p className="mt-1 text-sm text-[var(--muted)]">
                  Repositório:{' '}
                  <span className="font-mono-num font-bold text-[var(--ink)]">
                    {ghStatus?.repo || 'vdb2ofc/vdb2sports'}
                  </span>{' '}
                  · Branch:{' '}
                  <span className="font-mono-num font-bold text-[var(--ink)]">
                    {ghStatus?.branch || 'main'}
                  </span>
                </p>
              </div>
              <button
                type="button"
                disabled={ghBusy || !user}
                onClick={() => void handleTestGitHubSync()}
                className="inline-flex items-center gap-2 rounded-xl bg-[var(--yellow)] px-4 py-2 text-xs font-bold text-[var(--on-accent)] hover:brightness-95 disabled:opacity-60 cursor-pointer"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${ghBusy ? 'animate-spin' : ''}`} />
                <span>{ghBusy ? 'A testar...' : 'Testar e sincronizar agora'}</span>
              </button>
            </div>

            {ghStatus && (
              <div
                className={`rounded-xl px-4 py-3 text-xs font-semibold ${
                  ghStatus.error
                    ? 'border border-[var(--orange)]/40 bg-[var(--tint2)] text-[var(--orange-ink)]'
                    : ghStatus.configured
                      ? 'bg-[var(--ok-bg)] text-[var(--ok)]'
                      : 'border border-[var(--orange)]/40 bg-[var(--tint2)] text-[var(--orange-ink)]'
                }`}
              >
                {ghStatus.error
                  ? ghStatus.error
                  : ghStatus.configured
                    ? 'GITHUB_TOKEN detetado no servidor. Clica em "Testar e sincronizar agora" para confirmar que o GitHub aceita gravações.'
                    : 'O servidor ainda não detetou o segredo GITHUB_TOKEN. Verifica se o guardaste nos Segredos do projeto com o nome exato GITHUB_TOKEN.'}
              </div>
            )}

            {ghResult && ghResult.message !== ghStatus?.error && (
              <div
                className={`flex flex-wrap items-center justify-between gap-2 rounded-xl px-4 py-3 text-xs font-semibold ${
                  ghResult.ok
                    ? 'bg-[var(--ok-bg)] text-[var(--ok)]'
                    : 'border border-[var(--orange)]/40 bg-[var(--tint2)] text-[var(--orange-ink)]'
                }`}
              >
                <span>{ghResult.message}</span>
                {ghResult.ok && ghResult.commitUrl && (
                  <a
                    href={ghResult.commitUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 underline"
                  >
                    <span>Ver commit no GitHub</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>
            )}
          </section>

          {/* Site Branding Editor */}
          <form
            onSubmit={handleSaveBranding}
            className="space-y-4 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-6"
          >
            <div>
              <h2 className="font-display text-xl font-extrabold text-[var(--ink)]">
                {X.brandingTitle}
              </h2>
              <p className="mt-1 text-sm text-[var(--muted)]">{X.brandingDesc}</p>
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 md:items-start">
              <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                <span>{X.brandingName}</span>
                <input
                  type="text"
                  value={brandName}
                  onChange={(e) => setBrandName(e.target.value)}
                  className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3.5 py-2 text-sm font-semibold text-[var(--ink)]"
                />
              </label>

              <LogoUploader
                label={X.brandingLogo}
                value={brandLogo}
                onChange={setBrandLogo}
                lang={lang}
                maxSize={128}
              />
            </div>
            <button
              type="submit"
              className="rounded-xl bg-[var(--yellow)] px-4 py-2 text-xs font-bold text-[var(--on-accent)] hover:brightness-95 cursor-pointer"
            >
              {X.saveBranding}
            </button>
          </form>

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4">
              <div className="font-mono-num text-2xl font-bold text-[var(--ink)]">
                {customEditionsCount}/{totalPossibleEditions}
              </div>
              <div className="mt-1 text-xs text-[var(--muted)]">
                {fill(M.statsCustomCount, {
                  custom: customEditionsCount,
                  total: totalPossibleEditions,
                })}
              </div>
            </div>
            <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4">
              <div className="font-mono-num text-2xl font-bold text-[var(--ink)]">
                {universe.teams.length}
              </div>
              <div className="mt-1 text-xs text-[var(--muted)]">
                {fill(M.statsTeamsCount, { n: universe.teams.length })}
              </div>
            </div>
            <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4">
              <div className="font-mono-num text-2xl font-bold text-[var(--ink)]">
                {customMatchesCount}
              </div>
              <div className="mt-1 text-xs text-[var(--muted)]">
                {fill(M.statsMatchesCount, { n: customMatchesCount })}
              </div>
            </div>
            <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4">
              <div className="font-mono-num text-2xl font-bold text-[var(--ink)]">
                {universe.customNews.length}
              </div>
              <div className="mt-1 text-xs text-[var(--muted)]">
                {fill(M.statsNewsCount, { n: universe.customNews.length })}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <section className="space-y-4 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-6">
              <div>
                <h2 className="font-display text-xl font-extrabold text-[var(--ink)]">
                  {M.exportTitle}
                </h2>
                <p className="mt-1 text-sm text-[var(--muted)]">{M.exportDesc}</p>
              </div>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => downloadUniverseJson(universe)}
                  className="inline-flex items-center gap-2 rounded-xl bg-[var(--yellow)] px-4 py-2.5 text-sm font-bold text-[var(--on-accent)] hover:brightness-95 cursor-pointer"
                >
                  <Download className="h-4 w-4" />
                  <span>{M.downloadJson}</span>
                </button>
                <button
                  type="button"
                  onClick={handleCopyJson}
                  className="inline-flex items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--bg)] px-4 py-2.5 text-sm font-bold text-[var(--ink)] hover:border-[var(--orange)] cursor-pointer"
                >
                  {copied ? <Check className="h-4 w-4 text-[var(--ok)]" /> : <Copy className="h-4 w-4" />}
                  <span>{copied ? M.copied : M.copyJson}</span>
                </button>
              </div>
            </section>

            <section className="space-y-4 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-6">
              <div>
                <h2 className="font-display text-xl font-extrabold text-[var(--ink)]">
                  {M.importTitle}
                </h2>
                <p className="mt-1 text-sm text-[var(--muted)]">{M.importDesc}</p>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={(e) => {
                  handleImportFile(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--bg)] px-4 py-2.5 text-sm font-bold text-[var(--ink)] hover:border-[var(--orange)] cursor-pointer"
              >
                <Upload className="h-4 w-4" />
                <span>{M.importBtn}</span>
              </button>
              {importFeedback && (
                <p
                  className={`text-xs font-semibold ${
                    importFeedback.ok ? 'text-[var(--ok)]' : 'text-[var(--orange-ink)]'
                  }`}
                >
                  {importFeedback.msg}
                </p>
              )}
            </section>
          </div>

          <section className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-6">
            <h2 className="font-display text-xl font-extrabold text-[var(--ink)]">
              {M.githubStepsTitle}
            </h2>
            <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-[var(--muted)]">
              {M.githubSteps.map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ol>
          </section>

          <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5">
            <div>
              <h2 className="font-display text-base font-bold text-[var(--ink)]">
                {M.resetAllTitle}
              </h2>
              <p className="text-xs text-[var(--muted)]">{M.resetAllDesc}</p>
            </div>
            <button
              type="button"
              onClick={handleResetAll}
              className="inline-flex items-center gap-2 rounded-xl border border-[var(--line)] px-4 py-2 text-xs font-bold text-[var(--orange-ink)] hover:bg-[var(--tint2)] cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{confirmResetAll ? M.resetEditionConfirm : M.resetAllBtn}</span>
            </button>
          </section>
        </div>
      )}

      {/* Match Editor Modal */}
      {editingMatch && ed && (
        <MatchEditorModal
          match={editingMatch.match}
          ed={ed}
          lang={lang}
          isNew={editingMatch.isNew}
          onSave={(updated) => saveMatch(updated, editingMatch.isNew)}
          onDelete={!editingMatch.isNew ? deleteMatch : undefined}
          onClose={() => {
            setEditingMatch(null);
            onClearInitialMatch?.();
          }}
        />
      )}
    </div>
  );
}
