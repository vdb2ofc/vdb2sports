import { useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Check,
  Crosshair,
  Move,
  RotateCcw,
  Save,
  Sliders,
  UserCog,
} from 'lucide-react';
import { textOn } from '../data/engine';
import {
  applyFormationToLineup,
  buildDefaultPhasePositions,
  defaultPlayerInstruction,
  ensureUniqueJerseyNumbers,
  EXTRA_TACTIC_LABELS,
  FORMATION_OPTIONS,
  getPhasePoints,
  MENTALITY_LABELS,
  MENTALITY_OPTIONS,
  PLAY_STYLE_LABELS,
  PLAY_STYLES,
  TACTICAL_PHASE_LABELS,
} from '../simulation/tactics';
import type {
  AttackFocus,
  AttackTransition,
  BuildupPlay,
  CreativeFreedom,
  DefensiveLine,
  DefenseTransition,
  FormationId,
  Lang,
  MarkingSystem,
  Mentality,
  PassingStyle,
  PlayerDuty,
  PlayerInstruction,
  PlayerRiskLevel,
  PlayStyle,
  PressingLevel,
  TacticalPhaseKey,
  Team,
  TeamTactics,
  TempoLevel,
  WidthLevel,
} from '../types/sports';
import { TeamBadge } from './Badges';

type EditorTab = 'board' | 'team' | 'players';

const PHASE_LIST: TacticalPhaseKey[] = [
  'base',
  'attack',
  'defense',
  'kickoff',
  'corner_att',
  'corner_def',
];

function numToLineLevel(v: number): DefensiveLine {
  return v < 36 ? 'deep' : v > 64 ? 'high' : 'normal';
}
function numToWidthLevel(v: number): WidthLevel {
  return v < 36 ? 'narrow' : v > 64 ? 'wide' : 'normal';
}
function numToTempoLevel(v: number): TempoLevel {
  return v < 36 ? 'slow' : v > 64 ? 'fast' : 'normal';
}
function numToPressLevel(v: number): PressingLevel {
  return v < 36 ? 'low' : v > 64 ? 'high' : 'medium';
}

function levelToNum(level: string): number {
  if (level === 'low' || level === 'deep' || level === 'narrow' || level === 'slow') return 25;
  if (level === 'high' || level === 'wide' || level === 'fast') return 78;
  return 50;
}

interface TacticsEditorPanelProps {
  team: Team;
  tactics: TeamTactics;
  lang: Lang;
  sideLabel: string;
  onChange: (next: TeamTactics) => void;
  onSaveToClub: (teamId: string, tactics: TeamTactics) => void | Promise<void>;
  expanded?: boolean;
}

export function TacticsEditorPanel({
  team,
  tactics,
  lang,
  sideLabel,
  onChange,
  onSaveToClub,
  expanded = false,
}: TacticsEditorPanelProps) {
  const [tab, setTab] = useState<EditorTab>('board');
  const [phase, setPhase] = useState<TacticalPhaseKey>('base');
  const [selectedSlot, setSelectedSlot] = useState<number>(6);
  const [draggingIdx, setDraggingIdx] = useState<number | null>(null);
  const [swapIdx, setSwapIdx] = useState<number | null>(null);
  const [savedFlag, setSavedFlag] = useState(false);
  const [saving, setSaving] = useState(false);
  const boardRef = useRef<SVGSVGElement | null>(null);

  const patch = (p: Partial<TeamTactics>) => {
    onChange({ ...tactics, ...p });
  };

  const lineHeightVal = tactics.lineHeightValue ?? levelToNum(tactics.defensiveLine);
  const teamWidthVal = tactics.teamWidthValue ?? levelToNum(tactics.width);
  const tempoVal = tactics.tempoValue ?? levelToNum(tactics.tempo);
  const pressingVal = tactics.pressingValue ?? levelToNum(tactics.pressing);
  const aggressivenessVal = tactics.aggressiveness ?? 50;
  const shotFreqVal = tactics.shotFrequency ?? 55;

  const currentPoints = getPhasePoints(tactics, phase);
  const basePoints = tactics.lineup.map((s) => ({ x: s.x, y: s.y }));

  const handleFormationChange = (formation: FormationId) => {
    const newLineup = applyFormationToLineup(tactics.lineup, formation);
    patch({
      formation,
      lineup: newLineup,
      phasePositions: buildDefaultPhasePositions(newLineup),
    });
  };

  const handleResetPhase = () => {
    if (phase === 'base') {
      const nextLineup = applyFormationToLineup(tactics.lineup, tactics.formation);
      patch({ lineup: nextLineup });
      return;
    }
    const defaults = buildDefaultPhasePositions(tactics.lineup);
    patch({
      phasePositions: {
        ...(tactics.phasePositions ?? {}),
        [phase]: defaults[phase],
      },
    });
  };

  const updatePointAt = (idx: number, nx: number, ny: number) => {
    const cx = Math.max(0.04, Math.min(0.96, Number(nx.toFixed(3))));
    const cy = Math.max(0.06, Math.min(0.94, Number(ny.toFixed(3))));
    if (phase === 'base') {
      const nextLineup = tactics.lineup.map((s, i) => (i === idx ? { ...s, x: cx, y: cy } : s));
      patch({ lineup: nextLineup });
      return;
    }
    const list = currentPoints.map((pt, i) => (i === idx ? { x: cx, y: cy } : pt));
    patch({
      phasePositions: {
        ...(tactics.phasePositions ?? {}),
        [phase]: list,
      },
    });
  };

  const pointerToPitch = (e: React.PointerEvent<SVGSVGElement>): { x: number; y: number } | null => {
    const svg = boardRef.current;
    if (!svg) return null;
    const rect = svg.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    // ViewBox: 0 0 160 104, pitch rect inside: x=[8..152], y=[6..98]
    const vx = ((e.clientX - rect.left) / rect.width) * 160;
    const vy = ((e.clientY - rect.top) / rect.height) * 104;
    return {
      x: (vx - 8) / 144,
      y: (vy - 6) / 92,
    };
  };

  const handleBoardPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (draggingIdx === null) return;
    const pos = pointerToPitch(e);
    if (!pos) return;
    updatePointAt(draggingIdx, pos.x, pos.y);
  };

  const handleBoardPointerUp = () => {
    setDraggingIdx(null);
  };

  const handlePlayerName = (idx: number, name: string) => {
    const nextLineup = tactics.lineup.map((s, i) => (i === idx ? { ...s, playerName: name } : s));
    patch({ lineup: nextLineup });
  };

  const handlePlayerNum = (idx: number, raw: string) => {
    const n = Math.max(1, Math.min(99, parseInt(raw, 10) || 1));
    const updated = tactics.lineup.map((s, i) => (i === idx ? { ...s, number: n } : s));
    patch({ lineup: ensureUniqueJerseyNumbers(updated) });
  };

  const handlePlayerRole = (idx: number, role: 'GR' | 'DEF' | 'MED' | 'AV') => {
    const nextLineup = tactics.lineup.map((s, i) =>
      i === idx ? { ...s, role, instructions: s.instructions ?? defaultPlayerInstruction(role) } : s
    );
    patch({ lineup: nextLineup });
  };

  const handleSwap = (idx: number) => {
    if (swapIdx === null) {
      setSwapIdx(idx);
      return;
    }
    if (swapIdx === idx) {
      setSwapIdx(null);
      return;
    }
    const next = tactics.lineup.map((s) => ({ ...s }));
    const aName = next[swapIdx].playerName;
    const aNum = next[swapIdx].number;
    next[swapIdx].playerName = next[idx].playerName;
    next[swapIdx].number = next[idx].number;
    next[idx].playerName = aName;
    next[idx].number = aNum;
    setSwapIdx(null);
    patch({ lineup: next });
  };

  const updateInstruction = (idx: number, instPatch: Partial<PlayerInstruction>) => {
    const nextLineup = tactics.lineup.map((s, i) => {
      if (i !== idx) return s;
      const base = s.instructions ?? defaultPlayerInstruction(s.role);
      return { ...s, instructions: { ...base, ...instPatch } };
    });
    patch({ lineup: nextLineup });
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSaveToClub(team.id, tactics);
      setSavedFlag(true);
      window.setTimeout(() => setSavedFlag(false), 2200);
    } finally {
      setSaving(false);
    }
  };

  const styleInfo = PLAY_STYLE_LABELS[lang][tactics.style];
  const squadSuggestions = Array.from(
    new Set([...(team.squadDetails?.map((s) => s.name) ?? []), ...team.squad])
  ).filter(Boolean);

  const activeSlot = tactics.lineup[selectedSlot] ?? tactics.lineup[0];
  const activeInst = activeSlot
    ? activeSlot.instructions ?? defaultPlayerInstruction(activeSlot.role)
    : defaultPlayerInstruction('MED');

  return (
    <section
      className="flex flex-col gap-4 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4 sm:p-5"
      style={{ borderTopWidth: '4px', borderTopColor: team.c1 || '#FFC72C' }}
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <TeamBadge team={team} size="md" />
          <div className="min-w-0">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">
              {sideLabel}
            </div>
            <h3 className="truncate font-display text-lg font-extrabold text-[var(--ink)]">
              {team.name}
            </h3>
          </div>
        </div>

        <button
          type="button"
          disabled={saving}
          onClick={handleSave}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--yellow)] px-3.5 py-2 text-xs font-extrabold text-[var(--on-accent)] hover:brightness-95 disabled:opacity-60 cursor-pointer whitespace-nowrap"
        >
          {savedFlag ? (
            <>
              <Check className="h-3.5 w-3.5" />
              <span>{lang === 'en' ? 'Saved!' : 'Tática guardada!'}</span>
            </>
          ) : (
            <>
              <Save className="h-3.5 w-3.5" />
              <span>{saving ? 'A guardar...' : 'Guardar tática'}</span>
            </>
          )}
        </button>
      </div>

      {/* Mode Tabs */}
      <div className="flex gap-1 border-b border-[var(--line)] overflow-x-auto thin-scroll">
        {(
          [
            ['board', 'Posicionamentos', Move],
            ['team', 'Instruções da Equipa', Sliders],
            ['players', 'Por Jogador', UserCog],
          ] as const
        ).map(([key, label, Icon]) => {
          const active = tab === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`-mb-px inline-flex shrink-0 items-center gap-1.5 border-b-[2.5px] px-3 py-2 text-xs font-bold whitespace-nowrap cursor-pointer ${
                active
                  ? 'border-[var(--orange)] text-[var(--ink)]'
                  : 'border-transparent text-[var(--muted)] hover:text-[var(--ink)]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {/* === TAB 1: DRAG & DROP BOARD + PHASES + STARTING VII === */}
      {tab === 'board' && (
        <div className="space-y-4">
          {/* Quick Formation + Play Style + Mentality */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
              <span>{lang === 'en' ? 'Formation' : 'Formação base'}</span>
              <select
                value={tactics.formation}
                onChange={(e) => handleFormationChange(e.target.value as FormationId)}
                className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 font-mono-num text-sm font-bold text-[var(--ink)]"
              >
                {FORMATION_OPTIONS.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
              <span>{lang === 'en' ? 'Play style' : 'Estilo de jogo'}</span>
              <select
                value={tactics.style}
                onChange={(e) => patch({ style: e.target.value as PlayStyle })}
                className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-sm font-bold text-[var(--ink)]"
              >
                {PLAY_STYLES.map((st) => (
                  <option key={st} value={st}>
                    {PLAY_STYLE_LABELS[lang][st].label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <p className="rounded-xl bg-[var(--tint)] px-3 py-2 text-xs text-[var(--ink)]">
            {styleInfo.desc}
          </p>

          <div className="flex flex-col gap-1">
            <span className="text-xs font-semibold text-[var(--muted)]">
              {lang === 'en' ? 'Mentality' : 'Mentalidade'}
            </span>
            <div className="flex flex-wrap gap-1">
              {MENTALITY_OPTIONS.map((m: Mentality) => {
                const active = tactics.mentality === m;
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => patch({ mentality: m })}
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold cursor-pointer whitespace-nowrap ${
                      active
                        ? 'border-[var(--yellow)] bg-[var(--yellow)] text-[var(--on-accent)]'
                        : 'border-[var(--line)] bg-[var(--bg)] text-[var(--muted)] hover:text-[var(--ink)]'
                    }`}
                  >
                    {MENTALITY_LABELS[lang][m]}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Phase selector for standardized positioning */}
          <div className="space-y-2 rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--muted)]">
                Momento tático (arrasta os botões no campo)
              </span>
              <button
                type="button"
                onClick={handleResetPhase}
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2 py-1 text-[11px] font-bold text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Repor fase</span>
              </button>
            </div>

            <div className="flex flex-wrap gap-1">
              {PHASE_LIST.map((pk) => {
                const active = phase === pk;
                return (
                  <button
                    key={pk}
                    type="button"
                    onClick={() => setPhase(pk)}
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold cursor-pointer whitespace-nowrap ${
                      active
                        ? 'border-[var(--orange)] bg-[var(--tint2)] text-[var(--orange-ink)]'
                        : 'border-[var(--line)] bg-[var(--surface)] text-[var(--muted)] hover:text-[var(--ink)]'
                    }`}
                  >
                    {TACTICAL_PHASE_LABELS[lang][pk]}
                  </button>
                );
              })}
            </div>

            {/* Interactive horizontal Tenika 7v7 Tactical Pitch */}
            <svg
              ref={boardRef}
              viewBox="0 0 160 104"
              onPointerMove={handleBoardPointerMove}
              onPointerUp={handleBoardPointerUp}
              onPointerLeave={handleBoardPointerUp}
              className={`mx-auto w-full ${expanded ? 'max-w-[680px]' : 'max-w-[520px]'} touch-none select-none rounded-xl border border-white/15 bg-[#1B7344] shadow-inner`}
              aria-label="Campo tático interativo"
            >
              {/* Subtle grass stripes */}
              {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
                <rect
                  key={i}
                  x={8 + i * 18}
                  y={6}
                  width={18}
                  height={92}
                  fill={i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.035)'}
                />
              ))}
              {/* Pitch markings */}
              <rect x="8" y="6" width="144" height="92" fill="none" stroke="rgba(255,255,255,0.72)" strokeWidth="1.1" />
              <line x1="80" y1="6" x2="80" y2="98" stroke="rgba(255,255,255,0.58)" strokeWidth="0.9" />
              <circle cx="80" cy="52" r="11" fill="none" stroke="rgba(255,255,255,0.58)" strokeWidth="0.9" />
              <circle cx="80" cy="52" r="1.2" fill="rgba(255,255,255,0.7)" />
              {/* Left (own) box */}
              <rect x="8" y="26" width="23" height="52" fill="none" stroke="rgba(255,255,255,0.58)" strokeWidth="0.9" />
              <rect x="8" y="38" width="8.5" height="28" fill="none" stroke="rgba(255,255,255,0.5)" strokeWidth="0.8" />
              {/* Right (opp) box */}
              <rect x="129" y="26" width="23" height="52" fill="none" stroke="rgba(255,255,255,0.58)" strokeWidth="0.9" />
              <rect x="143.5" y="38" width="8.5" height="28" fill="none" stroke="rgba(255,255,255,0.5)" strokeWidth="0.8" />
              {/* Attack direction arrow */}
              <text x="80" y="13" textAnchor="middle" fontSize="4.2" fontWeight="700" fill="rgba(255,255,255,0.55)">
                ATAQUE →
              </text>

              {/* Ghost movement links from base position when editing attack/defense/set-piece */}
              {phase !== 'base' &&
                currentPoints.map((pt, i) => {
                  const bp = basePoints[i];
                  if (!bp) return null;
                  const bx = 8 + bp.x * 144;
                  const by = 6 + bp.y * 92;
                  const cx = 8 + pt.x * 144;
                  const cy = 6 + pt.y * 92;
                  if (Math.hypot(cx - bx, cy - by) < 2) return null;
                  return (
                    <g key={`link-${i}`}>
                      <line
                        x1={bx}
                        y1={by}
                        x2={cx}
                        y2={cy}
                        stroke="rgba(255,226,122,0.55)"
                        strokeWidth="0.7"
                        strokeDasharray="2 1.5"
                      />
                      <circle cx={bx} cy={by} r="2" fill="rgba(255,255,255,0.32)" />
                    </g>
                  );
                })}

              {/* Draggable Player Tokens */}
              {tactics.lineup.map((s, idx) => {
                const pt = currentPoints[idx] ?? { x: s.x, y: s.y };
                const sx = 8 + pt.x * 144;
                const sy = 6 + pt.y * 92;
                const isSelected = selectedSlot === idx;
                const isDragging = draggingIdx === idx;
                const shortName = s.playerName.trim().split(' ').pop() || s.playerName;
                return (
                  <g
                    key={s.slotIndex}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      (e.currentTarget.ownerSVGElement as SVGSVGElement | null)?.setPointerCapture?.(e.pointerId);
                      setDraggingIdx(idx);
                      setSelectedSlot(idx);
                    }}
                    className="cursor-grab active:cursor-grabbing"
                  >
                    {isSelected && (
                      <circle cx={sx} cy={sy} r="8.8" fill="none" stroke="#FFC72C" strokeWidth="1.2" strokeDasharray="2 1.2" />
                    )}
                    <circle
                      cx={sx}
                      cy={sy}
                      r={isDragging ? 7.2 : 6.4}
                      fill={team.c1 || '#FFFFFF'}
                      stroke={team.c2 || '#0F172A'}
                      strokeWidth="1.5"
                    />
                    <text
                      x={sx}
                      y={sy + 2.1}
                      textAnchor="middle"
                      fontSize="5.4"
                      fontWeight="900"
                      fill={textOn(team.c1 || '#FFFFFF')}
                    >
                      {s.number}
                    </text>
                    <text
                      x={sx}
                      y={sy + 11.2}
                      textAnchor="middle"
                      fontSize="3.8"
                      fontWeight="700"
                      fill="rgba(255,255,255,0.94)"
                    >
                      {shortName.slice(0, 11)}
                    </text>
                  </g>
                );
              })}
            </svg>
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--muted)]">
              <span>
                Selecionado:{' '}
                <strong className="text-[var(--ink)]">
                  #{activeSlot?.number} {activeSlot?.playerName}
                </strong>{' '}
                ({Math.round((currentPoints[selectedSlot]?.x ?? 0.5) * 100)}%,{' '}
                {Math.round((currentPoints[selectedSlot]?.y ?? 0.5) * 100)}%)
              </span>
              <span className="inline-flex items-center gap-1">
                <Crosshair className="h-3 w-3 text-[var(--orange)]" />
                <span>Arrasta qualquer botão para ajustar o posicionamento</span>
              </span>
            </div>
          </div>

          {/* Starting VII Editor */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--muted)]">
                Titulares — Tenika (7 botões)
              </h4>
              {swapIdx !== null && (
                <span className="text-[11px] font-semibold text-[var(--orange-ink)]">
                  Escolhe outro jogador para trocar
                </span>
              )}
            </div>

            <datalist id={`sq-${team.id}`}>
              {squadSuggestions.map((n) => (
                <option key={n} value={n} />
              ))}
            </datalist>

            <div className="grid grid-cols-1 gap-1.5 max-h-72 overflow-y-auto pr-1 thin-scroll">
              {tactics.lineup.map((slot, idx) => {
                const isSwapping = swapIdx === idx;
                const isSel = selectedSlot === idx;
                return (
                  <div
                    key={slot.slotIndex}
                    onClick={() => setSelectedSlot(idx)}
                    className={`flex items-center gap-2 rounded-xl border px-2 py-1.5 ${
                      isSwapping || isSel
                        ? 'border-[var(--orange)] bg-[var(--tint2)]'
                        : 'border-[var(--line)] bg-[var(--bg)]'
                    }`}
                  >
                    <select
                      value={slot.role}
                      onChange={(e) =>
                        handlePlayerRole(idx, e.target.value as 'GR' | 'DEF' | 'MED' | 'AV')
                      }
                      className="w-14 shrink-0 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-1 py-1 text-center font-mono-num text-[10px] font-bold text-[var(--ink)]"
                    >
                      <option value="GR">GR</option>
                      <option value="DEF">DEF</option>
                      <option value="MED">MED</option>
                      <option value="AV">AV</option>
                    </select>
                    <input
                      type="number"
                      min={1}
                      max={99}
                      value={slot.number}
                      onChange={(e) => handlePlayerNum(idx, e.target.value)}
                      className="w-11 shrink-0 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-1 py-1 text-center font-mono-num text-xs font-bold text-[var(--ink)]"
                    />
                    <input
                      type="text"
                      list={`sq-${team.id}`}
                      value={slot.playerName}
                      onChange={(e) => handlePlayerName(idx, e.target.value)}
                      className="min-w-0 flex-1 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1 text-xs font-semibold text-[var(--ink)]"
                    />
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleSwap(idx);
                      }}
                      title="Trocar posição"
                      className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border cursor-pointer ${
                        isSwapping
                          ? 'border-[var(--orange)] bg-[var(--yellow)] text-[var(--on-accent)]'
                          : 'border-[var(--line)] bg-[var(--surface)] text-[var(--muted)] hover:text-[var(--ink)]'
                      }`}
                    >
                      <ArrowLeftRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* === TAB 2: COMPLETE TEAM INSTRUCTIONS & SPECIALISTS === */}
      {tab === 'team' && (
        <div className="space-y-4">
          {/* Fine-grained numerical sliders */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {(
              [
                [
                  'Altura da linha defensiva',
                  lineHeightVal,
                  (v: number) => patch({ lineHeightValue: v, defensiveLine: numToLineLevel(v) }),
                  'Recuada',
                  'Subida',
                ],
                [
                  'Largura da equipa',
                  teamWidthVal,
                  (v: number) => patch({ teamWidthValue: v, width: numToWidthLevel(v) }),
                  'Compacta',
                  'Bem aberta',
                ],
                [
                  'Ritmo de jogo',
                  tempoVal,
                  (v: number) => patch({ tempoValue: v, tempo: numToTempoLevel(v) }),
                  'Pausado',
                  'Acelerado',
                ],
                [
                  'Intensidade da pressão',
                  pressingVal,
                  (v: number) => patch({ pressingValue: v, pressing: numToPressLevel(v) }),
                  'Baixa',
                  'Máxima',
                ],
                [
                  'Agressividade (risco de faltas Tenika)',
                  aggressivenessVal,
                  (v: number) => patch({ aggressiveness: v }),
                  'Cuidadosa',
                  'Agressiva',
                ],
                [
                  'Frequência de remates',
                  shotFreqVal,
                  (v: number) => patch({ shotFrequency: v }),
                  'Trabalhar jogada',
                  'Rematar sempre',
                ],
              ] as const
            ).map(([label, value, onUpdate, lowLbl, highLbl]) => (
              <div key={label} className="rounded-xl border border-[var(--line)] bg-[var(--bg)] p-3">
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="font-bold text-[var(--ink)]">{label}</span>
                  <span className="font-mono-num font-extrabold text-[var(--orange-ink)]">{value}</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={value}
                  onChange={(e) => onUpdate(Number(e.target.value))}
                  className="w-full accent-[var(--orange)] cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-[var(--muted)]">
                  <span>{lowLbl}</span>
                  <span>{highLbl}</span>
                </div>
              </div>
            ))}
          </div>

          {/* Tactical Choice Dropdowns */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
              <span>Estilo de passe</span>
              <select
                value={tactics.passingStyle ?? 'mixed'}
                onChange={(e) => patch({ passingStyle: e.target.value as PassingStyle })}
                className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-xs font-bold text-[var(--ink)]"
              >
                {Object.entries(EXTRA_TACTIC_LABELS.passingStyle).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
              <span>Saída de bola</span>
              <select
                value={tactics.buildupPlay ?? 'mixed'}
                onChange={(e) => patch({ buildupPlay: e.target.value as BuildupPlay })}
                className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-xs font-bold text-[var(--ink)]"
              >
                {Object.entries(EXTRA_TACTIC_LABELS.buildupPlay).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
              <span>Foco de ataque</span>
              <select
                value={tactics.attackFocus ?? 'mixed'}
                onChange={(e) => patch({ attackFocus: e.target.value as AttackFocus })}
                className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-xs font-bold text-[var(--ink)]"
              >
                {Object.entries(EXTRA_TACTIC_LABELS.attackFocus).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
              <span>Liberdade criativa</span>
              <select
                value={tactics.creativeFreedom ?? 'balanced'}
                onChange={(e) => patch({ creativeFreedom: e.target.value as CreativeFreedom })}
                className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-xs font-bold text-[var(--ink)]"
              >
                {Object.entries(EXTRA_TACTIC_LABELS.creativeFreedom).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
              <span>Transição ofensiva</span>
              <select
                value={tactics.attackTransition ?? 'possession'}
                onChange={(e) => patch({ attackTransition: e.target.value as AttackTransition })}
                className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-xs font-bold text-[var(--ink)]"
              >
                {Object.entries(EXTRA_TACTIC_LABELS.attackTransition).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
              <span>Transição defensiva</span>
              <select
                value={tactics.defenseTransition ?? 'regroup'}
                onChange={(e) => patch({ defenseTransition: e.target.value as DefenseTransition })}
                className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-xs font-bold text-[var(--ink)]"
              >
                {Object.entries(EXTRA_TACTIC_LABELS.defenseTransition).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
              <span>Sistema de marcação</span>
              <select
                value={tactics.markingSystem ?? 'mixed'}
                onChange={(e) => patch({ markingSystem: e.target.value as MarkingSystem })}
                className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-xs font-bold text-[var(--ink)]"
              >
                {Object.entries(EXTRA_TACTIC_LABELS.markingSystem).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* Set-piece Specialists */}
          <div className="space-y-2 rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-3.5">
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-[var(--muted)]">
              Capitão e Especialistas em Bolas Paradas
            </h4>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              {(
                [
                  ['captainSlot', 'Capitão', tactics.captainSlot ?? 1],
                  ['cornerTakerSlot', 'Cantos', tactics.cornerTakerSlot ?? 3],
                  ['freeKickTakerSlot', 'Livres', tactics.freeKickTakerSlot ?? 6],
                  ['penaltyTakerSlot', 'Penáltis', tactics.penaltyTakerSlot ?? 6],
                ] as const
              ).map(([field, label, val]) => (
                <label key={field} className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                  <span>{label}</span>
                  <select
                    value={val}
                    onChange={(e) => patch({ [field]: Number(e.target.value) })}
                    className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-bold text-[var(--ink)]"
                  >
                    {tactics.lineup.map((s) => (
                      <option key={s.slotIndex} value={s.slotIndex}>
                        #{s.number} {s.playerName}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
          </div>

          {/* Coach Notes */}
          <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
            <span>Notas & Plano de Jogo do Treinador</span>
            <textarea
              rows={3}
              maxLength={800}
              placeholder="Ex.: Pressionar o central direito nos primeiros 15 minutos, sair sempre pelo flanco esquerdo..."
              value={tactics.notes ?? ''}
              onChange={(e) => patch({ notes: e.target.value })}
              className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--ink)]"
            />
          </label>
        </div>
      )}

      {/* === TAB 3: PER-PLAYER INDIVIDUAL INSTRUCTIONS === */}
      {tab === 'players' && activeSlot && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {tactics.lineup.map((s, idx) => {
              const sel = idx === selectedSlot;
              return (
                <button
                  key={s.slotIndex}
                  type="button"
                  onClick={() => setSelectedSlot(idx)}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold cursor-pointer ${
                    sel
                      ? 'border-[var(--orange)] bg-[var(--tint2)] text-[var(--orange-ink)]'
                      : 'border-[var(--line)] bg-[var(--bg)] text-[var(--muted)] hover:text-[var(--ink)]'
                  }`}
                >
                  <span className="font-mono-num">#{s.number}</span>
                  <span>{s.playerName.trim().split(' ').pop() || s.playerName}</span>
                  <span className="opacity-70 text-[10px]">{s.role}</span>
                </button>
              );
            })}
          </div>

          <div className="space-y-4 rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line)] pb-3">
              <div>
                <h4 className="font-display text-base font-extrabold text-[var(--ink)]">
                  #{activeSlot.number} {activeSlot.playerName}
                </h4>
                <p className="text-xs text-[var(--muted)]">
                  Instruções individuais aplicadas na simulação Tenika 7×7
                </p>
              </div>
              <span className="rounded-lg bg-[var(--surface)] px-2.5 py-1 font-mono-num text-xs font-bold text-[var(--orange-ink)] border border-[var(--line)]">
                {activeSlot.role}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1">
                <span className="text-xs font-semibold text-[var(--muted)]">Tarefa principal</span>
                <div className="flex gap-1">
                  {(
                    [
                      ['defend', 'Defender'],
                      ['support', 'Apoiar'],
                      ['attack', 'Atacar'],
                    ] as [PlayerDuty, string][]
                  ).map(([val, lbl]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => updateInstruction(selectedSlot, { duty: val })}
                      className={`flex-1 rounded-lg border px-2 py-1.5 text-xs font-bold cursor-pointer ${
                        activeInst.duty === val
                          ? 'border-[var(--yellow)] bg-[var(--yellow)] text-[var(--on-accent)]'
                          : 'border-[var(--line)] bg-[var(--surface)] text-[var(--muted)]'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <span className="text-xs font-semibold text-[var(--muted)]">Risco no passe</span>
                <div className="flex gap-1">
                  {(
                    [
                      ['safe', 'Seguro'],
                      ['normal', 'Normal'],
                      ['risky', 'Arriscado'],
                    ] as [PlayerRiskLevel, string][]
                  ).map(([val, lbl]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => updateInstruction(selectedSlot, { passingRisk: val })}
                      className={`flex-1 rounded-lg border px-2 py-1.5 text-xs font-bold cursor-pointer ${
                        activeInst.passingRisk === val
                          ? 'border-[var(--orange)] bg-[var(--tint2)] text-[var(--orange-ink)]'
                          : 'border-[var(--line)] bg-[var(--surface)] text-[var(--muted)]'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {(
                [
                  ['dribbleTendency', 'Tendência de drible', activeInst.dribbleTendency],
                  ['shootingFrequency', 'Vontade de rematar', activeInst.shootingFrequency],
                  ['pressingIntensity', 'Pressão individual', activeInst.pressingIntensity],
                ] as const
              ).map(([field, label, val]) => (
                <div key={field} className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-3">
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="font-bold text-[var(--ink)]">{label}</span>
                    <span className="font-mono-num font-bold text-[var(--orange-ink)]">{val}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={val}
                    onChange={(e) =>
                      updateInstruction(selectedSlot, { [field]: Number(e.target.value) })
                    }
                    className="w-full accent-[var(--orange)] cursor-pointer"
                  />
                </div>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {(
                [
                  ['roaming', 'Mobilidade livre'],
                  ['tightMarking', 'Marcação cerrada'],
                  ['forwardRuns', 'Subidas ao ataque'],
                  ['stayBack', 'Manter posição'],
                ] as const
              ).map(([field, label]) => {
                const checked = Boolean(activeInst[field]);
                return (
                  <label
                    key={field}
                    className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold cursor-pointer ${
                      checked
                        ? 'border-[var(--orange)] bg-[var(--tint2)] text-[var(--orange-ink)]'
                        : 'border-[var(--line)] bg-[var(--surface)] text-[var(--muted)]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) =>
                        updateInstruction(selectedSlot, { [field]: e.target.checked })
                      }
                      className="accent-[var(--orange)]"
                    />
                    <span>{label}</span>
                  </label>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
