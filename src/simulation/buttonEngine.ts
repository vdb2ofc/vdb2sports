import type {
  GoalEvent,
  RedCardEvent,
  Team,
  TeamTactics,
} from '../types/sports';
import {
  buildDefensivePlan,
  computeTacticalAnchor,
  DEFAULT_SIM_TUNING,
  evaluateCarrierDecision,
  getMentalityShift,
  getStyleParams,
  pressingFactor,
  selectBestPass,
  tempoFactor,
  TENIKA_GOAL_HALF_W,
  TENIKA_PITCH_H,
  TENIKA_PITCH_W,
  type DecisionAction,
  type PassKind,
  type SimTuning,
} from './tacticalAI';
import { matchAudio } from './matchAudio';
import { ensureUniqueJerseyNumbers, hasKitClash } from './tactics';

export { DEFAULT_SIM_TUNING, type DecisionAction, type SimTuning };

export type TurfSurface = 'natural' | 'artificial';

export function resolveTurfSurface(surface?: string): TurfSurface {
  if (!surface) return 'natural';
  return /artificial|sint[eé]tico|turf|astro|3g|4g/i.test(surface)
    ? 'artificial'
    : 'natural';
}

export const PITCH_W = TENIKA_PITCH_W;
export const PITCH_H = TENIKA_PITCH_H;
export const GOAL_HALF_W = TENIKA_GOAL_HALF_W;
export const PENALTY_BOX_W = 13;
export const PENALTY_BOX_H = 30;
export const GOAL_AREA_W = 4.6;
export const GOAL_AREA_H = 14;
export const PENALTY_SPOT_X = 9.2;
export const CENTER_CIRCLE_R = 7;

export const BUTTON_RADIUS = 1.95;
export const BALL_RADIUS = 0.78;
export const HALF_DURATION_SEC = 30 * 60;
export const SIM_DURATION_SEC = 60 * 60;
export const GOAL_CELEBRATION_SEC = 10.0;
export const MATCH_SECONDS_PER_REAL_SEC = 4;

export type Side = 'home' | 'away';

export type SimPhase =
  | 'prematch'
  | 'playing'
  | 'set_piece'
  | 'goal_celebration'
  | 'halftime'
  | 'penalties'
  | 'fulltime';

export type PenaltyKickResult = 'goal' | 'saved' | 'miss';

export interface PenaltyShootoutState {
  homeKicks: PenaltyKickResult[];
  awayKicks: PenaltyKickResult[];
  turn: Side;
  stage: 'approach' | 'kick' | 'result';
  timer: number;
  shooterId: string | null;
  gkId: string | null;
  aimY: number;
  diveY: number;
  lastResult: PenaltyKickResult | null;
  lastBanner: string;
  lastShooterName: string;
  homeScore: number;
  awayScore: number;
  shooterIndex: { home: number; away: number };
  suddenDeath: boolean;
  winner: Side | null;
}

export type BallPossessionState =
  | 'loose'
  | 'controlled'
  | 'contested'
  | 'intercepted'
  | 'in_flight';

export type SetPieceKind =
  | 'corner'
  | 'throw_in'
  | 'free_kick'
  | 'goal_kick'
  | 'kickoff';

export interface SetPieceState {
  kind: SetPieceKind;
  side: Side;
  takerId: string | null;
  spotX: number;
  spotY: number;
  topSide: boolean;
  canShoot: boolean;
  title: string;
  subtitle: string;
  color: string;
  timer: number;
  duration: number;
}

export type SimEffectKind = 'ripple' | 'ring_flash' | 'impact_burst';

export interface SimEffect {
  id: number;
  kind: SimEffectKind;
  x: number;
  y: number;
  color: string;
  radius: number;
  maxRadius: number;
  age: number;
  duration: number;
}

export type SimEventKind =
  | 'kickoff'
  | 'goal'
  | 'save'
  | 'shot_wide'
  | 'post'
  | 'dribble'
  | 'throw_in'
  | 'goal_kick'
  | 'foul'
  | 'yellow'
  | 'red'
  | 'corner'
  | 'halftime'
  | 'fulltime';

export interface SimEvent {
  id: string;
  min: number;
  sec: number;
  kind: SimEventKind;
  side?: Side;
  teamId?: string;
  player?: string;
  text: string;
}

export interface TeamMatchStats {
  possessionSec: number;
  shots: number;
  shotsOnTarget: number;
  passes: number;
  passesCompleted: number;
  dribblesAttempted: number;
  dribblesWon: number;
  tackles: number;
  saves: number;
  fouls: number;
  corners: number;
  yellows: number;
  reds: number;
  xg: number;
}

export interface ButtonPlayer {
  id: string;
  side: Side;
  slotIndex: number;
  role: 'GR' | 'DEF' | 'MED' | 'AV';
  posCode: string;
  name: string;
  number: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: number;
  stamina: number;
  fouls: number;
  yellows: number;
  sentOff: boolean;
  kickFlash: number;
  possessionGrace: number;
  decisionCooldown: number;
  dribbleTimer: number;
  dribbleDir: -1 | 1;
  dribbleCooldown: number;
  dribbleTrail: { x: number; y: number }[];
  stunTimer: number;
  actionTag: string | null;
  actionTagTimer: number;
  actionTagColor: string;
  receiveFlash: number;
  shootCommitTimer: number;
  shootCommitTargetY: number;
  baseX: number;
  baseY: number;
}

export interface DecisionLogEntry {
  id: number;
  min: number;
  side: Side;
  player: string;
  action: DecisionAction;
  shotScore: number;
  passScore: number;
  carryScore: number;
  reason: string;
}

export interface DecisionCounters {
  shoot: number;
  pass: number;
  carry: number;
}

export interface BallState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  z: number;
  vz: number;
  spin: number;
  ownerId: string | null;
  possessionState: BallPossessionState;
  lastTouchSide: Side;
  lastTouchPlayerId: string | null;
  shotInFlight: boolean;
  shotPower: number;
  passActive: boolean;
  passKind: PassKind;
  passTargetId: string | null;
  passFromX: number;
  passFromY: number;
  passControlX: number;
  passControlY: number;
  passToX: number;
  passToY: number;
  passElapsed: number;
  passDuration: number;
  passIndicatorTimer: number;
  stallTimer: number;
  trail: { x: number; y: number }[];
}

export interface PreviewPassLine {
  fromX: number;
  fromY: number;
  ctrlX: number;
  ctrlY: number;
  toX: number;
  toY: number;
  targetId: string;
  kind: PassKind;
}

export interface MatchSimState {
  homeTeam: Team;
  awayTeam: Team;
  homeTactics: TeamTactics;
  awayTactics: TeamTactics;
  /** True when both teams share similar primary kit colors -> renderer applies away alt styling */
  awayKitClash: boolean;
  players: ButtonPlayer[];
  ball: BallState;
  phase: SimPhase;
  half: 1 | 2;
  matchTimeSec: number;
  stoppage1: number;
  stoppage2: number;
  pauseTimer: number;
  setPiece: SetPieceState | null;
  homeScore: number;
  awayScore: number;
  lastGoalSide: Side | null;
  lastGoalText: string;
  kickoffSide: Side;
  events: SimEvent[];
  goalEvents: GoalEvent[];
  redCardEvents: RedCardEvent[];
  stats: { home: TeamMatchStats; away: TeamMatchStats };
  eventSeq: number;
  effectSeq: number;
  effects: SimEffect[];
  shakeIntensity: number;
  globalTackleCooldown: number;
  globalShotCooldown: number;
  counterTransitionTimer: { home: number; away: number };
  oneTwoPartnerId: string | null;
  oneTwoTimer: number;
  dribbleOsc: number;
  /** Cached single preview pass line for subtle clean HUD rendering */
  previewPass: PreviewPassLine | null;
  previewPassTimer: number;
  /** Timestamp for brief 'intercepted' state badge display */
  interceptBannerTimer: number;
  /** Live tunable AI parameters for shot frequency, goal conversion & final-third patience */
  tuning: SimTuning;
  /** Consecutive completed passes inside the attacking third per side */
  finalThirdPasses: { home: number; away: number };
  /** Diagnostic counters for utility AI decisions */
  decisionCounters: DecisionCounters;
  /** Recent diagnostic decision log (newest first, capped at 25) */
  decisionLog: DecisionLogEntry[];
  decisionSeq: number;
  /** When true, tied matches at fulltime (60') proceed directly to penalties */
  noDrawAllowed: boolean;
  /** Pitch surface derived from home stadium configuration */
  turfSurface: TurfSurface;
  /** Active or completed penalty shootout state */
  penaltyShootout: PenaltyShootoutState | null;
  /** World coordinates where scoring team huddles during 10s goal celebration */
  goalSpotX: number;
  goalSpotY: number;
  /** Smoothed home dominance ratio (0..1) controlling crowd intensity & stand bounce */
  homeDominance: number;
  /** True during headless fast-forward steps to avoid spamming audio */
  silentAudio: boolean;
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function dist(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(bx - ax, by - ay);
}

function lerpAngle(current: number, target: number, t: number): number {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * clamp(t, 0, 1);
}

function quadBezier(p0: number, p1: number, p2: number, t: number): number {
  const u = 1 - t;
  return u * u * p0 + 2 * u * t * p1 + t * t * p2;
}

function emptyStats(): TeamMatchStats {
  return {
    possessionSec: 0,
    shots: 0,
    shotsOnTarget: 0,
    passes: 0,
    passesCompleted: 0,
    dribblesAttempted: 0,
    dribblesWon: 0,
    tackles: 0,
    saves: 0,
    fouls: 0,
    corners: 0,
    yellows: 0,
    reds: 0,
    xg: 0,
  };
}

function spawnEffect(
  state: MatchSimState,
  kind: SimEffectKind,
  x: number,
  y: number,
  color: string,
  maxRadius: number,
  duration = 0.45
) {
  state.effectSeq++;
  state.effects.push({
    id: state.effectSeq,
    kind,
    x,
    y,
    color,
    radius: kind === 'ring_flash' ? BUTTON_RADIUS : 0.8,
    maxRadius,
    age: 0,
    duration,
  });
  if (state.effects.length > 18) state.effects.shift();
}

function triggerShake(state: MatchSimState, amount: number) {
  state.shakeIntensity = Math.min(1.6, Math.max(state.shakeIntensity, amount));
}

function showActionTag(p: ButtonPlayer, text: string, color: string, duration = 0.9) {
  p.actionTag = text;
  p.actionTagColor = color;
  p.actionTagTimer = duration;
}

export function attacksRight(state: MatchSimState, side: Side): boolean {
  return state.half === 1 ? side === 'home' : side === 'away';
}

function ownGoalX(state: MatchSimState, side: Side): number {
  return attacksRight(state, side) ? 0 : PITCH_W;
}

function oppGoalX(state: MatchSimState, side: Side): number {
  return attacksRight(state, side) ? PITCH_W : 0;
}

function getTeamTactics(state: MatchSimState, side: Side): TeamTactics {
  return side === 'home' ? state.homeTactics : state.awayTactics;
}

function getTeamObj(state: MatchSimState, side: Side): Team {
  return side === 'home' ? state.homeTeam : state.awayTeam;
}

function makePlayers(side: Side, tactics: TeamTactics): ButtonPlayer[] {
  const uniqueLineup = ensureUniqueJerseyNumbers(tactics.lineup);
  return uniqueLineup.map((slot, idx) => ({
    id: `${side}-${idx}`,
    side,
    slotIndex: idx,
    role: slot.role,
    posCode: slot.posCode,
    name: slot.playerName,
    number: slot.number,
    x: side === 'home' ? slot.x * 0.46 * PITCH_W : PITCH_W - slot.x * 0.46 * PITCH_W,
    y: slot.y * PITCH_H,
    vx: 0,
    vy: 0,
    facing: side === 'home' ? 0 : Math.PI,
    stamina: 1,
    fouls: 0,
    yellows: 0,
    sentOff: false,
    kickFlash: 0,
    possessionGrace: 0,
    decisionCooldown: 0,
    dribbleTimer: 0,
    dribbleDir: 1,
    dribbleCooldown: 0,
    dribbleTrail: [],
    stunTimer: 0,
    actionTag: null,
    actionTagTimer: 0,
    actionTagColor: '#FFC72C',
    receiveFlash: 0,
    shootCommitTimer: 0,
    shootCommitTargetY: PITCH_H / 2,
    baseX: slot.x,
    baseY: slot.y,
  }));
}

function formatClockPair(secTotal: number): { min: number; sec: number } {
  const m = Math.floor(secTotal / 60);
  const s = Math.floor(secTotal % 60);
  return { min: Math.max(0, m), sec: Math.max(0, s) };
}

function pushEvent(
  state: MatchSimState,
  kind: SimEventKind,
  text: string,
  side?: Side,
  player?: string
) {
  const { min, sec } = formatClockPair(state.matchTimeSec);
  state.eventSeq++;
  const teamId = side ? getTeamObj(state, side).id : undefined;
  state.events.unshift({
    id: `ev-${state.eventSeq}`,
    min: Math.max(0, min),
    sec,
    kind,
    side,
    teamId,
    player,
    text,
  });
  if (state.events.length > 80) state.events.length = 80;
}

function clearBallFlight(state: MatchSimState) {
  state.ball.passActive = false;
  state.ball.passTargetId = null;
  state.ball.passElapsed = 0;
  state.ball.passDuration = 0;
  state.ball.shotInFlight = false;
  state.ball.shotPower = 0;
  state.ball.spin = 0;
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.ball.z = 0;
  state.ball.vz = 0;
  state.ball.trail.length = 0;
  state.previewPass = null;
}

function resetPositionsForKickoff(state: MatchSimState, kickoffSide: Side) {
  state.ball.x = PITCH_W / 2;
  state.ball.y = PITCH_H / 2;
  clearBallFlight(state);
  state.ball.possessionState = 'controlled';
  state.ball.passIndicatorTimer = 0;
  state.ball.stallTimer = 0;
  state.ball.lastTouchSide = kickoffSide;
  state.setPiece = null;
  state.oneTwoPartnerId = null;
  state.oneTwoTimer = 0;
  state.counterTransitionTimer.home = 0;
  state.counterTransitionTimer.away = 0;
  state.finalThirdPasses.home = 0;
  state.finalThirdPasses.away = 0;

  let taker: ButtonPlayer | null = null;
  let bestD = Infinity;

  for (let i = 0; i < state.players.length; i++) {
    const p = state.players[i];
    if (p.sentOff) continue;
    const right = attacksRight(state, p.side);
    const halfX = clamp(p.baseX * 0.44, 0.06, 0.44);
    const tx = right ? halfX * PITCH_W : PITCH_W - halfX * PITCH_W;
    const ty = clamp(p.baseY * PITCH_H, 5.5, PITCH_H - 5.5);
    p.x = tx;
    p.y = ty;
    p.vx = 0;
    p.vy = 0;
    p.facing = right ? 0 : Math.PI;
    p.decisionCooldown = 0.65;
    p.possessionGrace = 0.85;
    p.dribbleTimer = 0;
    p.dribbleCooldown = 0.8;
    p.dribbleTrail.length = 0;
    p.stunTimer = 0;
    p.actionTag = null;
    p.actionTagTimer = 0;
    p.receiveFlash = 0;
    p.shootCommitTimer = 0;
    if (p.side === kickoffSide && p.role !== 'GR') {
      const d = dist(tx, ty, PITCH_W / 2, PITCH_H / 2);
      if (d < bestD) {
        bestD = d;
        taker = p;
      }
    }
  }

  if (taker) {
    const right = attacksRight(state, kickoffSide);
    taker.x = PITCH_W / 2 + (right ? -1.8 : 1.8);
    taker.y = PITCH_H / 2;
    taker.facing = right ? 0 : Math.PI;
    state.ball.ownerId = taker.id;
    state.ball.lastTouchPlayerId = taker.id;
    taker.decisionCooldown = 0.7;
    taker.possessionGrace = 1.0;
  } else {
    state.ball.ownerId = null;
    state.ball.possessionState = 'loose';
  }
}

export interface CreateMatchSimOptions {
  noDrawAllowed?: boolean;
  turfSurface?: TurfSurface;
}

export function createMatchSim(
  homeTeam: Team,
  awayTeam: Team,
  homeTactics: TeamTactics,
  awayTactics: TeamTactics,
  options?: CreateMatchSimOptions
): MatchSimState {
  const safeHomeTac: TeamTactics = {
    ...homeTactics,
    lineup: ensureUniqueJerseyNumbers(homeTactics.lineup.map((s) => ({ ...s }))),
  };
  const safeAwayTac: TeamTactics = {
    ...awayTactics,
    lineup: ensureUniqueJerseyNumbers(awayTactics.lineup.map((s) => ({ ...s }))),
  };

  const state: MatchSimState = {
    homeTeam,
    awayTeam,
    homeTactics: safeHomeTac,
    awayTactics: safeAwayTac,
    awayKitClash: hasKitClash(homeTeam.c1, awayTeam.c1),
    players: [...makePlayers('home', safeHomeTac), ...makePlayers('away', safeAwayTac)],
    ball: {
      x: PITCH_W / 2,
      y: PITCH_H / 2,
      vx: 0,
      vy: 0,
      z: 0,
      vz: 0,
      spin: 0,
      ownerId: null,
      possessionState: 'controlled',
      lastTouchSide: 'home',
      lastTouchPlayerId: null,
      shotInFlight: false,
      shotPower: 0,
      passActive: false,
      passKind: 'short',
      passTargetId: null,
      passFromX: PITCH_W / 2,
      passFromY: PITCH_H / 2,
      passControlX: PITCH_W / 2,
      passControlY: PITCH_H / 2,
      passToX: PITCH_W / 2,
      passToY: PITCH_H / 2,
      passElapsed: 0,
      passDuration: 0,
      passIndicatorTimer: 0,
      stallTimer: 0,
      trail: [],
    },
    phase: 'prematch',
    half: 1,
    matchTimeSec: 0,
    stoppage1: 30 + Math.floor(Math.random() * 60),
    stoppage2: 45 + Math.floor(Math.random() * 75),
    pauseTimer: 0,
    setPiece: null,
    homeScore: 0,
    awayScore: 0,
    lastGoalSide: null,
    lastGoalText: '',
    kickoffSide: 'home',
    events: [],
    goalEvents: [],
    redCardEvents: [],
    stats: { home: emptyStats(), away: emptyStats() },
    eventSeq: 0,
    effectSeq: 0,
    effects: [],
    shakeIntensity: 0,
    globalTackleCooldown: 0,
    globalShotCooldown: 0,
    counterTransitionTimer: { home: 0, away: 0 },
    oneTwoPartnerId: null,
    oneTwoTimer: 0,
    dribbleOsc: 0,
    previewPass: null,
    previewPassTimer: 0,
    interceptBannerTimer: 0,
    tuning: { ...DEFAULT_SIM_TUNING },
    finalThirdPasses: { home: 0, away: 0 },
    decisionCounters: { shoot: 0, pass: 0, carry: 0 },
    decisionLog: [],
    decisionSeq: 0,
    noDrawAllowed: Boolean(options?.noDrawAllowed),
    turfSurface: options?.turfSurface ?? resolveTurfSurface(homeTeam.stadiumSurface),
    penaltyShootout: null,
    goalSpotX: PITCH_W / 2,
    goalSpotY: PITCH_H / 2,
    homeDominance: 0.5,
    silentAudio: false,
  };

  resetPositionsForKickoff(state, 'home');
  return state;
}

export function applyTacticsLive(
  state: MatchSimState,
  side: Side,
  nextTactics: TeamTactics
): void {
  const uniqueLineup = ensureUniqueJerseyNumbers(nextTactics.lineup.map((s) => ({ ...s })));
  const cloned: TeamTactics = { ...nextTactics, lineup: uniqueLineup };
  if (side === 'home') state.homeTactics = cloned;
  else state.awayTactics = cloned;

  for (let i = 0; i < state.players.length; i++) {
    const p = state.players[i];
    if (p.side !== side) continue;
    const slot = cloned.lineup[p.slotIndex];
    if (!slot) continue;
    p.role = slot.role;
    p.posCode = slot.posCode;
    p.name = slot.playerName;
    p.number = slot.number;
    p.baseX = slot.x;
    p.baseY = slot.y;
  }
}

export function updateSimTuning(
  state: MatchSimState,
  partial: Partial<SimTuning>
): void {
  state.tuning = {
    ...state.tuning,
    ...partial,
  };
}

export function clearDecisionDiagnostics(state: MatchSimState): void {
  state.decisionCounters = { shoot: 0, pass: 0, carry: 0 };
  state.decisionLog = [];
}

function recordDecision(
  state: MatchSimState,
  player: ButtonPlayer,
  action: DecisionAction,
  shotScore: number,
  passScore: number,
  carryScore: number,
  reason: string
): void {
  state.decisionCounters[action]++;
  state.decisionSeq++;
  const { min } = formatClockPair(state.matchTimeSec);
  state.decisionLog.unshift({
    id: state.decisionSeq,
    min: Math.max(0, min),
    side: player.side,
    player: `#${player.number} ${player.name}`,
    action,
    shotScore,
    passScore,
    carryScore,
    reason,
  });
  if (state.decisionLog.length > 25) state.decisionLog.length = 25;
}

function executeGoalShot(
  state: MatchSimState,
  owner: ButtonPlayer,
  oppX: number,
  distToGoal: number,
  angleFactor: number,
  tac: TeamTactics,
  forcedAimY?: number
): void {
  state.stats[owner.side].shots++;
  const xgVal = clamp((0.34 - distToGoal * 0.012) * (0.65 + angleFactor * 0.45), 0.04, 0.42);
  state.stats[owner.side].xg += xgVal;

  const convBoost = clamp((state.tuning.goalConversion - 1) * 0.14, -0.1, 0.18);
  const onTargetProb = clamp(0.56 - distToGoal * 0.009 + angleFactor * 0.12 + convBoost, 0.28, 0.8);
  let aimY: number;
  if (forcedAimY !== undefined) {
    aimY = forcedAimY;
  } else if (Math.random() < onTargetProb) {
    const corner = Math.random() < 0.5 ? -1 : 1;
    aimY = PITCH_H / 2 + corner * (0.65 + Math.random() * (GOAL_HALF_W - 0.85));
  } else {
    const missSide = Math.random() < 0.5 ? -1 : 1;
    aimY = PITCH_H / 2 + missSide * (GOAL_HALF_W + 1.0 + Math.random() * 4.0);
  }
  const shotPower = clamp(1 - distToGoal / 26, 0.28, 0.98);
  const lbl = tac.style === 'possession' ? 'TIRO-RAIA!' : 'REMATE!';
  performShot(state, owner, oppX, aimY, 27.5 + Math.random() * 4.5, shotPower, lbl);
}

export function startKickoff(state: MatchSimState): void {
  if (state.phase === 'prematch') {
    state.phase = 'playing';
    pushEvent(
      state,
      'kickoff',
      `Pontapé de saída (Tenika 7×7 · 2×30')! Começa ${state.homeTeam.name} vs ${state.awayTeam.name}.`
    );
  } else if (state.phase === 'halftime') {
    state.half = 2;
    state.matchTimeSec = HALF_DURATION_SEC;
    state.phase = 'playing';
    resetPositionsForKickoff(state, 'away');
    pushEvent(state, 'kickoff', 'Início da segunda parte! As equipas trocam de campo.');
  }
}

export function skipToSecondHalf(state: MatchSimState): void {
  if (state.half === 1 && state.phase !== 'fulltime' && state.phase !== 'penalties') {
    state.half = 2;
    state.matchTimeSec = HALF_DURATION_SEC;
    state.phase = 'playing';
    resetPositionsForKickoff(state, 'away');
    pushEvent(state, 'kickoff', 'Salto direto para o início da segunda parte.');
  }
}

/**
 * Headlessly fast-forwards the match until the next highlight moment
 * (shot, goal, set-piece, card, dribble highlight, halftime, penalties, or fulltime).
 */
export function skipToNextMoment(state: MatchSimState): void {
  if (state.phase === 'prematch' || state.phase === 'halftime') {
    startKickoff(state);
    return;
  }
  if (state.phase === 'fulltime') return;

  const startSeq = state.eventSeq;
  const maxIter = 900; // cap ~15 simulated seconds
  const prevSilent = state.silentAudio;
  state.silentAudio = true;
  try {
    for (let i = 0; i < maxIter; i++) {
      stepMatchSim(state, 1 / 30, 1);
      const nextPhase = state.phase as SimPhase;
      if (
        nextPhase === 'goal_celebration' ||
        nextPhase === 'set_piece' ||
        nextPhase === 'halftime' ||
        nextPhase === 'penalties' ||
        nextPhase === 'fulltime'
      ) {
        break;
      }
      if (state.eventSeq > startSeq) {
        const latest = state.events[0];
        if (
          latest &&
          (latest.kind === 'goal' ||
            latest.kind === 'save' ||
            latest.kind === 'post' ||
            latest.kind === 'corner' ||
            latest.kind === 'foul' ||
            latest.kind === 'yellow' ||
            latest.kind === 'red' ||
            latest.kind === 'dribble')
        ) {
          break;
        }
      }
    }
  } finally {
    state.silentAudio = prevSilent;
  }
}

function buildCurveControlPoint(
  fx: number,
  fy: number,
  tx: number,
  ty: number,
  curve: number
): { cx: number; cy: number } {
  const mx = (fx + tx) * 0.5;
  const my = (fy + ty) * 0.5;
  const dx = tx - fx;
  const dy = ty - fy;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  return {
    cx: clamp(mx + nx * curve, 2, PITCH_W - 2),
    cy: clamp(my + ny * curve, 2, PITCH_H - 2),
  };
}

function performPass(
  state: MatchSimState,
  from: ButtonPlayer,
  target: ButtonPlayer,
  aimX: number,
  aimY: number,
  curve: number,
  loft: number,
  speed: number,
  kind: PassKind
) {
  const { cx, cy } = buildCurveControlPoint(from.x, from.y, aimX, aimY, curve);
  const d = Math.max(3, dist(from.x, from.y, aimX, aimY));
  const duration = Math.max(0.2, d / speed);
  const angle = Math.atan2(cy - from.y, cx - from.x);

  from.facing = angle;
  from.dribbleTimer = 0;
  from.kickFlash = 0.38;
  from.decisionCooldown = 0.58;

  // Set up one-two (tabela) partner run if executing a quick short pass!
  if (kind === 'short' && getTeamTactics(state, from.side).style === 'possession' && Math.random() < 0.35) {
    state.oneTwoPartnerId = from.id;
    state.oneTwoTimer = 2.6;
  } else if (kind === 'one_two') {
    state.oneTwoPartnerId = null;
    state.oneTwoTimer = 0;
  }

  state.ball.ownerId = null;
  state.ball.possessionState = 'in_flight';
  state.ball.lastTouchSide = from.side;
  state.ball.lastTouchPlayerId = from.id;
  state.ball.shotInFlight = false;
  state.ball.shotPower = 0;
  state.ball.passActive = true;
  state.ball.passKind = kind;
  state.ball.passTargetId = target.id;
  state.ball.passFromX = from.x;
  state.ball.passFromY = from.y;
  state.ball.passControlX = cx;
  state.ball.passControlY = cy;
  state.ball.passToX = aimX;
  state.ball.passToY = aimY;
  state.ball.passElapsed = 0;
  state.ball.passDuration = duration;
  state.ball.passIndicatorTimer = Math.max(0.65, duration + 0.12);
  state.ball.stallTimer = 0;
  state.previewPass = null;

  state.ball.x = clamp(from.x + Math.cos(angle) * (BUTTON_RADIUS + BALL_RADIUS * 0.85), 1, PITCH_W - 1);
  state.ball.y = clamp(from.y + Math.sin(angle) * (BUTTON_RADIUS + BALL_RADIUS * 0.85), 1, PITCH_H - 1);
  state.ball.vx = Math.cos(angle) * speed;
  state.ball.vy = Math.sin(angle) * speed;
  state.ball.vz = loft;
  state.ball.z = 0;

  if (kind === 'through') {
    showActionTag(from, 'RUTURA!', '#FFE27A', 0.8);
  } else if (kind === 'one_two') {
    showActionTag(from, 'TABELA!', '#38BDF8', 0.8);
  }

  spawnEffect(state, 'ripple', from.x, from.y, kind === 'through' ? '#FFE27A' : '#FFFFFF', 4.0, 0.32);
  state.stats[from.side].passes++;
}

function performShot(
  state: MatchSimState,
  from: ButtonPlayer,
  aimX: number,
  aimY: number,
  speed: number,
  power: number,
  label = 'TIRO-RAIA!'
) {
  const angle = Math.atan2(aimY - from.y, aimX - from.x);
  // Subtle natural Magnus curve on dangerous shots
  const spin = (from.y < PITCH_H / 2 ? 1 : -1) * (1.2 + power * 2.2);

  from.facing = angle;
  from.dribbleTimer = 0;
  from.shootCommitTimer = 0;
  from.kickFlash = 0.5;
  from.decisionCooldown = 0.85;
  state.globalShotCooldown = 1.1;
  state.finalThirdPasses.home = 0;
  state.finalThirdPasses.away = 0;

  state.ball.ownerId = null;
  state.ball.possessionState = 'in_flight';
  state.ball.lastTouchSide = from.side;
  state.ball.lastTouchPlayerId = from.id;
  state.ball.passActive = false;
  state.ball.passTargetId = null;
  state.ball.shotInFlight = true;
  state.ball.shotPower = power;
  state.ball.spin = spin;
  state.ball.passFromX = from.x;
  state.ball.passFromY = from.y;
  state.ball.passToX = aimX;
  state.ball.passToY = aimY;
  state.ball.passIndicatorTimer = 1.0;
  state.ball.stallTimer = 0;
  state.previewPass = null;

  state.ball.x = clamp(from.x + Math.cos(angle) * (BUTTON_RADIUS + BALL_RADIUS * 0.9), 1, PITCH_W - 1);
  state.ball.y = clamp(from.y + Math.sin(angle) * (BUTTON_RADIUS + BALL_RADIUS * 0.9), 1, PITCH_H - 1);
  state.ball.vx = Math.cos(angle) * speed;
  state.ball.vy = Math.sin(angle) * speed;
  state.ball.vz = 1.7;
  state.ball.z = 0;

  showActionTag(from, label, '#FF7A1A', 0.9);
  spawnEffect(state, 'impact_burst', from.x, from.y, '#FF7A1A', 5.8, 0.42);
  if (power > 0.55) triggerShake(state, 0.55);
  if (!state.silentAudio) matchAudio.playKickSound();
}

function beginSetPiece(
  state: MatchSimState,
  kind: SetPieceKind,
  side: Side,
  spotX: number,
  spotY: number,
  title: string,
  subtitle: string,
  color: string,
  taker: ButtonPlayer | null,
  topSide = false,
  canShoot = false,
  duration = 1.35
) {
  clearBallFlight(state);
  state.ball.x = clamp(spotX, 1.2, PITCH_W - 1.2);
  state.ball.y = clamp(spotY, 1.2, PITCH_H - 1.2);
  state.ball.ownerId = taker ? taker.id : null;
  state.ball.possessionState = taker ? 'controlled' : 'loose';
  state.ball.lastTouchSide = side;
  state.ball.lastTouchPlayerId = taker ? taker.id : null;
  state.ball.passIndicatorTimer = 0;

  state.phase = 'set_piece';
  state.setPiece = {
    kind,
    side,
    takerId: taker ? taker.id : null,
    spotX: state.ball.x,
    spotY: state.ball.y,
    topSide,
    canShoot,
    title,
    subtitle,
    color,
    timer: duration,
    duration,
  };
  spawnEffect(state, 'ripple', state.ball.x, state.ball.y, color, 6.2, 0.65);
}

function handleGoal(state: MatchSimState, scoringSide: Side) {
  if (state.phase !== 'playing') return;
  if (scoringSide === 'home') state.homeScore++;
  else state.awayScore++;

  const scorer =
    state.players.find((p) => p.id === state.ball.lastTouchPlayerId && p.side === scoringSide) ??
    state.players.find((p) => p.side === scoringSide && p.role === 'AV' && !p.sentOff) ??
    state.players.find((p) => p.side === scoringSide && !p.sentOff);

  const team = getTeamObj(state, scoringSide);
  const { min } = formatClockPair(state.matchTimeSec);
  const scorerName = scorer ? scorer.name : team.short;

  state.goalEvents.push({
    team: team.id,
    player: scorerName,
    min: Math.max(1, min),
  });

  state.lastGoalSide = scoringSide;
  state.lastGoalText = `GOLO! ${scorerName} (${team.name}) · ${state.homeScore}–${state.awayScore}`;
  pushEvent(state, 'goal', state.lastGoalText, scoringSide, scorerName);

  state.phase = 'goal_celebration';
  state.pauseTimer = GOAL_CELEBRATION_SEC;
  state.goalSpotX = scorer ? clamp(scorer.x, 8, PITCH_W - 8) : clamp(state.ball.x, 8, PITCH_W - 8);
  state.goalSpotY = scorer ? clamp(scorer.y, 7, PITCH_H - 7) : clamp(state.ball.y, 7, PITCH_H - 7);
  state.kickoffSide = scoringSide === 'home' ? 'away' : 'home';
  state.ball.shotInFlight = false;
  state.ball.passActive = false;
  state.ball.ownerId = null;
  state.ball.possessionState = 'loose';
  state.previewPass = null;
  spawnEffect(state, 'impact_burst', state.ball.x, state.ball.y, team.c1 || '#FFC72C', 13.5, 1.0);
  triggerShake(state, 1.45);
  if (!state.silentAudio) matchAudio.playGoalCelebration();
}

function pickPenaltyActors(state: MatchSimState, side: Side, index: number): { shooter: ButtonPlayer; gk: ButtonPlayer } {
  const defSide: Side = side === 'home' ? 'away' : 'home';
  const eligible = state.players.filter((p) => p.side === side && !p.sentOff && p.role !== 'GR');
  const pool = eligible.length > 0 ? eligible : state.players.filter((p) => p.side === side && !p.sentOff);
  const ordered = [...pool].sort((a, b) => {
    const w = (r: ButtonPlayer['role']) => (r === 'AV' ? 0 : r === 'MED' ? 1 : r === 'DEF' ? 2 : 3);
    return w(a.role) - w(b.role);
  });
  const shooter = ordered[index % ordered.length] ?? state.players.find((p) => p.side === side)!;
  const gk =
    state.players.find((p) => p.side === defSide && p.role === 'GR') ??
    state.players.find((p) => p.side === defSide)!;
  return { shooter, gk };
}

function stagePenaltyRound(state: MatchSimState, ps: PenaltyShootoutState): void {
  const side = ps.turn;
  const idx = ps.shooterIndex[side];
  const { shooter, gk } = pickPenaltyActors(state, side, idx);
  ps.shooterIndex[side] = idx + 1;
  ps.shooterId = shooter.id;
  ps.gkId = gk.id;
  ps.stage = 'approach';
  ps.timer = 1.25;
  ps.lastResult = null;
  ps.lastShooterName = shooter.name;
  const team = getTeamObj(state, side);
  ps.lastBanner = `${team.short} · ${shooter.name}`;

  const spotX = PITCH_W - PENALTY_SPOT_X;
  const spotY = PITCH_H / 2;
  clearBallFlight(state);
  state.ball.x = spotX;
  state.ball.y = spotY;
  state.ball.ownerId = null;
  state.ball.possessionState = 'loose';
  state.ball.lastTouchSide = side;

  // Position shooter just behind spot, GK on goal line, everyone else along center circle
  let hIdx = 0;
  let aIdx = 0;
  for (let i = 0; i < state.players.length; i++) {
    const p = state.players[i];
    if (p.sentOff) continue;
    p.vx = 0;
    p.vy = 0;
    if (p.id === shooter.id) {
      p.x = spotX - 4.6;
      p.y = spotY;
      p.facing = 0;
    } else if (p.id === gk.id) {
      p.x = PITCH_W - 1.5;
      p.y = spotY;
      p.facing = Math.PI;
    } else {
      const k = p.side === 'home' ? hIdx++ : aIdx++;
      p.x = PITCH_W / 2 - 4 - (p.side === 'home' ? 0 : 3.2);
      p.y = clamp(10 + k * 5.2, 6, PITCH_H - 6);
      p.facing = 0;
    }
  }
}

function initPenaltyShootout(state: MatchSimState): void {
  const ps: PenaltyShootoutState = {
    homeKicks: [],
    awayKicks: [],
    turn: 'home',
    stage: 'approach',
    timer: 1.25,
    shooterId: null,
    gkId: null,
    aimY: PITCH_H / 2,
    diveY: PITCH_H / 2,
    lastResult: null,
    lastBanner: 'Grandes penalidades!',
    lastShooterName: '',
    homeScore: 0,
    awayScore: 0,
    shooterIndex: { home: 0, away: 0 },
    suddenDeath: false,
    winner: null,
  };
  state.penaltyShootout = ps;
  state.phase = 'penalties';
  state.previewPass = null;
  pushEvent(
    state,
    'kickoff',
    `Empate ${state.homeScore}–${state.awayScore} após 60'! A decisão segue diretamente para as grandes penalidades!`
  );
  stagePenaltyRound(state, ps);
  if (!state.silentAudio) matchAudio.playHalftimeWhistle();
}

function checkShootoutWinner(ps: PenaltyShootoutState): Side | null {
  const hTaken = ps.homeKicks.length;
  const aTaken = ps.awayKicks.length;
  if (hTaken < 5 || aTaken < 5) {
    const hLeft = 5 - hTaken;
    const aLeft = 5 - aTaken;
    if (ps.homeScore > ps.awayScore + aLeft) return 'home';
    if (ps.awayScore > ps.homeScore + hLeft) return 'away';
    return null;
  }
  if (hTaken === aTaken && ps.homeScore !== ps.awayScore) {
    return ps.homeScore > ps.awayScore ? 'home' : 'away';
  }
  if (hTaken === aTaken && ps.homeScore === ps.awayScore) {
    ps.suddenDeath = true;
  }
  return null;
}

function stepPenaltyShootout(state: MatchSimState, dt: number): void {
  const ps = state.penaltyShootout;
  if (!ps) return;
  const spotX = PITCH_W - PENALTY_SPOT_X;
  const spotY = PITCH_H / 2;
  const shooter = state.players.find((p) => p.id === ps.shooterId) ?? null;
  const gk = state.players.find((p) => p.id === ps.gkId) ?? null;

  ps.timer -= dt;

  if (ps.stage === 'approach') {
    if (shooter) {
      const targetX = spotX - 1.3;
      shooter.x += (targetX - shooter.x) * Math.min(1, dt * 3.8);
      shooter.facing = 0;
    }
    if (gk) {
      gk.y = spotY + Math.sin(performance.now() * 0.008) * 1.4;
      gk.facing = Math.PI;
    }
    if (ps.timer <= 0) {
      ps.stage = 'kick';
      ps.timer = 0.56;
      const aimCorner = Math.random() < 0.35 ? -1 : Math.random() < 0.7 ? 1 : 0;
      const isMiss = Math.random() < 0.09;
      if (isMiss) {
        const missDir = Math.random() < 0.5 ? -1 : 1;
        ps.aimY = spotY + missDir * (GOAL_HALF_W + 1.5 + Math.random() * 1.8);
      } else {
        ps.aimY = spotY + aimCorner * (GOAL_HALF_W - 1.15);
      }
      const diveChoice = Math.random() < 0.42 ? aimCorner : Math.random() < 0.5 ? -1 : 1;
      ps.diveY = spotY + diveChoice * (GOAL_HALF_W - 1.0);
      const isSaved = !isMiss && Math.abs(ps.aimY - ps.diveY) < 1.35 && Math.random() < 0.72;
      ps.lastResult = isMiss ? 'miss' : isSaved ? 'saved' : 'goal';
      if (shooter) shooter.kickFlash = 0.55;
      if (!state.silentAudio) matchAudio.playKickSound();
      spawnEffect(state, 'impact_burst', spotX, spotY, '#FFC72C', 5.2, 0.35);
    }
    return;
  }

  if (ps.stage === 'kick') {
    const progress = clamp(1 - ps.timer / 0.56, 0, 1);
    const goalTargetX = ps.lastResult === 'saved' ? PITCH_W - 1.8 : PITCH_W + 1.4;
    state.ball.x = spotX + (goalTargetX - spotX) * progress;
    state.ball.y = spotY + (ps.aimY - spotY) * progress;
    state.ball.z = Math.sin(progress * Math.PI) * 1.6;
    if (gk) {
      gk.y = spotY + (ps.diveY - spotY) * Math.min(1, progress * 1.15);
    }
    if (ps.timer <= 0) {
      ps.stage = 'result';
      ps.timer = 1.65;
      const side = ps.turn;
      const team = getTeamObj(state, side);
      const arr = side === 'home' ? ps.homeKicks : ps.awayKicks;
      arr.push(ps.lastResult ?? 'miss');
      if (ps.lastResult === 'goal') {
        if (side === 'home') ps.homeScore++;
        else ps.awayScore++;
        ps.lastBanner = `GOLO! ${ps.lastShooterName} (${team.short})`;
        pushEvent(state, 'goal', `Penálti convertido por ${ps.lastShooterName} (${team.short})! (${ps.homeScore}–${ps.awayScore})`, side, ps.lastShooterName);
        spawnEffect(state, 'impact_burst', state.ball.x, state.ball.y, team.c1 || '#FFC72C', 11.0, 0.75);
        triggerShake(state, 1.0);
        if (!state.silentAudio) matchAudio.playGoalCelebration();
      } else if (ps.lastResult === 'saved') {
        ps.lastBanner = `DEFESA! ${gk?.name ?? 'GR'} trava o remate!`;
        pushEvent(state, 'save', `DEFESA no penálti! ${gk?.name ?? 'GR'} trava o remate de ${ps.lastShooterName}!`, side === 'home' ? 'away' : 'home', gk?.name);
        spawnEffect(state, 'impact_burst', state.ball.x, state.ball.y, '#38BDF8', 7.5, 0.5);
        triggerShake(state, 0.7);
        if (!state.silentAudio) matchAudio.playPenaltyMiss();
      } else {
        ps.lastBanner = `FALHOU! ${ps.lastShooterName} atira ao lado!`;
        pushEvent(state, 'shot_wide', `Penálti falhado por ${ps.lastShooterName} (${team.short})!`, side, ps.lastShooterName);
        triggerShake(state, 0.55);
        if (!state.silentAudio) matchAudio.playPenaltyMiss();
      }
      if (shooter && ps.lastResult === 'goal') {
        showActionTag(shooter, 'GOLO!', '#22C55E', 1.4);
      } else if (gk && ps.lastResult === 'saved') {
        showActionTag(gk, 'DEFESA!', '#38BDF8', 1.4);
      }
    }
    return;
  }

  // 'result' stage
  if (ps.timer <= 0) {
    const winner = checkShootoutWinner(ps);
    if (winner) {
      ps.winner = winner;
      const winTeam = getTeamObj(state, winner);
      state.phase = 'fulltime';
      pushEvent(
        state,
        'fulltime',
        `Final nos penáltis! ${winTeam.name} vence (${ps.homeScore}–${ps.awayScore} gp) após ${state.homeScore}–${state.awayScore}!`,
        winner
      );
      if (!state.silentAudio) matchAudio.playFulltimeWhistle();
      return;
    }
    ps.turn = ps.turn === 'home' ? 'away' : 'home';
    stagePenaltyRound(state, ps);
  }
}

function triggerCorner(state: MatchSimState, attackingSide: Side, sideTop: boolean) {
  const right = attacksRight(state, attackingSide);
  const cx = right ? PITCH_W - 1.6 : 1.6;
  const cy = sideTop ? 1.6 : PITCH_H - 1.6;
  const team = getTeamObj(state, attackingSide);
  state.stats[attackingSide].corners++;

  let taker: ButtonPlayer | null = null;
  let bestD = Infinity;
  for (let i = 0; i < state.players.length; i++) {
    const p = state.players[i];
    if (p.side !== attackingSide || p.sentOff || p.role === 'GR') continue;
    const d = dist(p.x, p.y, cx, cy);
    if (d < bestD) {
      bestD = d;
      taker = p;
    }
  }

  pushEvent(
    state,
    'corner',
    `Canto para ${team.name}${taker ? ` — ${taker.name} prepara o cruzamento` : ''}.`,
    attackingSide,
    taker?.name
  );

  beginSetPiece(
    state,
    'corner',
    attackingSide,
    cx,
    cy,
    'CANTO',
    `${team.name}${taker ? ` · ${taker.name}` : ''}`,
    '#FF7A1A',
    taker,
    sideTop,
    false,
    1.35
  );
}

function triggerThrowIn(state: MatchSimState, side: Side, xPos: number, sideTop: boolean) {
  const tx = clamp(xPos, 5, PITCH_W - 5);
  const ty = sideTop ? 1.5 : PITCH_H - 1.5;
  const team = getTeamObj(state, side);

  let taker: ButtonPlayer | null = null;
  let bestD = Infinity;
  for (let i = 0; i < state.players.length; i++) {
    const p = state.players[i];
    if (p.side !== side || p.sentOff || p.role === 'GR') continue;
    const d = dist(p.x, p.y, tx, ty);
    if (d < bestD) {
      bestD = d;
      taker = p;
    }
  }

  pushEvent(state, 'throw_in', `Lançamento lateral para ${team.short}.`, side, taker?.name);

  beginSetPiece(
    state,
    'throw_in',
    side,
    tx,
    ty,
    'LANÇAMENTO LATERAL',
    `${team.name}${taker ? ` · ${taker.name}` : ''}`,
    '#38BDF8',
    taker,
    sideTop,
    false,
    1.15
  );
}

function triggerGoalKick(state: MatchSimState, defendingSide: Side) {
  const right = attacksRight(state, defendingSide);
  const gx = right ? 4.8 : PITCH_W - 4.8;
  const gy = PITCH_H / 2 + (Math.random() < 0.5 ? -2.2 : 2.2);
  const team = getTeamObj(state, defendingSide);
  const gk = state.players.find((p) => p.side === defendingSide && p.role === 'GR') ?? null;

  pushEvent(state, 'goal_kick', `Pontapé de baliza para ${team.short}.`, defendingSide, gk?.name);

  beginSetPiece(
    state,
    'goal_kick',
    defendingSide,
    gx,
    gy,
    'PONTAPÉ DE BALIZA',
    `${team.name}${gk ? ` · ${gk.name}` : ''}`,
    '#22C55E',
    gk,
    false,
    false,
    1.15
  );
}

function executeSetPieceRestart(state: MatchSimState) {
  const sp = state.setPiece;
  state.setPiece = null;
  state.phase = 'playing';
  if (!sp) return;

  const taker = sp.takerId ? state.players.find((p) => p.id === sp.takerId && !p.sentOff) ?? null : null;
  if (!taker) return;

  taker.x = sp.spotX;
  taker.y = sp.spotY;
  taker.vx = 0;
  taker.vy = 0;
  taker.possessionGrace = 0.75;

  const ownX = ownGoalX(state, sp.side);
  const oppX = oppGoalX(state, sp.side);

  if (sp.kind === 'corner') {
    const right = attacksRight(state, sp.side);
    const boxX = right ? PITCH_W - 9.5 : 9.5;
    const targetMate = state.players
      .filter((p) => p.side === sp.side && p.id !== taker.id && !p.sentOff && p.role !== 'GR')
      .sort((a, b) => dist(a.x, a.y, boxX, PITCH_H / 2) - dist(b.x, b.y, boxX, PITCH_H / 2))[0];

    if (targetMate) {
      const curve = sp.topSide ? 4.4 : -4.4;
      performPass(state, taker, targetMate, targetMate.x, targetMate.y, curve, 3.8, 20.5, 'cross');
      showActionTag(taker, 'CANTO', '#FF7A1A', 0.85);
    }
  } else if (sp.kind === 'throw_in' || sp.kind === 'goal_kick') {
    const decision = selectBestPass(
      taker,
      state.players,
      getTeamTactics(state, sp.side),
      attacksRight(state, sp.side),
      ownX,
      oppX,
      null,
      true
    );
    if (decision) {
      const mate = state.players.find((p) => p.id === decision.target.id);
      if (mate) {
        performPass(
          state,
          taker,
          mate,
          decision.aimX,
          decision.aimY,
          sp.kind === 'goal_kick' ? decision.curve * 0.6 : 0.4,
          sp.kind === 'goal_kick' ? 2.5 : 0.6,
          decision.speed,
          sp.kind === 'goal_kick' ? 'short' : decision.kind
        );
      }
      if (sp.kind === 'throw_in') showActionTag(taker, 'LAT.', '#38BDF8', 0.7);
    } else {
      state.ball.ownerId = taker.id;
      state.ball.possessionState = 'controlled';
      taker.decisionCooldown = 0.35;
    }
  } else if (sp.kind === 'free_kick') {
    if (sp.canShoot && Math.random() < 0.48) {
      state.stats[sp.side].shots++;
      const d = dist(taker.x, taker.y, oppX, PITCH_H / 2);
      state.stats[sp.side].xg += clamp(0.28 - d * 0.009, 0.04, 0.22);
      const aimY = PITCH_H / 2 + (Math.random() < 0.5 ? -1 : 1) * (1.0 + Math.random() * 2.5);
      performShot(state, taker, oppX, aimY, 27.5, 0.6, 'LIVRE!');
    } else {
      const decision = selectBestPass(
        taker,
        state.players,
        getTeamTactics(state, sp.side),
        attacksRight(state, sp.side),
        ownX,
        oppX,
        null,
        true
      );
      if (decision) {
        const mate = state.players.find((p) => p.id === decision.target.id);
        if (mate) {
          performPass(state, taker, mate, decision.aimX, decision.aimY, decision.curve, 0.5, decision.speed, decision.kind);
        }
        showActionTag(taker, 'LIVRE', '#F97316', 0.8);
      } else {
        state.ball.ownerId = taker.id;
        state.ball.possessionState = 'controlled';
        taker.decisionCooldown = 0.35;
      }
    }
  }
}

export function stepMatchSim(state: MatchSimState, realDt: number, speedMul: number): void {
  const clampedRealDt = Math.min(realDt, 0.05);

  // Always animate visual effects & camera shake decay smoothly
  state.shakeIntensity = Math.max(0, state.shakeIntensity - clampedRealDt * 3.4);
  for (let i = state.effects.length - 1; i >= 0; i--) {
    const fx = state.effects[i];
    fx.age += clampedRealDt;
    const p = clamp(fx.age / fx.duration, 0, 1);
    fx.radius = fx.maxRadius * (1 - Math.pow(1 - p, 3));
    if (fx.age >= fx.duration) state.effects.splice(i, 1);
  }

  if (state.phase === 'prematch' || state.phase === 'halftime' || state.phase === 'fulltime') {
    return;
  }

  if (state.phase === 'penalties') {
    stepPenaltyShootout(state, clampedRealDt);
    return;
  }

  if (state.phase === 'goal_celebration') {
    state.pauseTimer -= clampedRealDt;
    state.ball.vx *= 0.92;
    state.ball.vy *= 0.92;
    state.ball.x = clamp(state.ball.x + state.ball.vx * clampedRealDt, -1.8, PITCH_W + 1.8);
    state.ball.y = clamp(state.ball.y + state.ball.vy * clampedRealDt, 2, PITCH_H - 2);

    // Scoring team players gather together around the scorer spot to celebrate!
    const scoringSide = state.lastGoalSide ?? 'home';
    const celebrants = state.players.filter((p) => p.side === scoringSide && !p.sentOff);
    const orbitBase = (GOAL_CELEBRATION_SEC - state.pauseTimer) * 0.7;
    for (let i = 0; i < state.players.length; i++) {
      const p = state.players[i];
      if (p.sentOff) continue;
      if (p.side === scoringSide) {
        const idx = celebrants.indexOf(p);
        const angle = (idx / Math.max(1, celebrants.length)) * Math.PI * 2 + orbitBase;
        const r = idx === 0 ? 0.8 : 4.2;
        const tx = clamp(state.goalSpotX + Math.cos(angle) * r, 4, PITCH_W - 4);
        const ty = clamp(state.goalSpotY + Math.sin(angle) * r, 4, PITCH_H - 4);
        p.x += (tx - p.x) * Math.min(1, clampedRealDt * 2.4);
        p.y += (ty - p.y) * Math.min(1, clampedRealDt * 2.4);
        p.facing = Math.atan2(state.goalSpotY - p.y, state.goalSpotX - p.x);
      } else {
        p.vx *= 0.88;
        p.vy *= 0.88;
      }
    }

    if (state.pauseTimer <= 0) {
      resetPositionsForKickoff(state, state.kickoffSide);
      state.phase = 'playing';
    }
    return;
  }

  if (state.phase === 'set_piece' && state.setPiece) {
    const sp = state.setPiece;
    sp.timer -= clampedRealDt;
    const taker = sp.takerId ? state.players.find((p) => p.id === sp.takerId && !p.sentOff) ?? null : null;

    for (let i = 0; i < state.players.length; i++) {
      const p = state.players[i];
      if (p.sentOff) continue;
      if (p.actionTagTimer > 0) {
        p.actionTagTimer -= clampedRealDt;
        if (p.actionTagTimer <= 0) p.actionTag = null;
      }

      let tx: number;
      let ty: number;
      if (taker && p.id === taker.id) {
        tx = sp.spotX;
        ty = sp.spotY;
      } else if (sp.kind === 'corner' && p.role !== 'GR') {
        const right = attacksRight(state, sp.side);
        const boxCenterX = right ? PITCH_W - 10 : 10;
        const spreadIdx = (p.slotIndex % 5) - 2;
        tx = clamp(boxCenterX + (p.side === sp.side ? -1.5 : 1.5), 4, PITCH_W - 4);
        ty = clamp(PITCH_H / 2 + spreadIdx * 4.5, 6, PITCH_H - 6);
      } else {
        const anchor = computeTacticalAnchor({
          player: p,
          tactics: getTeamTactics(state, p.side),
          attacksRight: attacksRight(state, p.side),
          hasTeamPossession: p.side === sp.side,
          ballX: sp.spotX,
          ballY: sp.spotY,
          ownGoalX: ownGoalX(state, p.side),
          oppGoalX: oppGoalX(state, p.side),
          counterTransitionTimer: 0,
          allPlayers: state.players,
        });
        tx = anchor.x;
        ty = anchor.y;
        if (p.side !== sp.side && dist(tx, ty, sp.spotX, sp.spotY) < 7.5) {
          const ang = Math.atan2(ty - sp.spotY, tx - sp.spotX);
          tx = clamp(sp.spotX + Math.cos(ang) * 8, 3, PITCH_W - 3);
          ty = clamp(sp.spotY + Math.sin(ang) * 8, 3, PITCH_H - 3);
        }
      }
      p.x += (tx - p.x) * Math.min(1, clampedRealDt * 4.2);
      p.y += (ty - p.y) * Math.min(1, clampedRealDt * 4.2);
      p.vx = 0;
      p.vy = 0;
      p.facing = lerpAngle(p.facing, Math.atan2(sp.spotY - p.y, sp.spotX - p.x), clampedRealDt * 5);
    }

    if (sp.timer <= 0) {
      executeSetPieceRestart(state);
    }
    return;
  }

  const subDt = 1 / 60;
  const effectiveSpeed = clamp(speedMul, 0.5, 8);
  const totalDt = clampedRealDt * effectiveSpeed;
  const steps = Math.min(6, Math.max(1, Math.ceil(totalDt / subDt)));
  const dt = totalDt / steps;

  for (let s = 0; s < steps; s++) {
    tickPhysics(state, dt);
    if (state.phase !== 'playing') break;
  }
}

function tickPhysics(state: MatchSimState, dt: number) {
  const matchDelta = dt * MATCH_SECONDS_PER_REAL_SEC;
  state.matchTimeSec += matchDelta;
  state.stats[state.ball.lastTouchSide].possessionSec += matchDelta;
  state.dribbleOsc += dt * 7.2;

  if (state.globalTackleCooldown > 0) state.globalTackleCooldown -= dt;
  if (state.globalShotCooldown > 0) state.globalShotCooldown -= dt;
  if (state.ball.passIndicatorTimer > 0) state.ball.passIndicatorTimer -= dt;
  if (state.counterTransitionTimer.home > 0) state.counterTransitionTimer.home -= dt;
  if (state.counterTransitionTimer.away > 0) state.counterTransitionTimer.away -= dt;
  if (state.oneTwoTimer > 0) {
    state.oneTwoTimer -= dt;
    if (state.oneTwoTimer <= 0) state.oneTwoPartnerId = null;
  }
  if (state.interceptBannerTimer > 0) state.interceptBannerTimer -= dt;
  if (state.previewPassTimer > 0) state.previewPassTimer -= dt;

  // Smooth home-team dominance EMA (0..1) from possession & pitch territory
  const homeRightDir = attacksRight(state, 'home');
  const territoryHome = homeRightDir ? state.ball.x / PITCH_W : 1 - state.ball.x / PITCH_W;
  const possHome = state.ball.lastTouchSide === 'home' ? 1 : 0;
  const targetDom = clamp(possHome * 0.56 + territoryHome * 0.44, 0.05, 0.95);
  state.homeDominance += (targetDom - state.homeDominance) * Math.min(1, dt * 0.95);

  // Check Half-Time (30') / Full-Time (60')
  if (state.half === 1 && state.matchTimeSec >= HALF_DURATION_SEC + state.stoppage1) {
    state.phase = 'halftime';
    state.previewPass = null;
    pushEvent(
      state,
      'halftime',
      `Intervalo (30')! ${state.homeTeam.name} ${state.homeScore}–${state.awayScore} ${state.awayTeam.name}.`
    );
    if (!state.silentAudio) matchAudio.playHalftimeWhistle();
    return;
  }
  if (state.half === 2 && state.matchTimeSec >= SIM_DURATION_SEC + state.stoppage2) {
    if (state.noDrawAllowed && state.homeScore === state.awayScore) {
      initPenaltyShootout(state);
      return;
    }
    state.phase = 'fulltime';
    state.previewPass = null;
    pushEvent(
      state,
      'fulltime',
      `Final da partida (60')! ${state.homeTeam.name} ${state.homeScore}–${state.awayScore} ${state.awayTeam.name}.`
    );
    if (!state.silentAudio) matchAudio.playFulltimeWhistle();
    return;
  }

  const owner = state.ball.ownerId
    ? state.players.find((p) => p.id === state.ball.ownerId && !p.sentOff) ?? null
    : null;
  if (!owner && state.ball.ownerId) state.ball.ownerId = null;

  // Split players once per tick
  const homePlayers: ButtonPlayer[] = [];
  const awayPlayers: ButtonPlayer[] = [];
  for (let i = 0; i < state.players.length; i++) {
    const p = state.players[i];
    if (p.side === 'home') homePlayers.push(p);
    else awayPlayers.push(p);
  }

  // Build coordinated 7v7 defensive plans (presser + cover + distinct zonal markers!)
  const homeDefPlan = buildDefensivePlan(
    homePlayers,
    awayPlayers,
    state.ball.x,
    state.ball.y,
    ownGoalX(state, 'home'),
    state.homeTactics,
    Boolean(owner && owner.side === 'away')
  );
  const awayDefPlan = buildDefensivePlan(
    awayPlayers,
    homePlayers,
    state.ball.x,
    state.ball.y,
    ownGoalX(state, 'away'),
    state.awayTactics,
    Boolean(owner && owner.side === 'home')
  );

  // Move every active player
  for (let i = 0; i < state.players.length; i++) {
    const p = state.players[i];
    if (p.sentOff) continue;
    if (p.kickFlash > 0) p.kickFlash -= dt;
    if (p.possessionGrace > 0) p.possessionGrace -= dt;
    if (p.decisionCooldown > 0) p.decisionCooldown -= dt;
    if (p.dribbleCooldown > 0) p.dribbleCooldown -= dt;
    if (p.stunTimer > 0) p.stunTimer -= dt;
    if (p.receiveFlash > 0) p.receiveFlash -= dt;
    if (p.shootCommitTimer > 0) p.shootCommitTimer -= dt;
    if (p.actionTagTimer > 0) {
      p.actionTagTimer -= dt;
      if (p.actionTagTimer <= 0) p.actionTag = null;
    }

    if (p.dribbleTimer > 0) {
      p.dribbleTimer -= dt;
      p.dribbleTrail.push({ x: p.x, y: p.y });
      if (p.dribbleTrail.length > 10) p.dribbleTrail.shift();
    } else if (p.dribbleTrail.length > 0) {
      p.dribbleTrail.shift();
    }

    if (p.stunTimer > 0) {
      p.vx *= Math.pow(0.86, dt * 60);
      p.vy *= Math.pow(0.86, dt * 60);
      p.x = clamp(p.x + p.vx * dt, BUTTON_RADIUS + 0.4, PITCH_W - BUTTON_RADIUS - 0.4);
      p.y = clamp(p.y + p.vy * dt, BUTTON_RADIUS + 0.4, PITCH_H - BUTTON_RADIUS - 0.4);
      continue;
    }

    const tac = getTeamTactics(state, p.side);
    const st = getStyleParams(tac.style);
    const tf = tempoFactor(tac.tempo);
    const right = attacksRight(state, p.side);
    const dir = right ? 1 : -1;
    const oppX = oppGoalX(state, p.side);
    const ownX = ownGoalX(state, p.side);
    const hasTeamBall = state.ball.lastTouchSide === p.side;
    const defPlan = p.side === 'home' ? homeDefPlan : awayDefPlan;
    const isPresser =
      !hasTeamBall && (defPlan.presserId === p.id || defPlan.secondaryPresserId === p.id);

    let tx: number;
    let ty: number;

    if (owner && owner.id === p.id) {
      if (p.dribbleTimer > 0) {
        const cutAngle = (right ? 0 : Math.PI) + p.dribbleDir * 0.56;
        tx = clamp(p.x + Math.cos(cutAngle) * 11, 4, PITCH_W - 4);
        ty = clamp(p.y + Math.sin(cutAngle) * 11, 4, PITCH_H - 4);
      } else {
        const inWingChannel =
          tac.style === 'wingplay' &&
          Math.abs(p.y - PITCH_H / 2) > 9 &&
          dist(p.x, p.y, oppX, PITCH_H / 2) > 16;
        if (inWingChannel) {
          tx = clamp(p.x + dir * 13, 6, PITCH_W - 6);
          ty = p.y < PITCH_H / 2 ? 9 : PITCH_H - 9;
        } else {
          tx = oppX;
          ty = PITCH_H / 2 + (p.y - PITCH_H / 2) * 0.34;
        }
      }
    } else if (state.ball.passActive && state.ball.passTargetId === p.id) {
      tx = state.ball.passToX;
      ty = state.ball.passToY;
    } else if (p.role === 'GR') {
      const gx = right ? 3.1 : PITCH_W - 3.1;
      const dBallGoal = dist(state.ball.x, state.ball.y, gx, PITCH_H / 2);
      if (state.ball.shotInFlight && state.ball.lastTouchSide !== p.side) {
        tx = gx;
        const slope =
          Math.abs(state.ball.vx) > 0.1
            ? (state.ball.vy / state.ball.vx) * (gx - state.ball.x)
            : 0;
        ty = clamp(
          state.ball.y + slope,
          PITCH_H / 2 - GOAL_HALF_W - 0.3,
          PITCH_H / 2 + GOAL_HALF_W + 0.3
        );
      } else if (!owner && !state.ball.passActive && dBallGoal < 9.5) {
        tx = state.ball.x;
        ty = state.ball.y;
      } else {
        const anchor = computeTacticalAnchor({
          player: p,
          tactics: tac,
          attacksRight: right,
          hasTeamPossession: hasTeamBall,
          ballX: state.ball.x,
          ballY: state.ball.y,
          ownGoalX: ownX,
          oppGoalX: oppX,
          counterTransitionTimer: state.counterTransitionTimer[p.side],
          allPlayers: state.players,
        });
        tx = anchor.x;
        ty = anchor.y;
      }
    } else if (isPresser && !(state.ball.passActive && state.ball.lastTouchSide === p.side)) {
      tx = state.ball.x;
      ty = state.ball.y;
    } else {
      const anchor = computeTacticalAnchor({
        player: p,
        tactics: tac,
        attacksRight: right,
        hasTeamPossession: hasTeamBall,
        ballX: state.ball.x,
        ballY: state.ball.y,
        ownGoalX: ownX,
        oppGoalX: oppX,
        counterTransitionTimer: state.counterTransitionTimer[p.side],
        defPlan: hasTeamBall ? undefined : defPlan,
        allPlayers: state.players,
        oneTwoPartnerId: state.oneTwoPartnerId,
      });
      tx = anchor.x;
      ty = anchor.y;
    }

    const dx = tx - p.x;
    const dy = ty - p.y;
    const d = Math.hypot(dx, dy) || 1;

    const isGkTrackingShot =
      p.role === 'GR' && state.ball.shotInFlight && state.ball.lastTouchSide !== p.side;
    const inCounterSprint =
      hasTeamBall && state.counterTransitionTimer[p.side] > 0 && p.role !== 'GR';
    const baseSpeed = isGkTrackingShot ? 10.8 : p.role === 'GR' ? 7.0 : 8.2;
    const isDribblingBurst = owner?.id === p.id && p.dribbleTimer > 0;
    const maxSpeed =
      baseSpeed *
      st.dribbleSpeedMul *
      (0.88 + 0.12 * tf) *
      (0.82 + 0.18 * p.stamina) *
      (inCounterSprint ? st.counterBurstMul : 1.0) *
      (isDribblingBurst
        ? 1.4
        : owner?.id === p.id
          ? 0.9
          : isPresser
            ? 1.03
            : 0.96);

    const desiredSpeed = d < 0.85 ? 0 : Math.min(maxSpeed, d * 3.1);
    const dvx = (dx / d) * desiredSpeed;
    const dvy = (dy / d) * desiredSpeed;

    const accel = isGkTrackingShot ? 12 : isDribblingBurst ? 9.5 : 6.0;
    p.vx += (dvx - p.vx) * Math.min(1, accel * dt);
    p.vy += (dvy - p.vy) * Math.min(1, accel * dt);
    p.x = clamp(p.x + p.vx * dt, BUTTON_RADIUS + 0.4, PITCH_W - BUTTON_RADIUS - 0.4);
    p.y = clamp(p.y + p.vy * dt, BUTTON_RADIUS + 0.4, PITCH_H - BUTTON_RADIUS - 0.4);

    const spd = Math.hypot(p.vx, p.vy);
    if (spd > 0.65) {
      p.facing = lerpAngle(p.facing, Math.atan2(p.vy, p.vx), dt * 6.0);
    } else if (owner?.id !== p.id) {
      p.facing = lerpAngle(p.facing, Math.atan2(state.ball.y - p.y, state.ball.x - p.x), dt * 3.5);
    }

    if (spd > 4.6) {
      p.stamina = Math.max(0.45, p.stamina - 0.0014 * dt);
    } else {
      p.stamina = Math.min(1, p.stamina + 0.0012 * dt);
    }
  }

  // Soft button-to-button separation so players keep clean spacing & never clump
  const minDist = BUTTON_RADIUS * 2.2;
  for (let i = 0; i < state.players.length; i++) {
    const a = state.players[i];
    if (a.sentOff) continue;
    for (let j = i + 1; j < state.players.length; j++) {
      const b = state.players[j];
      if (b.sentOff) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d > 0.001 && d < minDist) {
        const push = (minDist - d) * 0.5;
        const nx = dx / d;
        const ny = dy / d;
        const aFactor = owner?.id === a.id ? 0.2 : owner?.id === b.id ? 0.8 : 0.5;
        const bFactor = 1 - aFactor;
        a.x = clamp(a.x - nx * push * aFactor * 2, BUTTON_RADIUS + 0.4, PITCH_W - BUTTON_RADIUS - 0.4);
        a.y = clamp(a.y - ny * push * aFactor * 2, BUTTON_RADIUS + 0.4, PITCH_H - BUTTON_RADIUS - 0.4);
        b.x = clamp(b.x + nx * push * bFactor * 2, BUTTON_RADIUS + 0.4, PITCH_W - BUTTON_RADIUS - 0.4);
        b.y = clamp(b.y + ny * push * bFactor * 2, BUTTON_RADIUS + 0.4, PITCH_H - BUTTON_RADIUS - 0.4);
      }
    }
  }

  // STRICT POSSESSION LOGIC
  if (owner) {
    const tac = getTeamTactics(state, owner.side);
    const st = getStyleParams(tac.style);
    const ment = getMentalityShift(tac.mentality);
    const tf = tempoFactor(tac.tempo);
    const ownX = ownGoalX(state, owner.side);
    const oppX = oppGoalX(state, owner.side);
    const right = attacksRight(state, owner.side);

    // Living ball control along facing vector
    const touchBob = Math.abs(Math.sin(state.dribbleOsc)) * (owner.dribbleTimer > 0 ? 0.42 : 0.2);
    const carryDist = BUTTON_RADIUS + BALL_RADIUS * 0.58 + touchBob;
    const sway = Math.sin(state.dribbleOsc) * (owner.dribbleTimer > 0 ? 0.2 : 0.07);
    const sideAngle = owner.facing + Math.PI / 2;
    state.ball.x = clamp(
      owner.x + Math.cos(owner.facing) * carryDist + Math.cos(sideAngle) * sway,
      BALL_RADIUS + 0.2,
      PITCH_W - BALL_RADIUS - 0.2
    );
    state.ball.y = clamp(
      owner.y + Math.sin(owner.facing) * carryDist + Math.sin(sideAngle) * sway,
      BALL_RADIUS + 0.2,
      PITCH_H - BALL_RADIUS - 0.2
    );
    state.ball.vx = owner.vx;
    state.ball.vy = owner.vy;
    state.ball.z = 0;
    state.ball.vz = 0;
    state.ball.shotInFlight = false;
    state.ball.passActive = false;

    // Nearest non-stunned opponent
    let nearestOpp: ButtonPlayer | null = null;
    let nearestOppDist = Infinity;
    for (let i = 0; i < state.players.length; i++) {
      const o = state.players[i];
      if (o.side === owner.side || o.sentOff || o.stunTimer > 0) continue;
      const od = dist(o.x, o.y, owner.x, owner.y);
      if (od < nearestOppDist) {
        nearestOppDist = od;
        nearestOpp = o;
      }
    }

    // Update Ball State Machine cleanly: controlled vs contested vs intercepted
    if (state.interceptBannerTimer > 0) {
      state.ball.possessionState = 'intercepted';
    } else if (nearestOpp && nearestOppDist < BUTTON_RADIUS * 3.1 && owner.role !== 'GR') {
      state.ball.possessionState = 'contested';
    } else {
      state.ball.possessionState = 'controlled';
    }

    // Update subtle single preview pass line (~4 Hz) when carrier is calm
    if (state.previewPassTimer <= 0 && owner.role !== 'GR' && owner.dribbleTimer <= 0) {
      state.previewPassTimer = 0.24;
      const plan = selectBestPass(
        owner,
        state.players,
        tac,
        right,
        ownX,
        oppX,
        state.oneTwoPartnerId,
        false
      );
      if (plan && plan.score > -2) {
        const { cx, cy } = buildCurveControlPoint(
          owner.x,
          owner.y,
          plan.aimX,
          plan.aimY,
          plan.curve
        );
        state.previewPass = {
          fromX: owner.x,
          fromY: owner.y,
          ctrlX: cx,
          ctrlY: cy,
          toX: plan.aimX,
          toY: plan.aimY,
          targetId: plan.target.id,
          kind: plan.kind,
        };
      } else {
        state.previewPass = null;
      }
    } else if (state.previewPass) {
      state.previewPass.fromX = owner.x;
      state.previewPass.fromY = owner.y;
    }

    // 1) VISIBLE DRIBBLE ATTEMPT
    if (
      nearestOpp &&
      owner.role !== 'GR' &&
      owner.possessionGrace <= 0 &&
      owner.dribbleCooldown <= 0 &&
      owner.dribbleTimer <= 0 &&
      nearestOppDist < BUTTON_RADIUS * 4.2 &&
      nearestOppDist > BUTTON_RADIUS * 2.2
    ) {
      const dribbleChance = st.dribbleTendency * (ment.risk >= 1 ? 1.1 : 0.85) * dt * 1.45;
      if (Math.random() < dribbleChance) {
        state.stats[owner.side].dribblesAttempted++;
        owner.dribbleCooldown = 4.2;

        const relY = nearestOpp.y - owner.y;
        const dirSign: -1 | 1 = relY >= 0 ? -1 : 1;
        const safeDir: -1 | 1 = owner.y < 8 ? 1 : owner.y > PITCH_H - 8 ? -1 : dirSign;

        const successProb = clamp(
          0.56 + (owner.stamina - nearestOpp.stamina) * 0.22 + (st.dribbleTendency - 0.35) * 0.3,
          0.38,
          0.74
        );

        if (Math.random() < successProb) {
          state.stats[owner.side].dribblesWon++;
          owner.dribbleTimer = 0.65;
          owner.dribbleDir = safeDir;
          owner.possessionGrace = 0.65;
          owner.kickFlash = 0.42;
          showActionTag(owner, 'DRIBLE!', '#38BDF8', 0.9);
          spawnEffect(state, 'ring_flash', owner.x, owner.y, '#38BDF8', 4.6, 0.35);

          nearestOpp.stunTimer = 0.9;
          nearestOpp.vx = -Math.cos(Math.atan2(owner.y - nearestOpp.y, owner.x - nearestOpp.x)) * 3.8;
          nearestOpp.vy = -safeDir * 4.0;
          nearestOpp.decisionCooldown = 1.0;

          pushEvent(
            state,
            'dribble',
            `Drible de ${owner.name} (${getTeamObj(state, owner.side).short}) sobre ${nearestOpp.name}!`,
            owner.side,
            owner.name
          );
          return;
        } else {
          // Clean defensive stop
          owner.stunTimer = 0.6;
          owner.decisionCooldown = 0.85;
          nearestOpp.possessionGrace = 0.75;
          nearestOpp.decisionCooldown = 0.5;
          nearestOpp.kickFlash = 0.45;
          state.stats[nearestOpp.side].tackles++;
          state.globalTackleCooldown = 2.0;
          state.counterTransitionTimer[nearestOpp.side] = 3.2;
          showActionTag(nearestOpp, 'DESARME!', '#22C55E', 0.85);
          spawnEffect(state, 'ripple', nearestOpp.x, nearestOpp.y, '#22C55E', 5.2, 0.4);
          triggerShake(state, 0.35);
          state.ball.ownerId = nearestOpp.id;
          state.ball.lastTouchSide = nearestOpp.side;
          state.ball.lastTouchPlayerId = nearestOpp.id;
          state.interceptBannerTimer = 0.7;
          state.previewPass = null;
          return;
        }
      }
    }

    // 2) FAIR TACKLE / FOUL / CARD
    if (
      nearestOpp &&
      owner.role !== 'GR' &&
      owner.possessionGrace <= 0 &&
      owner.dribbleTimer <= 0 &&
      nearestOppDist < BUTTON_RADIUS * 2.25 &&
      nearestOpp.decisionCooldown <= 0 &&
      state.globalTackleCooldown <= 0
    ) {
      const oppTac = getTeamTactics(state, nearestOpp.side);
      const oppSt = getStyleParams(oppTac.style);
      const pressMul =
        typeof oppTac.pressingValue === 'number'
          ? 0.65 + (oppTac.pressingValue / 100) * 0.7
          : pressingFactor(oppTac.pressing);
      const aggrMul =
        typeof oppTac.aggressiveness === 'number'
          ? 0.55 + (oppTac.aggressiveness / 100) * 0.95
          : 1.0;

      if (Math.random() < 0.44 * pressMul * dt) {
        state.globalTackleCooldown = 2.1;
        if (Math.random() < oppSt.foulRate * pressMul * aggrMul) {
          state.stats[nearestOpp.side].fouls++;
          nearestOpp.fouls++;
          nearestOpp.decisionCooldown = 1.2;
          const { min } = formatClockPair(state.matchTimeSec);
          const team = getTeamObj(state, nearestOpp.side);
          const oppTeam = getTeamObj(state, owner.side);
          let subtitle = `${oppTeam.name} · Livre`;

          // Tenika rule: NO yellow cards; 5 fouls by the same player = straight red card!
          if (nearestOpp.fouls >= 5) {
            nearestOpp.sentOff = true;
            state.stats[nearestOpp.side].reds++;
            state.redCardEvents.push({
              team: team.id,
              player: nearestOpp.name,
              min: Math.max(1, min),
              reason: 'five_fouls',
            });
            subtitle = `5.ª falta! VERMELHO direto para ${nearestOpp.name} (${team.short})`;
            showActionTag(nearestOpp, '5.ª FALTA · VERMELHO!', '#EF4444', 1.6);
            pushEvent(
              state,
              'red',
              `5.ª falta! CARTÃO VERMELHO direto para ${nearestOpp.name} (${team.short})!`,
              nearestOpp.side,
              nearestOpp.name
            );
            if (!state.silentAudio) matchAudio.playRedCardWhistle();
          } else {
            subtitle = `${oppTeam.name} · Livre (${nearestOpp.name}: ${nearestOpp.fouls}/5 faltas)`;
            showActionTag(nearestOpp, `FALTA ${nearestOpp.fouls}/5`, '#F97316', 1.25);
            pushEvent(
              state,
              'foul',
              `Falta (${nearestOpp.fouls}/5) de ${nearestOpp.name} (${team.short}) sobre ${owner.name}.`,
              nearestOpp.side,
              nearestOpp.name
            );
            if (!state.silentAudio) matchAudio.playFoulWhistle();
          }

          triggerShake(state, 0.45);
          const dGoal = dist(owner.x, owner.y, oppX, PITCH_H / 2);
          beginSetPiece(
            state,
            'free_kick',
            owner.side,
            owner.x,
            owner.y,
            'FALTA · LIVRE',
            subtitle,
            '#F97316',
            owner,
            false,
            dGoal < 24,
            1.3
          );
          return;
        } else {
          state.stats[nearestOpp.side].tackles++;
          owner.decisionCooldown = 0.9;
          owner.stunTimer = 0.55;
          nearestOpp.possessionGrace = 0.8;
          nearestOpp.decisionCooldown = 0.55;
          nearestOpp.kickFlash = 0.45;
          state.counterTransitionTimer[nearestOpp.side] = 3.2;
          state.finalThirdPasses.home = 0;
          state.finalThirdPasses.away = 0;
          owner.shootCommitTimer = 0;
          showActionTag(nearestOpp, 'DESARME!', '#22C55E', 0.85);
          spawnEffect(state, 'ripple', nearestOpp.x, nearestOpp.y, '#22C55E', 5.2, 0.4);
          triggerShake(state, 0.3);
          state.ball.ownerId = nearestOpp.id;
          state.ball.lastTouchSide = nearestOpp.side;
          state.ball.lastTouchPlayerId = nearestOpp.id;
          state.interceptBannerTimer = 0.7;
          state.previewPass = null;
          return;
        }
      }
    }

    // 3) UTILITY-BASED CARRIER DECISION: SHOT vs PASS vs CARRY on equal footing
    const distToGoal = dist(owner.x, owner.y, oppX, PITCH_H / 2);
    if (owner.role !== 'GR' && owner.shootCommitTimer > 0 && owner.dribbleTimer <= 0) {
      // Finishing commitment lock: avoid indecision near goal and execute the committed shot
      if (state.globalShotCooldown <= 0) {
        const dxG = oppX - owner.x;
        const a1 = Math.atan2(PITCH_H / 2 - GOAL_HALF_W - owner.y, dxG);
        const a2 = Math.atan2(PITCH_H / 2 + GOAL_HALF_W - owner.y, dxG);
        const angFactor = clamp(Math.abs(a2 - a1) / 0.48, 0.15, 1.0);
        executeGoalShot(state, owner, oppX, distToGoal, angFactor, tac, owner.shootCommitTargetY);
        return;
      }
      // Keep carrier angled towards goal while waiting a fraction of a second for cooldown
      owner.facing = lerpAngle(owner.facing, Math.atan2(owner.shootCommitTargetY - owner.y, oppX - owner.x), dt * 10);
      return;
    }

    if (owner.decisionCooldown <= 0 && owner.dribbleTimer <= 0) {
      if (owner.role === 'GR') {
        const decision = selectBestPass(owner, state.players, tac, right, ownX, oppX, null, true, 0);
        if (decision) {
          const mate = state.players.find((p) => p.id === decision.target.id);
          if (mate) {
            performPass(state, owner, mate, decision.aimX, decision.aimY, decision.curve * 0.5, 1.8, decision.speed, 'short');
          }
        } else {
          owner.decisionCooldown = 0.35;
        }
        return;
      }

      const teamShotMul =
        typeof tac.shotFrequency === 'number'
          ? 0.55 + (tac.shotFrequency / 100) * 0.9
          : 1.0;
      const slotInst = tac.lineup[owner.slotIndex]?.instructions;
      const playerShotMul = slotInst
        ? 0.65 + (slotInst.shootingFrequency / 100) * 0.75
        : 1.0;

      const evalRes = evaluateCarrierDecision({
        carrier: owner,
        allPlayers: state.players,
        tactics: tac,
        attacksRight: right,
        ownGoalX: ownX,
        oppGoalX: oppX,
        oneTwoPartnerId: state.oneTwoPartnerId,
        finalThirdPasses: state.finalThirdPasses[owner.side],
        shotOnCooldown: state.globalShotCooldown > 0,
        tuning: {
          ...state.tuning,
          shotFrequency: state.tuning.shotFrequency * teamShotMul * playerShotMul,
        },
      });

      recordDecision(
        state,
        owner,
        evalRes.action,
        evalRes.shotScore,
        evalRes.passScore,
        evalRes.carryScore,
        evalRes.reason
      );

      if (evalRes.action === 'shoot') {
        if (evalRes.shouldCommitShot && distToGoal > 11.5 && Math.random() < 0.42) {
          // Brief lock-in stride so the button lines up its shot cleanly without flip-flopping to a pass
          const corner = Math.random() < 0.5 ? -1 : 1;
          owner.shootCommitTargetY =
            PITCH_H / 2 + corner * (0.65 + Math.random() * (GOAL_HALF_W - 0.85));
          owner.shootCommitTimer = 0.22;
          showActionTag(owner, 'ARMAR...', '#FFC72C', 0.35);
          return;
        }
        executeGoalShot(state, owner, oppX, distToGoal, evalRes.metrics.angleFactor, tac);
        return;
      }

      if (evalRes.action === 'pass' && evalRes.passPlan) {
        const mate = state.players.find((p) => p.id === evalRes.passPlan!.target.id);
        if (mate) {
          performPass(
            state,
            owner,
            mate,
            evalRes.passPlan.aimX,
            evalRes.passPlan.aimY,
            evalRes.passPlan.curve,
            evalRes.passPlan.loft,
            evalRes.passPlan.speed,
            evalRes.passPlan.kind
          );
          return;
        }
      }

      // Carry: keep possession briefly and re-evaluate on next stride
      owner.decisionCooldown = evalRes.metrics.inFinalThird ? 0.34 : 0.48;
    }
  } else if (state.ball.passActive) {
    // CURVED QUADRATIC BÉZIER PASS with smooth turf ease-out
    state.ball.possessionState = 'in_flight';
    state.ball.passElapsed += dt;
    const rawT = clamp(state.ball.passElapsed / state.ball.passDuration, 0, 1);
    // Ease-out quad deceleration into receiver's feet for natural turf friction feel!
    const progress = 1 - (1 - rawT) * (1 - rawT) * 0.28 - (1 - rawT) * 0.72;

    const recv = state.ball.passTargetId
      ? state.players.find((p) => p.id === state.ball.passTargetId && !p.sentOff) ?? null
      : null;
    if (recv && state.ball.passKind !== 'through') {
      state.ball.passToX += (recv.x - state.ball.passToX) * Math.min(1, dt * 6);
      state.ball.passToY += (recv.y - state.ball.passToY) * Math.min(1, dt * 6);
    }

    const prevX = state.ball.x;
    const prevY = state.ball.y;
    state.ball.x = quadBezier(state.ball.passFromX, state.ball.passControlX, state.ball.passToX, clamp(progress, 0, 1));
    state.ball.y = quadBezier(state.ball.passFromY, state.ball.passControlY, state.ball.passToY, clamp(progress, 0, 1));
    state.ball.vx = (state.ball.x - prevX) / (dt || 1 / 60);
    state.ball.vy = (state.ball.y - prevY) / (dt || 1 / 60);

    if (state.ball.vz > 0) {
      state.ball.z = Math.sin(rawT * Math.PI) * state.ball.vz * 0.9;
    } else {
      state.ball.z = 0;
    }

    // Narrow, realistic interception check with clean deflection / burst VFX
    if (rawT > 0.16 && rawT < 0.88 && state.ball.z < 1.8) {
      for (let i = 0; i < state.players.length; i++) {
        const o = state.players[i];
        if (o.side === state.ball.lastTouchSide || o.sentOff || o.stunTimer > 0) continue;
        if (dist(o.x, o.y, state.ball.x, state.ball.y) < BUTTON_RADIUS * 0.94 && Math.random() < 0.2) {
          state.stats[o.side].tackles++;
          state.ball.passActive = false;
          state.ball.passTargetId = null;
          state.ball.ownerId = o.id;
          state.ball.possessionState = 'intercepted';
          state.ball.lastTouchSide = o.side;
          state.ball.lastTouchPlayerId = o.id;
          state.ball.z = 0;
          state.ball.vz = 0;
          o.possessionGrace = 0.72;
          o.decisionCooldown = 0.45;
          o.kickFlash = 0.4;
          state.counterTransitionTimer[o.side] = 3.2;
          state.finalThirdPasses.home = 0;
          state.finalThirdPasses.away = 0;
          state.interceptBannerTimer = 0.85;
          showActionTag(o, 'INTERC.!', '#22C55E', 0.85);
          spawnEffect(state, 'ripple', o.x, o.y, '#22C55E', 5.0, 0.38);
          return;
        }
      }
    }

    // Clean arrival at teammate
    if (rawT >= 1 || (recv && dist(recv.x, recv.y, state.ball.x, state.ball.y) < BUTTON_RADIUS + 0.55)) {
      state.ball.passActive = false;
      state.ball.z = 0;
      state.ball.vz = 0;
      if (recv) {
        state.stats[recv.side].passesCompleted++;
        const recvRight = attacksRight(state, recv.side);
        const recvInFinalThird = recvRight
          ? recv.x > PITCH_W * 0.6
          : recv.x < PITCH_W * 0.4;
        if (recvInFinalThird) {
          state.finalThirdPasses[recv.side] = Math.min(8, state.finalThirdPasses[recv.side] + 1);
        } else {
          state.finalThirdPasses[recv.side] = 0;
        }
        state.ball.ownerId = recv.id;
        state.ball.possessionState = 'controlled';
        state.ball.lastTouchSide = recv.side;
        state.ball.lastTouchPlayerId = recv.id;
        state.ball.passTargetId = null;
        recv.receiveFlash = 0.42;
        recv.possessionGrace = 0.68;
        recv.decisionCooldown = recv.role === 'GR' ? 0.85 : 0.38;
        spawnEffect(state, 'ring_flash', recv.x, recv.y, '#22C55E', 3.8, 0.28);
      } else {
        state.ball.passTargetId = null;
        state.ball.possessionState = 'loose';
      }
    }
  } else {
    // Free ball physics with Magnus curve & realistic turf friction
    state.ball.possessionState = state.ball.shotInFlight ? 'in_flight' : 'loose';
    if (state.ball.shotInFlight && state.ball.spin !== 0) {
      const spd = Math.hypot(state.ball.vx, state.ball.vy) || 1;
      const nx = -state.ball.vy / spd;
      const ny = state.ball.vx / spd;
      state.ball.vx += nx * state.ball.spin * dt * 2.4;
      state.ball.vy += ny * state.ball.spin * dt * 2.4;
    }
    const drag = state.ball.z > 0.15 ? 0.992 : 0.98;
    state.ball.x += state.ball.vx * dt;
    state.ball.y += state.ball.vy * dt;
    state.ball.vx *= Math.pow(drag, dt * 60);
    state.ball.vy *= Math.pow(drag, dt * 60);

    if (state.ball.z > 0 || state.ball.vz !== 0) {
      state.ball.z += state.ball.vz * dt;
      state.ball.vz -= 12 * dt;
      if (state.ball.z <= 0) {
        state.ball.z = 0;
        state.ball.vz = Math.abs(state.ball.vz) > 2 ? -state.ball.vz * 0.38 : 0;
      }
    }

    if (state.ball.y <= BALL_RADIUS * 0.7) {
      const throwSide: Side = state.ball.lastTouchSide === 'home' ? 'away' : 'home';
      triggerThrowIn(state, throwSide, state.ball.x, true);
      return;
    } else if (state.ball.y >= PITCH_H - BALL_RADIUS * 0.7) {
      const throwSide: Side = state.ball.lastTouchSide === 'home' ? 'away' : 'home';
      triggerThrowIn(state, throwSide, state.ball.x, false);
      return;
    }

    const inGoalMouth = Math.abs(state.ball.y - PITCH_H / 2) < GOAL_HALF_W;
    if (state.ball.x <= BALL_RADIUS) {
      if (inGoalMouth) {
        if (
          Math.abs(Math.abs(state.ball.y - PITCH_H / 2) - GOAL_HALF_W) < 0.42 &&
          state.ball.shotInFlight
        ) {
          state.ball.x = BALL_RADIUS + 1.0;
          state.ball.vx = Math.abs(state.ball.vx) * 0.65;
          state.ball.spin = 0;
          state.ball.shotInFlight = false;
          spawnEffect(state, 'impact_burst', state.ball.x, state.ball.y, '#FFFFFF', 6.5, 0.45);
          triggerShake(state, 0.95);
          pushEvent(state, 'post', 'AO POSTE! Que estrondo na barra!');
        } else {
          const scoringSide: Side = state.half === 1 ? 'away' : 'home';
          if (state.ball.shotInFlight) state.stats[scoringSide].shotsOnTarget++;
          handleGoal(state, scoringSide);
          return;
        }
      } else if (state.ball.shotInFlight) {
        const atkSide: Side = state.half === 1 ? 'away' : 'home';
        const defSide: Side = atkSide === 'home' ? 'away' : 'home';
        if (Math.random() < 0.32) {
          triggerCorner(state, atkSide, state.ball.y < PITCH_H / 2);
          return;
        }
        pushEvent(state, 'shot_wide', `Remate ao lado de ${getTeamObj(state, atkSide).short}.`, atkSide);
        triggerGoalKick(state, defSide);
        return;
      } else {
        triggerGoalKick(state, state.half === 1 ? 'home' : 'away');
        return;
      }
    } else if (state.ball.x >= PITCH_W - BALL_RADIUS) {
      if (inGoalMouth) {
        if (
          Math.abs(Math.abs(state.ball.y - PITCH_H / 2) - GOAL_HALF_W) < 0.42 &&
          state.ball.shotInFlight
        ) {
          state.ball.x = PITCH_W - BALL_RADIUS - 1.0;
          state.ball.vx = -Math.abs(state.ball.vx) * 0.65;
          state.ball.spin = 0;
          state.ball.shotInFlight = false;
          spawnEffect(state, 'impact_burst', state.ball.x, state.ball.y, '#FFFFFF', 6.5, 0.45);
          triggerShake(state, 0.95);
          pushEvent(state, 'post', 'AO POSTE! A bola bate no ferro e volta!');
        } else {
          const scoringSide: Side = state.half === 1 ? 'home' : 'away';
          if (state.ball.shotInFlight) state.stats[scoringSide].shotsOnTarget++;
          handleGoal(state, scoringSide);
          return;
        }
      } else if (state.ball.shotInFlight) {
        const atkSide: Side = state.half === 1 ? 'home' : 'away';
        const defSide: Side = atkSide === 'home' ? 'away' : 'home';
        if (Math.random() < 0.32) {
          triggerCorner(state, atkSide, state.ball.y < PITCH_H / 2);
          return;
        }
        pushEvent(state, 'shot_wide', `Remate para fora de ${getTeamObj(state, atkSide).short}.`, atkSide);
        triggerGoalKick(state, defSide);
        return;
      } else {
        triggerGoalKick(state, state.half === 1 ? 'away' : 'home');
        return;
      }
    }

    // GK Save / Defender Block / Loose Ball pickup
    const ballSpeed = Math.hypot(state.ball.vx, state.ball.vy);
    for (let i = 0; i < state.players.length; i++) {
      const p = state.players[i];
      if (p.sentOff || p.stunTimer > 0) continue;
      if (p.id === state.ball.lastTouchPlayerId && state.ball.passIndicatorTimer > 0.45) continue;
      const reach = p.role === 'GR' ? BUTTON_RADIUS + 1.65 : BUTTON_RADIUS + BALL_RADIUS + 0.25;
      if (dist(p.x, p.y, state.ball.x, state.ball.y) < reach && state.ball.z < 3.0) {
        if (state.ball.shotInFlight && p.side !== state.ball.lastTouchSide) {
          const atkSide = state.ball.lastTouchSide;
          if (p.role === 'GR') {
            state.stats[atkSide].shotsOnTarget++;
            const beatProb = clamp(
              (0.14 + state.ball.shotPower * 0.16) * state.tuning.goalConversion,
              0.06,
              0.48
            );
            if (Math.random() < beatProb && ballSpeed > 14) {
              p.stunTimer = 0.55;
              continue;
            }
            state.stats[p.side].saves++;
            showActionTag(p, 'DEFESA!', '#38BDF8', 1.0);
            spawnEffect(state, 'impact_burst', p.x, p.y, '#38BDF8', 6.5, 0.45);
            triggerShake(state, 0.6);
            pushEvent(
              state,
              'save',
              `Grande defesa de ${p.name} (${getTeamObj(state, p.side).short})!`,
              p.side,
              p.name
            );
            state.ball.shotInFlight = false;
            state.ball.spin = 0;
            if (Math.random() < 0.36) {
              triggerCorner(state, atkSide, state.ball.y < PITCH_H / 2);
              return;
            }
          } else {
            // Defender blocks & deflects shot!
            if (Math.random() < 0.28) {
              showActionTag(p, 'BLOQ.!', '#22C55E', 0.85);
              spawnEffect(state, 'ripple', p.x, p.y, '#FFFFFF', 5.2, 0.4);
              triggerShake(state, 0.4);
              state.ball.shotInFlight = false;
              state.ball.spin = 0;
              state.ball.vx = -state.ball.vx * 0.35 + (Math.random() - 0.5) * 8;
              state.ball.vy = -state.ball.vy * 0.35 + (Math.random() - 0.5) * 8;
              state.ball.possessionState = 'loose';
              continue;
            } else {
              continue;
            }
          }
        }

        state.ball.ownerId = p.id;
        state.ball.possessionState = 'controlled';
        state.ball.lastTouchSide = p.side;
        state.ball.lastTouchPlayerId = p.id;
        state.ball.shotInFlight = false;
        state.ball.spin = 0;
        state.ball.passActive = false;
        state.ball.passTargetId = null;
        state.ball.stallTimer = 0;
        p.possessionGrace = 0.68;
        p.decisionCooldown = p.role === 'GR' ? 0.9 : 0.45;
        break;
      }
    }

    if (ballSpeed < 0.8) {
      state.ball.stallTimer += dt;
      if (state.ball.stallTimer > 0.85) {
        let nearest: ButtonPlayer | null = null;
        let bestD = Infinity;
        for (let i = 0; i < state.players.length; i++) {
          const p = state.players[i];
          if (p.sentOff) continue;
          const d = dist(p.x, p.y, state.ball.x, state.ball.y);
          if (d < bestD) {
            bestD = d;
            nearest = p;
          }
        }
        if (nearest) {
          state.ball.ownerId = nearest.id;
          state.ball.possessionState = 'controlled';
          state.ball.lastTouchSide = nearest.side;
          state.ball.lastTouchPlayerId = nearest.id;
          state.ball.stallTimer = 0;
          nearest.possessionGrace = 0.65;
          nearest.decisionCooldown = 0.4;
        }
      }
    }
  }

  if (Math.hypot(state.ball.vx, state.ball.vy) > 6) {
    state.ball.trail.push({ x: state.ball.x, y: state.ball.y });
    if (state.ball.trail.length > 11) state.ball.trail.shift();
  } else if (state.ball.trail.length > 0) {
    state.ball.trail.shift();
  }
}
