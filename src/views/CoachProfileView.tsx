import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Award,
  BarChart3,
  Briefcase,
  Compass,
  Flag,
  Heart,
  Mail,
  ShieldCheck,
  Sliders,
  Trophy,
  UserCircle2,
  Users,
} from 'lucide-react';
import { TeamBadge } from '../components/Badges';
import { computeTeamCareerStats } from '../data/teamStats';
import { useAuth } from '../lib/AuthContext';
import { normalizeLicenseLevel, PHILOSOPHY_LABELS } from '../simulation/clubPhilosophy';
import type { CoachDirectoryEntry, Lang, Team, UniverseData } from '../types/sports';

type CoachTab = 'overview' | 'stats' | 'history' | 'following';

interface CoachProfileViewProps {
  coach: CoachDirectoryEntry;
  universe: UniverseData;
  coachesDirectory: CoachDirectoryEntry[];
  lang: Lang;
  onBack: () => void;
  onSelectTeam: (teamId: string) => void;
  onSelectCoach: (coachUid: string) => void;
  onOpenMail?: () => void;
  onOpenTactics?: (teamId: string) => void;
  onRequireAuth: () => void;
}

const LICENSE_BADGE_STYLE: Record<string, string> = {
  Amador: 'bg-zinc-500/15 text-zinc-700 dark:text-zinc-200 border-zinc-400/40',
  Iniciante: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-400/40',
  Profissional: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-400/40',
  Mestre: 'bg-[var(--yellow)]/25 text-[var(--ink)] border-[var(--orange)]/50',
};

const COPY = {
  pt: {
    back: 'Treinadores e Clubes',
    follow: 'Seguir',
    following: 'A seguir',
    followers: 'seguidores',
    follower: 'seguidor',
    license: 'Licença',
    experience: 'anos exp.',
    freeAgent: 'Sem clube (Livre)',
    currentJob: 'Trabalho atual',
    philosophy: 'Filosofia de jogo',
    favTactic: 'Tática favorita',
    bio: 'Sobre o treinador',
    noBio: 'Este treinador ainda não adicionou uma apresentação.',
    tabs: {
      overview: 'Visão geral',
      stats: 'Estatísticas',
      history: 'Histórico',
      following: 'A seguir',
    },
    winPct: 'Vitórias',
    matches: 'Jogos',
    record: 'V - E - D',
    titles: 'Títulos',
    clubStatsTitle: 'Rendimento no clube atual',
    noCurrentClub: 'Quando assumir um clube ou seleção, as estatísticas da equipa aparecerão aqui.',
    historyEmpty: 'Ainda não há registos no histórico de trabalhos.',
    followingTeams: 'Clubes e seleções que segue',
    followingCoaches: 'Treinadores que segue',
    noFollowingTeams: 'Este treinador ainda não segue nenhum clube ou seleção.',
    noFollowingCoaches: 'Este treinador ainda não segue outros treinadores.',
    sendEmail: 'Enviar email',
    openTactics: 'Táticas do clube',
  },
  en: {
    back: 'Coaches & Clubs',
    follow: 'Follow',
    following: 'Following',
    followers: 'followers',
    follower: 'follower',
    license: 'License',
    experience: 'yrs exp.',
    freeAgent: 'Free agent',
    currentJob: 'Current role',
    philosophy: 'Playing philosophy',
    favTactic: 'Favorite tactic',
    bio: 'About the coach',
    noBio: 'This coach has not added a bio yet.',
    tabs: {
      overview: 'Overview',
      stats: 'Statistics',
      history: 'History',
      following: 'Following',
    },
    winPct: 'Win rate',
    matches: 'Matches',
    record: 'W - D - L',
    titles: 'Titles',
    clubStatsTitle: 'Current club performance',
    noCurrentClub: 'Once assigned to a club or national team, team stats will appear here.',
    historyEmpty: 'No work history entries yet.',
    followingTeams: 'Clubs & nations followed',
    followingCoaches: 'Coaches followed',
    noFollowingTeams: 'This coach is not following any clubs or nations yet.',
    noFollowingCoaches: 'This coach is not following any other coaches yet.',
    sendEmail: 'Send email',
    openTactics: 'Club tactics',
  },
  es: {
    back: 'Entrenadores y Clubes',
    follow: 'Seguir',
    following: 'Siguiendo',
    followers: 'seguidores',
    follower: 'seguidor',
    license: 'Licencia',
    experience: 'años exp.',
    freeAgent: 'Agente libre',
    currentJob: 'Cargo actual',
    philosophy: 'Filosofía de juego',
    favTactic: 'Táctica favorita',
    bio: 'Sobre el entrenador',
    noBio: 'Este entrenador aún no ha añadido una biografía.',
    tabs: {
      overview: 'Resumen',
      stats: 'Estadísticas',
      history: 'Historial',
      following: 'Siguiendo',
    },
    winPct: 'Victorias',
    matches: 'Partidos',
    record: 'V - E - D',
    titles: 'Títulos',
    clubStatsTitle: 'Rendimiento en el club actual',
    noCurrentClub: 'Cuando asuma un club o selección, las estadísticas aparecerán aquí.',
    historyEmpty: 'Aún no hay registros en el historial.',
    followingTeams: 'Clubes y selecciones que sigue',
    followingCoaches: 'Entrenadores que sigue',
    noFollowingTeams: 'Este entrenador aún no sigue ningún club o selección.',
    noFollowingCoaches: 'Este entrenador aún no sigue a otros entrenadores.',
    sendEmail: 'Enviar correo',
    openTactics: 'Tácticas del club',
  },
};

export function CoachProfileView({
  coach,
  universe,
  coachesDirectory,
  lang,
  onBack,
  onSelectTeam,
  onSelectCoach,
  onOpenMail,
  onOpenTactics,
  onRequireAuth,
}: CoachProfileViewProps) {
  const C = COPY[lang];
  const { user, isModerator, followedCoachIds, getFollowerCount, toggleFollowEntity } = useAuth();
  const [tab, setTab] = useState<CoachTab>('overview');

  const license = normalizeLicenseLevel(coach.licenseLevel);
  const philMeta = PHILOSOPHY_LABELS[lang][coach.preferredPhilosophy] ?? PHILOSOPHY_LABELS[lang].balanced;

  const currentTeam: Team | null = useMemo(
    () =>
      coach.assignedTeamId
        ? universe.teams.find((t) => t.id === coach.assignedTeamId) ?? null
        : null,
    [coach.assignedTeamId, universe.teams]
  );

  const currentTeamStats = useMemo(
    () => (currentTeam ? computeTeamCareerStats(universe, currentTeam) : null),
    [universe, currentTeam]
  );

  const followedTeams = useMemo(
    () =>
      (coach.followedTeamIds ?? [])
        .map((id) => universe.teams.find((t) => t.id === id))
        .filter((t): t is Team => Boolean(t)),
    [coach.followedTeamIds, universe.teams]
  );

  const followedCoaches = useMemo(
    () =>
      (coach.followedCoachIds ?? [])
        .map((uid) => coachesDirectory.find((c) => c.uid === uid))
        .filter((c): c is CoachDirectoryEntry => Boolean(c)),
    [coach.followedCoachIds, coachesDirectory]
  );

  const wins = coach.wins ?? 0;
  const draws = coach.draws ?? 0;
  const losses = coach.losses ?? 0;
  const played = wins + draws + losses;
  const winPct = played > 0 ? Math.round((wins / played) * 100) : 0;
  const titles = coach.titles ?? 0;

  const isFollowing = followedCoachIds.includes(coach.uid);
  const followerCount = getFollowerCount('coach', coach.uid);

  const handleFollow = async () => {
    if (!user) {
      onRequireAuth();
      return;
    }
    try {
      await toggleFollowEntity('coach', coach.uid);
    } catch {
      // Handled optimistically
    }
  };

  return (
    <div className="space-y-6">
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
          {onOpenMail && (user?.uid === coach.uid || isModerator) && (
            <button
              type="button"
              onClick={onOpenMail}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3.5 py-2 text-xs font-bold text-[var(--ink)] hover:border-[var(--orange)] cursor-pointer"
            >
              <Mail className="h-3.5 w-3.5 text-[var(--orange)]" />
              <span>{C.sendEmail}</span>
            </button>
          )}
          {onOpenTactics && currentTeam && (user?.uid === coach.uid || isModerator) && (
            <button
              type="button"
              onClick={() => onOpenTactics(currentTeam.id)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3.5 py-2 text-xs font-bold text-[var(--ink)] hover:border-[var(--orange)] cursor-pointer"
            >
              <Sliders className="h-3.5 w-3.5 text-[var(--orange)]" />
              <span>{C.openTactics}</span>
            </button>
          )}
        </div>
      </div>

      {/* Hero Banner */}
      <section className="overflow-hidden rounded-3xl border border-[var(--line)] bg-[var(--surface)]">
        <div
          className="h-28 w-full sm:h-36"
          style={{
            background: currentTeam
              ? `linear-gradient(120deg, ${currentTeam.c1 || '#FFC72C'} 0%, ${currentTeam.c2 || '#d9480f'} 100%)`
              : 'linear-gradient(120deg, var(--yellow) 0%, var(--orange) 55%, #1f2937 100%)',
          }}
        />
        <div className="px-6 pb-6">
          <div className="-mt-12 mb-4 flex flex-wrap items-end justify-between gap-4">
            <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-full border-4 border-[var(--surface)] bg-[var(--bg)] shadow-md">
              {coach.photoURL ? (
                <img
                  src={coach.photoURL}
                  alt={coach.displayName}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              ) : (
                <UserCircle2 className="h-14 w-14 text-[var(--orange)]" />
              )}
            </div>

            <button
              type="button"
              onClick={handleFollow}
              className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-bold transition-colors cursor-pointer ${
                isFollowing
                  ? 'border-[var(--orange)] bg-[var(--tint2)] text-[var(--orange-ink)]'
                  : 'border-[var(--line)] bg-[var(--bg)] text-[var(--ink)] hover:border-[var(--orange)]'
              }`}
            >
              <Heart className={`h-4 w-4 ${isFollowing ? 'fill-current' : ''}`} />
              <span>{isFollowing ? C.following : C.follow}</span>
              <span className="rounded-md bg-black/5 px-1.5 py-0.5 font-mono-num text-[11px] dark:bg-white/10">
                {followerCount}
              </span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-display text-2xl font-extrabold tracking-tight text-[var(--ink)] sm:text-3xl">
              {coach.displayName}
            </h1>
            <span
              className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wide ${
                LICENSE_BADGE_STYLE[license] ?? LICENSE_BADGE_STYLE.Amador
              }`}
            >
              <ShieldCheck className="h-3 w-3" />
              <span>{license}</span>
            </span>
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-medium text-[var(--muted)]">
            <span className="inline-flex items-center gap-1 font-mono-num text-[var(--ink)]">
              <Mail className="h-3.5 w-3.5 text-[var(--orange)]" />
              <span>{coach.coachEmail}</span>
            </span>
            {coach.nationality && (
              <span className="inline-flex items-center gap-1">
                <Flag className="h-3.5 w-3.5 text-[var(--orange)]" />
                <span>{coach.nationality}</span>
              </span>
            )}
            <span className="inline-flex items-center gap-1">
              <Award className="h-3.5 w-3.5 text-[var(--orange)]" />
              <span>
                {coach.experienceYears} {C.experience}
              </span>
            </span>
            <span className="inline-flex items-center gap-1 font-bold text-[var(--ink)]">
              <Users className="h-3.5 w-3.5 text-[var(--orange)]" />
              <span className="font-mono-num">{followerCount}</span>
              <span>{followerCount === 1 ? C.follower : C.followers}</span>
            </span>
          </div>
        </div>
      </section>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {[
          { label: C.winPct, value: `${winPct}%` },
          { label: C.matches, value: String(played) },
          { label: C.record, value: `${wins}-${draws}-${losses}` },
          { label: C.titles, value: String(titles) },
          { label: C.license, value: license },
          { label: C.followers, value: String(followerCount) },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4"
          >
            <div className="text-[11px] font-bold uppercase tracking-wide text-[var(--muted)]">
              {kpi.label}
            </div>
            <div className="mt-1 truncate font-display text-xl font-extrabold text-[var(--ink)] font-mono-num">
              {kpi.value}
            </div>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1 thin-scroll">
        {(
          [
            { id: 'overview', label: C.tabs.overview },
            { id: 'stats', label: C.tabs.stats },
            { id: 'history', label: C.tabs.history },
            { id: 'following', label: `${C.tabs.following} (${followedTeams.length + followedCoaches.length})` },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`shrink-0 whitespace-nowrap rounded-xl border px-4 py-2 text-xs font-bold transition-colors cursor-pointer ${
              tab === item.id
                ? 'border-[var(--yellow)] bg-[var(--yellow)] text-[var(--on-accent)]'
                : 'border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--orange)]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {tab === 'overview' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {/* Current club */}
          <section className="space-y-3 rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-5">
            <h2 className="inline-flex items-center gap-2 font-display text-lg font-extrabold text-[var(--ink)]">
              <Briefcase className="h-4 w-4 text-[var(--orange)]" />
              <span>{C.currentJob}</span>
            </h2>
            {currentTeam ? (
              <button
                type="button"
                onClick={() => onSelectTeam(currentTeam.id)}
                className="flex w-full items-center gap-3.5 rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-4 text-left hover:border-[var(--orange)] transition-colors cursor-pointer"
              >
                <TeamBadge team={currentTeam} size="lg" />
                <div className="min-w-0">
                  <div className="truncate font-display text-lg font-extrabold text-[var(--ink)]">
                    {currentTeam.name}
                  </div>
                  <div className="text-xs text-[var(--muted)]">
                    {currentTeam.short}
                    {currentTeam.city ? ` · ${currentTeam.city}` : ''}
                    {currentTeam.stadium ? ` · ${currentTeam.stadium}` : ''}
                  </div>
                </div>
              </button>
            ) : (
              <p className="rounded-2xl border border-dashed border-[var(--line)] bg-[var(--bg)] p-5 text-sm text-[var(--muted)]">
                {C.freeAgent}
              </p>
            )}
          </section>

          {/* Philosophy & Favorite Tactic */}
          <section className="space-y-3 rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-5">
            <h2 className="inline-flex items-center gap-2 font-display text-lg font-extrabold text-[var(--ink)]">
              <Compass className="h-4 w-4 text-[var(--orange)]" />
              <span>{C.philosophy}</span>
            </h2>
            <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-4 space-y-1.5">
              <div className="font-display text-base font-extrabold text-[var(--ink)]">
                {philMeta.label}
              </div>
              <p className="text-xs leading-relaxed text-[var(--muted)]">{philMeta.desc}</p>
            </div>
            <div className="flex items-center justify-between rounded-2xl border border-[var(--line)] bg-[var(--bg)] px-4 py-3 text-sm">
              <span className="font-semibold text-[var(--muted)]">{C.favTactic}</span>
              <span className="font-mono-num font-extrabold text-[var(--ink)]">
                {coach.preferredFormation}
              </span>
            </div>
          </section>

          {/* Bio */}
          <section className="space-y-2 rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-5 lg:col-span-2">
            <h2 className="font-display text-lg font-extrabold text-[var(--ink)]">{C.bio}</h2>
            <p className="whitespace-pre-line text-sm leading-relaxed text-[var(--muted)]">
              {coach.bio?.trim() ? coach.bio : C.noBio}
            </p>
          </section>
        </div>
      )}

      {tab === 'stats' && (
        <div className="space-y-4">
          <section className="rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-5 space-y-4">
            <h2 className="inline-flex items-center gap-2 font-display text-lg font-extrabold text-[var(--ink)]">
              <BarChart3 className="h-4 w-4 text-[var(--orange)]" />
              <span>{C.tabs.stats}</span>
            </h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-4">
                <div className="text-xs text-[var(--muted)]">Vitórias</div>
                <div className="font-mono-num text-2xl font-extrabold text-emerald-600 dark:text-emerald-400">
                  {wins}
                </div>
              </div>
              <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-4">
                <div className="text-xs text-[var(--muted)]">Empates</div>
                <div className="font-mono-num text-2xl font-extrabold text-[var(--ink)]">
                  {draws}
                </div>
              </div>
              <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-4">
                <div className="text-xs text-[var(--muted)]">Derrotas</div>
                <div className="font-mono-num text-2xl font-extrabold text-[var(--orange-ink)]">
                  {losses}
                </div>
              </div>
              <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-4">
                <div className="inline-flex items-center gap-1 text-xs text-[var(--muted)]">
                  <Trophy className="h-3.5 w-3.5 text-[var(--orange)]" />
                  <span>{C.titles}</span>
                </div>
                <div className="font-mono-num text-2xl font-extrabold text-[var(--ink)]">
                  {titles}
                </div>
              </div>
            </div>
          </section>

          <section className="rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-5 space-y-3">
            <h3 className="font-display text-base font-extrabold text-[var(--ink)]">
              {C.clubStatsTitle}
            </h3>
            {currentTeam && currentTeamStats ? (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-4">
                  <div className="text-xs text-[var(--muted)]">{C.matches}</div>
                  <div className="font-mono-num text-xl font-extrabold text-[var(--ink)]">
                    {currentTeamStats.played}
                  </div>
                </div>
                <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-4">
                  <div className="text-xs text-[var(--muted)]">{C.record}</div>
                  <div className="font-mono-num text-xl font-extrabold text-[var(--ink)]">
                    {currentTeamStats.wins}-{currentTeamStats.draws}-{currentTeamStats.losses}
                  </div>
                </div>
                <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-4">
                  <div className="text-xs text-[var(--muted)]">{C.winPct}</div>
                  <div className="font-mono-num text-xl font-extrabold text-[var(--ink)]">
                    {currentTeamStats.played > 0
                      ? `${Math.round((currentTeamStats.wins / currentTeamStats.played) * 100)}%`
                      : '0%'}
                  </div>
                </div>
                <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-4">
                  <div className="text-xs text-[var(--muted)]">{C.titles}</div>
                  <div className="font-mono-num text-xl font-extrabold text-[var(--ink)]">
                    {currentTeamStats.autoTrophies.length + (currentTeam.honours?.length ?? 0)}
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-sm text-[var(--muted)]">{C.noCurrentClub}</p>
            )}
          </section>
        </div>
      )}

      {tab === 'history' && (
        <section className="rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-6">
          <h2 className="mb-4 inline-flex items-center gap-2 font-display text-lg font-extrabold text-[var(--ink)]">
            <Briefcase className="h-4 w-4 text-[var(--orange)]" />
            <span>{C.tabs.history}</span>
          </h2>
          {(coach.workHistory ?? []).length === 0 ? (
            <p className="text-sm text-[var(--muted)]">{C.historyEmpty}</p>
          ) : (
            <ol className="relative space-y-5 border-l-2 border-[var(--line)] pl-5">
              {(coach.workHistory ?? []).map((item) => (
                <li key={item.id} className="relative">
                  <span
                    aria-hidden="true"
                    className="absolute -left-[27px] top-1.5 h-3 w-3 rounded-full border-2 border-[var(--surface)] bg-[var(--orange)]"
                  />
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="font-display text-base font-extrabold text-[var(--ink)]">
                      {item.role}
                    </h3>
                    {item.period && (
                      <span className="font-mono-num text-xs font-semibold text-[var(--muted)]">
                        {item.period}
                      </span>
                    )}
                  </div>
                  {item.organization && (
                    <div className="text-xs font-bold text-[var(--orange-ink)]">
                      {item.organization}
                    </div>
                  )}
                  {item.description && (
                    <p className="mt-1 whitespace-pre-line text-sm text-[var(--muted)]">
                      {item.description}
                    </p>
                  )}
                </li>
              ))}
            </ol>
          )}
        </section>
      )}

      {tab === 'following' && (
        <div className="space-y-4">
          <section className="rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-5 space-y-3">
            <h2 className="font-display text-lg font-extrabold text-[var(--ink)]">
              {C.followingTeams} ({followedTeams.length})
            </h2>
            {followedTeams.length === 0 ? (
              <p className="text-sm text-[var(--muted)]">{C.noFollowingTeams}</p>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {followedTeams.map((tm) => (
                  <button
                    key={tm.id}
                    type="button"
                    onClick={() => onSelectTeam(tm.id)}
                    className="flex items-center gap-3 rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-3.5 text-left hover:border-[var(--orange)] transition-colors cursor-pointer"
                  >
                    <TeamBadge team={tm} size="md" />
                    <div className="min-w-0">
                      <div className="truncate font-display text-sm font-extrabold text-[var(--ink)]">
                        {tm.name}
                      </div>
                      <div className="text-[11px] text-[var(--muted)]">
                        {tm.short} · {getFollowerCount('team', tm.id)} {C.followers}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-5 space-y-3">
            <h2 className="font-display text-lg font-extrabold text-[var(--ink)]">
              {C.followingCoaches} ({followedCoaches.length})
            </h2>
            {followedCoaches.length === 0 ? (
              <p className="text-sm text-[var(--muted)]">{C.noFollowingCoaches}</p>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {followedCoaches.map((c) => (
                  <button
                    key={c.uid}
                    type="button"
                    onClick={() => onSelectCoach(c.uid)}
                    className="flex items-center gap-3 rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-3.5 text-left hover:border-[var(--orange)] transition-colors cursor-pointer"
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[var(--surface)]">
                      {c.photoURL ? (
                        <img
                          src={c.photoURL}
                          alt={c.displayName}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <UserCircle2 className="h-6 w-6 text-[var(--orange)]" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="truncate font-display text-sm font-extrabold text-[var(--ink)]">
                        {c.displayName}
                      </div>
                      <div className="text-[11px] text-[var(--muted)]">
                        {normalizeLicenseLevel(c.licenseLevel)} · {getFollowerCount('coach', c.uid)}{' '}
                        {C.followers}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
