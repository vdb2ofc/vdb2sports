import { useMemo, useState } from 'react';
import {
  Briefcase,
  Heart,
  MapPin,
  Plus,
  Search,
  ShieldCheck,
  Trophy,
  UserCircle2,
  Users,
} from 'lucide-react';
import { useAuth } from '../lib/AuthContext';
import { computeTeamCareerStats } from '../data/teamStats';
import { normalizeLicenseLevel, PHILOSOPHY_LABELS } from '../simulation/clubPhilosophy';
import type { CoachDirectoryEntry, Lang, Team, UniverseData } from '../types/sports';
import { TeamBadge } from '../components/Badges';

interface TeamsDirectoryViewProps {
  universe: UniverseData;
  lang: Lang;
  coachesDirectory?: CoachDirectoryEntry[];
  onSelectTeam: (teamId: string) => void;
  onSelectCoach?: (coachUid: string) => void;
  onOpenTeamManager?: () => void;
  onRequireAuth: () => void;
}

const COPY = {
  pt: {
    title: 'Clubes, Seleções e Treinadores',
    subtitle: 'Explora perfis completos, estádios, plantéis, palmarés, seguidores e treinadores aprovados.',
    searchPlaceholder: 'Procurar clube, seleção, cidade ou treinador...',
    all: 'Todas',
    following: 'A seguir',
    nations: 'Seleções',
    coaches: 'Treinadores',
    newTeam: 'Gerir equipas',
    follow: 'Seguir',
    followingBtn: 'A seguir',
    empty: 'Nenhuma equipa encontrada para este filtro.',
    emptyCoaches: 'Nenhum treinador aprovado encontrado.',
    emptyFollowing: 'Ainda não segues nenhum clube ou seleção. Entra na tua conta e clica em "Seguir".',
    trophies: 'título',
    trophiesPl: 'títulos',
    noStadium: 'Estádio por definir',
    freeAgent: 'Sem clube',
  },
  en: {
    title: 'Clubs, Nations & Coaches',
    subtitle: 'Explore full profiles, stadiums, squads, trophies, followers and approved coaches.',
    searchPlaceholder: 'Search club, nation, city or coach...',
    all: 'All',
    following: 'Following',
    nations: 'Nations',
    coaches: 'Coaches',
    newTeam: 'Manage teams',
    follow: 'Follow',
    followingBtn: 'Following',
    empty: 'No teams match this filter.',
    emptyCoaches: 'No approved coaches found.',
    emptyFollowing: 'You are not following any clubs or nations yet. Sign in and tap "Follow".',
    trophies: 'trophy',
    trophiesPl: 'trophies',
    noStadium: 'Stadium not set',
    freeAgent: 'Free agent',
  },
  es: {
    title: 'Clubes, Selecciones y Entrenadores',
    subtitle: 'Explora perfiles completos, estadios, plantillas, palmarés, seguidores y entrenadores.',
    searchPlaceholder: 'Buscar club, selección, ciudad o entrenador...',
    all: 'Todos',
    following: 'Siguiendo',
    nations: 'Selecciones',
    coaches: 'Entrenadores',
    newTeam: 'Gestionar equipos',
    follow: 'Seguir',
    followingBtn: 'Siguiendo',
    empty: 'No hay equipos para este filtro.',
    emptyCoaches: 'No hay entrenadores aprobados.',
    emptyFollowing: 'Aún no sigues ningún club o selección. Inicia sesión y pulsa "Seguir".',
    trophies: 'título',
    trophiesPl: 'títulos',
    noStadium: 'Estadio por definir',
    freeAgent: 'Libre',
  },
};

export function TeamsDirectoryView({
  universe,
  lang,
  coachesDirectory = [],
  onSelectTeam,
  onSelectCoach,
  onOpenTeamManager,
  onRequireAuth,
}: TeamsDirectoryViewProps) {
  const C = COPY[lang];
  const {
    user,
    followedTeamIds,
    followedCoachIds,
    getFollowerCount,
    toggleFollowTeam,
    toggleFollowEntity,
  } = useAuth();
  const [search, setSearch] = useState('');
  const [scope, setScope] = useState<string>('all');

  const leagueComps = useMemo(
    () => universe.competitions.filter((c) => c.cat === 'leagues'),
    [universe.competitions]
  );

  const compNameById = useMemo(() => {
    const map: Record<string, string> = {};
    universe.competitions.forEach((c) => {
      map[c.id] = c.name;
    });
    return map;
  }, [universe.competitions]);

  const teamById = useMemo(() => {
    const map: Record<string, Team> = {};
    universe.teams.forEach((t) => {
      map[t.id] = t;
    });
    return map;
  }, [universe.teams]);

  const trophyCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    universe.teams.forEach((t) => {
      const stats = computeTeamCareerStats(universe, t);
      counts[t.id] = stats.autoTrophies.length + (t.honours?.length ?? 0);
    });
    return counts;
  }, [universe]);

  const filteredTeams = useMemo(() => {
    if (scope === 'coaches') return [];
    const q = search.trim().toLowerCase();
    return universe.teams
      .filter((t: Team) => {
        if (scope === 'following' && !followedTeamIds.includes(t.id)) return false;
        if (scope === 'nations' && t.lg !== 'nations') return false;
        if (
          scope !== 'all' &&
          scope !== 'following' &&
          scope !== 'nations' &&
          scope !== 'coaches' &&
          t.lg !== scope
        ) {
          return false;
        }
        if (!q) return true;
        return (
          t.name.toLowerCase().includes(q) ||
          t.short.toLowerCase().includes(q) ||
          (t.city ?? '').toLowerCase().includes(q) ||
          (t.stadium ?? '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [universe.teams, search, scope, followedTeamIds]);

  const filteredCoaches = useMemo(() => {
    if (scope !== 'coaches') return [];
    const q = search.trim().toLowerCase();
    return coachesDirectory
      .filter((c) => {
        if (!q) return true;
        const assignedName = c.assignedTeamId ? teamById[c.assignedTeamId]?.name ?? '' : '';
        return (
          c.displayName.toLowerCase().includes(q) ||
          c.coachEmail.toLowerCase().includes(q) ||
          normalizeLicenseLevel(c.licenseLevel).toLowerCase().includes(q) ||
          assignedName.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.displayName.localeCompare(b.displayName));
  }, [scope, coachesDirectory, search, teamById]);

  const handleFollowTeamClick = async (e: React.MouseEvent, teamId: string) => {
    e.stopPropagation();
    if (!user) {
      onRequireAuth();
      return;
    }
    try {
      await toggleFollowTeam(teamId);
    } catch {
      // Handled optimistically
    }
  };

  const handleFollowCoachClick = async (e: React.MouseEvent, coachUid: string) => {
    e.stopPropagation();
    if (!user) {
      onRequireAuth();
      return;
    }
    try {
      await toggleFollowEntity('coach', coachUid);
    } catch {
      // Handled optimistically
    }
  };

  const scopeOptions: { id: string; label: string }[] = [
    { id: 'all', label: C.all },
    {
      id: 'following',
      label: `${C.following}${user && followedTeamIds.length > 0 ? ` (${followedTeamIds.length})` : ''}`,
    },
    { id: 'nations', label: C.nations },
    { id: 'coaches', label: `${C.coaches}${coachesDirectory.length > 0 ? ` (${coachesDirectory.length})` : ''}` },
    ...leagueComps.map((c) => ({ id: c.id, label: c.name })),
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-3xl font-extrabold tracking-tight text-[var(--ink)] sm:text-4xl">
            {C.title}
          </h1>
          <p className="max-w-2xl text-sm text-[var(--muted)]">{C.subtitle}</p>
        </div>
        {onOpenTeamManager && (
          <button
            type="button"
            onClick={onOpenTeamManager}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3.5 py-2 text-xs font-bold text-[var(--ink)] hover:border-[var(--orange)] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5 text-[var(--orange)]" />
            <span>{C.newTeam}</span>
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-1.5 overflow-x-auto pb-1 thin-scroll">
          {scopeOptions.map((opt) => {
            const active = scope === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setScope(opt.id)}
                className={`shrink-0 whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                  active
                    ? 'border-[var(--yellow)] bg-[var(--yellow)] text-[var(--on-accent)]'
                    : 'border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--orange)]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <label className="relative flex items-center sm:w-72">
          <Search className="pointer-events-none absolute left-3 h-4 w-4 text-[var(--muted)]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={C.searchPlaceholder}
            className="w-full rounded-xl border border-[var(--line)] bg-[var(--surface)] py-2 pl-9 pr-3 text-sm text-[var(--ink)] placeholder:text-[var(--muted)]"
          />
        </label>
      </div>

      {/* Grid */}
      {scope === 'coaches' ? (
        filteredCoaches.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--line)] bg-[var(--surface)] p-10 text-center text-sm text-[var(--muted)]">
            {C.emptyCoaches}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {filteredCoaches.map((coach) => {
              const isFollowing = followedCoachIds.includes(coach.uid);
              const followers = getFollowerCount('coach', coach.uid);
              const license = normalizeLicenseLevel(coach.licenseLevel);
              const team = coach.assignedTeamId ? teamById[coach.assignedTeamId] : undefined;
              const philLabel =
                PHILOSOPHY_LABELS[lang][coach.preferredPhilosophy]?.label ?? coach.preferredPhilosophy;

              return (
                <div
                  key={coach.uid}
                  role="button"
                  tabIndex={0}
                  onClick={() => onSelectCoach?.(coach.uid)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectCoach?.(coach.uid);
                    }
                  }}
                  className="group flex flex-col justify-between gap-4 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 text-left transition-colors hover:border-[var(--orange)] cursor-pointer"
                  style={{ borderTopWidth: '4px', borderTopColor: team?.c1 || 'var(--orange)' }}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[var(--line)] bg-[var(--bg)]">
                        {coach.photoURL ? (
                          <img
                            src={coach.photoURL}
                            alt={coach.displayName}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <UserCircle2 className="h-7 w-7 text-[var(--orange)]" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <h2 className="truncate font-display text-lg font-extrabold text-[var(--ink)] group-hover:text-[var(--orange-ink)]">
                          {coach.displayName}
                        </h2>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-[var(--muted)]">
                          <span className="inline-flex items-center gap-1 rounded bg-[var(--yellow)]/25 px-1.5 py-0.5 text-[10px] font-extrabold uppercase text-[var(--ink)]">
                            <ShieldCheck className="h-3 w-3 text-[var(--orange)]" />
                            <span>{license}</span>
                          </span>
                          <span>· {coach.preferredFormation}</span>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => handleFollowCoachClick(e, coach.uid)}
                      aria-label={isFollowing ? C.followingBtn : C.follow}
                      title={isFollowing ? C.followingBtn : C.follow}
                      className={`inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border px-2 text-xs font-bold transition-colors cursor-pointer ${
                        isFollowing
                          ? 'border-[var(--orange)] bg-[var(--tint2)] text-[var(--orange-ink)]'
                          : 'border-[var(--line)] bg-[var(--bg)] text-[var(--muted)] hover:border-[var(--orange)] hover:text-[var(--orange-ink)]'
                      }`}
                    >
                      <Heart className={`h-3.5 w-3.5 ${isFollowing ? 'fill-current' : ''}`} />
                      <span className="font-mono-num">{followers}</span>
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-dashed border-[var(--line)] pt-3 text-xs text-[var(--muted)]">
                    <span className="inline-flex min-w-0 items-center gap-1.5">
                      <Briefcase className="h-3.5 w-3.5 shrink-0 text-[var(--orange)]" />
                      <span className="truncate font-semibold text-[var(--ink)]">
                        {team ? team.name : C.freeAgent}
                      </span>
                    </span>
                    <span className="truncate">{philLabel}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : filteredTeams.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--line)] bg-[var(--surface)] p-10 text-center text-sm text-[var(--muted)]">
          {scope === 'following' ? C.emptyFollowing : C.empty}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {filteredTeams.map((tm) => {
            const isFollowing = followedTeamIds.includes(tm.id);
            const followers = getFollowerCount('team', tm.id);
            const tCount = trophyCounts[tm.id] ?? 0;
            const originLabel =
              tm.lg === 'nations'
                ? C.nations
                : tm.lg
                  ? compNameById[tm.lg] ?? tm.lg
                  : '';

            return (
              <div
                key={tm.id}
                role="button"
                tabIndex={0}
                onClick={() => onSelectTeam(tm.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectTeam(tm.id);
                  }
                }}
                className="group relative flex flex-col justify-between gap-4 overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 text-left transition-colors hover:border-[var(--orange)] cursor-pointer"
                style={{ borderTopWidth: '4px', borderTopColor: tm.c1 || '#FFC72C' }}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3.5">
                    <TeamBadge team={tm} size="lg" />
                    <div className="min-w-0">
                      <h2 className="truncate font-display text-lg font-extrabold text-[var(--ink)] group-hover:text-[var(--orange-ink)]">
                        {tm.name}
                      </h2>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-[var(--muted)]">
                        <span className="font-mono-num font-bold">{tm.short}</span>
                        {originLabel && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="truncate">{originLabel}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => handleFollowTeamClick(e, tm.id)}
                    aria-label={isFollowing ? C.followingBtn : C.follow}
                    title={isFollowing ? C.followingBtn : C.follow}
                    className={`inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border px-2 text-xs font-bold transition-colors cursor-pointer ${
                      isFollowing
                        ? 'border-[var(--orange)] bg-[var(--tint2)] text-[var(--orange-ink)]'
                        : 'border-[var(--line)] bg-[var(--bg)] text-[var(--muted)] hover:border-[var(--orange)] hover:text-[var(--orange-ink)]'
                    }`}
                  >
                    <Heart className={`h-3.5 w-3.5 ${isFollowing ? 'fill-current' : ''}`} />
                    <span className="font-mono-num">{followers}</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-dashed border-[var(--line)] pt-3 text-xs text-[var(--muted)]">
                  <span className="inline-flex min-w-0 items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-[var(--orange)]" />
                    <span className="truncate">
                      {tm.stadium ? tm.stadium : tm.city || C.noStadium}
                    </span>
                  </span>
                  <div className="flex shrink-0 items-center gap-2.5">
                    <span className="inline-flex items-center gap-1 font-mono-num font-semibold text-[var(--muted)]">
                      <Users className="h-3.5 w-3.5 text-[var(--orange)]" />
                      <span>{followers}</span>
                    </span>
                    {tCount > 0 && (
                      <span className="inline-flex shrink-0 items-center gap-1 font-mono-num font-bold text-[var(--ink)]">
                        <Trophy className="h-3.5 w-3.5 text-[var(--orange)]" />
                        <span>
                          {tCount} {tCount === 1 ? C.trophies : C.trophiesPl}
                        </span>
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

