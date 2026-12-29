import { useEffect, useRef, useState } from 'react';
import { textOn } from '../data/engine';
import {
  BALL_RADIUS,
  BUTTON_RADIUS,
  CENTER_CIRCLE_R,
  GOAL_AREA_H,
  GOAL_AREA_W,
  GOAL_CELEBRATION_SEC,
  GOAL_HALF_W,
  HALF_DURATION_SEC,
  PENALTY_BOX_H,
  PENALTY_BOX_W,
  PENALTY_SPOT_X,
  PITCH_H,
  PITCH_W,
  SIM_DURATION_SEC,
  type BallPossessionState,
  type ButtonPlayer,
  type MatchSimState,
  type TurfSurface,
} from '../simulation/buttonEngine';
import type { Lang } from '../types/sports';

interface LiveButtonPitchProps {
  simRef: React.MutableRefObject<MatchSimState>;
  renderNonce: number;
  showLines: boolean;
  showNames: boolean;
  showVectors: boolean;
  dynamicCamera: boolean;
  lang: Lang;
  onStartKickoff?: () => void;
  onCanvasReady?: (canvas: HTMLCanvasElement | null) => void;
}

const VIDEO_W = 1280;
const VIDEO_H = 720;
const PAD_X = 7.4;
const PAD_Y = 7.0;
const WORLD_W = PITCH_W + PAD_X * 2;
const WORLD_H = PITCH_H + PAD_Y * 2;
const TUNNEL_X = PITCH_W / 2;
const TUNNEL_Y = PITCH_H + 5.2;

interface StandSeat {
  x: number;
  y: number;
  isHome: boolean;
  phase: number;
  shade: number;
  size: number;
}

function buildStadiumSeats(): StandSeat[] {
  const seats: StandSeat[] = [];
  let s = 1337;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  const rows = 3;
  // Top stand
  for (let r = 0; r < rows; r++) {
    const wy = -2.2 - r * 1.45;
    for (let wx = -2.0; wx <= PITCH_W + 2.0; wx += 1.65) {
      if (rand() < 0.08) continue;
      seats.push({
        x: wx + (rand() - 0.5) * 0.45,
        y: wy + (rand() - 0.5) * 0.25,
        isHome: wx < PITCH_W * 0.62 ? rand() < 0.85 : rand() < 0.35,
        phase: rand() * Math.PI * 2,
        shade: rand(),
        size: 0.48 + rand() * 0.12,
      });
    }
  }
  // Bottom stand
  for (let r = 0; r < rows; r++) {
    const wy = PITCH_H + 2.2 + r * 1.45;
    for (let wx = -2.0; wx <= PITCH_W + 2.0; wx += 1.65) {
      if (rand() < 0.08) continue;
      seats.push({
        x: wx + (rand() - 0.5) * 0.45,
        y: wy + (rand() - 0.5) * 0.25,
        isHome: wx < PITCH_W * 0.62 ? rand() < 0.88 : rand() < 0.32,
        phase: rand() * Math.PI * 2,
        shade: rand(),
        size: 0.48 + rand() * 0.12,
      });
    }
  }
  // Left stand (Home end)
  for (let r = 0; r < rows; r++) {
    const wx = -3.3 - r * 1.35;
    for (let wy = 0.2; wy <= PITCH_H - 0.2; wy += 1.65) {
      if (rand() < 0.07) continue;
      seats.push({
        x: wx + (rand() - 0.5) * 0.25,
        y: wy + (rand() - 0.5) * 0.4,
        isHome: rand() < 0.94,
        phase: rand() * Math.PI * 2,
        shade: rand(),
        size: 0.48 + rand() * 0.12,
      });
    }
  }
  // Right stand (Away end)
  for (let r = 0; r < rows; r++) {
    const wx = PITCH_W + 3.3 + r * 1.35;
    for (let wy = 0.2; wy <= PITCH_H - 0.2; wy += 1.65) {
      if (rand() < 0.07) continue;
      seats.push({
        x: wx + (rand() - 0.5) * 0.25,
        y: wy + (rand() - 0.5) * 0.4,
        isHome: rand() < 0.18,
        phase: rand() * Math.PI * 2,
        shade: rand(),
        size: 0.48 + rand() * 0.12,
      });
    }
  }
  return seats;
}

const STADIUM_SEATS = buildStadiumSeats();

function renderStaticPitchToCache(
  targetW: number,
  targetH: number,
  scale: number,
  offX: number,
  offY: number,
  turf: TurfSurface
): HTMLCanvasElement {
  const off = document.createElement('canvas');
  off.width = targetW;
  off.height = targetH;
  const ctx = off.getContext('2d');
  if (!ctx) return off;

  const tx = (wx: number) => offX + (wx + PAD_X) * scale;
  const ty = (wy: number) => offY + (wy + PAD_Y) * scale;
  const ts = (len: number) => len * scale;

  const isArtificial = turf === 'artificial';
  const outerBg = isArtificial ? '#242A14' : '#101F18';
  const apronBg = isArtificial ? '#364119' : '#0F3F26';
  const stripeA = isArtificial ? '#84A32C' : '#1F7A4C';
  const stripeB = isArtificial ? '#769324' : '#1A6C42';

  // Outer stadium bowl concrete
  ctx.fillStyle = outerBg;
  ctx.fillRect(0, 0, targetW, targetH);

  // Tiered stadium concrete steps around all 4 sides
  for (let t = 0; t < 3; t++) {
    const shade = t === 0 ? 'rgba(255,255,255,0.06)' : t === 1 ? 'rgba(255,255,255,0.035)' : 'rgba(255,255,255,0.015)';
    const insetX = 2.6 + t * 1.4;
    const insetY = 1.6 + t * 1.45;
    ctx.strokeStyle = shade;
    ctx.lineWidth = ts(1.3);
    ctx.strokeRect(
      tx(-insetX),
      ty(-insetY),
      ts(PITCH_W + insetX * 2),
      ts(PITCH_H + insetY * 2)
    );
  }

  // Track / turf apron around the pitch
  ctx.fillStyle = apronBg;
  ctx.fillRect(tx(-2.55), ty(-1.55), ts(PITCH_W + 5.1), ts(PITCH_H + 3.1));

  // Subtle perimeter advertising border
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = Math.max(1, ts(0.18));
  ctx.strokeRect(tx(-2.55), ty(-1.55), ts(PITCH_W + 5.1), ts(PITCH_H + 3.1));

  ctx.save();
  ctx.fillStyle = isArtificial ? 'rgba(255,255,230,0.48)' : 'rgba(255,255,255,0.42)';
  ctx.font = `800 ${Math.max(8, Math.round(ts(1.25)))}px "Inter", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    isArtificial ? 'TENIKA · 7×7 · SINTÉTICO' : 'TENIKA · 7×7 · NATURAL',
    tx(PITCH_W / 2),
    ty(-0.82)
  );
  ctx.restore();

  const stripes = 10;
  const stripeW = PITCH_W / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? stripeA : stripeB;
    ctx.fillRect(tx(i * stripeW), ty(0), ts(stripeW) + 0.8, ts(PITCH_H));
  }

  const vig = ctx.createRadialGradient(
    tx(PITCH_W / 2),
    ty(PITCH_H / 2),
    ts(12),
    tx(PITCH_W / 2),
    ty(PITCH_H / 2),
    ts(52)
  );
  vig.addColorStop(0, 'rgba(255,255,255,0.06)');
  vig.addColorStop(1, 'rgba(0,0,0,0.2)');
  ctx.fillStyle = vig;
  ctx.fillRect(tx(0), ty(0), ts(PITCH_W), ts(PITCH_H));

  ctx.strokeStyle = 'rgba(255,255,255,0.88)';
  ctx.lineWidth = Math.max(1.2, ts(0.24));
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.strokeRect(tx(0), ty(0), ts(PITCH_W), ts(PITCH_H));

  ctx.beginPath();
  ctx.moveTo(tx(PITCH_W / 2), ty(0));
  ctx.lineTo(tx(PITCH_W / 2), ty(PITCH_H));
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(tx(PITCH_W / 2), ty(PITCH_H / 2), ts(CENTER_CIRCLE_R), 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.beginPath();
  ctx.arc(tx(PITCH_W / 2), ty(PITCH_H / 2), ts(0.5), 0, Math.PI * 2);
  ctx.fill();

  const drawBoxSide = (left: boolean) => {
    const bx = left ? 0 : PITCH_W - PENALTY_BOX_W;
    ctx.strokeRect(
      tx(bx),
      ty(PITCH_H / 2 - PENALTY_BOX_H / 2),
      ts(PENALTY_BOX_W),
      ts(PENALTY_BOX_H)
    );

    const sbx = left ? 0 : PITCH_W - GOAL_AREA_W;
    ctx.strokeRect(
      tx(sbx),
      ty(PITCH_H / 2 - GOAL_AREA_H / 2),
      ts(GOAL_AREA_W),
      ts(GOAL_AREA_H)
    );

    const psx = left ? PENALTY_SPOT_X : PITCH_W - PENALTY_SPOT_X;
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.beginPath();
    ctx.arc(tx(psx), ty(PITCH_H / 2), ts(0.42), 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    if (left) {
      ctx.arc(tx(psx), ty(PITCH_H / 2), ts(6.2), -0.92, 0.92);
    } else {
      ctx.arc(tx(psx), ty(PITCH_H / 2), ts(6.2), Math.PI - 0.92, Math.PI + 0.92);
    }
    ctx.stroke();

    const gw = 2.4;
    const gx = left ? -gw : PITCH_W;
    const gyTop = PITCH_H / 2 - GOAL_HALF_W;
    const gh = GOAL_HALF_W * 2;
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(tx(gx), ty(gyTop), ts(gw), ts(gh));

    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.34)';
    ctx.lineWidth = Math.max(0.7, ts(0.1));
    for (let i = 1; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(tx(gx + (gw * i) / 4), ty(gyTop));
      ctx.lineTo(tx(gx + (gw * i) / 4), ty(gyTop + gh));
      ctx.stroke();
    }
    for (let i = 1; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(tx(gx), ty(gyTop + (gh * i) / 6));
      ctx.lineTo(tx(gx + gw), ty(gyTop + (gh * i) / 6));
      ctx.stroke();
    }
    ctx.restore();

    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = Math.max(2, ts(0.38));
    ctx.strokeRect(tx(gx), ty(gyTop), ts(gw), ts(gh));
    ctx.strokeStyle = 'rgba(255,255,255,0.88)';
    ctx.lineWidth = Math.max(1.2, ts(0.24));
  };

  drawBoxSide(true);
  drawBoxSide(false);

  const corners: [number, number, number, number][] = [
    [0, 0, 0, Math.PI / 2],
    [PITCH_W, 0, Math.PI / 2, Math.PI],
    [PITCH_W, PITCH_H, Math.PI, Math.PI * 1.5],
    [0, PITCH_H, Math.PI * 1.5, Math.PI * 2],
  ];
  corners.forEach(([cx, cy, a0, a1]) => {
    ctx.beginPath();
    ctx.arc(tx(cx), ty(cy), ts(1.15), a0, a1);
    ctx.stroke();
  });

  return off;
}

function getPossessionChip(
  ps: BallPossessionState,
  lang: Lang
): { label: string; dot: string } {
  switch (ps) {
    case 'controlled':
      return {
        label: lang === 'en' ? 'Controlled' : lang === 'es' ? 'Controlado' : 'Controlada',
        dot: '#FFC72C',
      };
    case 'contested':
      return {
        label: lang === 'en' ? 'Contested' : lang === 'es' ? 'Disputado' : 'Disputada',
        dot: '#F97316',
      };
    case 'intercepted':
      return {
        label: lang === 'en' ? 'Intercepted' : lang === 'es' ? 'Interceptado' : 'Intercetada',
        dot: '#22C55E',
      };
    case 'in_flight':
      return {
        label: lang === 'en' ? 'In flight' : lang === 'es' ? 'En juego' : 'Em voo',
        dot: '#38BDF8',
      };
    default:
      return {
        label: lang === 'en' ? 'Loose ball' : lang === 'es' ? 'Balón suelto' : 'Bola solta',
        dot: '#94A3B8',
      };
  }
}

export function LiveButtonPitch({
  simRef,
  renderNonce,
  showLines,
  showNames,
  showVectors,
  dynamicCamera,
  lang,
  onStartKickoff,
  onCanvasReady,
}: LiveButtonPitchProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pitchCacheRef = useRef<{
    canvas: HTMLCanvasElement;
    w: number;
    h: number;
    turf: TurfSurface;
  } | null>(null);
  const camRef = useRef({ zoom: 1, focusX: PITCH_W / 2, focusY: PITCH_H / 2 });
  const logoCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const exitAnimRef = useRef<{
    phase: MatchSimState['phase'] | null;
    startedAt: number;
    starts: Map<string, { x: number; y: number }>;
  }>({ phase: null, startedAt: 0, starts: new Map() });

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedInfo, setSelectedInfo] = useState<{
    name: string;
    number: number;
    posCode: string;
    teamName: string;
    c1: string;
    stamina: number;
    fouls: number;
    sentOff: boolean;
  } | null>(null);
  const [ballStateChip, setBallStateChip] = useState<BallPossessionState>('controlled');
  const [goalTimerLeft, setGoalTimerLeft] = useState<number>(0);

  const optsRef = useRef({ showLines, showNames, showVectors, dynamicCamera, selectedId });
  optsRef.current = { showLines, showNames, showVectors, dynamicCamera, selectedId };

  useEffect(() => {
    onCanvasReady?.(canvasRef.current);
    return () => {
      onCanvasReady?.(null);
    };
  }, [onCanvasReady]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastHudSync = 0;

    const draw = (now: number) => {
      const state = simRef.current;
      // Lock internal resolution to standard 16:9 HD video (1280x720) for recordings & YouTube Live
      const targetW = VIDEO_W;
      const targetH = VIDEO_H;
      const dpr = 1;
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      // Track halftime/fulltime players walking off to tunnel animation
      const exitAnim = exitAnimRef.current;
      if (state.phase === 'halftime' || state.phase === 'fulltime') {
        if (exitAnim.phase !== state.phase) {
          exitAnim.phase = state.phase;
          exitAnim.startedAt = now;
          exitAnim.starts = new Map();
          state.players.forEach((p) => {
            exitAnim.starts.set(p.id, { x: p.x, y: p.y });
          });
        }
      } else if (exitAnim.phase !== null) {
        exitAnim.phase = null;
        exitAnim.starts.clear();
      }
      const exitElapsedSec =
        exitAnim.phase !== null ? Math.max(0, (now - exitAnim.startedAt) / 1000) : 0;

      const scaleX = targetW / WORLD_W;
      const scaleY = targetH / WORLD_H;
      const scale = Math.min(scaleX, scaleY);
      const offX = (targetW - WORLD_W * scale) / 2;
      const offY = (targetH - WORLD_H * scale) / 2;

      if (
        !pitchCacheRef.current ||
        pitchCacheRef.current.w !== targetW ||
        pitchCacheRef.current.h !== targetH ||
        pitchCacheRef.current.turf !== state.turfSurface
      ) {
        pitchCacheRef.current = {
          canvas: renderStaticPitchToCache(
            targetW,
            targetH,
            scale,
            offX,
            offY,
            state.turfSurface
          ),
          w: targetW,
          h: targetH,
          turf: state.turfSurface,
        };
      }

      const opts = optsRef.current;

      // Dynamic smooth camera pan & zoom (zooms subtly in final thirds / shots)
      const cam = camRef.current;
      if (opts.dynamicCamera && state.phase === 'playing') {
        const inDangerZone = state.ball.x < 22 || state.ball.x > PITCH_W - 22;
        const targetZoom = state.ball.shotInFlight
          ? 1.24
          : inDangerZone
            ? 1.18
            : 1.07;
        cam.zoom += (targetZoom - cam.zoom) * 0.055;
        cam.focusX += (state.ball.x - cam.focusX) * 0.065;
        cam.focusY += (state.ball.y - cam.focusY) * 0.065;
      } else if (state.phase === 'goal_celebration') {
        cam.zoom += (1.14 - cam.zoom) * 0.04;
        cam.focusX += (state.goalSpotX - cam.focusX) * 0.05;
        cam.focusY += (state.goalSpotY - cam.focusY) * 0.05;
      } else if (state.phase === 'penalties') {
        cam.zoom += (1.15 - cam.zoom) * 0.05;
        cam.focusX += (PITCH_W - 16 - cam.focusX) * 0.06;
        cam.focusY += (PITCH_H / 2 - cam.focusY) * 0.06;
      } else {
        cam.zoom += (1 - cam.zoom) * 0.08;
        cam.focusX += (PITCH_W / 2 - cam.focusX) * 0.08;
        cam.focusY += (PITCH_H / 2 - cam.focusY) * 0.08;
      }

      // Micro-shake offset on impacts, dangerous shots, posts & goals
      const shakeMag = state.shakeIntensity * 5.2 * dpr;
      const shakeX = shakeMag > 0.2 ? (Math.random() - 0.5) * shakeMag * 2 : 0;
      const shakeY = shakeMag > 0.2 ? (Math.random() - 0.5) * shakeMag * 2 : 0;

      const tx = (wx: number) => offX + (wx + PAD_X) * scale;
      const ty = (wy: number) => offY + (wy + PAD_Y) * scale;
      const ts = (len: number) => len * scale;

      ctx.save();
      ctx.fillStyle = state.turfSurface === 'artificial' ? '#242A14' : '#101F18';
      ctx.fillRect(0, 0, targetW, targetH);

      // Apply camera transform around viewport center
      const focusPxX = tx(cam.focusX);
      const focusPxY = ty(cam.focusY);
      ctx.translate(targetW / 2 + shakeX, targetH / 2 + shakeY);
      ctx.scale(cam.zoom, cam.zoom);
      ctx.translate(-focusPxX, -focusPxY);

      // Blit cached static pitch & stadium bowl
      ctx.drawImage(pitchCacheRef.current.canvas, 0, 0);

      // Draw subtle players' tunnel at bottom-center (used during halftime/fulltime walk-off)
      {
        const tunW = 8.4;
        const tunH = 5.4;
        ctx.save();
        ctx.fillStyle = '#090D16';
        ctx.beginPath();
        ctx.roundRect(tx(TUNNEL_X - tunW / 2), ty(PITCH_H + 1.5), ts(tunW), ts(tunH), ts(0.6));
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.28)';
        ctx.lineWidth = Math.max(1.2, ts(0.18));
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.font = `800 ${Math.max(8, Math.round(ts(0.92)))}px "Inter", system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('TÚNEL', tx(TUNNEL_X), ty(PITCH_H + 3.1));
        ctx.restore();
      }

      // Draw animated spectators in all 4 stadium stands!
      const isPenGoal =
        state.phase === 'penalties' &&
        state.penaltyShootout?.stage === 'result' &&
        state.penaltyShootout.lastResult === 'goal';
      const isGoalJump = state.phase === 'goal_celebration' || isPenGoal;
      const homeDom = state.homeDominance;
      const homePrimary = state.homeTeam.c1 || '#FFC72C';
      const homeSecondary = state.homeTeam.c2 || '#FFFFFF';
      const awayPrimary = state.awayKitClash
        ? state.awayTeam.c2 || '#38BDF8'
        : state.awayTeam.c1 || '#38BDF8';
      const awaySecondary = state.awayKitClash
        ? state.awayTeam.c1 || '#FFFFFF'
        : state.awayTeam.c2 || '#FFFFFF';
      const nowSec = now * 0.001;

      for (let i = 0; i < STADIUM_SEATS.length; i++) {
        const seat = STADIUM_SEATS[i];
        let jumpOffset = 0;
        if (isGoalJump) {
          // Enthusiastic stadium jump on goals!
          const freq = seat.isHome && state.lastGoalSide === 'home' ? 14 : 11.5;
          jumpOffset = Math.abs(Math.sin(nowSec * freq + seat.phase)) * 0.92;
        } else if (state.phase === 'playing') {
          if (seat.isHome && homeDom > 0.56) {
            const energy = Math.min(1, (homeDom - 0.56) / 0.3);
            jumpOffset = Math.abs(Math.sin(nowSec * (6 + energy * 4) + seat.phase)) * (0.28 + energy * 0.34);
          } else {
            jumpOffset = Math.abs(Math.sin(nowSec * 2.1 + seat.phase)) * 0.1;
          }
        }
        if (seat.isHome) {
          ctx.fillStyle = seat.shade < 0.55 ? homePrimary : seat.shade < 0.85 ? homeSecondary : '#CBD5E1';
        } else {
          ctx.fillStyle = seat.shade < 0.55 ? awayPrimary : seat.shade < 0.85 ? awaySecondary : '#CBD5E1';
        }
        const sx = tx(seat.x);
        const sy = ty(seat.y - jumpOffset);
        const sr = ts(seat.size);
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
      }

      // Optional dashed formation lines
      if (opts.showLines) {
        const drawTeamLines = (side: 'home' | 'away', color: string) => {
          (['DEF', 'MED', 'AV'] as const).forEach((role) => {
            const row = state.players
              .filter((p) => p.side === side && p.role === role && !p.sentOff)
              .sort((a, b) => a.y - b.y);
            if (row.length < 2) return;
            ctx.save();
            ctx.strokeStyle = color;
            ctx.globalAlpha = 0.26;
            ctx.lineWidth = Math.max(1.2, ts(0.22));
            ctx.setLineDash([ts(0.95), ts(0.8)]);
            ctx.beginPath();
            ctx.moveTo(tx(row[0].x), ty(row[0].y));
            for (let i = 1; i < row.length; i++) {
              ctx.lineTo(tx(row[i].x), ty(row[i].y));
            }
            ctx.stroke();
            ctx.restore();
          });
        };
        drawTeamLines('home', state.homeTeam.c1 === '#FFFFFF' ? '#FFE27A' : state.homeTeam.c1);
        drawTeamLines(
          'away',
          state.awayKitClash
            ? '#9EE7FF'
            : state.awayTeam.c1 === '#FFFFFF'
              ? '#9EE7FF'
              : state.awayTeam.c1
        );
      }

      // Subtle SINGLE preview pass lane while carrying (no visual clutter!)
      if (
        opts.showVectors &&
        state.phase === 'playing' &&
        state.ball.ownerId &&
        state.previewPass
      ) {
        const pp = state.previewPass;
        ctx.save();
        ctx.globalAlpha = 0.34;
        ctx.strokeStyle = pp.kind === 'through' ? '#FFE27A' : 'rgba(255,255,255,0.85)';
        ctx.lineWidth = Math.max(1.2, ts(0.2));
        ctx.setLineDash([ts(0.8), ts(0.8)]);
        ctx.beginPath();
        ctx.moveTo(tx(pp.fromX), ty(pp.fromY));
        ctx.quadraticCurveTo(tx(pp.ctrlX), ty(pp.ctrlY), tx(pp.toX), ty(pp.toY));
        ctx.stroke();
        ctx.restore();
      }

      // Active curved pass / shot trajectory vector + receiver ring
      if (opts.showVectors && state.ball.passIndicatorTimer > 0) {
        ctx.save();
        ctx.globalAlpha = Math.min(0.75, state.ball.passIndicatorTimer * 0.9);
        ctx.strokeStyle = state.ball.shotInFlight ? '#FF7A1A' : '#FFE27A';
        ctx.lineWidth = Math.max(1.6, ts(state.ball.shotInFlight ? 0.36 : 0.24));
        ctx.setLineDash([ts(1.0), ts(0.7)]);
        ctx.beginPath();
        ctx.moveTo(tx(state.ball.passFromX), ty(state.ball.passFromY));
        if (state.ball.passActive) {
          ctx.quadraticCurveTo(
            tx(state.ball.passControlX),
            ty(state.ball.passControlY),
            tx(state.ball.passToX),
            ty(state.ball.passToY)
          );
        } else {
          ctx.lineTo(tx(state.ball.x), ty(state.ball.y));
        }
        ctx.stroke();
        ctx.restore();

        if (!state.ball.shotInFlight && state.ball.passTargetId) {
          const recv = state.players.find((p) => p.id === state.ball.passTargetId);
          if (recv && !recv.sentOff) {
            ctx.save();
            ctx.strokeStyle = 'rgba(255,226,122,0.82)';
            ctx.lineWidth = Math.max(1.6, ts(0.24));
            ctx.setLineDash([ts(0.7), ts(0.5)]);
            ctx.beginPath();
            ctx.arc(tx(recv.x), ty(recv.y), ts(BUTTON_RADIUS + 0.95), 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }
        }
      }

      // Impact waves, ring flashes & burst FX
      for (let i = 0; i < state.effects.length; i++) {
        const fx = state.effects[i];
        const frac = Math.max(0, 1 - fx.age / fx.duration);
        ctx.save();
        ctx.globalAlpha = frac * (fx.kind === 'impact_burst' ? 0.85 : 0.65);
        ctx.strokeStyle = fx.color;
        ctx.lineWidth = Math.max(1.5, ts(fx.kind === 'impact_burst' ? 0.42 * frac : 0.28 * frac));
        ctx.beginPath();
        ctx.arc(tx(fx.x), ty(fx.y), ts(fx.radius), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Pulsing set-piece spot indicator on the grass
      if (state.phase === 'set_piece' && state.setPiece) {
        const sp = state.setPiece;
        const pulse = 0.5 + 0.5 * Math.sin(now * 0.008);
        ctx.save();
        ctx.strokeStyle = sp.color;
        ctx.globalAlpha = 0.45 + pulse * 0.45;
        ctx.lineWidth = Math.max(2, ts(0.32));
        ctx.beginPath();
        ctx.arc(tx(sp.spotX), ty(sp.spotY), ts(2.2 + pulse * 1.4), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Dribble curved cyan ribbons
      for (let i = 0; i < state.players.length; i++) {
        const p = state.players[i];
        if (p.sentOff || p.dribbleTrail.length < 2) continue;
        ctx.save();
        ctx.lineCap = 'round';
        for (let j = 1; j < p.dribbleTrail.length; j++) {
          const a = p.dribbleTrail[j - 1];
          const b = p.dribbleTrail[j];
          const frac = j / p.dribbleTrail.length;
          ctx.strokeStyle = `rgba(56,189,248,${frac * 0.85})`;
          ctx.lineWidth = Math.max(2, ts(BUTTON_RADIUS * 0.6 * frac));
          ctx.beginPath();
          ctx.moveTo(tx(a.x), ty(a.y));
          ctx.lineTo(tx(b.x), ty(b.y));
          ctx.stroke();
        }
        ctx.restore();
      }

      // Ball trail
      if (state.ball.trail.length > 1) {
        for (let i = 0; i < state.ball.trail.length; i++) {
          const pt = state.ball.trail[i];
          const frac = (i + 1) / state.ball.trail.length;
          ctx.fillStyle = state.ball.shotInFlight
            ? `rgba(255,199,44,${frac * 0.52})`
            : `rgba(255,255,255,${frac * 0.34})`;
          ctx.beginPath();
          ctx.arc(tx(pt.x), ty(pt.y), ts(BALL_RADIUS * (0.45 + frac * 0.45)), 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Draw button tokens (with automatic kit clash contrast fallback + tunnel walk-off animation!)
      const drawButton = (p: ButtonPlayer) => {
        if (p.sentOff) return;
        let drawX = p.x;
        let drawY = p.y;
        let alpha = 1;
        if (exitAnim.phase === 'halftime' || exitAnim.phase === 'fulltime') {
          const start = exitAnim.starts.get(p.id) ?? { x: p.x, y: p.y };
          // Stagger each player slightly so they walk off naturally toward the tunnel
          const stagger = (p.slotIndex + (p.side === 'away' ? 1.5 : 0)) * 0.16;
          const tWalk = Math.max(0, Math.min(1, (exitElapsedSec - stagger) / 3.2));
          const ease = tWalk * tWalk * (3 - 2 * tWalk);
          drawX = start.x + (TUNNEL_X - start.x) * ease;
          drawY = start.y + (TUNNEL_Y - start.y) * ease;
          // Subtle walking bob while leaving the pitch
          if (tWalk > 0 && tWalk < 1) {
            drawY -= Math.abs(Math.sin(exitElapsedSec * 9 + p.slotIndex)) * 0.25;
          }
          // Fade out smoothly once entering the tunnel
          if (tWalk > 0.72) {
            alpha = Math.max(0, 1 - (tWalk - 0.72) / 0.28);
          }
          if (alpha <= 0.02) return;
        }

        ctx.save();
        ctx.globalAlpha = alpha;
        const team = p.side === 'home' ? state.homeTeam : state.awayTeam;
        const useAlt = p.side === 'away' && state.awayKitClash;
        const faceColor = useAlt ? team.c2 || '#1E293B' : team.c1 || '#FFFFFF';
        const rimColor = useAlt ? team.c1 || '#38BDF8' : team.c2 || '#2B2113';

        const px = tx(drawX);
        const py = ty(drawY);
        const r = ts(BUTTON_RADIUS);
        const isOwner = state.ball.ownerId === p.id;
        const isSelected = opts.selectedId === p.id;
        const isDribbling = p.dribbleTimer > 0;
        const isStunned = p.stunTimer > 0;

        if (p.receiveFlash > 0) {
          ctx.save();
          ctx.strokeStyle = `rgba(34,197,94,${Math.min(1, p.receiveFlash * 2.2)})`;
          ctx.lineWidth = Math.max(2, ts(0.32));
          ctx.beginPath();
          ctx.arc(px, py, r + ts(0.55 + (0.42 - p.receiveFlash) * 2.2), 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        if (isOwner || p.kickFlash > 0 || isSelected || isDribbling || isStunned) {
          ctx.save();
          if (isStunned) {
            ctx.strokeStyle = 'rgba(248,113,113,0.8)';
            ctx.setLineDash([ts(0.75), ts(0.6)]);
          } else if (isDribbling || isSelected) {
            ctx.strokeStyle = '#38BDF8';
          } else if (isOwner) {
            ctx.strokeStyle = '#FFC72C';
          } else {
            ctx.strokeStyle = 'rgba(255,255,255,0.82)';
          }
          ctx.lineWidth = Math.max(2, ts(isDribbling ? 0.36 : 0.28));
          ctx.beginPath();
          ctx.arc(
            px,
            py,
            r + ts(isDribbling ? 0.78 : p.kickFlash > 0 ? 0.68 : 0.52),
            0,
            Math.PI * 2
          );
          ctx.stroke();
          ctx.restore();
        }

        if (isOwner) {
          const tipDist = r + ts(0.84);
          const ang = p.facing;
          ctx.save();
          ctx.fillStyle = isDribbling ? '#38BDF8' : '#FFC72C';
          ctx.beginPath();
          ctx.moveTo(px + Math.cos(ang) * tipDist, py + Math.sin(ang) * tipDist);
          ctx.lineTo(
            px + Math.cos(ang + 0.34) * (r + ts(0.24)),
            py + Math.sin(ang + 0.34) * (r + ts(0.24))
          );
          ctx.lineTo(
            px + Math.cos(ang - 0.34) * (r + ts(0.24)),
            py + Math.sin(ang - 0.34) * (r + ts(0.24))
          );
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }

        // Contact shadow
        ctx.fillStyle = 'rgba(0,0,0,0.34)';
        ctx.beginPath();
        ctx.ellipse(px + ts(0.16), py + ts(0.32), r * 1.03, r * 0.9, 0, 0, Math.PI * 2);
        ctx.fill();

        // Outer beveled button rim
        ctx.fillStyle = rimColor;
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.48)';
        ctx.lineWidth = Math.max(0.8, ts(0.1));
        ctx.stroke();

        // Domed face
        ctx.fillStyle = faceColor;
        ctx.beginPath();
        ctx.arc(px, py, r * 0.78, 0, Math.PI * 2);
        ctx.fill();

        // Subtle gloss sheen
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.beginPath();
        ctx.arc(px - r * 0.2, py - r * 0.22, r * 0.34, 0, Math.PI * 2);
        ctx.fill();

        // Jersey number
        ctx.fillStyle = textOn(faceColor);
        ctx.font = `800 ${Math.max(8, Math.round(r * 0.92))}px "Inter", system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(p.number), px, py + ts(0.05));

        // Tenika rule: show accumulated fouls (1..4) instead of yellow cards!
        if (p.fouls > 0) {
          const isDanger = p.fouls >= 4;
          const badgeR = r * 0.34;
          const bxF = px + r * 0.68;
          const byF = py - r * 0.68;
          ctx.fillStyle = isDanger ? '#DC2626' : '#F97316';
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = Math.max(0.9, ts(0.1));
          ctx.beginPath();
          ctx.arc(bxF, byF, badgeR, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#FFFFFF';
          ctx.font = `900 ${Math.max(6, Math.round(badgeR * 1.25))}px "Inter", system-ui, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(String(p.fouls), bxF, byF + 0.5);
        }

        if (opts.showNames) {
          const shortName = p.name.trim().split(' ').pop() || p.name;
          ctx.font = `700 ${Math.max(7, Math.round(ts(1.1)))}px "Inter", system-ui, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'top';
          const labelY = py + r + ts(0.24);
          ctx.fillStyle = 'rgba(0,0,0,0.62)';
          ctx.fillText(shortName, px + 0.7, labelY + 0.7);
          ctx.fillStyle = 'rgba(255,255,255,0.95)';
          ctx.fillText(shortName, px, labelY);
        }

        if (p.actionTag && p.actionTagTimer > 0) {
          const alpha = Math.min(1, p.actionTagTimer * 1.8);
          const rise = (1 - Math.min(1, p.actionTagTimer)) * ts(0.85);
          ctx.save();
          ctx.globalAlpha = alpha;
          const fontSize = Math.max(8, Math.round(ts(1.02)));
          ctx.font = `900 ${fontSize}px "Inter", system-ui, sans-serif`;
          const tw = ctx.measureText(p.actionTag).width + ts(1.1);
          const th = fontSize + ts(0.48);
          const bx = px - tw / 2;
          const by = py - r - th - ts(0.42) - rise;
          ctx.fillStyle = 'rgba(15,23,42,0.88)';
          ctx.beginPath();
          ctx.roundRect(bx, by, tw, th, ts(0.4));
          ctx.fill();
          ctx.strokeStyle = p.actionTagColor;
          ctx.lineWidth = Math.max(1, ts(0.16));
          ctx.stroke();
          ctx.fillStyle = p.actionTagColor;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(p.actionTag, px, by + th / 2 + 0.5);
          ctx.restore();
        }
        ctx.restore();
      };

      for (let i = 0; i < state.players.length; i++) {
        drawButton(state.players[i]);
      }

      // High-contrast VDB2 Sports Ball (crisp dark halo + bright sphere + pentagon core)
      const bx = tx(state.ball.x);
      const by = ty(state.ball.y);
      const zScale = 1 + Math.min(0.48, state.ball.z * 0.1);
      const br = ts(BALL_RADIUS * zScale);
      const byDraw = by - ts(state.ball.z * 0.28);

      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      ctx.beginPath();
      ctx.ellipse(
        bx + ts(0.2 + state.ball.z * 0.24),
        by + ts(0.32 + state.ball.z * 0.28),
        ts(BALL_RADIUS * 1.15),
        ts(BALL_RADIUS * 0.85),
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();

      // Subtle outer contrast ring so ball NEVER disappears on bright turf stripes
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.beginPath();
      ctx.arc(bx, byDraw, br + Math.max(1.2, ts(0.24)), 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(bx, byDraw, br, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(bx, byDraw, br * 0.4, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore(); // End dynamic camera transform (HUD stays crisp & pinned!)

      // Pinned WHITE BROADCAST SCOREBOARD BUG (visible in BOTH live stream & recorded video!)
      {
        const getSafeLogo = (url?: string): HTMLImageElement | null => {
          if (!url) return null;
          const cache = logoCacheRef.current;
          let img = cache.get(url);
          if (!img) {
            img = new Image();
            if (/^https?:\/\//i.test(url)) {
              img.crossOrigin = 'anonymous';
            }
            img.src = url;
            cache.set(url, img);
          }
          return img.complete && img.naturalWidth > 0 ? img : null;
        };

        const hTeam = state.homeTeam;
        const aTeam = state.awayTeam;
        const hC1 = hTeam.c1 || '#1E293B';
        const hC2 = hTeam.c2 || '#FFC72C';
        const aC1 = state.awayKitClash ? aTeam.c2 || '#0284C7' : aTeam.c1 || '#0284C7';
        const aC2 = state.awayKitClash ? aTeam.c1 || '#FFFFFF' : aTeam.c2 || '#FFFFFF';

        const padX = Math.max(10, Math.round(targetW * 0.015));
        const padY = Math.max(10, Math.round(targetH * 0.02));
        const barH = Math.max(30, Math.round(Math.min(targetH * 0.072, 54 * dpr)));
        const rCard = Math.round(barH * 0.24);
        const stripeW = Math.max(5, Math.round(barH * 0.16));
        const logoSize = Math.round(barH * 0.68);
        const fontAbbr = Math.max(10, Math.round(barH * 0.34));
        const fontScore = Math.max(12, Math.round(barH * 0.44));
        const fontClock = Math.max(10, Math.round(barH * 0.32));
        const fontSub = Math.max(8, Math.round(barH * 0.22));
        const gap = Math.round(barH * 0.18);

        const homeAbbr = (hTeam.short || hTeam.name.slice(0, 3)).toUpperCase().slice(0, 4);
        const awayAbbr = (aTeam.short || aTeam.name.slice(0, 3)).toUpperCase().slice(0, 4);
        const scoreStr = `${state.homeScore}–${state.awayScore}`;
        const hasPens = Boolean(state.penaltyShootout);
        const penStr = state.penaltyShootout
          ? `GP ${state.penaltyShootout.homeScore}–${state.penaltyShootout.awayScore}`
          : '';

        const cap = state.half === 1 ? HALF_DURATION_SEC : SIM_DURATION_SEC;
        let clockStr: string;
        let addedStr = '';
        if (state.matchTimeSec > cap) {
          const extraMin = Math.max(1, Math.ceil((state.matchTimeSec - cap) / 60));
          clockStr = state.half === 1 ? '30:00' : '60:00';
          addedStr = `+${extraMin}'`;
        } else {
          const mm = Math.floor(state.matchTimeSec / 60);
          const ss = Math.floor(state.matchTimeSec % 60);
          clockStr = `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
        }
        const periodLabel =
          state.phase === 'halftime'
            ? 'INT'
            : state.phase === 'fulltime'
              ? 'FIN'
              : state.phase === 'penalties'
                ? 'GP'
                : state.half === 1
                  ? '1P'
                  : '2P';

        ctx.save();
        ctx.font = `900 ${fontAbbr}px "Inter", system-ui, sans-serif`;
        const hAbbrW = ctx.measureText(homeAbbr).width;
        const aAbbrW = ctx.measureText(awayAbbr).width;

        ctx.font = `900 ${fontScore}px "Inter", system-ui, sans-serif`;
        const scorePillW = Math.max(barH * 1.38, ctx.measureText(scoreStr).width + gap * 2.2);

        const boardW =
          stripeW +
          gap +
          logoSize +
          gap * 0.8 +
          hAbbrW +
          gap * 1.1 +
          scorePillW +
          gap * 1.1 +
          aAbbrW +
          gap * 0.8 +
          logoSize +
          gap +
          stripeW;

        ctx.font = `800 ${fontClock}px "Inter", system-ui, sans-serif`;
        const clockMainW = ctx.measureText(clockStr).width;
        ctx.font = `900 ${fontSub}px "Inter", system-ui, sans-serif`;
        const addedW = addedStr ? ctx.measureText(addedStr).width + gap * 0.5 : 0;
        const periodW = ctx.measureText(periodLabel).width + gap * 0.6;
        const clockPillW = Math.max(barH * 1.55, gap * 1.6 + clockMainW + addedW + periodW);

        // Soft broadcast shadow under white scoreboard
        ctx.shadowColor = 'rgba(0,0,0,0.42)';
        ctx.shadowBlur = Math.max(8, barH * 0.25);
        ctx.shadowOffsetY = Math.max(2, barH * 0.06);

        // Pure WHITE scoreboard body
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.roundRect(padX, padY, boardW, barH, rCard);
        ctx.fill();

        // Reset shadow for crisp internal details
        ctx.shadowColor = 'transparent';
        ctx.shadowBlur = 0;
        ctx.shadowOffsetY = 0;

        // Clip rounded shape for uniform color edge bars
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(padX, padY, boardW, barH, rCard);
        ctx.clip();

        // Home uniform stripe (left)
        ctx.fillStyle = hC1;
        ctx.fillRect(padX, padY, stripeW, barH);
        ctx.fillStyle = hC2;
        ctx.fillRect(padX + stripeW - Math.max(2, stripeW * 0.28), padY, Math.max(2, stripeW * 0.28), barH);

        // Away uniform stripe (right)
        ctx.fillStyle = aC1;
        ctx.fillRect(padX + boardW - stripeW, padY, stripeW, barH);
        ctx.fillStyle = aC2;
        ctx.fillRect(padX + boardW - stripeW, padY, Math.max(2, stripeW * 0.28), barH);
        ctx.restore();

        // Subtle outer border on white card
        ctx.strokeStyle = 'rgba(15,23,42,0.16)';
        ctx.lineWidth = Math.max(1, dpr);
        ctx.beginPath();
        ctx.roundRect(padX, padY, boardW, barH, rCard);
        ctx.stroke();

        // Helper to draw circular logo or initials emblem
        const drawClubEmblem = (cx: number, cy: number, logoUrl: string | undefined, c1: string, shortText: string) => {
          const r = logoSize / 2;
          const img = getSafeLogo(logoUrl);
          ctx.save();
          ctx.fillStyle = img ? '#F8FAFC' : c1;
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(15,23,42,0.14)';
          ctx.lineWidth = Math.max(1, dpr * 0.8);
          ctx.stroke();
          if (img) {
            ctx.beginPath();
            ctx.arc(cx, cy, r * 0.9, 0, Math.PI * 2);
            ctx.clip();
            const scaleFit = Math.min((logoSize * 0.82) / img.naturalWidth, (logoSize * 0.82) / img.naturalHeight);
            const dw = img.naturalWidth * scaleFit;
            const dh = img.naturalHeight * scaleFit;
            ctx.drawImage(img, cx - dw / 2, cy - dh / 2, dw, dh);
          } else {
            ctx.fillStyle = textOn(c1);
            ctx.font = `900 ${Math.max(7, Math.round(r * 0.72))}px "Inter", system-ui, sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(shortText.slice(0, 3), cx, cy + 0.5);
          }
          ctx.restore();
        };

        const midY = padY + barH / 2;
        let curX = padX + stripeW + gap;

        // Home logo
        drawClubEmblem(curX + logoSize / 2, midY, hTeam.logoUrl, hC1, homeAbbr);
        curX += logoSize + gap * 0.8;

        // Home short name
        ctx.fillStyle = '#0F172A';
        ctx.font = `900 ${fontAbbr}px "Inter", system-ui, sans-serif`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(homeAbbr, curX, midY + 0.5);
        curX += hAbbrW + gap * 1.1;

        // Center Score pill (front & prominent!)
        const scoreH = barH * 0.74;
        const scoreY = midY - scoreH / 2;
        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.roundRect(curX, scoreY, scorePillW, scoreH, Math.round(scoreH * 0.24));
        ctx.fill();

        ctx.fillStyle = '#FFFFFF';
        ctx.font = `900 ${fontScore}px "Inter", system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(scoreStr, curX + scorePillW / 2, midY + (hasPens ? -fontSub * 0.28 : 0.5));

        if (hasPens && penStr) {
          ctx.fillStyle = '#FFC72C';
          ctx.font = `800 ${Math.max(7, Math.round(fontSub * 0.82))}px "Inter", system-ui, sans-serif`;
          ctx.fillText(penStr, curX + scorePillW / 2, scoreY + scoreH - fontSub * 0.45);
        }
        curX += scorePillW + gap * 1.1;

        // Away short name
        ctx.fillStyle = '#0F172A';
        ctx.font = `900 ${fontAbbr}px "Inter", system-ui, sans-serif`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(awayAbbr, curX, midY + 0.5);
        curX += aAbbrW + gap * 0.8;

        // Away logo
        drawClubEmblem(curX + logoSize / 2, midY, aTeam.logoUrl, aC1, awayAbbr);

        // Attached dark Clock pill right next to the white scoreboard
        const clkX = padX + boardW + Math.max(5, Math.round(gap * 0.65));
        ctx.shadowColor = 'rgba(0,0,0,0.38)';
        ctx.shadowBlur = Math.max(6, barH * 0.2);
        ctx.shadowOffsetY = Math.max(2, barH * 0.05);
        ctx.fillStyle = 'rgba(15,23,42,0.92)';
        ctx.beginPath();
        ctx.roundRect(clkX, padY, clockPillW, barH, rCard);
        ctx.fill();
        ctx.shadowColor = 'transparent';
        ctx.shadowBlur = 0;
        ctx.shadowOffsetY = 0;

        ctx.strokeStyle = 'rgba(255,255,255,0.22)';
        ctx.lineWidth = Math.max(1, dpr);
        ctx.stroke();

        // Period badge (1P/2P/GP/INT/FIN)
        let cxText = clkX + gap * 0.8;
        ctx.fillStyle = state.phase === 'playing' ? '#EF4444' : '#FFC72C';
        ctx.font = `900 ${fontSub}px "Inter", system-ui, sans-serif`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(periodLabel, cxText, midY + 0.5);
        cxText += periodW;

        // Live match minutes:seconds
        ctx.fillStyle = '#FFFFFF';
        ctx.font = `800 ${fontClock}px "Inter", system-ui, sans-serif`;
        ctx.fillText(clockStr, cxText, midY + 0.5);
        if (addedStr) {
          cxText += clockMainW + gap * 0.35;
          ctx.fillStyle = '#FFC72C';
          ctx.font = `900 ${fontSub}px "Inter", system-ui, sans-serif`;
          ctx.fillText(addedStr, cxText, midY + 0.5);
        }

        ctx.restore();
      }

      // Broadcast Set-Piece Transition Banner pinned cleanly to viewport
      if (state.phase === 'set_piece' && state.setPiece) {
        const sp = state.setPiece;
        const frac = Math.max(0, Math.min(1, sp.timer / (sp.duration || 1)));
        const bannerW = Math.min(targetW * 0.62, ts(34));
        const bannerH = Math.max(40, ts(6.2));
        const bannerX = (targetW - bannerW) / 2;
        const bannerY = targetH - bannerH - Math.max(10, ts(2.2));

        ctx.save();
        ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
        ctx.beginPath();
        ctx.roundRect(bannerX, bannerY, bannerW, bannerH, ts(1.1));
        ctx.fill();
        ctx.strokeStyle = sp.color;
        ctx.lineWidth = Math.max(1.5, ts(0.24));
        ctx.stroke();

        ctx.fillStyle = sp.color;
        ctx.font = `900 ${Math.max(11, Math.round(ts(1.75)))}px "Inter", system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(sp.title, targetW / 2, bannerY + bannerH * 0.36);

        ctx.fillStyle = 'rgba(255,255,255,0.92)';
        ctx.font = `700 ${Math.max(9, Math.round(ts(1.22)))}px "Inter", system-ui, sans-serif`;
        ctx.fillText(sp.subtitle, targetW / 2, bannerY + bannerH * 0.68);

        const pad = ts(1.2);
        const barW = bannerW - pad * 2;
        const barH = Math.max(2.5, ts(0.38));
        ctx.fillStyle = 'rgba(255,255,255,0.18)';
        ctx.fillRect(bannerX + pad, bannerY + bannerH - barH - ts(0.45), barW, barH);
        ctx.fillStyle = sp.color;
        ctx.fillRect(bannerX + pad, bannerY + bannerH - barH - ts(0.45), barW * frac, barH);
        ctx.restore();
      }

      // Helper to load CORS-safe logos directly onto canvas for live stream & recording
      const getLogoImg = (url?: string): HTMLImageElement | null => {
        if (!url) return null;
        const cache = logoCacheRef.current;
        let img = cache.get(url);
        if (!img) {
          img = new Image();
          if (/^https?:\/\//i.test(url)) img.crossOrigin = 'anonymous';
          img.src = url;
          cache.set(url, img);
        }
        return img.complete && img.naturalWidth > 0 ? img : null;
      };

      const drawEmblemCircle = (
        cx: number,
        cy: number,
        diameter: number,
        logoUrl: string | undefined,
        c1: string,
        shortText: string,
        ringColor = 'rgba(255,255,255,0.85)',
        ringW = 2.5
      ) => {
        const r = diameter / 2;
        const img = getLogoImg(logoUrl);
        ctx.save();
        ctx.fillStyle = img ? '#FFFFFF' : c1;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = ringColor;
        ctx.lineWidth = ringW;
        ctx.stroke();
        if (img) {
          ctx.beginPath();
          ctx.arc(cx, cy, r * 0.9, 0, Math.PI * 2);
          ctx.clip();
          const fit = Math.min((diameter * 0.82) / img.naturalWidth, (diameter * 0.82) / img.naturalHeight);
          const dw = img.naturalWidth * fit;
          const dh = img.naturalHeight * fit;
          ctx.drawImage(img, cx - dw / 2, cy - dh / 2, dw, dh);
        } else {
          ctx.fillStyle = textOn(c1);
          ctx.font = `900 ${Math.max(9, Math.round(r * 0.68))}px "Inter", system-ui, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(shortText.slice(0, 3).toUpperCase(), cx, cy + 1);
        }
        ctx.restore();
      };

      // FULL 10-SECOND CLUB-BRANDED GOAL CELEBRATION CARD (drawn ON canvas -> visible in site, recording & YouTube Live!)
      if (state.phase === 'goal_celebration') {
        const gTeam = state.lastGoalSide === 'away' ? state.awayTeam : state.homeTeam;
        const c1 = gTeam.c1 || '#FFC72C';
        const c2 = gTeam.c2 || '#0F172A';
        const frac = Math.max(0, Math.min(1, state.pauseTimer / GOAL_CELEBRATION_SEC));
        const cleanDetail = state.lastGoalText.replace(/^GOLO!\s*/i, '');
        const pulse = 1 + Math.sin(now * 0.008) * 0.025;

        const cardW = 540;
        const cardH = 264;
        const cardX = (targetW - cardW) / 2;
        const cardY = (targetH - cardH) / 2;

        ctx.save();
        // Subtle spotlight backdrop dim
        ctx.fillStyle = 'rgba(2, 6, 23, 0.34)';
        ctx.fillRect(0, 0, targetW, targetH);

        // Pulse scale around card center
        ctx.translate(targetW / 2, targetH / 2);
        ctx.scale(pulse, pulse);
        ctx.translate(-targetW / 2, -targetH / 2);

        // Shadow + Club color gradient card
        ctx.shadowColor = 'rgba(0,0,0,0.55)';
        ctx.shadowBlur = 32;
        ctx.shadowOffsetY = 10;
        const grad = ctx.createLinearGradient(cardX, cardY, cardX + cardW, cardY + cardH);
        grad.addColorStop(0, c1);
        grad.addColorStop(1, c2);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.roundRect(cardX, cardY, cardW, cardH, 28);
        ctx.fill();

        ctx.shadowColor = 'transparent';
        ctx.shadowBlur = 0;
        ctx.shadowOffsetY = 0;

        // Readability veil
        ctx.fillStyle = 'rgba(10,14,22,0.32)';
        ctx.beginPath();
        ctx.roundRect(cardX, cardY, cardW, cardH, 28);
        ctx.fill();

        // Crisp white border
        ctx.strokeStyle = 'rgba(255,255,255,0.92)';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.roundRect(cardX, cardY, cardW, cardH, 28);
        ctx.stroke();

        // Club logo/emblem centered at top
        drawEmblemCircle(
          targetW / 2,
          cardY + 62,
          78,
          gTeam.logoUrl,
          c1,
          gTeam.short || gTeam.name,
          'rgba(255,255,255,0.92)',
          4
        );

        // Big GOLO! headline
        ctx.fillStyle = '#FFFFFF';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.shadowColor = 'rgba(0,0,0,0.45)';
        ctx.shadowBlur = 10;
        ctx.font = '900 54px "Inter", system-ui, sans-serif';
        ctx.fillText(
          lang === 'en' ? 'GOAL!' : lang === 'es' ? '¡GOL!' : 'GOLO!',
          targetW / 2,
          cardY + 136
        );
        ctx.shadowColor = 'transparent';
        ctx.shadowBlur = 0;

        // Club name
        ctx.font = '800 20px "Inter", system-ui, sans-serif';
        ctx.fillStyle = 'rgba(255,255,255,0.96)';
        ctx.fillText(gTeam.name, targetW / 2, cardY + 174);

        // Scorer & score dark pill
        ctx.font = '700 15px "Inter", system-ui, sans-serif';
        const detText = cleanDetail.slice(0, 56);
        const detW = Math.min(cardW - 56, Math.max(220, ctx.measureText(detText).width + 36));
        ctx.fillStyle = 'rgba(0,0,0,0.52)';
        ctx.beginPath();
        ctx.roundRect(targetW / 2 - detW / 2, cardY + 194, detW, 32, 16);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText(detText, targetW / 2, cardY + 210);

        // 10s countdown progress bar
        const pad = 34;
        const bw = cardW - pad * 2;
        const bh = 8;
        ctx.fillStyle = 'rgba(255,255,255,0.28)';
        ctx.beginPath();
        ctx.roundRect(cardX + pad, cardY + cardH - 22, bw, bh, 4);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.roundRect(cardX + pad, cardY + cardH - 22, bw * frac, bh, 4);
        ctx.fill();

        ctx.restore();
      }

      // HALFTIME & FULLTIME SCORE + MATCH STATS BOARD (drawn ON canvas -> visible in site, recording & YouTube Live!)
      if (state.phase === 'halftime' || state.phase === 'fulltime') {
        const panelAlpha = Math.max(0, Math.min(1, (exitElapsedSec - 0.55) / 0.8));
        if (panelAlpha > 0.02) {
          const isHT = state.phase === 'halftime';
          const hTeam = state.homeTeam;
          const aTeam = state.awayTeam;
          const hC1 = hTeam.c1 || '#1E293B';
          const hC2 = hTeam.c2 || '#FFC72C';
          const aC1 = state.awayKitClash ? aTeam.c2 || '#0284C7' : aTeam.c1 || '#0284C7';
          const aC2 = state.awayKitClash ? aTeam.c1 || '#FFFFFF' : aTeam.c2 || '#FFFFFF';

          const boardW = 680;
          const boardH = 442;
          const bxCard = (targetW - boardW) / 2;
          const byCard = isHT ? (targetH - boardH) / 2 - 22 : (targetH - boardH) / 2;

          ctx.save();
          ctx.globalAlpha = panelAlpha;
          ctx.fillStyle = 'rgba(2, 6, 23, 0.52)';
          ctx.fillRect(0, 0, targetW, targetH);

          // Main card container
          ctx.shadowColor = 'rgba(0,0,0,0.55)';
          ctx.shadowBlur = 30;
          ctx.shadowOffsetY = 10;
          ctx.fillStyle = 'rgba(15, 23, 42, 0.94)';
          ctx.beginPath();
          ctx.roundRect(bxCard, byCard, boardW, boardH, 24);
          ctx.fill();
          ctx.shadowColor = 'transparent';
          ctx.shadowBlur = 0;
          ctx.shadowOffsetY = 0;

          // White top scoreboard header section
          const hdrH = 120;
          ctx.save();
          ctx.beginPath();
          ctx.roundRect(bxCard, byCard, boardW, boardH, 24);
          ctx.clip();

          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(bxCard, byCard, boardW, hdrH);

          // Left & right uniform color stripes on white header
          ctx.fillStyle = hC1;
          ctx.fillRect(bxCard, byCard, 18, hdrH);
          ctx.fillStyle = hC2;
          ctx.fillRect(bxCard + 18, byCard, 5, hdrH);
          ctx.fillStyle = aC1;
          ctx.fillRect(bxCard + boardW - 18, byCard, 18, hdrH);
          ctx.fillStyle = aC2;
          ctx.fillRect(bxCard + boardW - 23, byCard, 5, hdrH);
          ctx.restore();

          // Border around entire stats board
          ctx.strokeStyle = 'rgba(255,255,255,0.22)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.roundRect(bxCard, byCard, boardW, boardH, 24);
          ctx.stroke();

          // Header title badge (INTERVALO · 30:00 / FINAL DO JOGO · 60:00)
          const titleLabel = isHT ? 'INTERVALO · 30:00' : 'FINAL DO JOGO · 60:00';
          ctx.fillStyle = '#0F172A';
          ctx.beginPath();
          ctx.roundRect(targetW / 2 - 110, byCard + 12, 220, 24, 12);
          ctx.fill();
          ctx.fillStyle = '#FFC72C';
          ctx.font = '900 11px "Inter", system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(titleLabel, targetW / 2, byCard + 24);

          // Home logo + abbr
          const hdrMidY = byCard + 72;
          drawEmblemCircle(bxCard + 76, hdrMidY, 54, hTeam.logoUrl, hC1, hTeam.short, 'rgba(15,23,42,0.18)', 2);
          ctx.fillStyle = '#0F172A';
          ctx.font = '900 20px "Inter", system-ui, sans-serif';
          ctx.textAlign = 'left';
          ctx.fillText((hTeam.short || hTeam.name.slice(0, 3)).toUpperCase(), bxCard + 114, hdrMidY + 1);

          // Away logo + abbr
          drawEmblemCircle(bxCard + boardW - 76, hdrMidY, 54, aTeam.logoUrl, aC1, aTeam.short, 'rgba(15,23,42,0.18)', 2);
          ctx.fillStyle = '#0F172A';
          ctx.font = '900 20px "Inter", system-ui, sans-serif';
          ctx.textAlign = 'right';
          ctx.fillText((aTeam.short || aTeam.name.slice(0, 3)).toUpperCase(), bxCard + boardW - 114, hdrMidY + 1);

          // Center Score
          ctx.fillStyle = '#0F172A';
          ctx.beginPath();
          ctx.roundRect(targetW / 2 - 86, hdrMidY - 29, 172, 58, 14);
          ctx.fill();
          ctx.fillStyle = '#FFFFFF';
          ctx.font = '900 38px "Inter", system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(
            `${state.homeScore} – ${state.awayScore}`,
            targetW / 2,
            hdrMidY + (state.penaltyShootout ? -6 : 1)
          );
          if (state.penaltyShootout) {
            ctx.fillStyle = '#FFC72C';
            ctx.font = '800 12px "Inter", system-ui, sans-serif';
            ctx.fillText(
              `Penáltis: ${state.penaltyShootout.homeScore}–${state.penaltyShootout.awayScore}`,
              targetW / 2,
              hdrMidY + 18
            );
          }

          // Match Stats Rows
          const totalPoss = state.stats.home.possessionSec + state.stats.away.possessionSec;
          const hPoss = totalPoss > 0 ? Math.round((state.stats.home.possessionSec / totalPoss) * 100) : 50;
          const aPoss = 100 - hPoss;
          const rows: Array<{
            label: string;
            hv: number;
            av: number;
            hd: string;
            ad: string;
          }> = [
            { label: 'POSSE DE BOLA', hv: hPoss, av: aPoss, hd: `${hPoss}%`, ad: `${aPoss}%` },
            { label: 'REMATES', hv: state.stats.home.shots, av: state.stats.away.shots, hd: String(state.stats.home.shots), ad: String(state.stats.away.shots) },
            { label: 'NO ALVO', hv: state.stats.home.shotsOnTarget, av: state.stats.away.shotsOnTarget, hd: String(state.stats.home.shotsOnTarget), ad: String(state.stats.away.shotsOnTarget) },
            { label: 'PASSES CERTOS', hv: state.stats.home.passesCompleted, av: state.stats.away.passesCompleted, hd: `${state.stats.home.passesCompleted}/${state.stats.home.passes}`, ad: `${state.stats.away.passesCompleted}/${state.stats.away.passes}` },
            { label: 'CANTOS', hv: state.stats.home.corners, av: state.stats.away.corners, hd: String(state.stats.home.corners), ad: String(state.stats.away.corners) },
            { label: 'DEFESAS', hv: state.stats.home.saves, av: state.stats.away.saves, hd: String(state.stats.home.saves), ad: String(state.stats.away.saves) },
            { label: 'FALTAS (5 = VERM.)', hv: state.stats.home.fouls, av: state.stats.away.fouls, hd: `${state.stats.home.fouls}${state.stats.home.reds ? ` (${state.stats.home.reds}V)` : ''}`, ad: `${state.stats.away.fouls}${state.stats.away.reds ? ` (${state.stats.away.reds}V)` : ''}` },
          ];

          const barLeft = bxCard + 48;
          const barRight = bxCard + boardW - 48;
          const barTotalW = barRight - barLeft;
          let rowY = byCard + hdrH + 30;
          const rowStep = 42;

          rows.forEach((row) => {
            const sum = row.hv + row.av;
            const hFrac = sum > 0 ? row.hv / sum : 0.5;
            // Numbers + label
            ctx.font = '800 15px "Inter", system-ui, sans-serif';
            ctx.fillStyle = '#FFFFFF';
            ctx.textAlign = 'left';
            ctx.fillText(row.hd, barLeft, rowY);
            ctx.textAlign = 'right';
            ctx.fillText(row.ad, barRight, rowY);

            ctx.font = '800 11px "Inter", system-ui, sans-serif';
            ctx.fillStyle = 'rgba(226,232,240,0.85)';
            ctx.textAlign = 'center';
            ctx.fillText(row.label, targetW / 2, rowY);

            // Comparison bar
            const bY = rowY + 12;
            const bH = 7;
            ctx.fillStyle = 'rgba(255,255,255,0.12)';
            ctx.beginPath();
            ctx.roundRect(barLeft, bY, barTotalW, bH, 4);
            ctx.fill();

            ctx.save();
            ctx.beginPath();
            ctx.roundRect(barLeft, bY, barTotalW, bH, 4);
            ctx.clip();
            ctx.fillStyle = hC1 === '#FFFFFF' ? '#CBD5E1' : hC1;
            ctx.fillRect(barLeft, bY, barTotalW * hFrac, bH);
            ctx.fillStyle = aC1 === '#FFFFFF' ? '#FF7A1A' : aC1;
            ctx.fillRect(barLeft + barTotalW * hFrac, bY, barTotalW * (1 - hFrac), bH);
            ctx.restore();

            rowY += rowStep;
          });

          ctx.restore();
        }
      }

      // Throttled HUD sync (~4 Hz)
      if (now - lastHudSync > 240) {
        lastHudSync = now;
        setBallStateChip((prev) =>
          prev === state.ball.possessionState ? prev : state.ball.possessionState
        );
        if (opts.selectedId) {
          const found = state.players.find((p) => p.id === opts.selectedId);
          if (found) {
            const team = found.side === 'home' ? state.homeTeam : state.awayTeam;
            setSelectedInfo((prev) => {
              if (
                prev &&
                prev.name === found.name &&
                Math.round(prev.stamina * 100) === Math.round(found.stamina * 100) &&
                prev.fouls === found.fouls &&
                prev.sentOff === found.sentOff
              ) {
                return prev;
              }
              return {
                name: found.name,
                number: found.number,
                posCode: found.posCode,
                teamName: team.name,
                c1: team.c1,
                stamina: found.stamina,
                fouls: found.fouls,
                sentOff: found.sentOff,
              };
            });
          }
        }
      }

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [simRef, renderNonce]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const cx = ((e.clientX - rect.left) / rect.width) * VIDEO_W;
    const cy = ((e.clientY - rect.top) / rect.height) * VIDEO_H;
    const scale = Math.min(VIDEO_W / WORLD_W, VIDEO_H / WORLD_H);
    const offX = (VIDEO_W - WORLD_W * scale) / 2;
    const offY = (VIDEO_H - WORLD_H * scale) / 2;

    // Invert dynamic camera transform accurately in 1280x720 coordinates
    const cam = camRef.current;
    const focusPxX = offX + (cam.focusX + PAD_X) * scale;
    const focusPxY = offY + (cam.focusY + PAD_Y) * scale;
    const unzoomedX = (cx - VIDEO_W / 2) / cam.zoom + focusPxX;
    const unzoomedY = (cy - VIDEO_H / 2) / cam.zoom + focusPxY;
    const wx = (unzoomedX - offX) / scale - PAD_X;
    const wy = (unzoomedY - offY) / scale - PAD_Y;

    const hit = simRef.current.players.find(
      (p) => !p.sentOff && Math.hypot(p.x - wx, p.y - wy) <= BUTTON_RADIUS + 1.8
    );
    if (hit) {
      setSelectedId(hit.id);
      const team = hit.side === 'home' ? simRef.current.homeTeam : simRef.current.awayTeam;
      setSelectedInfo({
        name: hit.name,
        number: hit.number,
        posCode: hit.posCode,
        teamName: team.name,
        c1: team.c1,
        stamina: hit.stamina,
        fouls: hit.fouls,
        sentOff: hit.sentOff,
      });
    } else {
      setSelectedId(null);
      setSelectedInfo(null);
    }
  };

  const st = simRef.current;
  const chip = getPossessionChip(ballStateChip, lang);

  return (
    <div
      className={`relative overflow-hidden rounded-3xl border border-[var(--line)] shadow-lg ${
        st.turfSurface === 'artificial' ? 'bg-[#242A14]' : 'bg-[#101F18]'
      }`}
    >
      <div className="relative w-full aspect-video">
        <canvas
          ref={canvasRef}
          onClick={handleCanvasClick}
          className="block h-full w-full cursor-pointer"
        />

        {/* Subtle live ball state chip */}
        {st.phase === 'playing' && (
          <div className="pointer-events-none absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-black/65 px-2.5 py-1 text-[11px] font-bold text-white backdrop-blur-xs">
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: chip.dot }}
            />
            <span>{chip.label}</span>
          </div>
        )}

        {selectedInfo && (
          <div className="pointer-events-none absolute left-3 top-16 flex items-center gap-2.5 rounded-xl bg-black/75 px-3 py-2 text-xs text-white backdrop-blur-xs">
            <span
              className="inline-flex h-7 w-7 items-center justify-center rounded-full font-mono-num text-xs font-extrabold ring-2 ring-white/70"
              style={{ backgroundColor: selectedInfo.c1, color: textOn(selectedInfo.c1) }}
            >
              {selectedInfo.number}
            </span>
            <div className="min-w-0">
              <div className="font-bold leading-tight">{selectedInfo.name}</div>
              <div className="text-[11px] opacity-80">
                {selectedInfo.posCode} · {selectedInfo.teamName} ·{' '}
                {Math.round(selectedInfo.stamina * 100)}%
                {selectedInfo.fouls > 0 && (
                  <span className="ml-1.5 font-bold text-orange-300">
                    · {selectedInfo.fouls}/5 {lang === 'en' ? 'fouls' : 'faltas'}
                  </span>
                )}
              </div>
            </div>
          </div>
        )}

        {st.phase === 'prematch' && onStartKickoff && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/35 p-4 text-center backdrop-blur-[1px]">
            <button
              type="button"
              onClick={onStartKickoff}
              className="rounded-2xl bg-[var(--yellow)] px-7 py-3.5 font-display text-lg font-extrabold text-[var(--on-accent)] shadow-xl transition-transform hover:scale-105 cursor-pointer"
            >
              {lang === 'en' ? 'Kick off Tenika 7v7' : lang === 'es' ? 'Iniciar Tenika 7×7' : 'Iniciar Tenika 7×7'}
            </button>
            <p className="mt-2.5 rounded-full bg-black/55 px-3.5 py-1 text-xs font-semibold text-white/95">
              {lang === 'en'
                ? '1× = 4 match seconds per real second · Dynamic camera available'
                : lang === 'es'
                  ? '1× = 4 seg. de juego por seg. real · Cámara dinámica disponible'
                  : '1× = 4 seg. de jogo por seg. real · Câmara dinâmica disponível'}
            </p>
          </div>
        )}

        {/* Goal celebration card is now drawn directly ON the 1280x720 canvas so it appears identically on the site, recording & YouTube Live! */}

        {st.phase === 'penalties' && st.penaltyShootout && (() => {
          const ps = st.penaltyShootout;
          const renderDots = (kicks: typeof ps.homeKicks) => {
            const totalSlots = Math.max(5, kicks.length);
            return Array.from({ length: totalSlots }).map((_, i) => {
              const r = kicks[i];
              const cls =
                r === 'goal'
                  ? 'bg-emerald-400 ring-emerald-200'
                  : r === 'saved' || r === 'miss'
                    ? 'bg-red-500 ring-red-200'
                    : 'bg-white/25 ring-white/40';
              return <span key={i} className={`h-3 w-3 rounded-full ring-1 ${cls}`} />;
            });
          };
          return (
            <div className="pointer-events-none absolute inset-x-0 bottom-3 px-3">
              <div className="mx-auto max-w-lg rounded-2xl border border-white/20 bg-slate-950/90 px-4 py-3 text-white shadow-2xl backdrop-blur-xs">
                <div className="flex items-center justify-between gap-2 text-[10px] font-extrabold uppercase tracking-wider text-[var(--yellow)]">
                  <span>{ps.suddenDeath ? 'Morte súbita' : 'Grandes penalidades'}</span>
                  <span className="text-white/85">{ps.lastBanner}</span>
                </div>
                <div className="mt-2 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span className="font-mono-num text-xs font-extrabold">{st.homeTeam.short}</span>
                    <div className="flex items-center gap-1">{renderDots(ps.homeKicks)}</div>
                    <span className="font-mono-num text-lg font-black text-[var(--yellow)]">
                      {ps.homeScore}
                    </span>
                  </div>
                  <span className="text-xs font-bold text-white/40">×</span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono-num text-lg font-black text-[var(--yellow)]">
                      {ps.awayScore}
                    </span>
                    <div className="flex items-center gap-1">{renderDots(ps.awayKicks)}</div>
                    <span className="font-mono-num text-xs font-extrabold">{st.awayTeam.short}</span>
                  </div>
                </div>
              </div>
            </div>
          );
        })()}

        {st.phase === 'halftime' && onStartKickoff && (
          <div className="pointer-events-none absolute inset-x-0 bottom-4 flex justify-center p-2">
            <button
              type="button"
              onClick={onStartKickoff}
              className="pointer-events-auto rounded-2xl bg-[var(--yellow)] px-7 py-2.5 font-display text-sm font-extrabold text-[var(--on-accent)] shadow-2xl ring-2 ring-white/70 hover:brightness-95 cursor-pointer"
            >
              {lang === 'en' ? 'Start 2nd half' : lang === 'es' ? 'Iniciar 2.ª parte' : 'Iniciar 2.ª parte'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
