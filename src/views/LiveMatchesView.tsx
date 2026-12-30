import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  BarChart3,
  Camera,
  Check,
  Download,
  FastForward,
  Flag,
  MapPin,
  Pause,
  Play,
  RotateCcw,
  Save,
  Shield,
  SkipForward,
  SlidersHorizontal,
  Sparkles,
  Swords,
  Trophy,
  Users,
  Video,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { TeamBadge } from '../components/Badges';
import { LiveButtonPitch } from '../components/LiveButtonPitch';
import { TacticsEditorPanel } from '../components/TacticsEditorPanel';
import { YouTubeLivePanel } from '../components/YouTubeLivePanel';
import { resolveEdition } from '../data/seedData';
import { useAuth } from '../lib/AuthContext';
import { saveTeamTacticsToCloud } from '../lib/coachSync';
import {
  mapSimPhaseToBroadcast,
  publishLiveMatchState,
} from '../lib/liveSync';
import {
  buildStreamWebSocketUrl,
  checkStreamRelayHealth,
  clearYouTubeConnection,
  connectYouTubeAccount,
  createYouTubeLiveSession,
  getCachedYouTubeChannel,
  getCachedYouTubeToken,
  transitionYouTubeBroadcast,
  type YouTubeChannelInfo,
  type YouTubeLiveSession,
} from '../lib/youtubeLive';
import {
  applyTacticsLive,
  clearDecisionDiagnostics,
  createMatchSim,
  DEFAULT_SIM_TUNING,
  HALF_DURATION_SEC,
  resolveTurfSurface,
  SIM_DURATION_SEC,
  skipToNextMoment,
  skipToSecondHalf,
  startKickoff,
  stepMatchSim,
  updateSimTuning,
  type DecisionCounters,
  type DecisionLogEntry,
  type MatchSimState,
  type SimEvent,
  type SimEventKind,
  type SimPhase,
  type SimTuning,
  type TeamMatchStats,
  type TurfSurface,
} from '../simulation/buttonEngine';
import { matchAudio } from '../simulation/matchAudio';
import {
  defaultTacticsForTeam,
  PLAY_STYLE_LABELS,
  resolveTestMatchTeams,
} from '../simulation/tactics';
import type {
  Competition,
  Lang,
  Match,
  StoredEdition,
  Team,
  TeamTactics,
  UniverseData,
} from '../types/sports';

interface LiveMatchesViewProps {
  universe: UniverseData;
  lang: Lang;
  isModerator?: boolean;
  panelMode?: 'moderator' | 'coach';
  coachTeamId?: string | null;
  initialFixture?: { compId: string; year: number; matchId: string } | null;
  onBackToHub?: () => void;
  onUpdateUniverse: (next: UniverseData) => void;
  onSelectTeam?: (teamId: string) => void;
}

type MatchSource =
  | { kind: 'test' }
  | { kind: 'custom' }
  | {
      kind: 'fixture';
      compId: string;
      year: number;
      matchId: string;
      label: string;
      stadium?: string;
    };

type LowerTab = 'tactics' | 'feed' | 'stats' | 'diag';

interface ScheduledFixtureItem {
  key: string;
  comp: Competition;
  year: number;
  match: Match;
  home: Team;
  away: Team;
}

interface SimSnapshot {
  phase: SimPhase;
  half: 1 | 2;
  matchTimeSec: number;
  stoppage1: number;
  stoppage2: number;
  homeScore: number;
  awayScore: number;
  penalties: [number, number] | null;
  turfSurface: TurfSurface;
  noDrawAllowed: boolean;
  events: SimEvent[];
  stats: { home: TeamMatchStats; away: TeamMatchStats };
  lastGoalText: string;
  decisionCounters: DecisionCounters;
  decisionLog: DecisionLogEntry[];
  finalThirdPasses: { home: number; away: number };
}

function takeSnapshot(state: MatchSimState): SimSnapshot {
  return {
    phase: state.phase,
    half: state.half,
    matchTimeSec: state.matchTimeSec,
    stoppage1: state.stoppage1,
    stoppage2: state.stoppage2,
    homeScore: state.homeScore,
    awayScore: state.awayScore,
    penalties: state.penaltyShootout
      ? [state.penaltyShootout.homeScore, state.penaltyShootout.awayScore]
      : null,
    turfSurface: state.turfSurface,
    noDrawAllowed: state.noDrawAllowed,
    events: state.events.slice(0, 60),
    stats: {
      home: { ...state.stats.home },
      away: { ...state.stats.away },
    },
    lastGoalText: state.lastGoalText,
    decisionCounters: { ...state.decisionCounters },
    decisionLog: state.decisionLog.slice(0, 25),
    finalThirdPasses: { ...state.finalThirdPasses },
  };
}

function formatClock(sec: number, half: 1 | 2): { main: string; added: string | null } {
  const cap = half === 1 ? HALF_DURATION_SEC : SIM_DURATION_SEC;
  if (sec > cap) {
    const extraMin = Math.max(1, Math.ceil((sec - cap) / 60));
    return { main: half === 1 ? '30:00' : '60:00', added: `+${extraMin}'` };
  }
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return {
    main: `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`,
    added: null,
  };
}

function eventIcon(kind: SimEventKind) {
  switch (kind) {
    case 'goal':
      return <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[var(--yellow)] text-[10px] font-black text-[var(--on-accent)]">⚽</span>;
    case 'red':
      return <span className="inline-block h-3.5 w-2.5 rounded-[2px] bg-red-600 ring-1 ring-black/20" />;
    case 'yellow':
      return <span className="inline-block h-3.5 w-2.5 rounded-[2px] bg-amber-400 ring-1 ring-black/20" />;
    case 'save':
      return <Shield className="h-3.5 w-3.5 text-sky-500" />;
    case 'corner':
      return <Flag className="h-3.5 w-3.5 text-[var(--orange)]" />;
    case 'throw_in':
      return <Flag className="h-3.5 w-3.5 text-sky-500" />;
    case 'goal_kick':
      return <Shield className="h-3.5 w-3.5 text-emerald-500" />;
    case 'dribble':
      return <Sparkles className="h-3.5 w-3.5 text-sky-500" />;
    case 'post':
      return <Sparkles className="h-3.5 w-3.5 text-amber-500" />;
    case 'halftime':
    case 'fulltime':
    case 'kickoff':
      return <Trophy className="h-3.5 w-3.5 text-[var(--muted)]" />;
    default:
      return <Activity className="h-3.5 w-3.5 text-[var(--muted)]" />;
  }
}

export function LiveMatchesView({
  universe,
  lang,
  isModerator = false,
  panelMode = 'moderator',
  coachTeamId = null,
  initialFixture = null,
  onBackToHub,
  onUpdateUniverse,
  onSelectTeam,
}: LiveMatchesViewProps) {
  const { user, userProfile } = useAuth();
  const isCoachMode = !isModerator && panelMode === 'coach';
  const testPair = useMemo(() => resolveTestMatchTeams(universe), [universe]);

  const upcomingFixtures = useMemo<ScheduledFixtureItem[]>(() => {
    const out: ScheduledFixtureItem[] = [];
    const seen = new Set<string>();
    const teamById = new Map<string, Team>();
    universe.teams.forEach((t) => teamById.set(t.id, t));

    for (const comp of universe.competitions) {
      if (!comp.years.length) continue;
      const latestYear = Math.max(...comp.years);
      const ed = resolveEdition(universe, comp, latestYear);
      if (ed.finished) continue;
      const pending = ed.matches.filter((m) => !m.played && m.home && m.away);
      for (const m of pending) {
        const home = m.home ? teamById.get(m.home) : undefined;
        const away = m.away ? teamById.get(m.away) : undefined;
        if (!home || !away || home.id === away.id) continue;
        const key = `${comp.id}|${latestYear}|${m.id}`;
        if (seen.has(key)) continue;
        seen.add(key);
        out.push({ key, comp, year: latestYear, match: m, home, away });
        if (out.length >= 40) return out;
      }
    }
    return out;
  }, [universe]);

  const [source, setSource] = useState<MatchSource>(() => {
    if (initialFixture) {
      const fx = upcomingFixtures.find(
        (f) =>
          f.comp.id === initialFixture.compId &&
          f.year === initialFixture.year &&
          f.match.id === initialFixture.matchId
      );
      if (fx) {
        return {
          kind: 'fixture',
          compId: fx.comp.id,
          year: fx.year,
          matchId: fx.match.id,
          label: `${fx.comp.abbr} ${fx.year}`,
          stadium: fx.match.stadium,
        };
      }
    }
    return { kind: 'test' };
  });

  useEffect(() => {
    if (!initialFixture) return;
    const fx = upcomingFixtures.find(
      (f) =>
        f.comp.id === initialFixture.compId &&
        f.year === initialFixture.year &&
        f.match.id === initialFixture.matchId
    );
    if (fx) {
      setSource({
        kind: 'fixture',
        compId: fx.comp.id,
        year: fx.year,
        matchId: fx.match.id,
        label: `${fx.comp.abbr} ${fx.year}`,
        stadium: fx.match.stadium,
      });
    }
  }, [initialFixture?.compId, initialFixture?.year, initialFixture?.matchId, upcomingFixtures]);

  const [customHomeId, setCustomHomeId] = useState<string>(testPair.home.id);
  const [customAwayId, setCustomAwayId] = useState<string>(testPair.away.id);

  // Resolve current home & away Team objects
  const matchTeams = useMemo<{
    home: Team;
    away: Team;
    label: string;
    stadium: string;
    fixture?: ScheduledFixtureItem;
  }>(() => {
    if (source.kind === 'fixture') {
      const found = upcomingFixtures.find(
        (f) =>
          f.comp.id === source.compId &&
          f.year === source.year &&
          f.match.id === source.matchId
      );
      if (found) {
        return {
          home: found.home,
          away: found.away,
          label: `${found.comp.name} ${found.year}`,
          stadium: found.match.stadium || found.home.stadium || '',
          fixture: found,
        };
      }
    }
    if (source.kind === 'custom') {
      const home =
        universe.teams.find((t) => t.id === customHomeId) ?? testPair.home;
      const away =
        universe.teams.find((t) => t.id === customAwayId && t.id !== home.id) ??
        universe.teams.find((t) => t.id !== home.id) ??
        testPair.away;
      return {
        home,
        away,
        label:
          lang === 'en'
            ? 'Custom friendly'
            : lang === 'es'
              ? 'Amistoso personalizado'
              : 'Amigável personalizado',
        stadium: home.stadium || '',
      };
    }
    return {
      home: testPair.home,
      away: testPair.away,
      label:
        lang === 'en'
          ? 'Tenika 7v7 · Test match'
          : lang === 'es'
            ? 'Tenika 7×7 · Partido de prueba'
            : 'Tenika 7×7 · Jogo teste',
      stadium: testPair.home.stadium || 'Estádio Real Floris',
    };
  }, [source, upcomingFixtures, universe.teams, customHomeId, customAwayId, testPair, lang]);

  const isFixtureNoDraw = useMemo(() => {
    const fx = matchTeams.fixture;
    if (!fx) return false;
    if (fx.comp.formatConfig?.preset === 'knockout_only') return true;
    const ed = resolveEdition(universe, fx.comp, fx.year);
    const stg = ed.stages.find((s) => s.key === fx.match.stage);
    return stg?.kind === 'ko';
  }, [matchTeams.fixture, universe]);

  const [manualNoDraw, setManualNoDraw] = useState(false);
  const effectiveNoDraw = matchTeams.fixture ? isFixtureNoDraw : manualNoDraw;
  const resolvedTurf = useMemo(
    () => resolveTurfSurface(matchTeams.home.stadiumSurface),
    [matchTeams.home.stadiumSurface]
  );

  // Editable tactics for the two sides currently loaded
  const [homeTactics, setHomeTactics] = useState<TeamTactics>(() =>
    defaultTacticsForTeam(matchTeams.home)
  );
  const [awayTactics, setAwayTactics] = useState<TeamTactics>(() =>
    defaultTacticsForTeam(matchTeams.away)
  );

  // Core mutable simulation ref so 60 FPS canvas loop stays silky smooth
  const simRef = useRef<MatchSimState>(
    createMatchSim(matchTeams.home, matchTeams.away, homeTactics, awayTactics, {
      noDrawAllowed: effectiveNoDraw,
      turfSurface: resolvedTurf,
    })
  );

  const [snapshot, setSnapshot] = useState<SimSnapshot>(() =>
    takeSnapshot(simRef.current)
  );
  const [renderNonce, setRenderNonce] = useState(0);
  const [isRunning, setIsRunning] = useState(false);
  const [speed, setSpeed] = useState<1 | 2 | 4 | 8>(1);
  const [showLines, setShowLines] = useState(true);
  const [showNames, setShowNames] = useState(false);
  const [showVectors, setShowVectors] = useState(true);
  const [dynamicCamera, setDynamicCamera] = useState(true);
  const [soundOn, setSoundOn] = useState(true);
  const [lowerTab, setLowerTab] = useState<LowerTab>('tactics');
  const [savedFixtureKey, setSavedFixtureKey] = useState<string | null>(null);
  const [tuning, setTuning] = useState<SimTuning>(() => ({ ...DEFAULT_SIM_TUNING }));

  // Moderator-only automatic video recording state
  const pitchCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingUrl, setRecordingUrl] = useState<string | null>(null);
  const [recordingFilename, setRecordingFilename] = useState<string>('tenika-jogo.webm');
  const finalizeTimerRef = useRef<number | null>(null);

  const clearFinalizeTimer = useCallback(() => {
    if (finalizeTimerRef.current !== null) {
      window.clearTimeout(finalizeTimerRef.current);
      finalizeTimerRef.current = null;
    }
  }, []);

  const handleCanvasReady = useCallback((canvas: HTMLCanvasElement | null) => {
    pitchCanvasRef.current = canvas;
  }, []);

  const cleanupRecordingUrl = useCallback((url: string | null) => {
    if (url) {
      try {
        URL.revokeObjectURL(url);
      } catch {
        // ignore
      }
    }
  }, []);

  const stopRecording = useCallback(() => {
    const rec = recorderRef.current;
    if (rec && rec.state !== 'inactive') {
      try {
        rec.stop();
      } catch {
        // ignore
      }
    }
    recorderRef.current = null;
    setIsRecording(false);
  }, []);

  const startRecording = useCallback(() => {
    if (!isModerator) return;
    const canvas = pitchCanvasRef.current;
    if (!canvas || typeof MediaRecorder === 'undefined' || !('captureStream' in canvas)) {
      return;
    }
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      return;
    }
    // Clear previous download URL when starting a fresh match recording
    setRecordingUrl((prev) => {
      cleanupRecordingUrl(prev);
      return null;
    });
    recordedChunksRef.current = [];
    try {
      const videoStream = canvas.captureStream(30);
      const tracks: MediaStreamTrack[] = [...videoStream.getVideoTracks()];
      const audioTrack = matchAudio.getRecordingAudioTrack();
      if (audioTrack) tracks.push(audioTrack);
      const combined = new MediaStream(tracks);

      const candidates = [
        'video/webm;codecs=vp9,opus',
        'video/webm;codecs=vp8,opus',
        'video/webm',
      ];
      const mimeType = candidates.find((m) => MediaRecorder.isTypeSupported(m)) || '';
      const recorder = mimeType
        ? new MediaRecorder(combined, { mimeType })
        : new MediaRecorder(combined);

      const safeHome = matchTeams.home.short.replace(/[^a-zA-Z0-9_-]/g, '');
      const safeAway = matchTeams.away.short.replace(/[^a-zA-Z0-9_-]/g, '');
      setRecordingFilename(`${safeHome}-vs-${safeAway}-tenika.webm`);

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          recordedChunksRef.current.push(ev.data);
        }
      };
      recorder.onstop = () => {
        if (recordedChunksRef.current.length > 0) {
          const blob = new Blob(recordedChunksRef.current, {
            type: mimeType || 'video/webm',
          });
          const url = URL.createObjectURL(blob);
          setRecordingUrl(url);
        }
        setIsRecording(false);
      };
      recorder.start(500);
      recorderRef.current = recorder;
      setIsRecording(true);
    } catch {
      setIsRecording(false);
    }
  }, [isModerator, cleanupRecordingUrl, matchTeams.home.short, matchTeams.away.short]);

  // Moderator-only YouTube Live Broadcast & RTMP relay state
  const [ytChannel, setYtChannel] = useState<YouTubeChannelInfo | null>(() =>
    getCachedYouTubeChannel()
  );
  const [ytConnecting, setYtConnecting] = useState(false);
  const [ytRelayAvailable, setYtRelayAvailable] = useState(false);
  const [ytAutoStart, setYtAutoStart] = useState(true);
  const [ytPrivacy, setYtPrivacy] = useState<'public' | 'unlisted' | 'private'>('unlisted');
  const [ytSession, setYtSession] = useState<YouTubeLiveSession | null>(null);
  const [ytIsStreaming, setYtIsStreaming] = useState(false);
  const [ytError, setYtError] = useState<string | null>(null);
  const ytWsRef = useRef<WebSocket | null>(null);
  const ytRecorderRef = useRef<MediaRecorder | null>(null);
  const ytSessionRef = useRef<YouTubeLiveSession | null>(null);
  ytSessionRef.current = ytSession;

  useEffect(() => {
    if (!isModerator) return;
    let active = true;
    checkStreamRelayHealth()
      .then((h) => {
        if (active) setYtRelayAvailable(h.available && h.ffmpeg);
      })
      .catch(() => {
        if (active) setYtRelayAvailable(false);
      });
    return () => {
      active = false;
    };
  }, [isModerator]);

  const stopYouTubeRelayOnly = useCallback(() => {
    const rec = ytRecorderRef.current;
    if (rec && rec.state !== 'inactive') {
      try {
        rec.stop();
      } catch {
        // ignore
      }
    }
    ytRecorderRef.current = null;
    const ws = ytWsRef.current;
    if (ws) {
      try {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'stop' }));
        }
        ws.close();
      } catch {
        // ignore
      }
    }
    ytWsRef.current = null;
    setYtIsStreaming(false);
  }, []);

  const stopYouTubeBroadcast = useCallback(async () => {
    stopYouTubeRelayOnly();
    const activeSession = ytSessionRef.current;
    const token = getCachedYouTubeToken();
    if (activeSession && activeSession.status !== 'complete') {
      setYtSession((prev) => (prev ? { ...prev, status: 'complete' } : null));
      if (token) {
        try {
          await transitionYouTubeBroadcast(token, activeSession.broadcastId, 'complete');
        } catch {
          // auto-stop on YouTube handles closing when stream stops
        }
      }
    }
  }, [stopYouTubeRelayOnly]);

  const startYouTubeRelay = useCallback(
    (session: YouTubeLiveSession) => {
      const canvas = pitchCanvasRef.current;
      const token = getCachedYouTubeToken();
      if (
        !canvas ||
        !token ||
        !ytRelayAvailable ||
        typeof MediaRecorder === 'undefined' ||
        !('captureStream' in canvas)
      ) {
        return;
      }
      stopYouTubeRelayOnly();
      try {
        const ws = new WebSocket(buildStreamWebSocketUrl());
        ytWsRef.current = ws;

        ws.onopen = () => {
          ws.send(
            JSON.stringify({
              type: 'start',
              rtmpUrl: session.rtmpUrl,
              streamKey: session.streamKey,
              accessToken: token,
            })
          );
        };

        ws.onmessage = (ev) => {
          try {
            const msg = JSON.parse(String(ev.data)) as { type?: string; message?: string };
            if (msg.type === 'ready') {
              const videoStream = canvas.captureStream(30);
              const tracks: MediaStreamTrack[] = [...videoStream.getVideoTracks()];
              const audioTrack = matchAudio.getRecordingAudioTrack();
              if (audioTrack) tracks.push(audioTrack);
              const stream = new MediaStream(tracks);
              const mimeType =
                ['video/webm;codecs=vp8,opus', 'video/webm;codecs=vp9,opus', 'video/webm'].find(
                  (m) => MediaRecorder.isTypeSupported(m)
                ) || '';
              const rec = mimeType
                ? new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 2_500_000 })
                : new MediaRecorder(stream);
              rec.ondataavailable = (chunkEv) => {
                if (
                  chunkEv.data &&
                  chunkEv.data.size > 0 &&
                  ytWsRef.current?.readyState === WebSocket.OPEN
                ) {
                  ytWsRef.current.send(chunkEv.data);
                }
              };
              rec.start(250);
              ytRecorderRef.current = rec;
              setYtIsStreaming(true);
              setYtSession((prev) => (prev ? { ...prev, status: 'live' } : null));
              // Best-effort transition to live (enableAutoStart already starts when frames arrive)
              transitionYouTubeBroadcast(token, session.broadcastId, 'live').catch(() => {});
            } else if (msg.type === 'error') {
              setYtError(msg.message || 'Erro no envio da transmissão ao vivo.');
              stopYouTubeRelayOnly();
            }
          } catch {
            // ignore non-JSON
          }
        };

        ws.onerror = () => {
          setYtError('Ligação ao servidor de transmissão interrompida.');
          stopYouTubeRelayOnly();
        };

        ws.onclose = () => {
          setYtIsStreaming(false);
        };
      } catch {
        setYtError('Não foi possível iniciar o envio de vídeo para o YouTube.');
        stopYouTubeRelayOnly();
      }
    },
    [ytRelayAvailable, stopYouTubeRelayOnly]
  );

  const launchYouTubeLive = useCallback(async () => {
    if (!isModerator) return;
    const token = getCachedYouTubeToken();
    if (!token) {
      setYtError('Liga primeiro o canal da VDB2 Sports no YouTube.');
      return;
    }
    setYtError(null);
    try {
      const title = `${matchTeams.home.name} vs ${matchTeams.away.name} · ${matchTeams.label}`;
      const description = `Transmissão ao vivo Tenika 7×7 (2×30') — ${matchTeams.home.name} vs ${matchTeams.away.name}${matchTeams.stadium ? ` · ${matchTeams.stadium}` : ''}.`;
      const created = await createYouTubeLiveSession(token, {
        title,
        description,
        privacyStatus: ytPrivacy,
      });
      setYtSession(created);
      if (ytRelayAvailable) {
        startYouTubeRelay(created);
      }
    } catch (err) {
      setYtError(err instanceof Error ? err.message : 'Erro ao iniciar transmissão no YouTube.');
    }
  }, [
    isModerator,
    matchTeams.home.name,
    matchTeams.away.name,
    matchTeams.label,
    matchTeams.stadium,
    ytPrivacy,
    ytRelayAvailable,
    startYouTubeRelay,
  ]);

  const handleConnectYouTube = async () => {
    setYtConnecting(true);
    setYtError(null);
    try {
      const res = await connectYouTubeAccount();
      setYtChannel(res.channel);
    } catch (err) {
      setYtError(err instanceof Error ? err.message : 'Não foi possível ligar o canal YouTube.');
    } finally {
      setYtConnecting(false);
    }
  };

  const handleDisconnectYouTube = () => {
    stopYouTubeRelayOnly();
    clearYouTubeConnection();
    setYtChannel(null);
    setYtSession(null);
    setYtError(null);
  };

  useEffect(() => {
    return () => {
      clearFinalizeTimer();
      matchAudio.updateCrowdAmbience(false, 0.5, false);
      stopRecording();
      stopYouTubeRelayOnly();
      setRecordingUrl((prev) => {
        cleanupRecordingUrl(prev);
        return null;
      });
    };
  }, [clearFinalizeTimer, stopRecording, stopYouTubeRelayOnly, cleanupRecordingUrl]);

  // Keep live match no-draw flag synced when user toggles it before kickoff
  useEffect(() => {
    simRef.current.noDrawAllowed = effectiveNoDraw;
    setSnapshot(takeSnapshot(simRef.current));
  }, [effectiveNoDraw]);

  const handleToggleSound = () => {
    matchAudio.unlock();
    setSoundOn((prev) => {
      const next = !prev;
      matchAudio.setEnabled(next);
      return next;
    });
  };

  const resetMatch = useCallback(
    (home: Team, away: Team, hTac: TeamTactics, aTac: TeamTactics) => {
      clearFinalizeTimer();
      matchAudio.updateCrowdAmbience(false, 0.5, false);
      stopRecording();
      stopYouTubeRelayOnly();
      setRecordingUrl((prev) => {
        cleanupRecordingUrl(prev);
        return null;
      });
      simRef.current = createMatchSim(home, away, hTac, aTac, {
        noDrawAllowed: effectiveNoDraw,
        turfSurface: resolveTurfSurface(home.stadiumSurface),
      });
      updateSimTuning(simRef.current, tuning);
      setIsRunning(false);
      setSavedFixtureKey(null);
      setSnapshot(takeSnapshot(simRef.current));
      setRenderNonce((n) => n + 1);
    },
    [tuning, effectiveNoDraw, clearFinalizeTimer, stopRecording, stopYouTubeRelayOnly, cleanupRecordingUrl]
  );

  const handleTuningChange = (patch: Partial<SimTuning>) => {
    setTuning((prev) => {
      const next = { ...prev, ...patch };
      updateSimTuning(simRef.current, next);
      return next;
    });
  };

  const handleResetTuning = () => {
    const def = { ...DEFAULT_SIM_TUNING };
    setTuning(def);
    updateSimTuning(simRef.current, def);
  };

  const handleClearDiagnostics = () => {
    clearDecisionDiagnostics(simRef.current);
    setSnapshot(takeSnapshot(simRef.current));
  };

  // When switching fixture / match teams, re-initialize tactics & simulation
  const activePairKey = `${source.kind}:${source.kind === 'fixture' ? source.matchId : ''}:${matchTeams.home.id}:${matchTeams.away.id}`;
  const lastPairKeyRef = useRef(activePairKey);
  useEffect(() => {
    if (lastPairKeyRef.current === activePairKey) return;
    lastPairKeyRef.current = activePairKey;
    const hTac = defaultTacticsForTeam(matchTeams.home);
    const aTac = defaultTacticsForTeam(matchTeams.away);
    setHomeTactics(hTac);
    setAwayTactics(aTac);
    resetMatch(matchTeams.home, matchTeams.away, hTac, aTac);
  }, [activePairKey, matchTeams.home, matchTeams.away, resetMatch]);

  // Fixed-rate simulation loop (throttled React UI snapshots ~7 Hz)
  useEffect(() => {
    if (!isRunning) {
      matchAudio.updateCrowdAmbience(false, 0.5, false);
      return;
    }
    let rafId = 0;
    let lastTs = performance.now();
    let lastUiTs = lastTs;
    let lastEvCount = simRef.current.eventSeq;
    let lastPhase = simRef.current.phase;

    const tick = (now: number) => {
      const dt = (now - lastTs) / 1000;
      lastTs = now;
      stepMatchSim(simRef.current, dt, speed);

      const st = simRef.current;
      const isCrowdActive =
        st.phase === 'playing' ||
        st.phase === 'set_piece' ||
        st.phase === 'goal_celebration' ||
        st.phase === 'penalties';
      matchAudio.updateCrowdAmbience(
        isCrowdActive,
        st.homeDominance,
        st.phase === 'goal_celebration'
      );

      const urgent = st.phase !== lastPhase || st.eventSeq !== lastEvCount;
      if (urgent || now - lastUiTs >= 200) {
        lastUiTs = now;
        lastEvCount = st.eventSeq;
        lastPhase = st.phase;
        setSnapshot(takeSnapshot(st));
        if (st.phase === 'halftime' || st.phase === 'fulltime') {
          setIsRunning(false);
          matchAudio.updateCrowdAmbience(false, 0.5, false);
          if (st.phase === 'fulltime') {
            // Keep recording & live stream running 6.5s so walk-off animation + final stats card are captured!
            clearFinalizeTimer();
            finalizeTimerRef.current = window.setTimeout(() => {
              finalizeTimerRef.current = null;
              stopRecording();
              void stopYouTubeBroadcast();
            }, 6500);
          }
          setRenderNonce((n) => n + 1);
          return;
        }
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isRunning, speed, clearFinalizeTimer, stopRecording, stopYouTubeBroadcast]);

  const handleHomeTacticsChange = (next: TeamTactics) => {
    setHomeTactics(next);
    applyTacticsLive(simRef.current, 'home', next);
    setRenderNonce((n) => n + 1);
  };

  const handleAwayTacticsChange = (next: TeamTactics) => {
    setAwayTactics(next);
    applyTacticsLive(simRef.current, 'away', next);
    setRenderNonce((n) => n + 1);
  };

  // Broadcast live match state to Firestore so spectators & coaches follow in real time
  const lastBroadcastAtRef = useRef<number>(0);
  const lastBroadcastSigRef = useRef<string>('');
  useEffect(() => {
    if (!isModerator || !user) return;
    const isActuallyLive =
      snapshot.phase === 'playing' ||
      snapshot.phase === 'set_piece' ||
      snapshot.phase === 'goal_celebration' ||
      snapshot.phase === 'halftime' ||
      snapshot.phase === 'penalties';
    const shouldPublish = isActuallyLive || snapshot.phase === 'fulltime';
    if (!shouldPublish) return;

    const sig = `${matchTeams.home.id}|${matchTeams.away.id}|${snapshot.phase}|${snapshot.homeScore}-${snapshot.awayScore}|${snapshot.events.length}`;
    const importantChange = sig !== lastBroadcastSigRef.current;
    const now = Date.now();
    if (!importantChange && now - lastBroadcastAtRef.current < 3000) return;

    lastBroadcastSigRef.current = sig;
    lastBroadcastAtRef.current = now;

    const clk = formatClock(snapshot.matchTimeSec, snapshot.half);
    const totalPoss = snapshot.stats.home.possessionSec + snapshot.stats.away.possessionSec;
    const hPoss = totalPoss > 0 ? Math.round((snapshot.stats.home.possessionSec / totalPoss) * 100) : 50;

    void publishLiveMatchState(user.uid, {
      compId: matchTeams.fixture?.comp.id,
      compName: matchTeams.fixture ? matchTeams.fixture.comp.name : matchTeams.label,
      stageLabel: matchTeams.fixture?.match.stage,
      year: matchTeams.fixture?.year,
      matchId: matchTeams.fixture?.match.id,
      homeId: matchTeams.home.id,
      homeName: matchTeams.home.name,
      homeShort: matchTeams.home.short,
      awayId: matchTeams.away.id,
      awayName: matchTeams.away.name,
      awayShort: matchTeams.away.short,
      homeScore: snapshot.homeScore,
      awayScore: snapshot.awayScore,
      penalties: snapshot.penalties
        ? { home: snapshot.penalties[0], away: snapshot.penalties[1] }
        : undefined,
      half: snapshot.half,
      minuteLabel: clk.added ? `${clk.main} ${clk.added}` : clk.main,
      phase: mapSimPhaseToBroadcast(snapshot.phase, snapshot.half),
      isLive: isActuallyLive,
      stadium: matchTeams.stadium || undefined,
      turfSurface: snapshot.turfSurface,
      lastEvent: snapshot.events[0]?.text,
      youtubeUrl: ytSession?.watchUrl,
      events: snapshot.events.slice(0, 20).map((ev) => ({
        min: ev.min,
        kind: ev.kind,
        team: ev.side === 'home' || ev.side === 'away' ? ev.side : 'neutral',
        text: ev.text,
      })),
      stats: {
        home: {
          shots: snapshot.stats.home.shots,
          onTarget: snapshot.stats.home.shotsOnTarget,
          possessionPct: hPoss,
          passes: snapshot.stats.home.passes,
          fouls: snapshot.stats.home.fouls,
          reds: snapshot.stats.home.reds,
          corners: snapshot.stats.home.corners,
        },
        away: {
          shots: snapshot.stats.away.shots,
          onTarget: snapshot.stats.away.shotsOnTarget,
          possessionPct: 100 - hPoss,
          passes: snapshot.stats.away.passes,
          fouls: snapshot.stats.away.fouls,
          reds: snapshot.stats.away.reds,
          corners: snapshot.stats.away.corners,
        },
      },
    });
  }, [
    isModerator,
    user,
    snapshot.phase,
    snapshot.homeScore,
    snapshot.awayScore,
    snapshot.half,
    snapshot.matchTimeSec,
    snapshot.events,
    snapshot.stats,
    snapshot.penalties,
    snapshot.turfSurface,
    matchTeams,
    ytSession?.watchUrl,
  ]);

  const handleSaveTacticsToClub = (teamId: string, tactics: TeamTactics) => {
    const cloned: TeamTactics = {
      ...tactics,
      lineup: tactics.lineup.map((s) => ({ ...s })),
    };
    const nextTeams = universe.teams.map((t) =>
      t.id === teamId ? { ...t, tactics: cloned } : t
    );
    if (user && (isModerator || (isCoachMode && coachTeamId === teamId))) {
      void saveTeamTacticsToCloud({
        teamId,
        tactics: cloned,
        updatedByUid: user.uid,
        updatedByName: userProfile?.displayName || user.displayName || 'Treinador',
      }).catch(() => {
        // Non-blocking cloud save
      });
    }
    if (isModerator) {
      onUpdateUniverse({ ...universe, teams: nextTeams });
    }
  };

  const handleStartOrToggle = () => {
    matchAudio.unlock();
    const st = simRef.current;
    if (st.phase === 'prematch') {
      startKickoff(st);
      if (isModerator) {
        startRecording();
        if (ytChannel && ytAutoStart && !ytSessionRef.current) {
          void launchYouTubeLive();
        }
      }
      setSnapshot(takeSnapshot(st));
      setRenderNonce((n) => n + 1);
      setIsRunning(true);
      return;
    }
    if (st.phase === 'halftime') {
      startKickoff(st);
      setSnapshot(takeSnapshot(st));
      setRenderNonce((n) => n + 1);
      setIsRunning(true);
      return;
    }
    if (st.phase === 'fulltime') {
      resetMatch(matchTeams.home, matchTeams.away, homeTactics, awayTactics);
      startKickoff(simRef.current);
      if (isModerator) {
        // Defer one frame so resetMatch cleanup completes cleanly before new recording starts
        requestAnimationFrame(() => startRecording());
      }
      setSnapshot(takeSnapshot(simRef.current));
      setRenderNonce((n) => n + 1);
      setIsRunning(true);
      return;
    }
    setIsRunning((prev) => !prev);
  };

  const handleSkipHalf = () => {
    matchAudio.unlock();
    skipToSecondHalf(simRef.current);
    setSnapshot(takeSnapshot(simRef.current));
    setRenderNonce((n) => n + 1);
    setIsRunning(true);
  };

  const handleSkipToHighlight = () => {
    skipToNextMoment(simRef.current);
    setSnapshot(takeSnapshot(simRef.current));
    setRenderNonce((n) => n + 1);
    if (simRef.current.phase === 'halftime' || simRef.current.phase === 'fulltime') {
      setIsRunning(false);
      if (simRef.current.phase === 'fulltime') stopRecording();
    }
  };

  const handleSaveFixtureResult = () => {
    const fx = matchTeams.fixture;
    if (!fx) return;
    const st = simRef.current;
    const edKey = `${fx.comp.id}-${fx.year}`;
    const existing = universe.editions[edKey];
    const resolved = resolveEdition(universe, fx.comp, fx.year);

    const baseEd: StoredEdition = existing
      ? {
          ...existing,
          matches: existing.matches.map((m) => ({
            ...m,
            goals: m.goals.map((g) => ({ ...g })),
            redCards: m.redCards ? m.redCards.map((r) => ({ ...r })) : [],
          })),
          isCustom: true,
          updatedAt: new Date().toISOString(),
        }
      : {
          compId: fx.comp.id,
          year: fx.year,
          teamIds: resolved.teams.map((t) => t.id),
          matches: resolved.matches.map((m) => ({
            ...m,
            goals: m.goals.map((g) => ({ ...g })),
            redCards: m.redCards ? m.redCards.map((r) => ({ ...r })) : [],
          })),
          stages: resolved.stages.map((s) => ({ ...s })),
          groups: resolved.groups ? resolved.groups.map((g) => [...g]) : null,
          koKeys: [...resolved.koKeys],
          champion: resolved.champion ?? null,
          finished: resolved.finished,
          isCustom: true,
          updatedAt: new Date().toISOString(),
        };

    const idx = baseEd.matches.findIndex((m) => m.id === fx.match.id);
    if (idx === -1) return;

    baseEd.matches[idx] = {
      ...baseEd.matches[idx],
      played: true,
      hg: st.homeScore,
      ag: st.awayScore,
      pens: st.penaltyShootout
        ? [st.penaltyShootout.homeScore, st.penaltyShootout.awayScore]
        : null,
      goals: st.goalEvents.map((g) => ({ ...g })),
      redCards: st.redCardEvents.map((r) => ({ ...r })),
    };

    onUpdateUniverse({
      ...universe,
      editions: {
        ...universe.editions,
        [edKey]: baseEd,
      },
    });
    setSavedFixtureKey(fx.key);
  };

  const clock = formatClock(snapshot.matchTimeSec, snapshot.half);
  const totalPoss = snapshot.stats.home.possessionSec + snapshot.stats.away.possessionSec;
  const homePossPct =
    totalPoss > 0 ? Math.round((snapshot.stats.home.possessionSec / totalPoss) * 100) : 50;
  const awayPossPct = 100 - homePossPct;

  const phaseBadge = (() => {
    switch (snapshot.phase) {
      case 'prematch':
        return {
          text: lang === 'en' ? 'PRE-MATCH' : lang === 'es' ? 'PRE-PARTIDO' : 'PRÉ-JOGO',
          cls: 'bg-[var(--tint)] text-[var(--muted)]',
          dot: false,
        };
      case 'halftime':
        return {
          text: lang === 'en' ? 'HALF-TIME' : lang === 'es' ? 'DESCANSO' : 'INTERVALO',
          cls: 'bg-amber-500/20 text-amber-700 dark:text-amber-300',
          dot: false,
        };
      case 'fulltime':
        return {
          text: lang === 'en' ? 'FULL-TIME' : lang === 'es' ? 'FINAL' : 'TERMINADO',
          cls: 'bg-[var(--tint)] text-[var(--ink)]',
          dot: false,
        };
      case 'goal_celebration':
        return {
          text: lang === 'en' ? 'GOAL!' : lang === 'es' ? '¡GOL!' : 'GOLO!',
          cls: 'bg-[var(--yellow)] text-[var(--on-accent)]',
          dot: true,
        };
      case 'penalties':
        return {
          text: lang === 'en' ? 'PENALTIES' : lang === 'es' ? 'PENALTIS' : 'PENÁLTIS',
          cls: 'bg-purple-500/20 text-purple-700 dark:text-purple-300',
          dot: true,
        };
      case 'set_piece':
        return {
          text: simRef.current.setPiece?.title || (lang === 'en' ? 'SET PIECE' : 'BOLA PARADA'),
          cls: 'bg-sky-500/15 text-sky-700 dark:text-sky-300',
          dot: true,
        };
      default:
        return {
          text: isRunning
            ? lang === 'en'
              ? 'LIVE'
              : lang === 'es'
                ? 'EN DIRECTO'
                : 'AO VIVO'
            : lang === 'en'
              ? 'PAUSED'
              : lang === 'es'
                ? 'EN PAUSA'
                : 'PAUSADO',
          cls: isRunning
            ? 'bg-red-500/15 text-red-600 dark:text-red-400'
            : 'bg-[var(--tint)] text-[var(--muted)]',
          dot: isRunning,
        };
    }
  })();

  const sortedTeams = useMemo(
    () => [...universe.teams].sort((a, b) => a.name.localeCompare(b.name)),
    [universe.teams]
  );

  const statRows: {
    label: string;
    home: number;
    away: number;
    homeDisplay: string;
    awayDisplay: string;
  }[] = [
    {
      label: lang === 'en' ? 'Possession' : lang === 'es' ? 'Posesión' : 'Posse de bola',
      home: homePossPct,
      away: awayPossPct,
      homeDisplay: `${homePossPct}%`,
      awayDisplay: `${awayPossPct}%`,
    },
    {
      label: lang === 'en' ? 'Shots' : lang === 'es' ? 'Tiros' : 'Remates',
      home: snapshot.stats.home.shots,
      away: snapshot.stats.away.shots,
      homeDisplay: String(snapshot.stats.home.shots),
      awayDisplay: String(snapshot.stats.away.shots),
    },
    {
      label: lang === 'en' ? 'Shots on target' : lang === 'es' ? 'A puerta' : 'Remates no alvo',
      home: snapshot.stats.home.shotsOnTarget,
      away: snapshot.stats.away.shotsOnTarget,
      homeDisplay: String(snapshot.stats.home.shotsOnTarget),
      awayDisplay: String(snapshot.stats.away.shotsOnTarget),
    },
    {
      label: lang === 'en' ? 'Expected goals (xG)' : lang === 'es' ? 'Goles esperados (xG)' : 'xG',
      home: snapshot.stats.home.xg,
      away: snapshot.stats.away.xg,
      homeDisplay: snapshot.stats.home.xg.toFixed(2),
      awayDisplay: snapshot.stats.away.xg.toFixed(2),
    },
    {
      label: lang === 'en' ? 'Passes' : lang === 'es' ? 'Pases' : 'Passes',
      home: snapshot.stats.home.passes,
      away: snapshot.stats.away.passes,
      homeDisplay: `${snapshot.stats.home.passesCompleted}/${snapshot.stats.home.passes}`,
      awayDisplay: `${snapshot.stats.away.passesCompleted}/${snapshot.stats.away.passes}`,
    },
    {
      label: lang === 'en' ? 'Dribbles won' : lang === 'es' ? 'Regates' : 'Dribles (certos)',
      home: snapshot.stats.home.dribblesWon,
      away: snapshot.stats.away.dribblesWon,
      homeDisplay: `${snapshot.stats.home.dribblesWon}/${snapshot.stats.home.dribblesAttempted}`,
      awayDisplay: `${snapshot.stats.away.dribblesWon}/${snapshot.stats.away.dribblesAttempted}`,
    },
    {
      label: lang === 'en' ? 'Tackles' : lang === 'es' ? 'Entradas' : 'Desarmes',
      home: snapshot.stats.home.tackles,
      away: snapshot.stats.away.tackles,
      homeDisplay: String(snapshot.stats.home.tackles),
      awayDisplay: String(snapshot.stats.away.tackles),
    },
    {
      label: lang === 'en' ? 'Saves' : lang === 'es' ? 'Paradas' : 'Defesas',
      home: snapshot.stats.home.saves,
      away: snapshot.stats.away.saves,
      homeDisplay: String(snapshot.stats.home.saves),
      awayDisplay: String(snapshot.stats.away.saves),
    },
    {
      label: lang === 'en' ? 'Corners' : lang === 'es' ? 'Córners' : 'Cantos',
      home: snapshot.stats.home.corners,
      away: snapshot.stats.away.corners,
      homeDisplay: String(snapshot.stats.home.corners),
      awayDisplay: String(snapshot.stats.away.corners),
    },
    {
      label: lang === 'en' ? 'Fouls (5 = red)' : lang === 'es' ? 'Faltas (5 = roja)' : 'Faltas (5 = vermelho)',
      home: snapshot.stats.home.fouls,
      away: snapshot.stats.away.fouls,
      homeDisplay: String(snapshot.stats.home.fouls),
      awayDisplay: String(snapshot.stats.away.fouls),
    },
    {
      label: lang === 'en' ? 'Red cards' : lang === 'es' ? 'Rojas' : 'Cartões vermelhos',
      home: snapshot.stats.home.reds,
      away: snapshot.stats.away.reds,
      homeDisplay: String(snapshot.stats.home.reds),
      awayDisplay: String(snapshot.stats.away.reds),
    },
  ];

  const latestEvent = snapshot.events[0] ?? null;

  return (
    <div className="space-y-5">
      {/* Header Title & Match Picker Strip */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            {onBackToHub && (
              <button
                type="button"
                onClick={onBackToHub}
                className="mb-2 inline-flex items-center gap-1.5 text-xs font-bold text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>
                  {lang === 'en'
                    ? 'Back to Live & Queue'
                    : lang === 'es'
                      ? 'Volver a En directo y Cola'
                      : 'Voltar ao Em direto & Fila'}
                </span>
              </button>
            )}
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--orange-ink)]">
              <span className="h-2 w-2 rounded-full bg-red-500 animate-pulse" />
              {isCoachMode
                ? lang === 'en'
                  ? 'Coach Control Panel'
                  : lang === 'es'
                    ? 'Panel de Control del Entrenador'
                    : 'Painel de Controlo do Treinador'
                : lang === 'en'
                  ? 'Tenika 7v7 · Live Button Simulation'
                  : lang === 'es'
                    ? 'Tenika 7×7 · Simulación en Directo'
                    : 'Tenika 7×7 · Simulação de Botões ao Vivo'}
            </div>
            <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-[var(--ink)] sm:text-3xl">
              {isCoachMode
                ? `${matchTeams.home.name} vs ${matchTeams.away.name}`
                : lang === 'en'
                  ? 'Simulation & Test Panel'
                  : lang === 'es'
                    ? 'Panel de Simulación y Pruebas'
                    : 'Painel de Simulação & Testes'}
            </h1>
          </div>
        </div>

        {/* Match selector pills (moderator only) */}
        {!isCoachMode && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1 thin-scroll">
          <button
            type="button"
            onClick={() => setSource({ kind: 'test' })}
            className={`shrink-0 inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold cursor-pointer whitespace-nowrap transition-colors ${
              source.kind === 'test'
                ? 'border-[var(--yellow)] bg-[var(--yellow)] text-[var(--on-accent)]'
                : 'border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--orange)]'
            }`}
          >
            <Swords className="h-3.5 w-3.5" />
            <span>
              {testPair.home.short} vs {testPair.away.short} ·{' '}
              {lang === 'en' ? 'Test' : lang === 'es' ? 'Prueba' : 'Jogo teste'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setSource({ kind: 'custom' })}
            className={`shrink-0 inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold cursor-pointer whitespace-nowrap transition-colors ${
              source.kind === 'custom'
                ? 'border-[var(--orange)] bg-[var(--tint2)] text-[var(--orange-ink)]'
                : 'border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--orange)]'
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            <span>
              {lang === 'en'
                ? 'Pick any teams'
                : lang === 'es'
                  ? 'Elegir equipos'
                  : 'Escolher equipas'}
            </span>
          </button>

          {upcomingFixtures.map((fx) => {
            const active =
              source.kind === 'fixture' &&
              source.compId === fx.comp.id &&
              source.year === fx.year &&
              source.matchId === fx.match.id;
            return (
              <button
                key={fx.key}
                type="button"
                onClick={() =>
                  setSource({
                    kind: 'fixture',
                    compId: fx.comp.id,
                    year: fx.year,
                    matchId: fx.match.id,
                    label: `${fx.comp.abbr} ${fx.year}`,
                    stadium: fx.match.stadium,
                  })
                }
                className={`shrink-0 inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold cursor-pointer whitespace-nowrap transition-colors ${
                  active
                    ? 'border-[var(--orange)] bg-[var(--tint2)] text-[var(--orange-ink)]'
                    : 'border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--orange)]'
                }`}
              >
                <span className="text-[10px] font-bold uppercase text-[var(--muted)]">
                  {fx.comp.abbr}
                </span>
                <span>
                  {fx.home.short} × {fx.away.short}
                </span>
              </button>
            );
          })}
        </div>
        )}

        {/* Custom matchup picker when active (moderator only) */}
        {!isCoachMode && source.kind === 'custom' && (
          <div className="grid grid-cols-1 gap-3 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
              <span>{lang === 'en' ? 'Home team' : lang === 'es' ? 'Equipo local' : 'Equipa da casa'}</span>
              <select
                value={customHomeId}
                onChange={(e) => setCustomHomeId(e.target.value)}
                className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-sm font-bold text-[var(--ink)]"
              >
                {sortedTeams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.short})
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
              <span>{lang === 'en' ? 'Away team' : lang === 'es' ? 'Equipo visitante' : 'Equipa visitante'}</span>
              <select
                value={customAwayId}
                onChange={(e) => setCustomAwayId(e.target.value)}
                className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-sm font-bold text-[var(--ink)]"
              >
                {sortedTeams.map((t) => (
                  <option key={t.id} value={t.id} disabled={t.id === customHomeId}>
                    {t.name} ({t.short})
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}
      </div>

      {/* Live Broadcast Scoreboard */}
      <section className="rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-4 sm:p-5 shadow-xs">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2 text-[var(--muted)]">
            <span className="font-bold text-[var(--ink)]">{matchTeams.label}</span>
            {matchTeams.stadium && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5 text-[var(--orange)]" />
                {matchTeams.stadium}
              </span>
            )}
            <span
              className={`rounded-md px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide ${
                resolvedTurf === 'artificial'
                  ? 'bg-lime-500/20 text-lime-800 dark:text-lime-300'
                  : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
              }`}
            >
              {resolvedTurf === 'artificial' ? 'Relvado artificial' : 'Relva natural'}
            </span>
            {effectiveNoDraw && (
              <span className="rounded-md bg-purple-500/15 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-purple-700 dark:text-purple-300">
                Empate → Penáltis
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {isModerator && isRecording && (
              <span className="inline-flex items-center gap-1 rounded-full bg-red-600 px-2.5 py-0.5 text-[10px] font-extrabold tracking-wide text-white">
                <Video className="h-3 w-3 animate-pulse" />
                REC
              </span>
            )}
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-extrabold tracking-wide ${phaseBadge.cls}`}
            >
              {phaseBadge.dot && (
                <span className="h-1.5 w-1.5 rounded-full bg-current animate-pulse" />
              )}
              {phaseBadge.text}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 sm:gap-6">
          {/* Home side */}
          <div className="flex min-w-0 items-center justify-end gap-3 text-right">
            <div className="min-w-0">
              <button
                type="button"
                onClick={() => onSelectTeam?.(matchTeams.home.id)}
                className="truncate font-display text-base font-extrabold text-[var(--ink)] hover:text-[var(--orange-ink)] sm:text-xl cursor-pointer max-w-full block ml-auto"
              >
                {matchTeams.home.name}
              </button>
              <div className="mt-0.5 flex flex-wrap items-center justify-end gap-2 text-[11px] font-semibold text-[var(--muted)]">
                <span className="font-mono-num">{homeTactics.formation}</span>
                <span>·</span>
                <span>{PLAY_STYLE_LABELS[lang][homeTactics.style].label}</span>
                {snapshot.stats.home.fouls > 0 && (
                  <span className="inline-flex items-center gap-1 font-mono-num text-[var(--ink)]">
                    <span className="text-[10px] text-[var(--muted)]">F</span>
                    {snapshot.stats.home.fouls}
                  </span>
                )}
                {snapshot.stats.home.reds > 0 && (
                  <span className="inline-flex items-center gap-1 font-mono-num text-red-600">
                    <span className="inline-block h-2.5 w-2 rounded-[1px] bg-red-600" />
                    {snapshot.stats.home.reds}
                  </span>
                )}
              </div>
            </div>
            <TeamBadge team={matchTeams.home} size="lg" />
          </div>

          {/* Score & Clock */}
          <div className="flex flex-col items-center px-2">
            <div className="font-mono-num text-3xl font-extrabold tracking-tight text-[var(--ink)] sm:text-5xl">
              {snapshot.homeScore}
              <span className="mx-1.5 text-[var(--muted)]">–</span>
              {snapshot.awayScore}
            </div>
            {snapshot.penalties && (
              <div className="mt-0.5 rounded-md bg-purple-500/15 px-2 py-0.5 font-mono-num text-[11px] font-extrabold text-purple-700 dark:text-purple-300">
                Penáltis: {snapshot.penalties[0]}–{snapshot.penalties[1]}
              </div>
            )}
            <div className="mt-1 inline-flex items-center gap-1 rounded-lg bg-[var(--tint)] px-2.5 py-0.5 font-mono-num text-xs font-extrabold text-[var(--ink)]">
              <span>{clock.main}</span>
              {clock.added && (
                <span className="text-[var(--orange-ink)]">{clock.added}</span>
              )}
              <span className="ml-1 text-[10px] font-bold text-[var(--muted)]">
                {snapshot.phase === 'penalties' ? 'GP' : snapshot.half === 1 ? '1P' : '2P'}
              </span>
            </div>
          </div>

          {/* Away side */}
          <div className="flex min-w-0 items-center gap-3 text-left">
            <TeamBadge team={matchTeams.away} size="lg" />
            <div className="min-w-0">
              <button
                type="button"
                onClick={() => onSelectTeam?.(matchTeams.away.id)}
                className="truncate font-display text-base font-extrabold text-[var(--ink)] hover:text-[var(--orange-ink)] sm:text-xl cursor-pointer max-w-full block"
              >
                {matchTeams.away.name}
              </button>
              <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] font-semibold text-[var(--muted)]">
                <span className="font-mono-num">{awayTactics.formation}</span>
                <span>·</span>
                <span>{PLAY_STYLE_LABELS[lang][awayTactics.style].label}</span>
                {snapshot.stats.away.fouls > 0 && (
                  <span className="inline-flex items-center gap-1 font-mono-num text-[var(--ink)]">
                    <span className="text-[10px] text-[var(--muted)]">F</span>
                    {snapshot.stats.away.fouls}
                  </span>
                )}
                {snapshot.stats.away.reds > 0 && (
                  <span className="inline-flex items-center gap-1 font-mono-num text-red-600">
                    <span className="inline-block h-2.5 w-2 rounded-[1px] bg-red-600" />
                    {snapshot.stats.away.reds}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Moderator-only recording download banner on fulltime */}
        {isModerator && snapshot.phase === 'fulltime' && recordingUrl && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--ink)]">
              <Video className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>
                Gravação do jogo concluída (visível apenas para o moderador principal).
              </span>
            </div>
            <a
              href={recordingUrl}
              download={recordingFilename}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-extrabold text-white hover:bg-emerald-700 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Descarregar gravação (.webm)</span>
            </a>
          </div>
        )}

        {/* Save simulated fixture result banner (Moderator only) */}
        {isModerator && matchTeams.fixture && snapshot.phase === 'fulltime' && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--yellow)] bg-[var(--tint)] px-4 py-3">
            <div className="text-xs font-semibold text-[var(--ink)]">
              {lang === 'en'
                ? 'Simulation finished! Save this score, goals, and red cards to the competition calendar?'
                : lang === 'es'
                  ? '¡Simulación terminada! ¿Guardar resultado, goles y rojas en el calendario?'
                  : 'Simulação terminada! Queres gravar este resultado, golos e vermelhos no calendário da competição?'}
            </div>
            <button
              type="button"
              disabled={savedFixtureKey === matchTeams.fixture.key}
              onClick={handleSaveFixtureResult}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--yellow)] px-4 py-2 text-xs font-extrabold text-[var(--on-accent)] hover:brightness-95 disabled:opacity-70 cursor-pointer"
            >
              {savedFixtureKey === matchTeams.fixture.key ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  <span>
                    {lang === 'en' ? 'Saved to calendar' : lang === 'es' ? 'Guardado' : 'Gravado no calendário'}
                  </span>
                </>
              ) : (
                <>
                  <Save className="h-3.5 w-3.5" />
                  <span>
                    {lang === 'en'
                      ? 'Save result'
                      : lang === 'es'
                        ? 'Guardar resultado'
                        : 'Gravar resultado no calendário'}
                  </span>
                </>
              )}
            </button>
          </div>
        )}
      </section>

      {/* Moderator-only YouTube Live broadcast integration */}
      {isModerator && (
        <YouTubeLivePanel
          channel={ytChannel}
          connecting={ytConnecting}
          relayAvailable={ytRelayAvailable}
          autoStart={ytAutoStart}
          privacyStatus={ytPrivacy}
          session={ytSession}
          isStreaming={ytIsStreaming}
          error={ytError}
          onConnect={handleConnectYouTube}
          onDisconnect={handleDisconnectYouTube}
          onToggleAutoStart={setYtAutoStart}
          onChangePrivacy={setYtPrivacy}
          onStartManual={() => {
            matchAudio.unlock();
            void launchYouTubeLive();
          }}
          onStopBroadcast={() => void stopYouTubeBroadcast()}
          onClearError={() => setYtError(null)}
        />
      )}

      {/* Centerpiece Button Soccer Canvas */}
      <LiveButtonPitch
        simRef={simRef}
        renderNonce={renderNonce}
        showLines={showLines}
        showNames={showNames}
        showVectors={showVectors}
        dynamicCamera={dynamicCamera}
        lang={lang}
        onStartKickoff={handleStartOrToggle}
        onCanvasReady={handleCanvasReady}
      />

      {/* Playback Controls & Visual Overlay Toggles */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleStartOrToggle}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--yellow)] px-4 py-2 text-xs font-extrabold text-[var(--on-accent)] hover:brightness-95 cursor-pointer"
          >
            {isRunning && snapshot.phase === 'playing' ? (
              <>
                <Pause className="h-3.5 w-3.5" />
                <span>{lang === 'en' ? 'Pause' : lang === 'es' ? 'Pausar' : 'Pausar'}</span>
              </>
            ) : snapshot.phase === 'fulltime' ? (
              <>
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{lang === 'en' ? 'Replay' : lang === 'es' ? 'Repetir' : 'Simular novamente'}</span>
              </>
            ) : snapshot.phase === 'halftime' ? (
              <>
                <Play className="h-3.5 w-3.5" />
                <span>{lang === 'en' ? '2nd half' : lang === 'es' ? '2.ª parte' : '2.ª parte'}</span>
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" />
                <span>
                  {snapshot.phase === 'prematch'
                    ? lang === 'en'
                      ? 'Kick off'
                      : lang === 'es'
                        ? 'Iniciar'
                        : 'Iniciar'
                    : lang === 'en'
                      ? 'Resume'
                      : lang === 'es'
                        ? 'Reanudar'
                        : 'Retomar'}
                </span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() =>
              resetMatch(matchTeams.home, matchTeams.away, homeTactics, awayTactics)
            }
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-xs font-bold text-[var(--ink)] hover:border-[var(--orange)] cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>{lang === 'en' ? 'Reset' : lang === 'es' ? 'Reiniciar' : 'Reiniciar'}</span>
          </button>

          {snapshot.phase !== 'fulltime' && (
            <button
              type="button"
              onClick={handleSkipToHighlight}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-xs font-bold text-[var(--ink)] hover:border-[var(--orange)] cursor-pointer"
            >
              <SkipForward className="h-3.5 w-3.5 text-[var(--orange)]" />
              <span>
                {lang === 'en' ? 'Next play' : lang === 'es' ? 'Sig. jugada' : 'Saltar lance'}
              </span>
            </button>
          )}

          {snapshot.half === 1 && snapshot.phase !== 'fulltime' && (
            <button
              type="button"
              onClick={handleSkipHalf}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-xs font-bold text-[var(--ink)] hover:border-[var(--orange)] cursor-pointer"
            >
              <FastForward className="h-3.5 w-3.5" />
              <span>{lang === 'en' ? 'Skip to 2H' : lang === 'es' ? 'Ir a 2.ª P' : 'Ir p/ 2.ª parte'}</span>
            </button>
          )}
        </div>

        {/* Speed pills */}
        <div className="flex flex-wrap items-center gap-3">
          <div
            className="inline-flex items-center gap-1 rounded-xl bg-[var(--tint)] p-1"
            title={
              lang === 'en'
                ? '1× = 4 match seconds per real second'
                : lang === 'es'
                  ? '1× = 4 seg. de partido por seg. real'
                  : '1× = 4 seg. de jogo por seg. real'
            }
          >
            {([1, 2, 4, 8] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSpeed(s)}
                className={`rounded-lg px-2.5 py-1 font-mono-num text-xs font-extrabold cursor-pointer ${
                  speed === s
                    ? 'bg-[var(--surface)] text-[var(--ink)] shadow-xs'
                    : 'text-[var(--muted)] hover:text-[var(--ink)]'
                }`}
              >
                {s}×
              </button>
            ))}
          </div>
          <span className="hidden text-[11px] font-semibold text-[var(--muted)] xl:inline">
            {speed * 4}s / 1s
          </span>

          {/* Pitch visual & audio toggles */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handleToggleSound}
              title={soundOn ? 'Desligar som' : 'Ligar som'}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                soundOn
                  ? 'border-[var(--orange)] bg-[var(--tint2)] text-[var(--orange-ink)]'
                  : 'border-[var(--line)] bg-[var(--bg)] text-[var(--muted)] hover:text-[var(--ink)]'
              }`}
            >
              {soundOn ? <Volume2 className="h-3 w-3" /> : <VolumeX className="h-3 w-3" />}
              <span>{soundOn ? 'Som' : 'Sem som'}</span>
            </button>
            {!matchTeams.fixture && (
              <button
                type="button"
                onClick={() => setManualNoDraw((v) => !v)}
                className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                  manualNoDraw
                    ? 'border-purple-500 bg-purple-500/15 text-purple-700 dark:text-purple-300'
                    : 'border-[var(--line)] bg-[var(--bg)] text-[var(--muted)] hover:text-[var(--ink)]'
                }`}
              >
                Penáltis no empate
              </button>
            )}
            <button
              type="button"
              onClick={() => setDynamicCamera((v) => !v)}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                dynamicCamera
                  ? 'border-[var(--orange)] bg-[var(--tint2)] text-[var(--orange-ink)]'
                  : 'border-[var(--line)] bg-[var(--bg)] text-[var(--muted)] hover:text-[var(--ink)]'
              }`}
            >
              <Camera className="h-3 w-3" />
              <span>{lang === 'en' ? 'Camera' : lang === 'es' ? 'Cámara' : 'Câmara'}</span>
            </button>
            {(
              [
                [
                  showLines,
                  () => setShowLines((v) => !v),
                  lang === 'en' ? 'Lines' : lang === 'es' ? 'Líneas' : 'Linhas',
                ],
                [
                  showNames,
                  () => setShowNames((v) => !v),
                  lang === 'en' ? 'Names' : lang === 'es' ? 'Nombres' : 'Nomes',
                ],
                [
                  showVectors,
                  () => setShowVectors((v) => !v),
                  lang === 'en' ? 'Vector' : lang === 'es' ? 'Vector' : 'Vetor',
                ],
              ] as const
            ).map(([active, toggle, label]) => (
              <button
                key={label}
                type="button"
                onClick={toggle}
                className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                  active
                    ? 'border-[var(--orange)] bg-[var(--tint2)] text-[var(--orange-ink)]'
                    : 'border-[var(--line)] bg-[var(--bg)] text-[var(--muted)] hover:text-[var(--ink)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Latest live commentary ticker */}
      {latestEvent && (
        <div className="flex items-center gap-2.5 rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-4 py-2.5 text-xs">
          {eventIcon(latestEvent.kind)}
          <span className="font-mono-num font-bold text-[var(--orange-ink)]">
            {latestEvent.min}'
          </span>
          <span className="truncate font-semibold text-[var(--ink)]">{latestEvent.text}</span>
        </div>
      )}

      {/* Lower Panel Tabs: Tactics & Lineup / Commentary / Stats */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2 border-b border-[var(--line)] pb-2">
          {(
            [
              {
                key: 'tactics' as LowerTab,
                icon: SlidersHorizontal,
                label:
                  lang === 'en'
                    ? 'Tactics & Lineups'
                    : lang === 'es'
                      ? 'Tácticas y Alineaciones'
                      : 'Táticas e Escalação',
              },
              {
                key: 'stats' as LowerTab,
                icon: BarChart3,
                label:
                  lang === 'en' ? 'Statistics' : lang === 'es' ? 'Estadísticas' : 'Estatísticas',
              },
              {
                key: 'feed' as LowerTab,
                icon: Activity,
                label:
                  lang === 'en'
                    ? `Commentary (${snapshot.events.length})`
                    : lang === 'es'
                      ? `Relato (${snapshot.events.length})`
                      : `Relato (${snapshot.events.length})`,
              },
              ...(!isCoachMode
                ? [
                    {
                      key: 'diag' as LowerTab,
                      icon: Sparkles,
                      label:
                        lang === 'en'
                          ? 'AI Diagnostics'
                          : lang === 'es'
                            ? 'Diagnóstico IA'
                            : 'Diagnóstico IA',
                    },
                  ]
                : []),
            ]
          ).map((tab) => {
            const Icon = tab.icon;
            const active = lowerTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setLowerTab(tab.key)}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold cursor-pointer transition-colors ${
                  active
                    ? 'bg-[var(--yellow)] text-[var(--on-accent)]'
                    : 'bg-[var(--tint)] text-[var(--muted)] hover:text-[var(--ink)]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Tactics & Lineup Editors (Coach sees only their own team) */}
        {lowerTab === 'tactics' && (
          <div className={`grid grid-cols-1 gap-4 ${isCoachMode ? '' : 'lg:grid-cols-2'}`}>
            {(!isCoachMode || matchTeams.home.id === coachTeamId) && (
              <TacticsEditorPanel
                team={matchTeams.home}
                tactics={homeTactics}
                lang={lang}
                sideLabel={lang === 'en' ? 'Home' : lang === 'es' ? 'Local' : 'Casa'}
                onChange={handleHomeTacticsChange}
                onSaveToClub={handleSaveTacticsToClub}
              />
            )}
            {(!isCoachMode || matchTeams.away.id === coachTeamId) && (
              <TacticsEditorPanel
                team={matchTeams.away}
                tactics={awayTactics}
                lang={lang}
                sideLabel={lang === 'en' ? 'Away' : lang === 'es' ? 'Visitante' : 'Fora'}
                onChange={handleAwayTacticsChange}
                onSaveToClub={handleSaveTacticsToClub}
              />
            )}
          </div>
        )}

        {/* Live Statistics Comparison Bars */}
        {lowerTab === 'stats' && (
          <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5">
            <div className="mb-4 flex items-center justify-between text-xs font-extrabold text-[var(--ink)]">
              <div className="flex items-center gap-2">
                <TeamBadge team={matchTeams.home} size="sm" />
                <span>{matchTeams.home.name}</span>
              </div>
              <div className="flex items-center gap-2">
                <span>{matchTeams.away.name}</span>
                <TeamBadge team={matchTeams.away} size="sm" />
              </div>
            </div>

            <div className="space-y-3.5">
              {statRows.map((row) => {
                const sum = row.home + row.away;
                const hPct = sum > 0 ? Math.round((row.home / sum) * 100) : 50;
                const aPct = 100 - hPct;
                return (
                  <div key={row.label} className="space-y-1">
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span className="font-mono-num text-[var(--ink)]">{row.homeDisplay}</span>
                      <span className="text-[var(--muted)]">{row.label}</span>
                      <span className="font-mono-num text-[var(--ink)]">{row.awayDisplay}</span>
                    </div>
                    <div className="flex h-2 w-full overflow-hidden rounded-full bg-[var(--tint)]">
                      <div
                        className="h-full transition-all duration-300"
                        style={{
                          width: `${hPct}%`,
                          backgroundColor:
                            matchTeams.home.c1 === '#FFFFFF' ? '#2B2113' : matchTeams.home.c1,
                        }}
                      />
                      <div
                        className="h-full transition-all duration-300"
                        style={{
                          width: `${aPct}%`,
                          backgroundColor:
                            matchTeams.away.c1 === '#FFFFFF' ? '#FF7A1A' : matchTeams.away.c1,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Live Events Feed */}
        {lowerTab === 'feed' && (
          <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4">
            {snapshot.events.length === 0 ? (
              <p className="py-6 text-center text-sm text-[var(--muted)]">
                {lang === 'en'
                  ? 'Press Kick off to start the live button match commentary.'
                  : lang === 'es'
                    ? 'Pulsa Iniciar para ver el relato en directo.'
                    : 'Clica em Iniciar para acompanhar o relato ao vivo lance a lance.'}
              </p>
            ) : (
              <ul className="divide-y divide-[var(--line)] max-h-[420px] overflow-y-auto pr-1 thin-scroll">
                {snapshot.events.map((ev) => (
                  <li key={ev.id} className="flex items-start gap-3 py-2.5 text-sm">
                    <span className="w-10 shrink-0 font-mono-num text-xs font-extrabold text-[var(--orange-ink)] pt-0.5">
                      {ev.min}'
                    </span>
                    <span className="mt-0.5 shrink-0">{eventIcon(ev.kind)}</span>
                    <span
                      className={`text-xs sm:text-sm ${
                        ev.kind === 'goal' || ev.kind === 'red'
                          ? 'font-extrabold text-[var(--ink)]'
                          : 'font-medium text-[var(--ink)]'
                      }`}
                    >
                      {ev.text}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {/* AI Decision Diagnostics & Live Tuning Panel */}
        {lowerTab === 'diag' && (() => {
          const totalDec =
            snapshot.decisionCounters.shoot +
            snapshot.decisionCounters.pass +
            snapshot.decisionCounters.carry;
          const pct = (v: number) => (totalDec > 0 ? Math.round((v / totalDec) * 100) : 0);
          return (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-[360px_1fr]">
              {/* Left: Tuning Sliders */}
              <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-sm font-extrabold text-[var(--ink)]">
                    Ajustes da IA de Decisão
                  </h3>
                  <button
                    type="button"
                    onClick={handleResetTuning}
                    className="rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2.5 py-1 text-[11px] font-bold text-[var(--muted)] hover:border-[var(--orange)] hover:text-[var(--ink)] cursor-pointer"
                  >
                    Repor padrões
                  </button>
                </div>

                <div className="space-y-3.5 text-xs">
                  <label className="block space-y-1">
                    <div className="flex items-center justify-between font-bold">
                      <span className="text-[var(--ink)]">Frequência de remates</span>
                      <span className="font-mono-num text-[var(--orange-ink)]">
                        {tuning.shotFrequency.toFixed(2)}×
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.5}
                      max={2.5}
                      step={0.05}
                      value={tuning.shotFrequency}
                      onChange={(e) =>
                        handleTuningChange({ shotFrequency: Number(e.target.value) })
                      }
                      className="w-full accent-[var(--orange)]"
                    />
                  </label>

                  <label className="block space-y-1">
                    <div className="flex items-center justify-between font-bold">
                      <span className="text-[var(--ink)]">Conversão de golos (GR)</span>
                      <span className="font-mono-num text-[var(--orange-ink)]">
                        {tuning.goalConversion.toFixed(2)}×
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.5}
                      max={2.0}
                      step={0.05}
                      value={tuning.goalConversion}
                      onChange={(e) =>
                        handleTuningChange({ goalConversion: Number(e.target.value) })
                      }
                      className="w-full accent-[var(--orange)]"
                    />
                  </label>

                  <label className="block space-y-1">
                    <div className="flex items-center justify-between font-bold">
                      <span className="text-[var(--ink)]">Penalização passe lateral</span>
                      <span className="font-mono-num text-[var(--orange-ink)]">
                        {tuning.lateralPenaltyInFinalThird.toFixed(2)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={2}
                      step={0.1}
                      value={tuning.lateralPenaltyInFinalThird}
                      onChange={(e) =>
                        handleTuningChange({
                          lateralPenaltyInFinalThird: Number(e.target.value),
                        })
                      }
                      className="w-full accent-[var(--orange)]"
                    />
                  </label>

                  <label className="block space-y-1">
                    <div className="flex items-center justify-between font-bold">
                      <span className="text-[var(--ink)]">Urgência por passe na área</span>
                      <span className="font-mono-num text-[var(--orange-ink)]">
                        +{tuning.urgencyPerPass.toFixed(2)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={0.35}
                      step={0.01}
                      value={tuning.urgencyPerPass}
                      onChange={(e) =>
                        handleTuningChange({ urgencyPerPass: Number(e.target.value) })
                      }
                      className="w-full accent-[var(--orange)]"
                    />
                  </label>

                  <label className="block space-y-1">
                    <div className="flex items-center justify-between font-bold">
                      <span className="text-[var(--ink)]">Limiar de compromisso (remate)</span>
                      <span className="font-mono-num text-[var(--orange-ink)]">
                        {tuning.commitThreshold.toFixed(2)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.35}
                      max={0.95}
                      step={0.02}
                      value={tuning.commitThreshold}
                      onChange={(e) =>
                        handleTuningChange({ commitThreshold: Number(e.target.value) })
                      }
                      className="w-full accent-[var(--orange)]"
                    />
                  </label>
                </div>

                {/* Live final-third pass counter */}
                <div className="rounded-xl bg-[var(--tint)] px-3 py-2 text-[11px] font-semibold text-[var(--muted)] flex items-center justify-between">
                  <span>Passes seguidos no último terço</span>
                  <span className="font-mono-num font-bold text-[var(--ink)]">
                    {matchTeams.home.short} {snapshot.finalThirdPasses.home} ·{' '}
                    {matchTeams.away.short} {snapshot.finalThirdPasses.away}
                  </span>
                </div>
              </div>

              {/* Right: Decision Counters & Live Log */}
              <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-sm font-extrabold text-[var(--ink)]">
                    Contadores &amp; Registo de Decisões ({totalDec})
                  </h3>
                  <button
                    type="button"
                    onClick={handleClearDiagnostics}
                    className="rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2.5 py-1 text-[11px] font-bold text-[var(--muted)] hover:border-[var(--orange)] hover:text-[var(--ink)] cursor-pointer"
                  >
                    Limpar registo
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  <div className="rounded-xl border border-orange-500/25 bg-orange-500/10 p-3">
                    <div className="text-[11px] font-extrabold uppercase tracking-wide text-[var(--orange-ink)]">
                      Remates
                    </div>
                    <div className="mt-0.5 flex items-baseline gap-1.5 font-mono-num">
                      <span className="text-xl font-extrabold text-[var(--ink)]">
                        {snapshot.decisionCounters.shoot}
                      </span>
                      <span className="text-xs font-bold text-[var(--muted)]">
                        {pct(snapshot.decisionCounters.shoot)}%
                      </span>
                    </div>
                  </div>
                  <div className="rounded-xl border border-sky-500/25 bg-sky-500/10 p-3">
                    <div className="text-[11px] font-extrabold uppercase tracking-wide text-sky-700 dark:text-sky-300">
                      Passes
                    </div>
                    <div className="mt-0.5 flex items-baseline gap-1.5 font-mono-num">
                      <span className="text-xl font-extrabold text-[var(--ink)]">
                        {snapshot.decisionCounters.pass}
                      </span>
                      <span className="text-xs font-bold text-[var(--muted)]">
                        {pct(snapshot.decisionCounters.pass)}%
                      </span>
                    </div>
                  </div>
                  <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-3">
                    <div className="text-[11px] font-extrabold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
                      Conduções
                    </div>
                    <div className="mt-0.5 flex items-baseline gap-1.5 font-mono-num">
                      <span className="text-xl font-extrabold text-[var(--ink)]">
                        {snapshot.decisionCounters.carry}
                      </span>
                      <span className="text-xs font-bold text-[var(--muted)]">
                        {pct(snapshot.decisionCounters.carry)}%
                      </span>
                    </div>
                  </div>
                </div>

                {snapshot.decisionLog.length === 0 ? (
                  <p className="py-6 text-center text-xs text-[var(--muted)]">
                    Inicia o jogo para ver a pontuação (R = Remate, P = Passe, C = Condução) e o motivo de cada decisão.
                  </p>
                ) : (
                  <ul className="divide-y divide-[var(--line)] max-h-[300px] overflow-y-auto pr-1 thin-scroll">
                    {snapshot.decisionLog.map((d) => {
                      const badgeCls =
                        d.action === 'shoot'
                          ? 'bg-orange-500/15 text-[var(--orange-ink)]'
                          : d.action === 'pass'
                            ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
                            : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300';
                      const badgeLbl =
                        d.action === 'shoot'
                          ? 'REMATE'
                          : d.action === 'pass'
                            ? 'PASSE'
                            : 'CONDUÇÃO';
                      return (
                        <li
                          key={d.id}
                          className="flex flex-wrap items-center gap-x-2.5 gap-y-1 py-2 text-xs"
                        >
                          <span className="w-8 shrink-0 font-mono-num font-bold text-[var(--muted)]">
                            {d.min}'
                          </span>
                          <span
                            className={`rounded-md px-1.5 py-0.5 text-[10px] font-extrabold ${badgeCls}`}
                          >
                            {badgeLbl}
                          </span>
                          <span className="font-bold text-[var(--ink)]">{d.player}</span>
                          <span className="font-mono-num text-[11px] font-semibold text-[var(--muted)]">
                            R:{d.shotScore.toFixed(2)} · P:{d.passScore.toFixed(2)} · C:
                            {d.carryScore.toFixed(2)}
                          </span>
                          <span className="text-[11px] text-[var(--muted)] w-full sm:w-auto sm:ml-auto">
                            {d.reason}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </div>
          );
        })()}
      </div>
    </div>
  );
}
