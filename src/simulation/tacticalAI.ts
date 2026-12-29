import type { Mentality, PlayStyle, TeamTactics } from '../types/sports';

export const TENIKA_PITCH_W = 80;
export const TENIKA_PITCH_H = 54;
export const TENIKA_GOAL_HALF_W = 3.35;

export type AIPlayerRole = 'GR' | 'DEF' | 'MED' | 'AV';
export type DefAssignment = 'presser' | 'cover' | 'marker' | 'zonal';
export type PassKind = 'short' | 'through' | 'cross' | 'one_two';

export interface AIPlayerView {
  id: string;
  side: 'home' | 'away';
  slotIndex: number;
  role: AIPlayerRole;
  x: number;
  y: number;
  vx: number;
  vy: number;
  baseX: number;
  baseY: number;
  sentOff: boolean;
  stunTimer: number;
}

export interface StyleParams {
  passMaxDist: number;
  passPreferShort: boolean;
  forwardBias: number;
  throughBallBias: number;
  oneTwoBias: number;
  shotDistance: number;
  pressRadius: number;
  pressCount: number;
  dribbleSpeedMul: number;
  dribbleTendency: number;
  crossBias: number;
  compactX: number;
  blockOffset: number;
  foulRate: number;
  counterBurstMul: number;
}

export function getStyleParams(style: PlayStyle): StyleParams {
  switch (style) {
    case 'possession':
      // "Passe / Tiro-raia": crisp triangles, one-twos (tabelas), diagonal rutura lanes & clean tiros-raia
      return {
        passMaxDist: 30,
        passPreferShort: true,
        forwardBias: 0.36,
        throughBallBias: 0.72,
        oneTwoBias: 0.85,
        shotDistance: 19.5,
        pressRadius: 16,
        pressCount: 1,
        dribbleSpeedMul: 0.99,
        dribbleTendency: 0.32,
        crossBias: 0.25,
        compactX: 0.9,
        blockOffset: 3.0,
        foulRate: 0.14,
        counterBurstMul: 1.05,
      };
    case 'gegenpress':
      return {
        passMaxDist: 32,
        passPreferShort: false,
        forwardBias: 0.65,
        throughBallBias: 0.62,
        oneTwoBias: 0.52,
        shotDistance: 19,
        pressRadius: 24,
        pressCount: 2,
        dribbleSpeedMul: 1.03,
        dribbleTendency: 0.3,
        crossBias: 0.3,
        compactX: 0.84,
        blockOffset: 6.0,
        foulRate: 0.22,
        counterBurstMul: 1.12,
      };
    case 'counter':
      // Deep compact block + explosive vertical transition sprints!
      return {
        passMaxDist: 42,
        passPreferShort: false,
        forwardBias: 0.98,
        throughBallBias: 0.92,
        oneTwoBias: 0.45,
        shotDistance: 20,
        pressRadius: 13,
        pressCount: 1,
        dribbleSpeedMul: 1.07,
        dribbleTendency: 0.42,
        crossBias: 0.32,
        compactX: 0.72,
        blockOffset: -6.0,
        foulRate: 0.17,
        counterBurstMul: 1.24,
      };
    case 'direct':
      return {
        passMaxDist: 48,
        passPreferShort: false,
        forwardBias: 1.08,
        throughBallBias: 0.8,
        oneTwoBias: 0.3,
        shotDistance: 20.5,
        pressRadius: 14,
        pressCount: 1,
        dribbleSpeedMul: 1.0,
        dribbleTendency: 0.24,
        crossBias: 0.44,
        compactX: 0.92,
        blockOffset: 0.5,
        foulRate: 0.19,
        counterBurstMul: 1.15,
      };
    case 'wingplay':
      return {
        passMaxDist: 38,
        passPreferShort: false,
        forwardBias: 0.58,
        throughBallBias: 0.55,
        oneTwoBias: 0.48,
        shotDistance: 18.5,
        pressRadius: 15,
        pressCount: 1,
        dribbleSpeedMul: 1.04,
        dribbleTendency: 0.46,
        crossBias: 0.92,
        compactX: 0.94,
        blockOffset: 2.0,
        foulRate: 0.16,
        counterBurstMul: 1.1,
      };
    case 'catenaccio':
    default:
      return {
        passMaxDist: 33,
        passPreferShort: true,
        forwardBias: 0.22,
        throughBallBias: 0.45,
        oneTwoBias: 0.32,
        shotDistance: 17,
        pressRadius: 11,
        pressCount: 1,
        dribbleSpeedMul: 0.93,
        dribbleTendency: 0.2,
        crossBias: 0.22,
        compactX: 0.68,
        blockOffset: -8.0,
        foulRate: 0.21,
        counterBurstMul: 1.14,
      };
  }
}

export function getMentalityShift(m: Mentality): { shiftX: number; risk: number } {
  switch (m) {
    case 'very_defensive':
      return { shiftX: -8, risk: 0.74 };
    case 'defensive':
      return { shiftX: -4, risk: 0.88 };
    case 'balanced':
      return { shiftX: 0, risk: 1.0 };
    case 'attacking':
      return { shiftX: 4, risk: 1.14 };
    case 'very_attacking':
      return { shiftX: 8, risk: 1.28 };
  }
}

export function lineShift(line: TeamTactics['defensiveLine']): number {
  return line === 'deep' ? -5.5 : line === 'high' ? 5.5 : 0;
}

export function widthFactor(w: TeamTactics['width']): number {
  return w === 'narrow' ? 0.76 : w === 'wide' ? 1.16 : 1.0;
}

export function tempoFactor(t: TeamTactics['tempo']): number {
  return t === 'slow' ? 0.88 : t === 'fast' ? 1.14 : 1.0;
}

export function pressingFactor(p: TeamTactics['pressing']): number {
  return p === 'low' ? 0.76 : p === 'high' ? 1.25 : 1.0;
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function dist(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(bx - ax, by - ay);
}

export interface DefensivePlan {
  presserId: string | null;
  secondaryPresserId: string | null;
  coverId: string | null;
  /** Defender id -> opposing attacker id for man-oriented zonal marking */
  marks: Record<string, string>;
}

/**
 * Assigns coordinated 7v7 defensive roles so the team NEVER collapses onto one point:
 *  - 1 primary presser closing down the ball/carrier
 *  - 1 optional secondary presser (only in high press / gegenpress)
 *  - 1 cover player sitting behind the presser on the goal-side lane
 *  - Remaining outfielders mark distinct dangerous attackers or guard open zones
 */
export function buildDefensivePlan(
  defPlayers: AIPlayerView[],
  attPlayers: AIPlayerView[],
  ballX: number,
  ballY: number,
  ownGoalX: number,
  tactics: TeamTactics,
  hasOwner: boolean
): DefensivePlan {
  const st = getStyleParams(tactics.style);
  const pf = pressingFactor(tactics.pressing);

  const outfieldDef = defPlayers.filter((p) => !p.sentOff && p.role !== 'GR' && p.stunTimer <= 0);
  const outfieldAtt = attPlayers.filter((p) => !p.sentOff && p.role !== 'GR');

  const sortedByBall = [...outfieldDef].sort(
    (a, b) => dist(a.x, a.y, ballX, ballY) - dist(b.x, b.y, ballX, ballY)
  );

  const presser = sortedByBall[0] ?? null;
  let secondaryPresser: AIPlayerView | null = null;
  let cover: AIPlayerView | null = null;

  const used = new Set<string>();
  if (presser) used.add(presser.id);

  // Secondary presser only when pressing high or gegenpressing
  const allowDoublePress =
    hasOwner && st.pressCount >= 2 && pf >= 0.95 && sortedByBall.length >= 3;
  if (allowDoublePress) {
    const candidate = sortedByBall[1];
    if (dist(candidate.x, candidate.y, ballX, ballY) < st.pressRadius * pf) {
      secondaryPresser = candidate;
      used.add(candidate.id);
    }
  }

  // Dedicated cover defender sitting between ball and own goal (goal-side shadow!)
  const remainingForCover = outfieldDef.filter((p) => !used.has(p.id));
  if (remainingForCover.length > 0) {
    const goalSideSpotX = ownGoalX + (ballX - ownGoalX) * 0.52;
    const goalSideSpotY = TENIKA_PITCH_H / 2 + (ballY - TENIKA_PITCH_H / 2) * 0.45;
    cover = [...remainingForCover].sort(
      (a, b) => dist(a.x, a.y, goalSideSpotX, goalSideSpotY) - dist(b.x, b.y, goalSideSpotX, goalSideSpotY)
    )[0];
    if (cover) used.add(cover.id);
  }

  // Pair remaining defenders with distinct attacking threats closest to own goal
  const marks: Record<string, string> = {};
  const freeDefs = outfieldDef.filter((p) => !used.has(p.id));
  const dangerousAtts = [...outfieldAtt].sort(
    (a, b) => Math.abs(a.x - ownGoalX) - Math.abs(b.x - ownGoalX)
  );
  const takenAtts = new Set<string>();

  for (const def of freeDefs) {
    let bestAtt: AIPlayerView | null = null;
    let bestD = 24;
    for (const att of dangerousAtts) {
      if (takenAtts.has(att.id)) continue;
      const d = dist(def.x, def.y, att.x, att.y);
      if (d < bestD) {
        bestD = d;
        bestAtt = att;
      }
    }
    if (bestAtt) {
      marks[def.id] = bestAtt.id;
      takenAtts.add(bestAtt.id);
    }
  }

  return {
    presserId: presser?.id ?? null,
    secondaryPresserId: secondaryPresser?.id ?? null,
    coverId: cover?.id ?? null,
    marks,
  };
}

export interface AnchorInput {
  player: AIPlayerView;
  tactics: TeamTactics;
  attacksRight: boolean;
  hasTeamPossession: boolean;
  ballX: number;
  ballY: number;
  ownGoalX: number;
  oppGoalX: number;
  counterTransitionTimer: number;
  defPlan?: DefensivePlan;
  allPlayers: AIPlayerView[];
  oneTwoPartnerId?: string | null;
}

/**
 * Computes a dynamic tactical target anchor for any off-the-ball button.
 * Incorporates cover shadows, man/zonal marking, counter-attack sprints,
 * and diagonal rutura runs behind the defense for "Passe / Tiro-raia".
 */
export function computeTacticalAnchor(input: AnchorInput): { x: number; y: number } {
  const {
    player: p,
    tactics: tac,
    attacksRight: right,
    hasTeamPossession: hasBall,
    ballX,
    ballY,
    ownGoalX,
    counterTransitionTimer,
    defPlan,
    allPlayers,
    oneTwoPartnerId,
  } = input;

  const st = getStyleParams(tac.style);
  const ment = getMentalityShift(tac.mentality);
  const dir = right ? 1 : -1;

  // Goalkeeper: tracks angle between ball & goal center cleanly
  if (p.role === 'GR') {
    const gx = right ? 3.1 : TENIKA_PITCH_W - 3.1;
    const ballDist = Math.abs(ballX - ownGoalX);
    const pullOut = hasBall ? 2.4 : ballDist < 18 ? 1.15 : 0.35;
    const angleRatio = clamp((ballY - TENIKA_PITCH_H / 2) / (TENIKA_PITCH_H / 2), -1, 1);
    const targetY = TENIKA_PITCH_H / 2 + angleRatio * (TENIKA_GOAL_HALF_W * 0.92);
    return { x: gx + dir * pullOut, y: targetY };
  }

  // OUT OF POSSESSION: Follow coordinated DefensivePlan (no bunching!)
  if (!hasBall && defPlan) {
    if (p.id === defPlan.coverId) {
      // Drop into cover shadow behind presser on goal-side lane
      const coverX = ownGoalX + (ballX - ownGoalX) * 0.5;
      const coverY =
        TENIKA_PITCH_H / 2 + (ballY - TENIKA_PITCH_H / 2) * 0.55 + (p.baseY - 0.5) * 6;
      return {
        x: clamp(coverX, 6, TENIKA_PITCH_W - 6),
        y: clamp(coverY, 5, TENIKA_PITCH_H - 5),
      };
    }

    const markId = defPlan.marks[p.id];
    if (markId) {
      const att = allPlayers.find((o) => o.id === markId && !o.sentOff);
      if (att) {
        // Goal-side zonal marking: step slightly between attacker & own goal
        const mx = att.x + (ownGoalX - att.x) * 0.24;
        const my = att.y + (TENIKA_PITCH_H / 2 - att.y) * 0.14;
        return {
          x: clamp(mx, 6, TENIKA_PITCH_W - 6),
          y: clamp(my, 4.5, TENIKA_PITCH_H - 4.5),
        };
      }
    }
  }

  // BASE FORMATION (or custom ATTACK / DEFENSE phase coordinates!) + BALL SHIFT
  const ballAttackX = right ? ballX / TENIKA_PITCH_W : 1 - ballX / TENIKA_PITCH_W;
  const ballNormY = ballY / TENIKA_PITCH_H;
  const isDef = p.role === 'DEF';
  const isMid = p.role === 'MED';
  const isFwd = p.role === 'AV';
  const slotCfg = tac.lineup[p.slotIndex];
  const inst = slotCfg?.instructions;

  const customPhasePt = hasBall
    ? tac.phasePositions?.attack?.[p.slotIndex]
    : tac.phasePositions?.defense?.[p.slotIndex];

  let relX = customPhasePt ? customPhasePt.x : p.baseX;
  const baseYRef = customPhasePt ? customPhasePt.y : p.baseY;

  relX = 0.44 + (relX - 0.44) * st.compactX;
  relX += (ballAttackX - 0.5) * (isDef ? 0.3 : isMid ? 0.4 : 0.36);
  if (!customPhasePt) {
    relX += hasBall ? 0.065 : -0.055;
  }

  const lineAdjRaw =
    typeof tac.lineHeightValue === 'number'
      ? (tac.lineHeightValue - 50) * 0.14
      : lineShift(tac.defensiveLine);
  const defLineAdj = isDef ? lineAdjRaw / TENIKA_PITCH_W : (lineAdjRaw * 0.4) / TENIKA_PITCH_W;
  relX += (ment.shiftX + st.blockOffset) / TENIKA_PITCH_W + defLineAdj;

  // Individual player instructions (stayBack / forwardRuns / duty)
  if (inst) {
    if (inst.stayBack) relX -= hasBall ? 0.08 : 0.04;
    if (inst.forwardRuns && hasBall) relX += 0.085;
    if (inst.duty === 'attack' && hasBall) relX += 0.045;
    if (inst.duty === 'defend' && !hasBall) relX -= 0.045;
  }

  // Vertical transition sprint during counter-attack!
  if (hasBall && counterTransitionTimer > 0 && (isFwd || isMid)) {
    const transMul = tac.attackTransition === 'counter' || tac.style === 'counter' ? 1.25 : 0.85;
    relX += 0.14 * transMul;
  }

  // One-two (tabela) partner pushes directly forward into space for return pass!
  if (hasBall && oneTwoPartnerId === p.id) {
    relX += 0.14;
  }

  // "Passe / Tiro-raia" diagonal rutura runs behind the defense
  if (hasBall && tac.style === 'possession' && (isFwd || (isMid && p.slotIndex % 2 === 1))) {
    const wave = Math.sin(ballX * 0.09 + p.slotIndex * 1.9);
    if (wave > 0.25) relX += 0.09;
  }

  if (tac.style === 'wingplay' && Math.abs(baseYRef - 0.5) > 0.2 && (isMid || isFwd)) {
    relX += hasBall ? 0.075 : 0;
  }

  relX = clamp(relX, 0.11, 0.9);

  const wf =
    typeof tac.teamWidthValue === 'number'
      ? 0.68 + (tac.teamWidthValue / 100) * 0.62
      : widthFactor(tac.width);
  let relY = 0.5 + (baseYRef - 0.5) * wf;
  if ((tac.style === 'wingplay' || tac.attackFocus === 'wings') && Math.abs(baseYRef - 0.5) > 0.18 && hasBall) {
    relY = 0.5 + Math.sign(baseYRef - 0.5) * Math.min(0.43, Math.abs(relY - 0.5) + 0.08);
  } else if (tac.attackFocus === 'center' && hasBall) {
    relY = 0.5 + (relY - 0.5) * 0.8;
  }
  if (inst?.roaming && hasBall) {
    relY += Math.sin(ballX * 0.11 + p.slotIndex * 2.4) * 0.07;
  }
  const slideY = hasBall ? 0.16 : 0.24;
  relY += (ballNormY - 0.5) * slideY;
  relY = clamp(relY, 0.08, 0.92);

  return {
    x: right ? relX * TENIKA_PITCH_W : (1 - relX) * TENIKA_PITCH_W,
    y: relY * TENIKA_PITCH_H,
  };
}

export interface PassDecision {
  target: AIPlayerView;
  kind: PassKind;
  aimX: number;
  aimY: number;
  curve: number; // lateral curve offset in meters (positive/negative perpendicular arc)
  loft: number;
  speed: number;
  score: number;
}

export interface SimTuning {
  /** Multiplier for shot utility (default 1.2) */
  shotFrequency: number;
  /** Multiplier for goal conversion / GK beat probability (default 1.0) */
  goalConversion: number;
  /** Penalty strength for lateral/backward passes without territorial gain in the final third (default 1.0) */
  lateralPenaltyInFinalThird: number;
  /** Extra shot urgency added per consecutive pass in the attacking third (default 0.16) */
  urgencyPerPass: number;
  /** Utility threshold that triggers a short finishing commitment lock (default 0.58) */
  commitThreshold: number;
}

export const DEFAULT_SIM_TUNING: SimTuning = {
  shotFrequency: 1.2,
  goalConversion: 1.0,
  lateralPenaltyInFinalThird: 1.0,
  urgencyPerPass: 0.16,
  commitThreshold: 0.58,
};

export type DecisionAction = 'shoot' | 'pass' | 'carry';

export interface DecisionMetrics {
  distToGoal: number;
  angleFactor: number;
  pressureFactor: number;
  laneClearance: number;
  urgencyBonus: number;
  inFinalThird: boolean;
  passProgression: number;
  nearestOppDist: number;
}

export interface CarrierDecisionResult {
  action: DecisionAction;
  shotScore: number;
  passScore: number;
  carryScore: number;
  reason: string;
  shouldCommitShot: boolean;
  passPlan: PassDecision | null;
  metrics: DecisionMetrics;
}

/**
 * Evaluates all teammates and returns the highest-value pass option along with
 * its tactical type (short pass, curved through-ball / rutura, cross, or one-two tabela).
 * In the final third, penalizes lateral/backward passes that offer no territorial gain.
 */
export function selectBestPass(
  carrier: AIPlayerView,
  allPlayers: AIPlayerView[],
  tactics: TeamTactics,
  attacksRight: boolean,
  ownGoalX: number,
  oppGoalX: number,
  oneTwoPartnerId: string | null,
  allowShortFallback = false,
  finalThirdLateralPenalty = 1.0
): PassDecision | null {
  const st = getStyleParams(tactics.style);
  const dir = attacksRight ? 1 : -1;
  const inFinalThird = attacksRight
    ? carrier.x > TENIKA_PITCH_W * 0.6
    : carrier.x < TENIKA_PITCH_W * 0.4;

  let best: PassDecision | null = null;
  let nearestFallback: AIPlayerView | null = null;
  let nearestFallbackDist = Infinity;

  for (let i = 0; i < allPlayers.length; i++) {
    const m = allPlayers[i];
    if (m.side !== carrier.side || m.id === carrier.id || m.sentOff) continue;
    const d = dist(carrier.x, carrier.y, m.x, m.y);
    if (d < nearestFallbackDist && d >= 4.5) {
      nearestFallbackDist = d;
      nearestFallback = m;
    }
    if (d < 5.5 || d > st.passMaxDist + 14) continue;
    if (m.role === 'GR' && dist(carrier.x, carrier.y, ownGoalX, TENIKA_PITCH_H / 2) > 28) {
      continue;
    }

    // Lane clearance check
    let laneBlock = 0;
    const vx = m.x - carrier.x;
    const vy = m.y - carrier.y;
    const lenSq = vx * vx + vy * vy || 1;
    let blockSideSign = 0;
    for (let j = 0; j < allPlayers.length; j++) {
      const o = allPlayers[j];
      if (o.side === carrier.side || o.sentOff) continue;
      const t = clamp(((o.x - carrier.x) * vx + (o.y - carrier.y) * vy) / lenSq, 0, 1);
      if (t < 0.08 || t > 0.94) continue;
      const px = carrier.x + vx * t;
      const py = carrier.y + vy * t;
      const perp = dist(o.x, o.y, px, py);
      if (perp < 4.8) {
        laneBlock += (4.8 - perp) * 5.2;
        const cross = vx * (o.y - carrier.y) - vy * (o.x - carrier.x);
        blockSideSign += cross >= 0 ? -1 : 1; // curve AWAY from defender!
      }
    }

    let nearestOpp = 22;
    for (let j = 0; j < allPlayers.length; j++) {
      const o = allPlayers[j];
      if (o.side === carrier.side || o.sentOff) continue;
      const od = dist(o.x, o.y, m.x, m.y);
      if (od < nearestOpp) nearestOpp = od;
    }

    const prog = (m.x - carrier.x) * dir;
    const isOneTwoReturn = oneTwoPartnerId === m.id && prog > -2;
    const isWideCross =
      Math.abs(carrier.y - TENIKA_PITCH_H / 2) > 13 &&
      dist(m.x, m.y, oppGoalX, TENIKA_PITCH_H / 2) < 18 &&
      Math.abs(m.y - TENIKA_PITCH_H / 2) < 10;
    const isThroughBall =
      !isWideCross &&
      prog > 7.5 &&
      nearestOpp > 4.5 &&
      dist(m.x, m.y, oppGoalX, TENIKA_PITCH_H / 2) > 7;

    let kind: PassKind = 'short';
    if (isOneTwoReturn) kind = 'one_two';
    else if (isWideCross) kind = 'cross';
    else if (isThroughBall && (tactics.style === 'counter' || tactics.style === 'direct' || st.throughBallBias > 0.6)) {
      kind = 'through';
    }

    let score = nearestOpp * 1.45 - laneBlock * 1.45;
    if (st.passPreferShort && kind === 'short') {
      score -= Math.max(0, d - 16) * 0.55;
    } else if (kind === 'through') {
      score += prog * (0.55 + st.throughBallBias * 0.55);
    } else if (kind === 'cross') {
      score += 12 * st.crossBias;
    } else {
      score += prog * st.forwardBias * 0.6;
    }

    if (kind === 'one_two') {
      score += 18 * st.oneTwoBias;
    }

    if (tactics.style === 'wingplay' && !isWideCross) {
      const wideFactor = Math.abs(m.y - TENIKA_PITCH_H / 2) / (TENIKA_PITCH_H / 2);
      if (dist(m.x, m.y, oppGoalX, TENIKA_PITCH_H / 2) > 18) {
        score += wideFactor * 10 * st.crossBias;
      }
    }

    // Penalize square/backward recycling passes with zero territorial gain in the attacking third
    if (inFinalThird && !isWideCross && kind !== 'one_two' && prog < 2.2) {
      const backwardAmount = clamp((2.2 - prog) / 10, 0.25, 1.35);
      score -= backwardAmount * 14 * finalThirdLateralPenalty;
    }

    if (d <= st.passMaxDist && (!best || score > best.score)) {
      const lead = kind === 'through' ? 3.8 : kind === 'cross' ? 2.0 : 0.4;
      const aimX = clamp(
        m.x + m.vx * (kind === 'through' ? 0.5 : 0.25) + dir * lead * (kind === 'through' ? 1 : 0),
        2.5,
        TENIKA_PITCH_W - 2.5
      );
      const aimY = clamp(m.y + m.vy * 0.25, 2.5, TENIKA_PITCH_H - 2.5);
      const travelDist = Math.max(4, dist(carrier.x, carrier.y, aimX, aimY));

      // Natural curve bending away from nearby defenders!
      const curveMag =
        kind === 'cross'
          ? 4.6
          : kind === 'through'
            ? 3.1
            : blockSideSign !== 0
              ? 1.9
              : 0.7;
      const curveSign = blockSideSign !== 0 ? Math.sign(blockSideSign) : carrier.y < TENIKA_PITCH_H / 2 ? 1 : -1;
      const curve = curveSign * curveMag * clamp(travelDist / 22, 0.4, 1.25);

      const speed =
        kind === 'through'
          ? clamp(20.5 + travelDist * 0.36, 21, 29)
          : kind === 'cross'
            ? 20.5
            : kind === 'one_two'
              ? 22.5
              : clamp(17 + travelDist * 0.34, 18, 25);

      const loft = kind === 'cross' ? 3.8 : kind === 'through' && travelDist > 22 ? 2.4 : 0;

      best = { target: m, kind, aimX, aimY, curve, loft, speed, score };
    }
  }

  if (best) return best;
  if (allowShortFallback && nearestFallback) {
    return {
      target: nearestFallback,
      kind: 'short',
      aimX: nearestFallback.x,
      aimY: nearestFallback.y,
      curve: 0,
      loft: 0,
      speed: 19,
      score: 0,
    };
  }
  return null;
}

/**
 * Utility-based decision evaluator comparing SHOT vs PASS vs CARRY on equal footing.
 * Replaces sequential random checks that previously gave passing automatic priority.
 */
export function evaluateCarrierDecision(params: {
  carrier: AIPlayerView;
  allPlayers: AIPlayerView[];
  tactics: TeamTactics;
  attacksRight: boolean;
  ownGoalX: number;
  oppGoalX: number;
  oneTwoPartnerId: string | null;
  finalThirdPasses: number;
  shotOnCooldown: boolean;
  tuning: SimTuning;
}): CarrierDecisionResult {
  const {
    carrier,
    allPlayers,
    tactics,
    attacksRight,
    ownGoalX,
    oppGoalX,
    oneTwoPartnerId,
    finalThirdPasses,
    shotOnCooldown,
    tuning,
  } = params;

  const st = getStyleParams(tactics.style);
  const ment = getMentalityShift(tactics.mentality);
  const dir = attacksRight ? 1 : -1;
  const goalCenterY = TENIKA_PITCH_H / 2;
  const distToGoal = dist(carrier.x, carrier.y, oppGoalX, goalCenterY);
  const inFinalThird = attacksRight
    ? carrier.x > TENIKA_PITCH_W * 0.6
    : carrier.x < TENIKA_PITCH_W * 0.4;

  // 1) Nearest opponent distance & open space ahead
  let nearestOppDist = 30;
  let aheadOppDist = 26;
  for (let i = 0; i < allPlayers.length; i++) {
    const o = allPlayers[i];
    if (o.side === carrier.side || o.sentOff) continue;
    const od = dist(carrier.x, carrier.y, o.x, o.y);
    if (od < nearestOppDist) nearestOppDist = od;
    const dx = (o.x - carrier.x) * dir;
    if (dx > -0.5 && dx < 14 && Math.abs(o.y - carrier.y) < 5.5) {
      if (od < aheadOppDist) aheadOppDist = od;
    }
  }

  // 2) Exact shooting angle subtended by the two goalposts
  const dxG = oppGoalX - carrier.x;
  const a1 = Math.atan2(goalCenterY - TENIKA_GOAL_HALF_W - carrier.y, dxG);
  const a2 = Math.atan2(goalCenterY + TENIKA_GOAL_HALF_W - carrier.y, dxG);
  let subtended = Math.abs(a2 - a1);
  if (subtended > Math.PI) subtended = Math.PI * 2 - subtended;
  // Normalize: ~0.48 rad (~27 deg) is a very wide central chance -> 1.0
  const angleFactor = clamp(subtended / 0.48, 0.08, 1.0);

  // 3) Shot-line blockage check (outfield defenders only; GK handled in save logic)
  const segLenSq = dxG * dxG + (goalCenterY - carrier.y) ** 2 || 1;
  let blockAccum = 0;
  for (let i = 0; i < allPlayers.length; i++) {
    const o = allPlayers[i];
    if (o.side === carrier.side || o.sentOff || o.role === 'GR') continue;
    const t = clamp(
      ((o.x - carrier.x) * dxG + (o.y - carrier.y) * (goalCenterY - carrier.y)) / segLenSq,
      0,
      1
    );
    if (t < 0.06 || t > 0.92) continue;
    const px = carrier.x + dxG * t;
    const py = carrier.y + (goalCenterY - carrier.y) * t;
    const perp = dist(o.x, o.y, px, py);
    if (perp < 2.65) {
      blockAccum += (2.65 - perp) / 2.65;
    }
  }
  const laneClearance = clamp(1 - blockAccum * 0.34, 0.3, 1.0);

  // 4) Distance, pressure & urgency bonus
  const maxShotDist = st.shotDistance + 5.5 + (ment.risk - 1) * 4;
  const distFactor =
    distToGoal <= maxShotDist
      ? clamp(1 - Math.max(0, distToGoal - 8.5) / Math.max(10, maxShotDist - 6), 0.14, 1.0)
      : 0;
  // Moderate pressure rewards taking the shot cleanly instead of over-dribbling
  const pressureFactor =
    nearestOppDist < 4.0 ? 0.58 : nearestOppDist < 7.5 ? 0.85 : 1.0;
  const urgencyBonus = inFinalThird
    ? clamp(finalThirdPasses * tuning.urgencyPerPass, 0, 0.58)
    : 0;

  let shotScore = 0;
  if (!shotOnCooldown && distToGoal <= maxShotDist) {
    const baseShot =
      distFactor * 0.44 +
      angleFactor * 0.26 +
      laneClearance * 0.18 +
      pressureFactor * 0.10 +
      urgencyBonus;
    // Slight style flavor (Passe / Tiro-raia loves clean tiros-raia)
    const styleShotMul =
      tactics.style === 'possession'
        ? 1.06
        : tactics.style === 'direct' || tactics.style === 'counter'
          ? 1.03
          : 0.98;
    shotScore = clamp(
      baseShot * tuning.shotFrequency * styleShotMul * (0.88 + ment.risk * 0.14),
      0,
      1.65
    );
  }

  // 5) Pass utility on the same normalized scale [0..1+]
  const passPlan = selectBestPass(
    carrier,
    allPlayers,
    tactics,
    attacksRight,
    ownGoalX,
    oppGoalX,
    oneTwoPartnerId,
    false,
    tuning.lateralPenaltyInFinalThird
  );
  let passScore = 0;
  let passProgression = 0;
  if (passPlan) {
    passProgression = (passPlan.target.x - carrier.x) * dir;
    // Map raw score [-8..26] -> [0.06..0.92]
    passScore = clamp((passPlan.score + 8) / 34, 0.06, 0.92);
    // Modest boost when pressed tightly outside the box, or during build-up outside final third
    if (!inFinalThird) {
      if (nearestOppDist < 7.0) passScore += 0.16;
      if (tactics.style === 'possession') passScore += 0.08;
    } else {
      // Extra penalty for lateral/backward pass inside final third when a shot is viable
      if (passPlan.kind !== 'cross' && passPlan.kind !== 'one_two' && passProgression < 2.2) {
        passScore -= 0.22 * tuning.lateralPenaltyInFinalThird;
      }
      // Rising patience decay after repeated final-third passes
      passScore -= Math.min(0.28, finalThirdPasses * 0.055);
      // Crosses & cutbacks into a central runner remain attractive
      if (passPlan.kind === 'cross') passScore += 0.1;
      if (passPlan.kind === 'one_two') passScore += 0.08;
    }
    passScore = clamp(passScore, 0.02, 1.05);
  }

  // 6) Carry utility (dribble forward into open space when no urgent shot/pass beats it)
  const spaceAhead = clamp((aheadOppDist - 3.5) / 11, 0, 1);
  let carryScore = 0.22 + spaceAhead * 0.36 + (st.dribbleTendency - 0.3) * 0.2;
  if (nearestOppDist < 4.8) carryScore -= 0.2;
  if (inFinalThird && distToGoal < 14) carryScore -= 0.16;
  if (finalThirdPasses >= 3 && inFinalThird) carryScore -= 0.1;
  carryScore = clamp(carryScore, 0.05, 0.86);

  // Small controlled jitter prevents robotic determinism without overriding clear winners
  const shotEval = shotScore + (Math.random() - 0.5) * 0.08;
  const passEval = passScore + (Math.random() - 0.5) * 0.08;
  const carryEval = carryScore + (Math.random() - 0.5) * 0.07;

  let action: DecisionAction = 'carry';
  if (shotEval >= passEval && shotEval >= carryEval && shotScore > 0.28) {
    action = 'shoot';
  } else if (passPlan && passEval >= carryEval && passScore > 0.18) {
    action = 'pass';
  } else {
    action = 'carry';
  }

  const shouldCommitShot =
    !shotOnCooldown &&
    inFinalThird &&
    distToGoal <= Math.min(maxShotDist, 20.5) &&
    angleFactor >= 0.3 &&
    shotScore >= tuning.commitThreshold;

  // Concise diagnostic reason string (PT)
  const dTxt = `${distToGoal.toFixed(0)}m`;
  const angPct = Math.round(angleFactor * 100);
  const lanePct = Math.round(laneClearance * 100);
  let reason = '';
  if (action === 'shoot') {
    const urgTxt = urgencyBonus > 0.05 ? ` · urgência +${urgencyBonus.toFixed(2)}` : '';
    const blockTxt = laneClearance < 0.65 ? ` · linha parcial (${lanePct}%)` : ` · linha livre (${lanePct}%)`;
    reason = `Dist. ${dTxt} · ângulo ${angPct}%${blockTxt}${urgTxt}`;
  } else if (action === 'pass' && passPlan) {
    const kindLbl =
      passPlan.kind === 'through'
        ? 'rutura'
        : passPlan.kind === 'cross'
          ? 'cruzamento'
          : passPlan.kind === 'one_two'
            ? 'tabela'
            : 'curto';
    const progTxt = `${passProgression >= 0 ? '+' : ''}${passProgression.toFixed(0)}m`;
    reason = `Passe ${kindLbl} p/ #${passPlan.target.slotIndex + 1} (${progTxt}) · pressão ${nearestOppDist.toFixed(0)}m`;
  } else {
    reason =
      aheadOppDist > 8
        ? `Espaço livre à frente (${aheadOppDist.toFixed(0)}m) · dist. baliza ${dTxt}`
        : `Protege posse · dist. ${dTxt} · sem linha melhor`;
  }

  return {
    action,
    shotScore,
    passScore,
    carryScore,
    reason,
    shouldCommitShot,
    passPlan,
    metrics: {
      distToGoal,
      angleFactor,
      pressureFactor,
      laneClearance,
      urgencyBonus,
      inFinalThird,
      passProgression,
      nearestOppDist,
    },
  };
}

