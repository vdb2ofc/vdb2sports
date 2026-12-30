import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowRight,
  BarChart3,
  Calendar,
  Clock,
  ExternalLink,
  MapPin,
  Radio,
  Shield,
  Sliders,
  Tv,
  Users,
} from 'lucide-react';
import { CompLogo, TeamBadge } from '../components/Badges';
import { editionLabel, formatFullDate, formatTime, stageLabel } from '../data/engine';
import { resolveEdition } from '../data/seedData';
import { useAuth } from '../lib/AuthContext';
import { subscribeLiveMatch, type LiveMatchBroadcast } from '../lib/liveSync';
import { resolveTurfSurface } from '../simulation/buttonEngine';
import type { Competition, Lang, Match, ResolvedEdition, Team, UniverseData } from '../types/sports';

export interface SelectedFixtureTarget {
  compId: string;
  year: number;
  matchId: string;
}

interface LiveHubViewProps {
  universe: UniverseData;
  lang: Lang;
  onSelectTeam?: (teamId: string) => void;
  onOpenModeratorPanel: (fixture?: SelectedFixtureTarget | null) => void;
  onOpenCoachPanel: (fixture?: SelectedFixtureTarget | null) => void;
}

interface QueuedFixture {
  key: string;
  comp: Competition;
  year: number;
  ed: ResolvedEdition;
  match: Match;
  home: Team;
  away: Team;
  stageText: string;
  roundNumber: number;
  stadium: string;
  turfLabel: string;
}

interface CompQueueGroup {
  comp: Competition;
  year: number;
  nextRoundTitle: string;
  fixtures: QueuedFixture[];
  totalPending: number;
}

const PHASE_LABELS: Record<Lang, Record<string, string>> = {
  pt: {
    prematch: 'Pré-jogo',
    first_half: '1.ª Parte',
    halftime: 'Intervalo',
    second_half: '2.ª Parte',
    penalties: 'Grandes Penalidades',
    fulltime: 'Terminado',
    idle: 'Aguardando início',
  },
  en: {
    prematch: 'Pre-match',
    first_half: '1st Half',
    halftime: 'Half-time',
    second_half: '2nd Half',
    penalties: 'Penalties',
    fulltime: 'Full-time',
    idle: 'Waiting',
  },
  es: {
    prematch: 'Previa',
    first_half: '1.ª Parte',
    halftime: 'Descanso',
    second_half: '2.ª Parte',
    penalties: 'Penaltis',
    fulltime: 'Finalizado',
    idle: 'En espera',
  },
};

const COPY = {
  pt: {
    eyebrow: 'Fase de testes · Tenika 7×7',
    title: 'Em direto & Fila de jogos',
    subtitle: 'Acompanha os jogos a decorrer agora e explora os detalhes da próxima jornada de cada competição.',
    hubTab: 'Em direto & Fila',
    modPanelTab: 'Painel de Simulação & Testes',
    liveNow: 'Em direto agora',
    noLive: 'Nenhum jogo em direto neste momento.',
    noLiveHint: 'Consulta a fila abaixo para ver os próximos encontros agendados.',
    openLiveBtn: 'Abrir painel de teste',
    openCoachBtn: 'Controlar a minha equipa',
    watchYouTube: 'Ver transmissão no YouTube',
    viewDetails: 'Ver detalhes',
    hideDetails: 'Ocultar detalhes',
    stats: 'Estatísticas ao vivo',
    timeline: 'Últimos lances',
    noEvents: 'Ainda sem lances registados.',
    queueTitle: 'Fila de jogos · Próxima jornada',
    allComps: 'Todas as competições',
    noQueue: 'Sem jogos pendentes nas competições atuais.',
    myTeamTag: 'A tua equipa',
    simulateBtn: 'Simular no painel',
    coachPanelBtn: 'Abrir painel da minha equipa',
    matchCount: '{n} jogo(s) na próxima jornada',
    morePending: '+{n} jogo(s) depois',
    dateTbd: 'Data por definir',
    naturalTurf: 'Relva natural',
    artificialTurf: 'Relvado artificial',
    spectatorNote: 'Modo espectador: acompanha o placar ao vivo e a fila de jogos.',
    coachNote: 'Modo treinador: podes abrir o painel de controlo quando a tua equipa entrar em campo.',
    shots: 'Remates',
    onTarget: 'À baliza',
    possession: 'Posse',
    passes: 'Passes',
    fouls: 'Faltas',
    reds: 'Vermelhos',
    corners: 'Cantos',
  },
  en: {
    eyebrow: 'Testing phase · Tenika 7v7',
    title: 'Live & Match Queue',
    subtitle: 'Follow matches happening right now and inspect the next upcoming round of each competition.',
    hubTab: 'Live & Queue',
    modPanelTab: 'Simulation & Test Panel',
    liveNow: 'Live now',
    noLive: 'No match is live right now.',
    noLiveHint: 'Browse the queue below to check upcoming scheduled fixtures.',
    openLiveBtn: 'Open test panel',
    openCoachBtn: 'Control my team',
    watchYouTube: 'Watch on YouTube',
    viewDetails: 'View details',
    hideDetails: 'Hide details',
    stats: 'Live stats',
    timeline: 'Latest events',
    noEvents: 'No events logged yet.',
    queueTitle: 'Match queue · Next round',
    allComps: 'All competitions',
    noQueue: 'No upcoming unplayed fixtures across current competitions.',
    myTeamTag: 'Your team',
    simulateBtn: 'Simulate in panel',
    coachPanelBtn: 'Open my team panel',
    matchCount: '{n} fixture(s) next round',
    morePending: '+{n} later',
    dateTbd: 'Date TBD',
    naturalTurf: 'Natural grass',
    artificialTurf: 'Artificial turf',
    spectatorNote: 'Spectator view: follow the live scoreboard and upcoming queue.',
    coachNote: 'Coach view: you can open the control panel whenever your team is playing.',
    shots: 'Shots',
    onTarget: 'On target',
    possession: 'Possession',
    passes: 'Passes',
    fouls: 'Fouls',
    reds: 'Red cards',
    corners: 'Corners',
  },
  es: {
    eyebrow: 'Fase de pruebas · Tenika 7×7',
    title: 'En directo y Cola de partidos',
    subtitle: 'Sigue los partidos en curso y consulta los detalles de la próxima jornada de cada competición.',
    hubTab: 'En directo y Cola',
    modPanelTab: 'Panel de Simulación y Pruebas',
    liveNow: 'En directo ahora',
    noLive: 'No hay partidos en directo en este momento.',
    noLiveHint: 'Consulta la cola de abajo para ver los próximos encuentros.',
    openLiveBtn: 'Abrir panel de prueba',
    openCoachBtn: 'Controlar mi equipo',
    watchYouTube: 'Ver en YouTube',
    viewDetails: 'Ver detalles',
    hideDetails: 'Ocultar detalles',
    stats: 'Estadísticas en vivo',
    timeline: 'Últimos lances',
    noEvents: 'Sin lances registrados todavía.',
    queueTitle: 'Cola de partidos · Próxima jornada',
    allComps: 'Todas las competiciones',
    noQueue: 'Sin partidos pendientes en las competiciones actuales.',
    myTeamTag: 'Tu equipo',
    simulateBtn: 'Simular en panel',
    coachPanelBtn: 'Abrir panel de mi equipo',
    matchCount: '{n} partido(s) en la próxima jornada',
    morePending: '+{n} después',
    dateTbd: 'Fecha por definir',
    naturalTurf: 'Césped natural',
    artificialTurf: 'Césped artificial',
    spectatorNote: 'Vista espectador: sigue el marcador en vivo y la cola de partidos.',
    coachNote: 'Vista entrenador: puedes abrir el panel de control cuando juegue tu equipo.',
    shots: 'Tiros',
    onTarget: 'A puerta',
    possession: 'Posesión',
    passes: 'Pases',
    fouls: 'Faltas',
    reds: 'Rojas',
    corners: 'Córners',
  },
};

export function LiveHubView({
  universe,
  lang,
  onSelectTeam,
  onOpenModeratorPanel,
  onOpenCoachPanel,
}: LiveHubViewProps) {
  const C = COPY[lang];
  const { isModerator, isApprovedCoach, coachApp } = useAuth();
  const coachTeamId = isApprovedCoach ? coachApp?.assignedTeamId ?? null : null;

  const [liveMatch, setLiveMatch] = useState<LiveMatchBroadcast | null>(null);
  const [selectedCompId, setSelectedCompId] = useState<string>('all');
  const [showLiveDetails, setShowLiveDetails] = useState(true);

  useEffect(() => {
    const unsub = subscribeLiveMatch((m) => {
      setLiveMatch(m);
    });
    return () => unsub();
  }, []);

  const teamById = useMemo(() => {
    const map = new Map<string, Team>();
    universe.teams.forEach((t) => map.set(t.id, t));
    return map;
  }, [universe.teams]);

  // Build next-round queue grouped by competition
  const compQueueGroups = useMemo<CompQueueGroup[]>(() => {
    const groups: CompQueueGroup[] = [];

    for (const comp of universe.competitions) {
      if (!comp.years.length) continue;
      const latestYear = Math.max(...comp.years);
      const ed = resolveEdition(universe, comp, latestYear);
      if (ed.finished) continue;

      const pending = ed.matches.filter((m) => !m.played && m.home && m.away);
      if (pending.length === 0) continue;

      // Pick the earliest unplayed stage/round
      const sorted = pending
        .slice()
        .sort((a, b) => {
          if (a.round !== b.round) return a.round - b.round;
          return (a.date || '').localeCompare(b.date || '');
        });

      const targetStage = sorted[0].stage;
      const targetRound = sorted[0].round;
      const roundMatches = sorted.filter(
        (m) => m.stage === targetStage && m.round === targetRound
      );

      const fixtures: QueuedFixture[] = [];
      for (const m of roundMatches) {
        const home = m.home ? teamById.get(m.home) : undefined;
        const away = m.away ? teamById.get(m.away) : undefined;
        if (!home || !away || home.id === away.id) continue;
        const surface = resolveTurfSurface(home.stadiumSurface);
        fixtures.push({
          key: `${comp.id}|${latestYear}|${m.id}`,
          comp,
          year: latestYear,
          ed,
          match: m,
          home,
          away,
          stageText: stageLabel(m, ed, lang),
          roundNumber: m.round,
          stadium: m.stadium || home.stadium || '',
          turfLabel: surface === 'artificial' ? C.artificialTurf : C.naturalTurf,
        });
      }

      if (fixtures.length > 0) {
        groups.push({
          comp,
          year: latestYear,
          nextRoundTitle: fixtures[0].stageText,
          fixtures,
          totalPending: pending.length,
        });
      }
    }

    return groups;
  }, [universe, teamById, lang, C.artificialTurf, C.naturalTurf]);

  const visibleGroups = useMemo(() => {
    if (selectedCompId === 'all') return compQueueGroups;
    return compQueueGroups.filter((g) => g.comp.id === selectedCompId);
  }, [compQueueGroups, selectedCompId]);

  const liveHomeTeam = liveMatch ? teamById.get(liveMatch.homeId) : undefined;
  const liveAwayTeam = liveMatch ? teamById.get(liveMatch.awayId) : undefined;
  const isLiveActive = Boolean(liveMatch && (liveMatch.isLive || liveMatch.phase === 'fulltime'));
  const isCoachInLiveMatch = Boolean(
    coachTeamId &&
      liveMatch &&
      (liveMatch.homeId === coachTeamId || liveMatch.awayId === coachTeamId)
  );

  const liveTargetFixture: SelectedFixtureTarget | null =
    liveMatch?.compId && liveMatch?.year && liveMatch?.matchId
      ? { compId: liveMatch.compId, year: liveMatch.year, matchId: liveMatch.matchId }
      : null;

  const liveStatRows = liveMatch?.stats
    ? [
        { label: C.possession, h: liveMatch.stats.home.possessionPct, a: liveMatch.stats.away.possessionPct, hd: `${liveMatch.stats.home.possessionPct}%`, ad: `${liveMatch.stats.away.possessionPct}%` },
        { label: C.shots, h: liveMatch.stats.home.shots, a: liveMatch.stats.away.shots, hd: String(liveMatch.stats.home.shots), ad: String(liveMatch.stats.away.shots) },
        { label: C.onTarget, h: liveMatch.stats.home.onTarget, a: liveMatch.stats.away.onTarget, hd: String(liveMatch.stats.home.onTarget), ad: String(liveMatch.stats.away.onTarget) },
        { label: C.passes, h: liveMatch.stats.home.passes, a: liveMatch.stats.away.passes, hd: String(liveMatch.stats.home.passes), ad: String(liveMatch.stats.away.passes) },
        { label: C.corners, h: liveMatch.stats.home.corners, a: liveMatch.stats.away.corners, hd: String(liveMatch.stats.home.corners), ad: String(liveMatch.stats.away.corners) },
        { label: C.fouls, h: liveMatch.stats.home.fouls, a: liveMatch.stats.away.fouls, hd: String(liveMatch.stats.home.fouls), ad: String(liveMatch.stats.away.fouls) },
        { label: C.reds, h: liveMatch.stats.home.reds, a: liveMatch.stats.away.reds, hd: String(liveMatch.stats.home.reds), ad: String(liveMatch.stats.away.reds) },
      ]
    : [];

  return (
    <div className="space-y-6">
      {/* Header + Role Switcher */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--orange-ink)]">
            <Radio className="h-3.5 w-3.5 text-red-500 animate-pulse" />
            <span>{C.eyebrow}</span>
          </div>
          <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-[var(--ink)] sm:text-4xl">
            {C.title}
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-[var(--muted)]">{C.subtitle}</p>
        </div>

        {isModerator && (
          <div className="flex items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--surface)] p-1">
            <span className="rounded-lg bg-[var(--yellow)] px-3 py-1.5 text-xs font-bold text-[var(--on-accent)]">
              {C.hubTab}
            </span>
            <button
              type="button"
              onClick={() => onOpenModeratorPanel(null)}
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold text-[var(--ink)] hover:bg-[var(--tint)] cursor-pointer"
            >
              <Sliders className="h-3.5 w-3.5 text-[var(--orange)]" />
              <span>{C.modPanelTab}</span>
            </button>
          </div>
        )}
      </div>

      {/* Role Notice */}
      {!isModerator && (
        <div className="inline-flex items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3.5 py-2 text-xs font-semibold text-[var(--muted)]">
          {isApprovedCoach ? (
            <>
              <Shield className="h-3.5 w-3.5 text-[var(--orange)]" />
              <span>{C.coachNote}</span>
            </>
          ) : (
            <>
              <Users className="h-3.5 w-3.5 text-[var(--orange)]" />
              <span>{C.spectatorNote}</span>
            </>
          )}
        </div>
      )}

      {/* === SECTION 1: LIVE NOW === */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <span
            className={`h-2.5 w-2.5 rounded-full ${
              liveMatch?.isLive ? 'bg-red-500 animate-pulse' : 'bg-[var(--muted)]/40'
            }`}
          />
          <h2 className="font-display text-xl font-extrabold text-[var(--ink)]">{C.liveNow}</h2>
        </div>

        {!isLiveActive || !liveMatch ? (
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-dashed border-[var(--line)] bg-[var(--surface)] p-6">
            <div>
              <div className="font-display text-base font-extrabold text-[var(--ink)]">
                {C.noLive}
              </div>
              <p className="mt-0.5 text-xs text-[var(--muted)]">{C.noLiveHint}</p>
            </div>
            {isModerator && (
              <button
                type="button"
                onClick={() => onOpenModeratorPanel(null)}
                className="inline-flex items-center gap-2 rounded-xl bg-[var(--yellow)] px-4 py-2 text-xs font-bold text-[var(--on-accent)] hover:brightness-95 cursor-pointer"
              >
                <Sliders className="h-3.5 w-3.5" />
                <span>{C.openLiveBtn}</span>
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-hidden rounded-3xl border border-[var(--orange)]/40 bg-[var(--surface)]">
            {/* Scoreboard Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--line)] bg-[var(--tint)]/50 px-5 py-3 text-xs font-bold">
              <div className="flex flex-wrap items-center gap-2">
                {liveMatch.isLive && (
                  <span className="inline-flex items-center gap-1.5 rounded bg-red-600 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-white">
                    <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
                    AO VIVO
                  </span>
                )}
                <span className="text-[var(--ink)]">{liveMatch.compName}</span>
                {liveMatch.stageLabel && (
                  <span className="text-[var(--muted)]">· {liveMatch.stageLabel}</span>
                )}
              </div>
              <div className="flex items-center gap-2 font-mono-num text-[var(--ink)]">
                <span className="text-[var(--orange-ink)]">
                  {PHASE_LABELS[lang][liveMatch.phase] || liveMatch.phase}
                </span>
                <span>· {liveMatch.minuteLabel}</span>
              </div>
            </div>

            {/* Scoreboard Body */}
            <div className="p-5 sm:p-6">
              <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-4">
                {/* Home */}
                <button
                  type="button"
                  onClick={() => onSelectTeam?.(liveMatch.homeId)}
                  className="flex flex-col items-center gap-2 text-center sm:flex-row sm:justify-end sm:text-right cursor-pointer"
                >
                  <div className="min-w-0 order-2 sm:order-1">
                    <div className="truncate font-display text-lg font-extrabold text-[var(--ink)] sm:text-xl">
                      {liveMatch.homeName}
                    </div>
                    {coachTeamId === liveMatch.homeId && (
                      <span className="text-[10px] font-extrabold uppercase text-[var(--orange-ink)]">
                        {C.myTeamTag}
                      </span>
                    )}
                  </div>
                  <div className="order-1 sm:order-2">
                    {liveHomeTeam ? (
                      <TeamBadge team={liveHomeTeam} size="lg" />
                    ) : (
                      <span className="grid h-12 w-12 place-items-center rounded-full bg-[var(--tint)] font-display text-sm font-extrabold text-[var(--ink)]">
                        {liveMatch.homeShort}
                      </span>
                    )}
                  </div>
                </button>

                {/* Score */}
                <div className="text-center">
                  <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg)] px-5 py-2.5 font-mono-num text-3xl font-extrabold tracking-tight text-[var(--ink)] sm:text-4xl">
                    {liveMatch.homeScore} – {liveMatch.awayScore}
                  </div>
                  {liveMatch.penalties && (
                    <div className="mt-1 font-mono-num text-xs font-bold text-[var(--orange-ink)]">
                      Pen. {liveMatch.penalties.home} – {liveMatch.penalties.away}
                    </div>
                  )}
                </div>

                {/* Away */}
                <button
                  type="button"
                  onClick={() => onSelectTeam?.(liveMatch.awayId)}
                  className="flex flex-col items-center gap-2 text-center sm:flex-row sm:justify-start sm:text-left cursor-pointer"
                >
                  {liveAwayTeam ? (
                    <TeamBadge team={liveAwayTeam} size="lg" />
                  ) : (
                    <span className="grid h-12 w-12 place-items-center rounded-full bg-[var(--tint)] font-display text-sm font-extrabold text-[var(--ink)]">
                      {liveMatch.awayShort}
                    </span>
                  )}
                  <div className="min-w-0">
                    <div className="truncate font-display text-lg font-extrabold text-[var(--ink)] sm:text-xl">
                      {liveMatch.awayName}
                    </div>
                    {coachTeamId === liveMatch.awayId && (
                      <span className="text-[10px] font-extrabold uppercase text-[var(--orange-ink)]">
                        {C.myTeamTag}
                      </span>
                    )}
                  </div>
                </button>
              </div>

              {liveMatch.lastEvent && (
                <p className="mt-4 text-center text-xs font-semibold text-[var(--muted)]">
                  {liveMatch.lastEvent}
                </p>
              )}

              {/* Stadium + Action Buttons */}
              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-dashed border-[var(--line)] pt-4">
                <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--muted)]">
                  {liveMatch.stadium && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-[var(--orange)]" />
                      <span>{liveMatch.stadium}</span>
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {liveMatch.youtubeUrl && (
                    <a
                      href={liveMatch.youtubeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-red-500/40 bg-red-600 px-3.5 py-2 text-xs font-bold text-white hover:brightness-95"
                    >
                      <Tv className="h-3.5 w-3.5" />
                      <span>{C.watchYouTube}</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                  {isCoachInLiveMatch && !isModerator && (
                    <button
                      type="button"
                      onClick={() => onOpenCoachPanel(liveTargetFixture)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--yellow)] px-4 py-2 text-xs font-bold text-[var(--on-accent)] hover:brightness-95 cursor-pointer"
                    >
                      <Sliders className="h-3.5 w-3.5" />
                      <span>{C.openCoachBtn}</span>
                    </button>
                  )}
                  {isModerator && (
                    <button
                      type="button"
                      onClick={() => onOpenModeratorPanel(liveTargetFixture)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--yellow)] px-4 py-2 text-xs font-bold text-[var(--on-accent)] hover:brightness-95 cursor-pointer"
                    >
                      <Sliders className="h-3.5 w-3.5" />
                      <span>{C.openLiveBtn}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowLiveDetails((v) => !v)}
                    className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-xs font-bold text-[var(--ink)] hover:border-[var(--orange)] cursor-pointer"
                  >
                    {showLiveDetails ? C.hideDetails : C.viewDetails}
                  </button>
                </div>
              </div>

              {/* Read-only Live Stats & Timeline */}
              {showLiveDetails && (
                <div className="mt-5 grid grid-cols-1 gap-4 border-t border-[var(--line)] pt-5 lg:grid-cols-2">
                  <div className="space-y-3 rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-4">
                    <h3 className="inline-flex items-center gap-1.5 font-display text-sm font-extrabold text-[var(--ink)]">
                      <BarChart3 className="h-4 w-4 text-[var(--orange)]" />
                      <span>{C.stats}</span>
                    </h3>
                    {liveStatRows.length === 0 ? (
                      <p className="text-xs text-[var(--muted)]">{C.noEvents}</p>
                    ) : (
                      <div className="space-y-2.5">
                        {liveStatRows.map((row) => {
                          const total = row.h + row.a;
                          const hPct = total > 0 ? Math.round((row.h / total) * 100) : 50;
                          return (
                            <div key={row.label} className="space-y-1">
                              <div className="flex items-center justify-between text-xs font-bold">
                                <span className="font-mono-num text-[var(--ink)]">{row.hd}</span>
                                <span className="text-[var(--muted)]">{row.label}</span>
                                <span className="font-mono-num text-[var(--ink)]">{row.ad}</span>
                              </div>
                              <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-[var(--tint)]">
                                <div
                                  className="h-full"
                                  style={{
                                    width: `${hPct}%`,
                                    backgroundColor: liveHomeTeam?.c1 || 'var(--yellow)',
                                  }}
                                />
                                <div
                                  className="h-full"
                                  style={{
                                    width: `${100 - hPct}%`,
                                    backgroundColor: liveAwayTeam?.c1 || 'var(--orange)',
                                  }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <div className="space-y-3 rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-4">
                    <h3 className="inline-flex items-center gap-1.5 font-display text-sm font-extrabold text-[var(--ink)]">
                      <Activity className="h-4 w-4 text-[var(--orange)]" />
                      <span>{C.timeline}</span>
                    </h3>
                    {(liveMatch.events ?? []).length === 0 ? (
                      <p className="text-xs text-[var(--muted)]">{C.noEvents}</p>
                    ) : (
                      <ul className="max-h-56 space-y-2 overflow-y-auto pr-1 thin-scroll">
                        {(liveMatch.events ?? []).map((ev, idx) => (
                          <li
                            key={`${ev.min}-${idx}`}
                            className="flex items-start gap-2.5 border-b border-dashed border-[var(--line)] pb-2 text-xs last:border-b-0 last:pb-0"
                          >
                            <span className="w-8 shrink-0 font-mono-num font-bold text-[var(--orange-ink)]">
                              {ev.min}'
                            </span>
                            <span className="text-[var(--ink)]">{ev.text}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </section>

      {/* === SECTION 2: MATCH QUEUE & NEXT ROUND BY COMPETITION === */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 className="font-display text-xl font-extrabold text-[var(--ink)]">{C.queueTitle}</h2>
        </div>

        {/* Competition Selector Tabs */}
        {compQueueGroups.length > 0 && (
          <div className="flex gap-2 overflow-x-auto pb-1 thin-scroll">
            <button
              type="button"
              onClick={() => setSelectedCompId('all')}
              className={`shrink-0 whitespace-nowrap rounded-xl border px-3.5 py-2 text-xs font-bold transition-colors cursor-pointer ${
                selectedCompId === 'all'
                  ? 'border-[var(--yellow)] bg-[var(--yellow)] text-[var(--on-accent)]'
                  : 'border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--orange)]'
              }`}
            >
              {C.allComps} ({compQueueGroups.length})
            </button>
            {compQueueGroups.map((g) => {
              const active = selectedCompId === g.comp.id;
              return (
                <button
                  key={g.comp.id}
                  type="button"
                  onClick={() => setSelectedCompId(g.comp.id)}
                  className={`shrink-0 inline-flex items-center gap-2 whitespace-nowrap rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                    active
                      ? 'border-[var(--orange)] bg-[var(--tint2)] text-[var(--orange-ink)]'
                      : 'border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--orange)]'
                  }`}
                >
                  <CompLogo comp={g.comp} size="sm" />
                  <span>{g.comp.name}</span>
                  <span className="font-mono-num text-[11px] opacity-75">
                    ({g.fixtures.length})
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Next Round Fixture Cards */}
        {visibleGroups.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--line)] bg-[var(--surface)] p-8 text-center text-sm text-[var(--muted)]">
            {C.noQueue}
          </div>
        ) : (
          <div className="space-y-5">
            {visibleGroups.map((group) => (
              <div
                key={`${group.comp.id}-${group.year}`}
                className="overflow-hidden rounded-3xl border border-[var(--line)] bg-[var(--surface)]"
              >
                {/* Competition & Round Header */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--line)] bg-[var(--bg)]/60 px-5 py-3.5">
                  <div className="flex items-center gap-3">
                    <CompLogo comp={group.comp} size="sm" />
                    <div>
                      <div className="font-display text-base font-extrabold text-[var(--ink)]">
                        {group.comp.name}{' '}
                        <span className="font-mono-num text-xs font-bold text-[var(--muted)]">
                          {editionLabel(group.comp, group.year)}
                        </span>
                      </div>
                      <div className="text-xs font-semibold text-[var(--orange-ink)]">
                        {group.nextRoundTitle}
                      </div>
                    </div>
                  </div>
                  <div className="text-xs font-semibold text-[var(--muted)]">
                    {C.matchCount.replace('{n}', String(group.fixtures.length))}
                    {group.totalPending > group.fixtures.length && (
                      <span>
                        {' '}
                        · {C.morePending.replace('{n}', String(group.totalPending - group.fixtures.length))}
                      </span>
                    )}
                  </div>
                </div>

                {/* Round Fixtures Grid */}
                <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3">
                  {group.fixtures.map((fx) => {
                    const isCoachMatch = Boolean(
                      coachTeamId &&
                        (fx.home.id === coachTeamId || fx.away.id === coachTeamId)
                    );
                    const dateLabel = fx.match.date
                      ? formatFullDate(fx.match.date, lang)
                      : C.dateTbd;
                    const timeLabel = fx.match.date
                      ? formatTime(fx.match.date, lang)
                      : '';

                    return (
                      <div
                        key={fx.key}
                        className={`flex flex-col justify-between gap-3 rounded-2xl border p-4 transition-colors ${
                          isCoachMatch
                            ? 'border-[var(--orange)] bg-[var(--tint2)]/40'
                            : 'border-[var(--line)] bg-[var(--bg)]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-[var(--muted)]">
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="h-3 w-3 text-[var(--orange)]" />
                            <span>{dateLabel}</span>
                          </span>
                          <span className="inline-flex items-center gap-1 font-mono-num">
                            {timeLabel && (
                              <>
                                <Clock className="h-3 w-3 text-[var(--orange)]" />
                                <span>{timeLabel}</span>
                              </>
                            )}
                          </span>
                        </div>

                        <div className="space-y-2.5">
                          <button
                            type="button"
                            onClick={() => onSelectTeam?.(fx.home.id)}
                            className="flex w-full items-center justify-between gap-2 text-left hover:text-[var(--orange-ink)] cursor-pointer"
                          >
                            <span className="flex min-w-0 items-center gap-2.5">
                              <TeamBadge team={fx.home} size="sm" />
                              <span className="truncate font-display text-sm font-extrabold text-[var(--ink)]">
                                {fx.home.name}
                              </span>
                            </span>
                            {coachTeamId === fx.home.id && (
                              <span className="shrink-0 text-[10px] font-extrabold uppercase text-[var(--orange-ink)]">
                                {C.myTeamTag}
                              </span>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => onSelectTeam?.(fx.away.id)}
                            className="flex w-full items-center justify-between gap-2 text-left hover:text-[var(--orange-ink)] cursor-pointer"
                          >
                            <span className="flex min-w-0 items-center gap-2.5">
                              <TeamBadge team={fx.away} size="sm" />
                              <span className="truncate font-display text-sm font-extrabold text-[var(--ink)]">
                                {fx.away.name}
                              </span>
                            </span>
                            {coachTeamId === fx.away.id && (
                              <span className="shrink-0 text-[10px] font-extrabold uppercase text-[var(--orange-ink)]">
                                {C.myTeamTag}
                              </span>
                            )}
                          </button>
                        </div>

                        <div className="space-y-2.5 border-t border-dashed border-[var(--line)] pt-2.5 text-[11px] text-[var(--muted)]">
                          <div className="flex flex-wrap items-center justify-between gap-1.5">
                            <span className="inline-flex min-w-0 items-center gap-1">
                              <MapPin className="h-3 w-3 shrink-0 text-[var(--orange)]" />
                              <span className="truncate">{fx.stadium || '—'}</span>
                            </span>
                            <span className="shrink-0 font-semibold">{fx.turfLabel}</span>
                          </div>

                          {isModerator ? (
                            <button
                              type="button"
                              onClick={() =>
                                onOpenModeratorPanel({
                                  compId: fx.comp.id,
                                  year: fx.year,
                                  matchId: fx.match.id,
                                })
                              }
                              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-xs font-bold text-[var(--ink)] hover:border-[var(--orange)] cursor-pointer"
                            >
                              <Sliders className="h-3.5 w-3.5 text-[var(--orange)]" />
                              <span>{C.simulateBtn}</span>
                              <ArrowRight className="h-3 w-3" />
                            </button>
                          ) : isCoachMatch ? (
                            <button
                              type="button"
                              onClick={() =>
                                onOpenCoachPanel({
                                  compId: fx.comp.id,
                                  year: fx.year,
                                  matchId: fx.match.id,
                                })
                              }
                              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[var(--yellow)] px-3 py-1.5 text-xs font-bold text-[var(--on-accent)] hover:brightness-95 cursor-pointer"
                            >
                              <Sliders className="h-3.5 w-3.5" />
                              <span>{C.coachPanelBtn}</span>
                              <ArrowRight className="h-3 w-3" />
                            </button>
                          ) : null}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
