import {
  deleteDoc,
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from './firebase';

export type LiveBroadcastPhase =
  | 'prematch'
  | 'first_half'
  | 'halftime'
  | 'second_half'
  | 'penalties'
  | 'fulltime'
  | 'idle';

export interface LiveBroadcastEvent {
  min: number;
  kind: string;
  team: 'home' | 'away' | 'neutral';
  text: string;
}

export interface LiveBroadcastStatsSide {
  shots: number;
  onTarget: number;
  possessionPct: number;
  passes: number;
  fouls: number;
  reds: number;
  corners: number;
}

export interface LiveMatchBroadcast {
  id: string;
  compId?: string;
  compName: string;
  stageLabel?: string;
  year?: number;
  matchId?: string;
  homeId: string;
  homeName: string;
  homeShort: string;
  awayId: string;
  awayName: string;
  awayShort: string;
  homeScore: number;
  awayScore: number;
  penalties?: { home: number; away: number };
  half: 1 | 2;
  minuteLabel: string;
  phase: LiveBroadcastPhase;
  isLive: boolean;
  stadium?: string;
  turfSurface?: string;
  lastEvent?: string;
  youtubeUrl?: string;
  events?: LiveBroadcastEvent[];
  stats?: {
    home: LiveBroadcastStatsSide;
    away: LiveBroadcastStatsSide;
  };
  updatedByUid?: string;
  updatedAtIso?: string | null;
}

const ACTIVE_DOC_ID = 'active';

function safeHttps(raw?: string): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim().slice(0, 300);
  return /^https?:\/\//i.test(trimmed) ? trimmed : undefined;
}

export function mapSimPhaseToBroadcast(phase: string, half: 1 | 2 = 1): LiveBroadcastPhase {
  switch (phase) {
    case 'prematch':
    case 'kickoff':
      return 'prematch';
    case 'playing':
    case 'set_piece':
    case 'goal_celebration':
      return half === 2 ? 'second_half' : 'first_half';
    case 'first_half':
      return 'first_half';
    case 'halftime':
      return 'halftime';
    case 'second_half':
      return 'second_half';
    case 'penalties':
      return 'penalties';
    case 'fulltime':
      return 'fulltime';
    default:
      return 'idle';
  }
}

export async function publishLiveMatchState(
  moderatorUid: string,
  payload: Omit<LiveMatchBroadcast, 'id' | 'updatedByUid' | 'updatedAtIso'>
): Promise<void> {
  const cleanEvents = (payload.events ?? []).slice(0, 25).map((ev) => ({
    min: Math.max(0, Math.min(120, Math.round(ev.min || 0))),
    kind: String(ev.kind || 'info').slice(0, 24),
    team: ev.team === 'home' || ev.team === 'away' ? ev.team : 'neutral',
    text: String(ev.text || '').slice(0, 160),
  }));

  const docData: Record<string, unknown> = {
    id: ACTIVE_DOC_ID,
    compName: (payload.compName || 'Jogo em Direto').slice(0, 120),
    homeId: payload.homeId.slice(0, 128),
    homeName: payload.homeName.slice(0, 120),
    homeShort: payload.homeShort.slice(0, 12),
    awayId: payload.awayId.slice(0, 128),
    awayName: payload.awayName.slice(0, 120),
    awayShort: payload.awayShort.slice(0, 12),
    homeScore: Math.max(0, Math.min(99, Math.round(payload.homeScore || 0))),
    awayScore: Math.max(0, Math.min(99, Math.round(payload.awayScore || 0))),
    half: payload.half === 2 ? 2 : 1,
    minuteLabel: (payload.minuteLabel || '00:00').slice(0, 32),
    phase: payload.phase,
    isLive: Boolean(payload.isLive),
    events: cleanEvents,
    updatedByUid: moderatorUid,
    updatedAt: serverTimestamp(),
  };

  if (payload.compId) docData.compId = payload.compId.slice(0, 128);
  if (payload.stageLabel) docData.stageLabel = payload.stageLabel.slice(0, 120);
  if (typeof payload.year === 'number' && payload.year >= 1900 && payload.year <= 2200) {
    docData.year = Math.round(payload.year);
  }
  if (payload.matchId) docData.matchId = payload.matchId.slice(0, 128);
  if (payload.penalties) {
    docData.penalties = {
      home: Math.max(0, Math.min(99, Math.round(payload.penalties.home))),
      away: Math.max(0, Math.min(99, Math.round(payload.penalties.away))),
    };
  }
  if (payload.stadium) docData.stadium = payload.stadium.slice(0, 120);
  if (payload.turfSurface) docData.turfSurface = payload.turfSurface.slice(0, 40);
  if (payload.lastEvent) docData.lastEvent = payload.lastEvent.slice(0, 240);
  const yt = safeHttps(payload.youtubeUrl);
  if (yt) docData.youtubeUrl = yt;
  if (payload.stats) docData.stats = payload.stats;

  try {
    await setDoc(doc(db, 'live_matches', ACTIVE_DOC_ID), docData);
  } catch {
    // Non-blocking live broadcast update
  }
}

export async function clearLiveMatchState(): Promise<void> {
  try {
    await deleteDoc(doc(db, 'live_matches', ACTIVE_DOC_ID));
  } catch {
    // Ignore when already cleared or offline
  }
}

export function subscribeLiveMatch(
  onUpdate: (match: LiveMatchBroadcast | null) => void
): Unsubscribe {
  return onSnapshot(
    doc(db, 'live_matches', ACTIVE_DOC_ID),
    (snap) => {
      if (!snap.exists()) {
        onUpdate(null);
        return;
      }
      const d = snap.data();
      const updatedRaw = d.updatedAt;
      const updatedAtIso =
        updatedRaw && typeof updatedRaw.toDate === 'function'
          ? updatedRaw.toDate().toISOString()
          : null;
      onUpdate({
        id: String(d.id ?? snap.id),
        compId: typeof d.compId === 'string' && d.compId ? d.compId : undefined,
        compName: String(d.compName ?? 'Jogo em Direto'),
        stageLabel: typeof d.stageLabel === 'string' ? d.stageLabel : undefined,
        year: typeof d.year === 'number' ? d.year : undefined,
        matchId: typeof d.matchId === 'string' && d.matchId ? d.matchId : undefined,
        homeId: String(d.homeId ?? ''),
        homeName: String(d.homeName ?? ''),
        homeShort: String(d.homeShort ?? ''),
        awayId: String(d.awayId ?? ''),
        awayName: String(d.awayName ?? ''),
        awayShort: String(d.awayShort ?? ''),
        homeScore: Number(d.homeScore ?? 0),
        awayScore: Number(d.awayScore ?? 0),
        penalties:
          d.penalties && typeof d.penalties === 'object'
            ? {
                home: Number((d.penalties as { home?: number }).home ?? 0),
                away: Number((d.penalties as { away?: number }).away ?? 0),
              }
            : undefined,
        half: d.half === 2 ? 2 : 1,
        minuteLabel: String(d.minuteLabel ?? '00:00'),
        phase: (d.phase as LiveBroadcastPhase) ?? 'idle',
        isLive: Boolean(d.isLive),
        stadium: typeof d.stadium === 'string' ? d.stadium : undefined,
        turfSurface: typeof d.turfSurface === 'string' ? d.turfSurface : undefined,
        lastEvent: typeof d.lastEvent === 'string' ? d.lastEvent : undefined,
        youtubeUrl: safeHttps(typeof d.youtubeUrl === 'string' ? d.youtubeUrl : undefined),
        events: Array.isArray(d.events) ? (d.events as LiveBroadcastEvent[]) : [],
        stats:
          d.stats && typeof d.stats === 'object'
            ? (d.stats as LiveMatchBroadcast['stats'])
            : undefined,
        updatedByUid: typeof d.updatedByUid === 'string' ? d.updatedByUid : undefined,
        updatedAtIso,
      });
    },
    () => {
      onUpdate(null);
    }
  );
}
