import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Compass,
  Heart,
  MapPin,
  Pencil,
  Plus,
  Shield,
  Trash2,
  Trophy,
  User,
  Users,
  X,
} from 'lucide-react';
import { textOn } from '../data/engine';
import { computeTeamCareerStats } from '../data/teamStats';
import { TRANSLATIONS } from '../i18n/translations';
import { useAuth } from '../lib/AuthContext';
import { saveTeamPhilosophyToCloud } from '../lib/coachSync';
import {
  getEffectiveClubPhilosophy,
  PHILOSOPHY_LABELS,
} from '../simulation/clubPhilosophy';
import type {
  ClubPhilosophy,
  CoachDirectoryEntry,
  HonourItem,
  Lang,
  SquadMember,
  Team,
  UniverseData,
} from '../types/sports';
import { TeamBadge } from '../components/Badges';
import { ClubPhilosophyEditor } from '../components/ClubPhilosophyEditor';
import { LogoUploader } from '../components/LogoUploader';
import { MatchCard } from '../components/MatchCard';

type ProfileTab = 'overview' | 'matches' | 'squad' | 'honours';

interface TeamProfileViewProps {
  universe: UniverseData;
  team: Team;
  lang: Lang;
  coachesDirectory?: CoachDirectoryEntry[];
  onBack: () => void;
  onSelectTeam: (teamId: string) => void;
  onSelectComp: (compId: string) => void;
  onSelectCoach?: (coachUid: string) => void;
  onOpenTacticsStudio?: (teamId: string) => void;
  onEditMatch?: (compId: string, year: number, matchId: string) => void;
  onUpdateUniverse?: (next: UniverseData) => void;
  onRequireAuth: () => void;
}

const COPY = {
  pt: {
    back: 'Equipas',
    follow: 'Seguir',
    following: 'A seguir',
    editProfile: 'Editar perfil',
    tabs: {
      overview: 'Visão geral',
      matches: 'Jogos',
      squad: 'Plantel',
      honours: 'Palmarés e Estatísticas',
    },
    nation: 'Seleção Nacional',
    club: 'Clube',
    founded: 'Fundado em',
    city: 'Cidade',
    coach: 'Treinador',
    stadium: 'Estádio',
    capacity: 'Lotação',
    surface: 'Relvado',
    matchesPlayed: 'Jogos',
    winRate: 'Vitórias',
    goalsFor: 'Golos marcados',
    cleanSheets: 'Balizas a zero',
    redCards: 'Vermelhos',
    goalDiff: 'Saldo',
    form: 'Forma recente',
    nextMatch: 'Próximo jogo',
    lastMatch: 'Último resultado',
    homeStadium: 'Casa',
    noStadium: 'Ainda não definiste um estádio para esta equipa.',
    noMatches: 'Esta equipa ainda não tem jogos registados.',
    noSquad: 'Ainda não definiste o plantel desta equipa.',
    noHonours: 'Sem títulos conquistados ou adicionados ainda.',
    autoTitles: 'Títulos automáticos',
    manualHonours: 'Palmarés manual / histórico',
    biggestWin: 'Maior vitória',
    record: 'Registo total (V-E-D)',
    goalsCol: 'G',
    redCol: 'CV',
    posCol: 'Pos',
    numCol: '#',
    playerCol: 'Jogador',
    save: 'Guardar perfil',
    cancel: 'Cancelar',
    identity: 'Identidade do clube',
    stadiumSection: 'Estádio',
    squadSection: 'Plantel',
    honoursSection: 'Títulos manuais',
    addPlayer: 'Adicionar jogador',
    addHonour: 'Adicionar título',
    motto: 'Lema',
    bio: 'História / Descrição',
    logo: 'Emblema',
    stadiumPhoto: 'Foto do estádio',
    name: 'Nome',
    short: 'Sigla',
    league: 'Liga / Grupo',
    primaryColor: 'Cor principal',
    secondaryColor: 'Cor secundária',
    titlePlaceholder: 'Ex.: Taça das Flores',
    yearPlaceholder: '2025',
    positions: { GR: 'GR', DEF: 'DEF', MED: 'MED', AV: 'AV' },
    allFilter: 'Todos',
    playedFilter: 'Realizados',
    upcomingFilter: 'Por jogar',
  },
  en: {
    back: 'Teams',
    follow: 'Follow',
    following: 'Following',
    editProfile: 'Edit profile',
    tabs: {
      overview: 'Overview',
      matches: 'Matches',
      squad: 'Squad',
      honours: 'Honours & Stats',
    },
    nation: 'National Team',
    club: 'Club',
    founded: 'Founded',
    city: 'City',
    coach: 'Manager',
    stadium: 'Stadium',
    capacity: 'Capacity',
    surface: 'Surface',
    matchesPlayed: 'Matches',
    winRate: 'Win rate',
    goalsFor: 'Goals scored',
    cleanSheets: 'Clean sheets',
    redCards: 'Red cards',
    goalDiff: 'Goal diff',
    form: 'Recent form',
    nextMatch: 'Next match',
    lastMatch: 'Latest result',
    homeStadium: 'Home venue',
    noStadium: 'No home stadium set for this team yet.',
    noMatches: 'No matches recorded for this team yet.',
    noSquad: 'No squad players added yet.',
    noHonours: 'No trophies won or added yet.',
    autoTitles: 'Detected titles',
    manualHonours: 'Manual honours',
    biggestWin: 'Biggest win',
    record: 'All-time record (W-D-L)',
    goalsCol: 'G',
    redCol: 'RC',
    posCol: 'Pos',
    numCol: '#',
    playerCol: 'Player',
    save: 'Save profile',
    cancel: 'Cancel',
    identity: 'Club identity',
    stadiumSection: 'Stadium',
    squadSection: 'Squad',
    honoursSection: 'Manual honours',
    addPlayer: 'Add player',
    addHonour: 'Add honour',
    motto: 'Motto',
    bio: 'History / Bio',
    logo: 'Crest',
    stadiumPhoto: 'Stadium photo',
    name: 'Name',
    short: 'Code',
    league: 'League / Group',
    primaryColor: 'Primary color',
    secondaryColor: 'Secondary color',
    titlePlaceholder: 'e.g. National Cup',
    yearPlaceholder: '2025',
    positions: { GR: 'GK', DEF: 'DEF', MED: 'MID', AV: 'FWD' },
    allFilter: 'All',
    playedFilter: 'Played',
    upcomingFilter: 'Upcoming',
  },
  es: {
    back: 'Equipos',
    follow: 'Seguir',
    following: 'Siguiendo',
    editProfile: 'Editar perfil',
    tabs: {
      overview: 'Resumen',
      matches: 'Partidos',
      squad: 'Plantilla',
      honours: 'Palmarés y Estadísticas',
    },
    nation: 'Selección Nacional',
    club: 'Club',
    founded: 'Fundado en',
    city: 'Ciudad',
    coach: 'Entrenador',
    stadium: 'Estadio',
    capacity: 'Aforo',
    surface: 'Superficie',
    matchesPlayed: 'Partidos',
    winRate: 'Victorias',
    goalsFor: 'Goles a favor',
    cleanSheets: 'Porterías a cero',
    redCards: 'Rojas',
    goalDiff: 'Diferencia',
    form: 'Racha reciente',
    nextMatch: 'Próximo partido',
    lastMatch: 'Último resultado',
    homeStadium: 'Estadio local',
    noStadium: 'Aún no hay un estadio definido para este equipo.',
    noMatches: 'Este equipo aún no tiene partidos registrados.',
    noSquad: 'Aún no hay jugadores en la plantilla.',
    noHonours: 'Sin títulos ganados ni añadidos aún.',
    autoTitles: 'Títulos automáticos',
    manualHonours: 'Palmarés manual',
    biggestWin: 'Mayor victoria',
    record: 'Balance total (G-E-P)',
    goalsCol: 'G',
    redCol: 'TR',
    posCol: 'Pos',
    numCol: '#',
    playerCol: 'Jugador',
    save: 'Guardar perfil',
    cancel: 'Cancelar',
    identity: 'Identidad del club',
    stadiumSection: 'Estadio',
    squadSection: 'Plantilla',
    honoursSection: 'Títulos manuales',
    addPlayer: 'Añadir jugador',
    addHonour: 'Añadir título',
    motto: 'Lema',
    bio: 'Historia / Descripción',
    logo: 'Escudo',
    stadiumPhoto: 'Foto del estadio',
    name: 'Nombre',
    short: 'Sigla',
    league: 'Liga / Grupo',
    primaryColor: 'Color principal',
    secondaryColor: 'Color secundario',
    titlePlaceholder: 'Ej.: Copa de las Flores',
    yearPlaceholder: '2025',
    positions: { GR: 'POR', DEF: 'DEF', MED: 'MED', AV: 'DEL' },
    allFilter: 'Todos',
    playedFilter: 'Jugados',
    upcomingFilter: 'Próximos',
  },
};

export function TeamProfileView({
  universe,
  team,
  lang,
  coachesDirectory = [],
  onBack,
  onSelectTeam,
  onSelectComp,
  onSelectCoach,
  onOpenTacticsStudio,
  onEditMatch,
  onUpdateUniverse,
  onRequireAuth,
}: TeamProfileViewProps) {
  const C = COPY[lang];
  const L = TRANSLATIONS[lang];
  const { user, followedTeamIds, toggleFollowTeam, getFollowerCount } = useAuth();

  const [tab, setTab] = useState<ProfileTab>('overview');
  const [matchFilter, setMatchFilter] = useState<'all' | 'played' | 'upcoming'>('all');
  const [editOpen, setEditOpen] = useState(false);

  const isFollowing = followedTeamIds.includes(team.id);
  const followerCount = getFollowerCount('team', team.id);
  const linkedCoach = useMemo(
    () => coachesDirectory.find((c) => c.assignedTeamId === team.id) ?? null,
    [coachesDirectory, team.id]
  );
  const activeCoachName = linkedCoach?.displayName || team.coach;
  const stats = useMemo(() => computeTeamCareerStats(universe, team), [universe, team]);
  const primaryBg = team.c1 || '#FFC72C';
  const secondaryBg = team.c2 || '#FFFFFF';
  const bannerFg = textOn(primaryBg);

  const leagueComp = universe.competitions.find((c) => c.id === team.lg);
  const originLabel =
    team.lg === 'nations' ? C.nation : leagueComp?.name ?? C.club;
  const philosophy = useMemo(() => getEffectiveClubPhilosophy(team), [team]);
  const PL = PHILOSOPHY_LABELS[lang];

  const totalTrophies = stats.autoTrophies.length + (team.honours?.length ?? 0);

  const filteredMatches = useMemo(() => {
    if (matchFilter === 'played') return stats.matches.filter((m) => m.match.played);
    if (matchFilter === 'upcoming') return stats.matches.filter((m) => !m.match.played);
    return stats.matches;
  }, [stats.matches, matchFilter]);

  const handleFollow = async () => {
    if (!user) {
      onRequireAuth();
      return;
    }
    try {
      await toggleFollowTeam(team.id);
    } catch {
      // Handled optimistically
    }
  };

  // --- Profile Editor Modal State ---
  const [draft, setDraft] = useState<Team>(team);
  const [draftSquad, setDraftSquad] = useState<SquadMember[]>([]);
  const [draftHonours, setDraftHonours] = useState<HonourItem[]>([]);
  const [newPlayerName, setNewPlayerName] = useState('');
  const [newPlayerNum, setNewPlayerNum] = useState('');
  const [newPlayerPos, setNewPlayerPos] = useState<'GR' | 'DEF' | 'MED' | 'AV'>('MED');
  const [newHonourTitle, setNewHonourTitle] = useState('');
  const [newHonourYear, setNewHonourYear] = useState('2026');

  const openEdit = () => {
    setDraft({ ...team, squad: [...team.squad] });
    const initialSquad: SquadMember[] =
      team.squadDetails && team.squadDetails.length > 0
        ? team.squadDetails.map((s) => ({ ...s }))
        : team.squad.map((name) => ({ name }));
    setDraftSquad(initialSquad);
    setDraftHonours((team.honours ?? []).map((h) => ({ ...h })));
    setEditOpen(true);
  };

  const handleAddDraftPlayer = () => {
    const clean = newPlayerName.trim();
    if (!clean) return;
    const num = parseInt(newPlayerNum, 10);
    setDraftSquad((prev) => [
      ...prev,
      {
        name: clean,
        number: !Number.isNaN(num) && num > 0 ? num : undefined,
        position: newPlayerPos,
      },
    ]);
    setNewPlayerName('');
    setNewPlayerNum('');
  };

  const handleAddDraftHonour = () => {
    const t = newHonourTitle.trim();
    if (!t) return;
    setDraftHonours((prev) => [
      ...prev,
      {
        id: `hon-${Date.now().toString(36)}`,
        title: t,
        year: newHonourYear.trim() || String(new Date().getFullYear()),
      },
    ]);
    setNewHonourTitle('');
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.name.trim()) return;
    const cleanSquadDetails = draftSquad
      .filter((s) => s.name.trim().length > 0)
      .map((s) => ({ ...s, name: s.name.trim() }));
    const updatedTeam: Team = {
      ...draft,
      name: draft.name.trim(),
      short: (draft.short.trim() || draft.name.slice(0, 3)).toUpperCase().slice(0, 4),
      city: draft.city?.trim() || undefined,
      coach: draft.coach?.trim() || undefined,
      motto: draft.motto?.trim() || undefined,
      bio: draft.bio?.trim() || undefined,
      stadium: draft.stadium?.trim() || undefined,
      stadiumCity: draft.stadiumCity?.trim() || undefined,
      stadiumSurface: draft.stadiumSurface?.trim() || undefined,
      squad: cleanSquadDetails.map((s) => s.name),
      squadDetails: cleanSquadDetails.length > 0 ? cleanSquadDetails : undefined,
      honours: draftHonours.length > 0 ? draftHonours : undefined,
    };

    if (!onUpdateUniverse) return;
    if (updatedTeam.philosophy && user) {
      saveTeamPhilosophyToCloud({
        teamId: updatedTeam.id,
        philosophy: updatedTeam.philosophy as ClubPhilosophy,
        updatedByUid: user.uid,
      }).catch(() => {});
    }
    onUpdateUniverse({
      ...universe,
      updatedAt: new Date().toISOString(),
      teams: universe.teams.map((t) => (t.id === updatedTeam.id ? updatedTeam : t)),
    });
    setEditOpen(false);
  };

  const tabs: { key: ProfileTab; label: string }[] = [
    { key: 'overview', label: C.tabs.overview },
    { key: 'matches', label: `${C.tabs.matches} (${stats.matches.length})` },
    { key: 'squad', label: `${C.tabs.squad} (${stats.playerStats.length})` },
    { key: 'honours', label: C.tabs.honours },
  ];

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{C.back}</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleFollow}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
              isFollowing
                ? 'border-[var(--orange)] bg-[var(--tint2)] text-[var(--orange-ink)]'
                : 'border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--orange)]'
            }`}
          >
            <Heart className={`h-3.5 w-3.5 ${isFollowing ? 'fill-current' : ''}`} />
            <span>{isFollowing ? C.following : C.follow}</span>
            <span className="ml-0.5 rounded bg-black/5 px-1.5 py-0.5 font-mono-num text-[11px] font-extrabold dark:bg-white/10">
              {followerCount}
            </span>
          </button>

          {onOpenTacticsStudio && (
            <button
              type="button"
              onClick={() => onOpenTacticsStudio(team.id)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3.5 py-2 text-xs font-bold text-[var(--ink)] hover:border-[var(--orange)] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Compass className="h-3.5 w-3.5 text-[var(--orange)]" />
              <span>Tática & Filosofia</span>
            </button>
          )}

          {onUpdateUniverse && (
            <button
              type="button"
              onClick={openEdit}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--yellow)] px-3.5 py-2 text-xs font-bold text-[var(--on-accent)] hover:brightness-95 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Pencil className="h-3.5 w-3.5" />
              <span>{C.editProfile}</span>
            </button>
          )}
        </div>
      </div>

      {/* Hero Banner */}
      <section
        className="relative overflow-hidden rounded-3xl p-6 sm:p-8"
        style={{ backgroundColor: primaryBg, color: bannerFg }}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-28 -right-16 h-72 w-72 rounded-full opacity-80"
          style={{ backgroundColor: secondaryBg }}
        />
        <div className="relative z-10 flex flex-col gap-5 sm:flex-row sm:items-center">
          <TeamBadge team={team} size="xl" />
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold opacity-90">
              <span>{originLabel}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num">{team.short}</span>
              {team.founded && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-num">
                    {C.founded} {team.founded}
                  </span>
                </>
              )}
            </div>
            <h1 className="font-display text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              {team.name}
            </h1>
            {team.motto && (
              <p className="text-sm font-semibold italic opacity-90">&ldquo;{team.motto}&rdquo;</p>
            )}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-1 text-xs font-semibold opacity-95">
              {team.city && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" />
                  <span>{team.city}</span>
                </span>
              )}
              {activeCoachName && (
                linkedCoach && onSelectCoach ? (
                  <button
                    type="button"
                    onClick={() => onSelectCoach(linkedCoach.uid)}
                    className="inline-flex items-center gap-1 underline decoration-dotted underline-offset-2 hover:opacity-100 cursor-pointer"
                  >
                    <User className="h-3.5 w-3.5" />
                    <span>
                      {C.coach}: {activeCoachName} ({linkedCoach.licenseLevel})
                    </span>
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-1">
                    <User className="h-3.5 w-3.5" />
                    <span>
                      {C.coach}: {activeCoachName}
                    </span>
                  </span>
                )
              )}
              <span className="inline-flex items-center gap-1">
                <Heart className="h-3.5 w-3.5" />
                <span className="font-mono-num">
                  {followerCount} {followerCount === 1 ? 'seguidor' : 'seguidores'}
                </span>
              </span>
              {team.stadium && (
                <span className="inline-flex items-center gap-1">
                  <Shield className="h-3.5 w-3.5" />
                  <span>
                    {team.stadium}
                    {team.stadiumCapacity
                      ? ` (${team.stadiumCapacity.toLocaleString('pt-PT')})`
                      : ''}
                  </span>
                </span>
              )}
              {totalTrophies > 0 && (
                <span className="inline-flex items-center gap-1">
                  <Trophy className="h-3.5 w-3.5" />
                  <span className="font-mono-num">{totalTrophies}</span>
                </span>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Tabs */}
      <div
        role="tablist"
        className="flex gap-1 overflow-x-auto border-b border-[var(--line)] thin-scroll"
      >
        {tabs.map((t) => {
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(t.key)}
              className={`-mb-px shrink-0 whitespace-nowrap border-b-[3px] px-4 py-2.5 text-sm font-bold transition-colors cursor-pointer ${
                active
                  ? 'border-[var(--orange)] text-[var(--ink)]'
                  : 'border-transparent text-[var(--muted)] hover:text-[var(--ink)]'
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {/* === Overview === */}
      {tab === 'overview' && (
        <div className="space-y-6">
          {/* KPIs */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <div className="rounded-2xl bg-[var(--yellow)] p-4 text-[var(--on-accent)]">
              <div className="text-xs font-semibold opacity-80">{C.winRate}</div>
              <div className="mt-1 font-mono-num text-3xl font-bold leading-none">
                {stats.winPct}%
              </div>
              <div className="mt-1.5 text-[11px] font-semibold opacity-85 font-mono-num">
                {stats.wins}V · {stats.draws}E · {stats.losses}D
              </div>
            </div>
            <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4">
              <div className="text-xs font-semibold text-[var(--muted)]">{C.matchesPlayed}</div>
              <div className="mt-1 font-mono-num text-3xl font-bold leading-none text-[var(--ink)]">
                {stats.played}
              </div>
            </div>
            <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4">
              <div className="text-xs font-semibold text-[var(--muted)]">{C.goalsFor}</div>
              <div className="mt-1 font-mono-num text-3xl font-bold leading-none text-[var(--ink)]">
                {stats.gf}
              </div>
              <div className="mt-1.5 text-[11px] font-mono-num text-[var(--muted)]">
                {C.goalDiff}: {stats.gd > 0 ? `+${stats.gd}` : stats.gd}
              </div>
            </div>
            <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4">
              <div className="text-xs font-semibold text-[var(--muted)]">{C.cleanSheets}</div>
              <div className="mt-1 font-mono-num text-3xl font-bold leading-none text-[var(--ink)]">
                {stats.cleanSheets}
              </div>
            </div>
            <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4">
              <div className="text-xs font-semibold text-[var(--muted)]">{C.redCards}</div>
              <div className="mt-1 font-mono-num text-3xl font-bold leading-none text-[#B91C1C] dark:text-[#FCA5A5]">
                {stats.redCards}
              </div>
            </div>
            <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4">
              <div className="text-xs font-semibold text-[var(--muted)]">{C.form}</div>
              <div className="mt-2 flex items-center gap-1">
                {stats.form.length === 0 ? (
                  <span className="text-xs text-[var(--muted)]">—</span>
                ) : (
                  stats.form.map((f, fi) => (
                    <span
                      key={fi}
                      className={`inline-grid h-6 w-6 place-items-center rounded text-[11px] font-bold ${
                        f === 'w'
                          ? 'bg-[var(--yellow)] text-[var(--on-accent)]'
                          : f === 'l'
                            ? 'bg-[var(--orange)] text-[var(--on-accent)]'
                            : 'bg-[var(--line)] text-[var(--ink)]'
                      }`}
                    >
                      {L.fl[f]}
                    </span>
                  ))
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.35fr_1fr]">
            {/* Next / Last Match */}
            <div className="space-y-4">
              {stats.nextMatch && (
                <section className="space-y-2.5">
                  <h2 className="font-display text-lg font-extrabold text-[var(--ink)]">
                    {C.nextMatch}
                  </h2>
                  <MatchCard
                    match={stats.nextMatch.match}
                    ed={stats.nextMatch.ed}
                    lang={lang}
                    showComp
                    onEdit={
                      onEditMatch
                        ? (m) => onEditMatch(stats.nextMatch!.ed.comp.id, stats.nextMatch!.ed.year, m.id)
                        : undefined
                    }
                    onSelectTeam={onSelectTeam}
                  />
                </section>
              )}

              {stats.lastMatch && (
                <section className="space-y-2.5">
                  <h2 className="font-display text-lg font-extrabold text-[var(--ink)]">
                    {C.lastMatch}
                  </h2>
                  <MatchCard
                    match={stats.lastMatch.match}
                    ed={stats.lastMatch.ed}
                    lang={lang}
                    showComp
                    onEdit={
                      onEditMatch
                        ? (m) => onEditMatch(stats.lastMatch!.ed.comp.id, stats.lastMatch!.ed.year, m.id)
                        : undefined
                    }
                    onSelectTeam={onSelectTeam}
                  />
                </section>
              )}

              {team.bio && (
                <section className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5">
                  <h2 className="mb-2 font-display text-lg font-extrabold text-[var(--ink)]">
                    {C.bio}
                  </h2>
                  <p className="text-sm leading-relaxed text-[var(--muted)] whitespace-pre-line">
                    {team.bio}
                  </p>
                </section>
              )}
            </div>

            {/* Right column: Stadium & Club Philosophy */}
            <div className="space-y-4 self-start">
              <section className="overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface)]">
                {team.stadiumImageUrl && (
                  <div className="h-44 w-full overflow-hidden border-b border-[var(--line)] bg-[var(--surface-alt)]">
                    <img
                      src={team.stadiumImageUrl}
                      alt={team.stadium ?? team.name}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  </div>
                )}
                <div className="p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="inline-flex items-center gap-2 font-display text-lg font-extrabold text-[var(--ink)]">
                      <MapPin className="h-4 w-4 text-[var(--orange)]" />
                      <span>{C.stadium}</span>
                    </h2>
                    {onUpdateUniverse && (
                      <button
                        type="button"
                        onClick={openEdit}
                        className="text-xs font-bold text-[var(--orange-ink)] hover:underline cursor-pointer"
                      >
                        {C.editProfile}
                      </button>
                    )}
                  </div>

                  {team.stadium ? (
                    <div className="space-y-2 text-sm">
                      <div className="font-display text-xl font-bold text-[var(--ink)]">
                        {team.stadium}
                      </div>
                      <dl className="grid grid-cols-2 gap-3 border-t border-dashed border-[var(--line)] pt-3 text-xs">
                        {(team.stadiumCity || team.city) && (
                          <div>
                            <dt className="text-[var(--muted)]">{C.city}</dt>
                            <dd className="mt-0.5 font-semibold text-[var(--ink)]">
                              {team.stadiumCity || team.city}
                            </dd>
                          </div>
                        )}
                        {team.stadiumCapacity && (
                          <div>
                            <dt className="text-[var(--muted)]">{C.capacity}</dt>
                            <dd className="mt-0.5 font-mono-num font-semibold text-[var(--ink)]">
                              {team.stadiumCapacity.toLocaleString('pt-PT')}
                            </dd>
                          </div>
                        )}
                        {team.stadiumSurface && (
                          <div>
                            <dt className="text-[var(--muted)]">{C.surface}</dt>
                            <dd className="mt-0.5 font-semibold text-[var(--ink)]">
                              {team.stadiumSurface}
                            </dd>
                          </div>
                        )}
                      </dl>
                    </div>
                  ) : (
                    <p className="text-sm text-[var(--muted)]">{C.noStadium}</p>
                  )}
                </div>
              </section>

              <section className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="inline-flex items-center gap-2 font-display text-lg font-extrabold text-[var(--ink)]">
                    <Compass className="h-4 w-4 text-[var(--orange)]" />
                    <span>
                      {lang === 'en'
                        ? 'Playing Philosophy'
                        : lang === 'es'
                          ? 'Filosofía de Juego'
                          : 'Filosofia de Jogo'}
                    </span>
                  </h2>
                  {onOpenTacticsStudio && (
                    <button
                      type="button"
                      onClick={() => onOpenTacticsStudio(team.id)}
                      className="text-xs font-bold text-[var(--orange-ink)] hover:underline cursor-pointer"
                    >
                      Editar
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                  <span className="rounded-lg bg-[var(--tint2)] px-2.5 py-1 text-[var(--orange-ink)]">
                    {PL[philosophy.style].label}
                  </span>
                  <span className="rounded-lg bg-[var(--tint)] px-2.5 py-1 font-mono-num text-[var(--ink)]">
                    {philosophy.preferredFormation}
                  </span>
                </div>
                {philosophy.manifesto && (
                  <p className="text-xs leading-relaxed text-[var(--muted)]">
                    {philosophy.manifesto}
                  </p>
                )}
                <dl className="grid grid-cols-2 gap-3 border-t border-dashed border-[var(--line)] pt-3 text-xs">
                  <div>
                    <dt className="text-[var(--muted)]">
                      {lang === 'en' ? 'Min. license' : lang === 'es' ? 'Licencia mín.' : 'Licença mín.'}
                    </dt>
                    <dd className="mt-0.5 font-semibold text-[var(--ink)]">
                      {philosophy.minLicense}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[var(--muted)]">
                      {lang === 'en' ? 'Mentality' : lang === 'es' ? 'Mentalidad' : 'Mentalidade'}
                    </dt>
                    <dd className="mt-0.5 font-semibold text-[var(--ink)]">
                      {philosophy.preferredMentality === 'attacking'
                        ? lang === 'en'
                          ? 'Attacking'
                          : lang === 'es'
                            ? 'Ofensiva'
                            : 'Ofensiva'
                        : philosophy.preferredMentality === 'defensive'
                          ? lang === 'en'
                            ? 'Defensive'
                            : lang === 'es'
                              ? 'Defensiva'
                              : 'Defensiva'
                          : lang === 'en'
                            ? 'Balanced'
                            : lang === 'es'
                              ? 'Equilibrada'
                              : 'Equilibrada'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[var(--muted)]">
                      {lang === 'en' ? 'Prestige' : lang === 'es' ? 'Prestigio' : 'Prestígio'}
                    </dt>
                    <dd className="mt-0.5 font-mono-num font-semibold text-[var(--ink)]">
                      {philosophy.prestige}/100
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[var(--muted)]">
                      {lang === 'en' ? 'Patience' : lang === 'es' ? 'Paciencia' : 'Paciência'}
                    </dt>
                    <dd className="mt-0.5 font-mono-num font-semibold text-[var(--ink)]">
                      {philosophy.patience}/100
                    </dd>
                  </div>
                </dl>
              </section>
            </div>
          </div>
        </div>
      )}

      {/* === Matches === */}
      {tab === 'matches' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {(['all', 'played', 'upcoming'] as const).map((k) => {
              const active = matchFilter === k;
              const lbl = k === 'all' ? C.allFilter : k === 'played' ? C.playedFilter : C.upcomingFilter;
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => setMatchFilter(k)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-bold cursor-pointer ${
                    active
                      ? 'border-[var(--yellow)] bg-[var(--yellow)] text-[var(--on-accent)]'
                      : 'border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--orange)]'
                  }`}
                >
                  {lbl}
                </button>
              );
            })}
          </div>

          {filteredMatches.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[var(--line)] bg-[var(--surface)] p-8 text-center text-sm text-[var(--muted)]">
              {C.noMatches}
            </div>
          ) : (
            <div className="grid gap-3">
              {filteredMatches.map((rec) => (
                <MatchCard
                  key={`${rec.ed.comp.id}-${rec.ed.year}-${rec.match.id}`}
                  match={rec.match}
                  ed={rec.ed}
                  lang={lang}
                  showComp
                  onEdit={
                    onEditMatch
                      ? (m) => onEditMatch(rec.ed.comp.id, rec.ed.year, m.id)
                      : undefined
                  }
                  onSelectTeam={onSelectTeam}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* === Squad === */}
      {tab === 'squad' && (
        <div className="space-y-3">
          {stats.playerStats.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[var(--line)] bg-[var(--surface)] p-8 text-center text-sm text-[var(--muted)]">
              {C.noSquad}
            </div>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-[var(--line)] bg-[var(--surface)]">
              <table className="w-full border-collapse text-sm tabular-nums">
                <thead>
                  <tr className="border-b border-[var(--line)] text-xs font-semibold text-[var(--muted)]">
                    <th className="w-14 px-3 py-3 text-center">{C.numCol}</th>
                    <th className="w-16 px-3 py-3 text-center">{C.posCol}</th>
                    <th className="px-3 py-3 text-left">{C.playerCol}</th>
                    <th className="w-16 px-3 py-3 text-center">{C.goalsCol}</th>
                    <th className="w-16 px-3 py-3 text-center">{C.redCol}</th>
                  </tr>
                </thead>
                <tbody>
                  {stats.playerStats.map((pl) => (
                    <tr
                      key={pl.name}
                      className="border-b border-[var(--line)] last:border-b-0 hover:bg-[var(--surface-alt)]"
                    >
                      <td className="px-3 py-2.5 text-center font-mono-num text-xs font-bold text-[var(--muted)]">
                        {pl.number ?? '—'}
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        {pl.position ? (
                          <span className="inline-block rounded bg-[var(--tint)] px-2 py-0.5 text-[11px] font-bold text-[var(--ink)]">
                            {C.positions[pl.position]}
                          </span>
                        ) : (
                          <span className="text-xs text-[var(--muted)]">—</span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 font-semibold text-[var(--ink)]">{pl.name}</td>
                      <td className="px-3 py-2.5 text-center font-mono-num font-bold text-[var(--ink)]">
                        {pl.goals}
                      </td>
                      <td className="px-3 py-2.5 text-center font-mono-num font-bold text-[#B91C1C] dark:text-[#FCA5A5]">
                        {pl.redCards}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* === Honours & Stats === */}
      {tab === 'honours' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5">
              <div className="text-xs font-semibold text-[var(--muted)]">{C.record}</div>
              <div className="mt-1 font-mono-num text-3xl font-bold text-[var(--ink)]">
                {stats.wins}–{stats.draws}–{stats.losses}
              </div>
            </div>
            <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5">
              <div className="text-xs font-semibold text-[var(--muted)]">{C.goalsFor} / GS</div>
              <div className="mt-1 font-mono-num text-3xl font-bold text-[var(--ink)]">
                {stats.gf} / {stats.ga}
              </div>
            </div>
            {stats.biggestWin && (
              <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5">
                <div className="text-xs font-semibold text-[var(--muted)]">{C.biggestWin}</div>
                <div className="mt-1 font-mono-num text-3xl font-bold text-[var(--ink)]">
                  {stats.biggestWin.score}
                </div>
                <div className="mt-1 text-xs text-[var(--muted)]">
                  vs {stats.biggestWin.opponentName} · {stats.biggestWin.compName}{' '}
                  {stats.biggestWin.year}
                </div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <section className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 space-y-3">
              <h2 className="inline-flex items-center gap-2 font-display text-lg font-extrabold text-[var(--ink)]">
                <Trophy className="h-4 w-4 text-[var(--orange)]" />
                <span>{C.autoTitles}</span>
              </h2>
              {stats.autoTrophies.length === 0 ? (
                <p className="text-sm text-[var(--muted)]">{C.noHonours}</p>
              ) : (
                <ul className="space-y-2">
                  {stats.autoTrophies.map((tr) => (
                    <li
                      key={`${tr.compId}-${tr.year}`}
                      className="flex items-center justify-between gap-3 rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3.5 py-2.5"
                    >
                      <button
                        type="button"
                        onClick={() => onSelectComp(tr.compId)}
                        className="flex items-center gap-2.5 text-left font-bold text-[var(--ink)] hover:text-[var(--orange-ink)] hover:underline cursor-pointer"
                      >
                        <span
                          aria-hidden="true"
                          className="h-3 w-3 shrink-0 rounded-full ring-1 ring-black/15"
                          style={{ backgroundColor: tr.compColor }}
                        />
                        <span>{tr.compName}</span>
                      </button>
                      <span className="font-mono-num text-xs font-bold text-[var(--muted)]">
                        {tr.year}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="inline-flex items-center gap-2 font-display text-lg font-extrabold text-[var(--ink)]">
                  <Calendar className="h-4 w-4 text-[var(--orange)]" />
                  <span>{C.manualHonours}</span>
                </h2>
                {onUpdateUniverse && (
                  <button
                    type="button"
                    onClick={openEdit}
                    className="text-xs font-bold text-[var(--orange-ink)] hover:underline cursor-pointer"
                  >
                    {C.editProfile}
                  </button>
                )}
              </div>
              {(team.honours ?? []).length === 0 ? (
                <p className="text-sm text-[var(--muted)]">{C.noHonours}</p>
              ) : (
                <ul className="space-y-2">
                  {(team.honours ?? []).map((h) => (
                    <li
                      key={h.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3.5 py-2.5"
                    >
                      <span className="font-bold text-[var(--ink)]">{h.title}</span>
                      <span className="font-mono-num text-xs font-bold text-[var(--muted)]">
                        {h.year}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>
      )}

      {/* === Edit Profile Modal === */}
      {editOpen && onUpdateUniverse && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 sm:p-5 backdrop-blur-[2px]"
          onClick={() => setEditOpen(false)}
        >
          <form
            onSubmit={handleSaveProfile}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-[var(--line)] bg-[var(--surface)] shadow-2xl"
          >
            <div className="flex items-center justify-between gap-3 border-b border-[var(--line)] px-5 py-4 sm:px-6">
              <div className="flex items-center gap-3">
                <TeamBadge team={draft} size="sm" />
                <h2 className="font-display text-xl font-extrabold text-[var(--ink)]">
                  {C.editProfile}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--line)] text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6 thin-scroll">
              {/* Identity */}
              <section className="space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wide text-[var(--muted)]">
                  {C.identity}
                </h3>
                <LogoUploader
                  label={C.logo}
                  value={draft.logoUrl}
                  onChange={(logoUrl) => setDraft({ ...draft, logoUrl })}
                  lang={lang}
                  fallbackContent={<TeamBadge team={{ ...draft, logoUrl: undefined }} size="sm" />}
                />

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                  <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)] sm:col-span-2">
                    <span>{C.name}</span>
                    <input
                      required
                      type="text"
                      value={draft.name}
                      onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                      className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--ink)]"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                    <span>{C.short}</span>
                    <input
                      type="text"
                      maxLength={4}
                      value={draft.short}
                      onChange={(e) => setDraft({ ...draft, short: e.target.value.toUpperCase() })}
                      className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 font-mono-num text-sm uppercase text-[var(--ink)]"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                    <span>{C.founded}</span>
                    <input
                      type="number"
                      min={1800}
                      max={2200}
                      value={draft.founded ?? ''}
                      onChange={(e) => {
                        const n = parseInt(e.target.value, 10);
                        setDraft({ ...draft, founded: !Number.isNaN(n) ? n : undefined });
                      }}
                      className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 font-mono-num text-sm text-[var(--ink)]"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                    <span>{C.city}</span>
                    <input
                      type="text"
                      value={draft.city ?? ''}
                      onChange={(e) => setDraft({ ...draft, city: e.target.value })}
                      className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--ink)]"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                    <span>{C.coach}</span>
                    <input
                      type="text"
                      value={draft.coach ?? ''}
                      onChange={(e) => setDraft({ ...draft, coach: e.target.value })}
                      className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--ink)]"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                    <span>{C.league}</span>
                    <select
                      value={draft.lg ?? 'nations'}
                      onChange={(e) => setDraft({ ...draft, lg: e.target.value })}
                      className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--ink)]"
                    >
                      <option value="nations">{C.nation}</option>
                      {universe.competitions
                        .filter((c) => c.cat === 'leagues')
                        .map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                    </select>
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-3 max-w-xs">
                  <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                    <span>{C.primaryColor}</span>
                    <input
                      type="color"
                      value={draft.c1 || '#FFC72C'}
                      onChange={(e) => setDraft({ ...draft, c1: e.target.value })}
                      className="h-10 w-full cursor-pointer rounded-xl border border-[var(--line)] bg-[var(--bg)] p-1"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                    <span>{C.secondaryColor}</span>
                    <input
                      type="color"
                      value={draft.c2 || '#FFFFFF'}
                      onChange={(e) => setDraft({ ...draft, c2: e.target.value })}
                      className="h-10 w-full cursor-pointer rounded-xl border border-[var(--line)] bg-[var(--bg)] p-1"
                    />
                  </label>
                </div>

                <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                  <span>{C.motto}</span>
                  <input
                    type="text"
                    value={draft.motto ?? ''}
                    onChange={(e) => setDraft({ ...draft, motto: e.target.value })}
                    className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--ink)]"
                  />
                </label>

                <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                  <span>{C.bio}</span>
                  <textarea
                    rows={3}
                    value={draft.bio ?? ''}
                    onChange={(e) => setDraft({ ...draft, bio: e.target.value })}
                    className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--ink)]"
                  />
                </label>

                <ClubPhilosophyEditor
                  team={draft}
                  lang={lang}
                  value={draft.philosophy}
                  onChange={(philosophy) => setDraft({ ...draft, philosophy })}
                />
              </section>

              {/* Stadium */}
              <section className="space-y-3 rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-4">
                <h3 className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[var(--muted)]">
                  <MapPin className="h-3.5 w-3.5 text-[var(--orange)]" />
                  <span>{C.stadiumSection}</span>
                </h3>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                    <span>{C.stadium}</span>
                    <input
                      type="text"
                      value={draft.stadium ?? ''}
                      onChange={(e) => setDraft({ ...draft, stadium: e.target.value })}
                      className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--ink)]"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                    <span>{C.city}</span>
                    <input
                      type="text"
                      value={draft.stadiumCity ?? ''}
                      onChange={(e) => setDraft({ ...draft, stadiumCity: e.target.value })}
                      className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--ink)]"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                    <span>{C.capacity}</span>
                    <input
                      type="number"
                      min={0}
                      value={draft.stadiumCapacity ?? ''}
                      onChange={(e) => {
                        const n = parseInt(e.target.value, 10);
                        setDraft({
                          ...draft,
                          stadiumCapacity: !Number.isNaN(n) && n > 0 ? n : undefined,
                        });
                      }}
                      className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 font-mono-num text-sm text-[var(--ink)]"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                    <span>{C.surface}</span>
                    <input
                      type="text"
                      value={draft.stadiumSurface ?? ''}
                      onChange={(e) => setDraft({ ...draft, stadiumSurface: e.target.value })}
                      className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--ink)]"
                    />
                  </label>
                </div>
                <LogoUploader
                  label={C.stadiumPhoto}
                  value={draft.stadiumImageUrl}
                  onChange={(url) => setDraft({ ...draft, stadiumImageUrl: url })}
                  lang={lang}
                  fallbackContent={<MapPin className="h-4 w-4 text-[var(--muted)]" />}
                />
              </section>

              {/* Squad */}
              <section className="space-y-3 rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-4">
                <h3 className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[var(--muted)]">
                  <Users className="h-3.5 w-3.5 text-[var(--orange)]" />
                  <span>{C.squadSection}</span>
                </h3>
                <div className="space-y-1.5">
                  {draftSquad.map((pl, idx) => (
                    <div
                      key={`${pl.name}-${idx}`}
                      className="flex items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5"
                    >
                      <input
                        type="number"
                        min={1}
                        max={99}
                        value={pl.number ?? ''}
                        onChange={(e) => {
                          const n = parseInt(e.target.value, 10);
                          setDraftSquad((prev) =>
                            prev.map((p, i) =>
                              i === idx
                                ? { ...p, number: !Number.isNaN(n) && n > 0 ? n : undefined }
                                : p
                            )
                          );
                        }}
                        placeholder="#"
                        className="w-12 rounded-lg border border-[var(--line)] bg-[var(--bg)] px-1.5 py-1 text-center font-mono-num text-xs text-[var(--ink)]"
                      />
                      <select
                        value={pl.position ?? 'MED'}
                        onChange={(e) =>
                          setDraftSquad((prev) =>
                            prev.map((p, i) =>
                              i === idx
                                ? { ...p, position: e.target.value as SquadMember['position'] }
                                : p
                            )
                          )
                        }
                        className="rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2 py-1 text-xs font-bold text-[var(--ink)]"
                      >
                        <option value="GR">{C.positions.GR}</option>
                        <option value="DEF">{C.positions.DEF}</option>
                        <option value="MED">{C.positions.MED}</option>
                        <option value="AV">{C.positions.AV}</option>
                      </select>
                      <input
                        type="text"
                        value={pl.name}
                        onChange={(e) =>
                          setDraftSquad((prev) =>
                            prev.map((p, i) => (i === idx ? { ...p, name: e.target.value } : p))
                          )
                        }
                        className="min-w-0 flex-1 rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2.5 py-1 text-xs font-semibold text-[var(--ink)]"
                      />
                      <button
                        type="button"
                        onClick={() => setDraftSquad((prev) => prev.filter((_, i) => i !== idx))}
                        className="p-1 text-[var(--muted)] hover:text-[var(--orange-ink)] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-[60px_80px_1fr_auto]">
                  <input
                    type="number"
                    min={1}
                    max={99}
                    value={newPlayerNum}
                    onChange={(e) => setNewPlayerNum(e.target.value)}
                    placeholder="#"
                    className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2 py-1.5 text-center font-mono-num text-xs text-[var(--ink)]"
                  />
                  <select
                    value={newPlayerPos}
                    onChange={(e) =>
                      setNewPlayerPos(e.target.value as 'GR' | 'DEF' | 'MED' | 'AV')
                    }
                    className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2 py-1.5 text-xs font-bold text-[var(--ink)]"
                  >
                    <option value="GR">{C.positions.GR}</option>
                    <option value="DEF">{C.positions.DEF}</option>
                    <option value="MED">{C.positions.MED}</option>
                    <option value="AV">{C.positions.AV}</option>
                  </select>
                  <input
                    type="text"
                    value={newPlayerName}
                    onChange={(e) => setNewPlayerName(e.target.value)}
                    placeholder={C.playerCol}
                    className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-xs text-[var(--ink)]"
                  />
                  <button
                    type="button"
                    onClick={handleAddDraftPlayer}
                    className="inline-flex items-center justify-center gap-1 rounded-lg bg-[var(--tint)] px-3 py-1.5 text-xs font-bold text-[var(--ink)] hover:bg-[var(--yellow)] hover:text-[var(--on-accent)] cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>{C.addPlayer}</span>
                  </button>
                </div>
              </section>

              {/* Manual Honours */}
              <section className="space-y-3 rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-4">
                <h3 className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[var(--muted)]">
                  <Trophy className="h-3.5 w-3.5 text-[var(--orange)]" />
                  <span>{C.honoursSection}</span>
                </h3>
                <div className="space-y-1.5">
                  {draftHonours.map((h) => (
                    <div
                      key={h.id}
                      className="flex items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5"
                    >
                      <input
                        type="text"
                        value={h.title}
                        onChange={(e) =>
                          setDraftHonours((prev) =>
                            prev.map((x) => (x.id === h.id ? { ...x, title: e.target.value } : x))
                          )
                        }
                        className="min-w-0 flex-1 rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2.5 py-1 text-xs font-semibold text-[var(--ink)]"
                      />
                      <input
                        type="text"
                        value={h.year}
                        onChange={(e) =>
                          setDraftHonours((prev) =>
                            prev.map((x) => (x.id === h.id ? { ...x, year: e.target.value } : x))
                          )
                        }
                        className="w-20 rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2 py-1 text-center font-mono-num text-xs text-[var(--ink)]"
                      />
                      <button
                        type="button"
                        onClick={() => setDraftHonours((prev) => prev.filter((x) => x.id !== h.id))}
                        className="p-1 text-[var(--muted)] hover:text-[var(--orange-ink)] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_90px_auto]">
                  <input
                    type="text"
                    value={newHonourTitle}
                    onChange={(e) => setNewHonourTitle(e.target.value)}
                    placeholder={C.titlePlaceholder}
                    className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-xs text-[var(--ink)]"
                  />
                  <input
                    type="text"
                    value={newHonourYear}
                    onChange={(e) => setNewHonourYear(e.target.value)}
                    placeholder={C.yearPlaceholder}
                    className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5 text-center font-mono-num text-xs text-[var(--ink)]"
                  />
                  <button
                    type="button"
                    onClick={handleAddDraftHonour}
                    className="inline-flex items-center justify-center gap-1 rounded-lg bg-[var(--tint)] px-3 py-1.5 text-xs font-bold text-[var(--ink)] hover:bg-[var(--yellow)] hover:text-[var(--on-accent)] cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>{C.addHonour}</span>
                  </button>
                </div>
              </section>
            </div>

            <div className="flex justify-end gap-2 border-t border-[var(--line)] px-5 py-4 sm:px-6">
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                className="rounded-xl border border-[var(--line)] px-4 py-2 text-sm font-semibold text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer"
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
          </form>
        </div>
      )}
    </div>
  );
}
