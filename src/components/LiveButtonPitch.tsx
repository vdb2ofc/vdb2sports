import { useEffect, useRef, useState } from 'react';
import { textOn } from '../data/engine';
import {
  BALL_RADIUS,
  BUTTON_RADIUS,
  CENTER_CIRCLE_R,
  GOAL_AREA_H,
  GOAL_AREA_W,
  GOAL_HALF_W,
  PENALTY_BOX_H,
  PENALTY_BOX_W,
  PENALTY_SPOT_X,
  PITCH_H,
  PITCH_W,
  type BallPossessionState,
  type ButtonPlayer,
  type MatchSimState,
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
}

const PAD_X = 4.5;
const PAD_Y = 3.2;
const WORLD_W = PITCH_W + PAD_X * 2;
const WORLD_H = PITCH_H + PAD_Y * 2;

function renderStaticPitchToCache(
  targetW: number,
  targetH: number,
  scale: number,
  offX: number,
  offY: number
): HTMLCanvasElement {
  const off = document.createElement('canvas');
  off.width = targetW;
  off.height = targetH;
  const ctx = off.getContext('2d');
  if (!ctx) return off;

  const tx = (wx: number) => offX + (wx + PAD_X) * scale;
  const ty = (wy: number) => offY + (wy + PAD_Y) * scale;
  const ts = (len: number) => len * scale;

  ctx.fillStyle = '#0F3F26';
  ctx.fillRect(0, 0, targetW, targetH);

  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,0.42)';
  ctx.font = `800 ${Math.max(8, Math.round(ts(1.45)))}px "Inter", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('TENIKA · 7×7', tx(PITCH_W / 2), ty(-1.6));
  ctx.restore();

  const stripes = 10;
  const stripeW = PITCH_W / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#1F7A4C' : '#1A6C42';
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
}: LiveButtonPitchProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pitchCacheRef = useRef<{
    canvas: HTMLCanvasElement;
    w: number;
    h: number;
  } | null>(null);
  const camRef = useRef({ zoom: 1, focusX: PITCH_W / 2, focusY: PITCH_H / 2 });

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedInfo, setSelectedInfo] = useState<{
    name: string;
    number: number;
    posCode: string;
    teamName: string;
    c1: string;
    stamina: number;
    yellows: number;
    sentOff: boolean;
  } | null>(null);
  const [ballStateChip, setBallStateChip] = useState<BallPossessionState>('controlled');

  const optsRef = useRef({ showLines, showNames, showVectors, dynamicCamera, selectedId });
  optsRef.current = { showLines, showNames, showVectors, dynamicCamera, selectedId };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastHudSync = 0;

    const draw = (now: number) => {
      const state = simRef.current;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      const targetW = Math.max(320, Math.round(rect.width * dpr));
      const targetH = Math.max(210, Math.round(rect.height * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      const scaleX = targetW / WORLD_W;
      const scaleY = targetH / WORLD_H;
      const scale = Math.min(scaleX, scaleY);
      const offX = (targetW - WORLD_W * scale) / 2;
      const offY = (targetH - WORLD_H * scale) / 2;

      if (
        !pitchCacheRef.current ||
        pitchCacheRef.current.w !== targetW ||
        pitchCacheRef.current.h !== targetH
      ) {
        pitchCacheRef.current = {
          canvas: renderStaticPitchToCache(targetW, targetH, scale, offX, offY),
          w: targetW,
          h: targetH,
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
      ctx.fillStyle = '#0F3F26';
      ctx.fillRect(0, 0, targetW, targetH);

      // Apply camera transform around viewport center
      const focusPxX = tx(cam.focusX);
      const focusPxY = ty(cam.focusY);
      ctx.translate(targetW / 2 + shakeX, targetH / 2 + shakeY);
      ctx.scale(cam.zoom, cam.zoom);
      ctx.translate(-focusPxX, -focusPxY);

      // Blit cached static pitch
      ctx.drawImage(pitchCacheRef.current.canvas, 0, 0);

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

      // Draw button tokens (with automatic kit clash contrast fallback!)
      const drawButton = (p: ButtonPlayer) => {
        if (p.sentOff) return;
        const team = p.side === 'home' ? state.homeTeam : state.awayTeam;
        const useAlt = p.side === 'away' && state.awayKitClash;
        const faceColor = useAlt ? team.c2 || '#1E293B' : team.c1 || '#FFFFFF';
        const rimColor = useAlt ? team.c1 || '#38BDF8' : team.c2 || '#2B2113';

        const px = tx(p.x);
        const py = ty(p.y);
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

        if (p.yellows > 0) {
          ctx.fillStyle = '#FACC15';
          ctx.strokeStyle = '#1C1917';
          ctx.lineWidth = Math.max(0.8, ts(0.08));
          ctx.fillRect(px + r * 0.46, py - r * 0.92, r * 0.46, r * 0.6);
          ctx.strokeRect(px + r * 0.46, py - r * 0.92, r * 0.46, r * 0.6);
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
                prev.yellows === found.yellows &&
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
                yellows: found.yellows,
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
    const cx = e.clientX - rect.left;
    const cy = e.clientY - rect.top;
    const scale = Math.min(rect.width / WORLD_W, rect.height / WORLD_H);
    const offX = (rect.width - WORLD_W * scale) / 2;
    const offY = (rect.height - WORLD_H * scale) / 2;

    // Invert dynamic camera transform accurately so clicking zoomed buttons works perfectly!
    const cam = camRef.current;
    const focusPxX = offX + (cam.focusX + PAD_X) * scale;
    const focusPxY = offY + (cam.focusY + PAD_Y) * scale;
    const unzoomedX = (cx - rect.width / 2) / cam.zoom + focusPxX;
    const unzoomedY = (cy - rect.height / 2) / cam.zoom + focusPxY;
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
        yellows: hit.yellows,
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
    <div className="relative overflow-hidden rounded-3xl border border-[var(--line)] bg-[#0F3F26] shadow-lg">
      <div className="relative w-full" style={{ aspectRatio: `${WORLD_W} / ${WORLD_H}` }}>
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
          <div className="pointer-events-none absolute left-3 top-3 flex items-center gap-2.5 rounded-xl bg-black/75 px-3 py-2 text-xs text-white backdrop-blur-xs">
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

        {st.phase === 'goal_celebration' && (
          <div className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 px-4">
            <div className="mx-auto max-w-md rounded-2xl bg-[var(--yellow)] px-6 py-4 text-center text-[var(--on-accent)] shadow-2xl ring-4 ring-white/70">
              <div className="font-display text-3xl font-extrabold tracking-tight">
                {lang === 'en' ? 'GOAL!' : lang === 'es' ? '¡GOL!' : 'GOLO!'}
              </div>
              <div className="mt-1 text-sm font-bold">{st.lastGoalText.replace(/^GOLO!\s*/i, '')}</div>
            </div>
          </div>
        )}

        {st.phase === 'halftime' && onStartKickoff && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/45 p-4 text-center backdrop-blur-[1px]">
            <div className="rounded-2xl bg-black/75 px-6 py-4 text-white">
              <div className="text-xs font-bold uppercase tracking-wider text-[var(--yellow)]">
                {lang === 'en' ? 'Half-time' : lang === 'es' ? 'Descanso' : 'Intervalo'}
              </div>
              <div className="mt-1 font-mono-num text-3xl font-extrabold">
                {st.homeTeam.short} {st.homeScore}–{st.awayScore} {st.awayTeam.short}
              </div>
            </div>
            <button
              type="button"
              onClick={onStartKickoff}
              className="rounded-2xl bg-[var(--yellow)] px-6 py-2.5 font-display text-sm font-extrabold text-[var(--on-accent)] shadow-xl hover:brightness-95 cursor-pointer"
            >
              {lang === 'en' ? 'Start 2nd half' : lang === 'es' ? 'Iniciar 2.ª parte' : 'Iniciar 2.ª parte'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
