import { useMemo, useState } from 'react';
import { Heart, MapPin, Plus, Search, Trophy } from 'lucide-react';
import { useAuth } from '../lib/AuthContext';
import { computeTeamCareerStats } from '../data/teamStats';
import type { Lang, Team, UniverseData } from '../types/sports';
import { TeamBadge } from '../components/Badges';

interface TeamsDirectoryViewProps {
  universe: UniverseData;
  lang: Lang;
  onSelectTeam: (teamId: string) => void;
  onOpenTeamManager?: () => void;
  onRequireAuth: () => void;
}

const COPY = {
  pt: {
    title: 'Clubes e Seleções',
    subtitle: 'Explora o perfil completo, estádio, plantel, palmarés e jogos de cada equipa do teu universo.',
    searchPlaceholder: 'Procurar clube, seleção ou cidade...',
    all: 'Todas',
    following: 'A seguir',
    nations: 'Seleções',
    newTeam: 'Gerir equipas',
    follow: 'Seguir',
    followingBtn: 'A seguir',
    empty: 'Nenhuma equipa encontrada para este filtro.',
    emptyFollowing: 'Ainda não segues nenhum clube ou seleção. Entra na tua conta e clica em "Seguir".',
    trophies: 'título',
    trophiesPl: 'títulos',
    noStadium: 'Estádio por definir',
  },
  en: {
    title: 'Clubs & Nations',
    subtitle: 'Explore full profiles, home stadiums, squads, trophies and fixtures for every team in your universe.',
    searchPlaceholder: 'Search club, nation or city...',
    all: 'All',
    following: 'Following',
    nations: 'Nations',
    newTeam: 'Manage teams',
    follow: 'Follow',
    followingBtn: 'Following',
    empty: 'No teams match this filter.',
    emptyFollowing: 'You are not following any clubs or nations yet. Sign in and tap "Follow".',
    trophies: 'trophy',
    trophiesPl: 'trophies',
    noStadium: 'Stadium not set',
  },
  es: {
    title: 'Clubes y Selecciones',
    subtitle: 'Explora el perfil completo, estadio, plantilla, palmarés y partidos de cada equipo.',
    searchPlaceholder: 'Buscar club, selección o ciudad...',
    all: 'Todos',
    following: 'Siguiendo',
    nations: 'Selecciones',
    newTeam: 'Gestionar equipos',
    follow: 'Seguir',
    followingBtn: 'Siguiendo',
    empty: 'No hay equipos para este filtro.',
    emptyFollowing: 'Aún no sigues ningún club o selección. Inicia sesión y pulsa "Seguir".',
    trophies: 'título',
    trophiesPl: 'títulos',
    noStadium: 'Estadio por definir',
  },
};

export function TeamsDirectoryView({
  universe,
  lang,
  onSelectTeam,
  onOpenTeamManager,
  onRequireAuth,
}: TeamsDirectoryViewProps) {
  const C = COPY[lang];
  const { user, followedTeamIds, toggleFollowTeam } = useAuth();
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

  const trophyCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    universe.teams.forEach((t) => {
      const stats = computeTeamCareerStats(universe, t);
      counts[t.id] = stats.autoTrophies.length + (t.honours?.length ?? 0);
    });
    return counts;
  }, [universe]);

  const filteredTeams = useMemo(() => {
    const q = search.trim().toLowerCase();
    return universe.teams
      .filter((t: Team) => {
        if (scope === 'following' && !followedTeamIds.includes(t.id)) return false;
        if (scope === 'nations' && t.lg !== 'nations') return false;
        if (scope !== 'all' && scope !== 'following' && scope !== 'nations' && t.lg !== scope) {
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

  const handleFollowClick = async (e: React.MouseEvent, teamId: string) => {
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

  const scopeOptions: { id: string; label: string }[] = [
    { id: 'all', label: C.all },
    { id: 'following', label: `${C.following}${user && followedTeamIds.length > 0 ? ` (${followedTeamIds.length})` : ''}` },
    { id: 'nations', label: C.nations },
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
      {filteredTeams.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--line)] bg-[var(--surface)] p-10 text-center text-sm text-[var(--muted)]">
          {scope === 'following' ? C.emptyFollowing : C.empty}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {filteredTeams.map((tm) => {
            const isFollowing = followedTeamIds.includes(tm.id);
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
                    onClick={(e) => handleFollowClick(e, tm.id)}
                    aria-label={isFollowing ? C.followingBtn : C.follow}
                    title={isFollowing ? C.followingBtn : C.follow}
                    className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors cursor-pointer ${
                      isFollowing
                        ? 'border-[var(--orange)] bg-[var(--tint2)] text-[var(--orange-ink)]'
                        : 'border-[var(--line)] bg-[var(--bg)] text-[var(--muted)] hover:border-[var(--orange)] hover:text-[var(--orange-ink)]'
                    }`}
                  >
                    <Heart className={`h-4 w-4 ${isFollowing ? 'fill-current' : ''}`} />
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-dashed border-[var(--line)] pt-3 text-xs text-[var(--muted)]">
                  <span className="inline-flex min-w-0 items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-[var(--orange)]" />
                    <span className="truncate">
                      {tm.stadium ? tm.stadium : tm.city || C.noStadium}
                    </span>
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
            );
          })}
        </div>
      )}
    </div>
  );
}
