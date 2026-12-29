import { useState } from 'react';
import { ArrowLeftRight, Check, Save } from 'lucide-react';
import { textOn } from '../data/engine';
import {
  applyFormationToLineup,
  ensureUniqueJerseyNumbers,
  FORMATION_OPTIONS,
  LEVEL_LABELS,
  MENTALITY_LABELS,
  MENTALITY_OPTIONS,
  PLAY_STYLE_LABELS,
  PLAY_STYLES,
} from '../simulation/tactics';
import type {
  DefensiveLine,
  FormationId,
  Lang,
  Mentality,
  PlayStyle,
  PressingLevel,
  Team,
  TeamTactics,
  TempoLevel,
  WidthLevel,
} from '../types/sports';
import { TeamBadge } from './Badges';

interface TacticsEditorPanelProps {
  team: Team;
  tactics: TeamTactics;
  lang: Lang;
  sideLabel: string;
  onChange: (next: TeamTactics) => void;
  onSaveToClub: (teamId: string, tactics: TeamTactics) => void;
}

export function TacticsEditorPanel({
  team,
  tactics,
  lang,
  sideLabel,
  onChange,
  onSaveToClub,
}: TacticsEditorPanelProps) {
  const [swapIdx, setSwapIdx] = useState<number | null>(null);
  const [savedFlag, setSavedFlag] = useState(false);

  const patch = (p: Partial<TeamTactics>) => {
    onChange({ ...tactics, ...p });
  };

  const handleFormationChange = (formation: FormationId) => {
    patch({
      formation,
      lineup: applyFormationToLineup(tactics.lineup, formation),
    });
  };

  const handlePlayerName = (idx: number, name: string) => {
    const nextLineup = tactics.lineup.map((s, i) =>
      i === idx ? { ...s, playerName: name } : s
    );
    patch({ lineup: nextLineup });
  };

  const handlePlayerNum = (idx: number, raw: string) => {
    const n = Math.max(1, Math.min(99, parseInt(raw, 10) || 1));
    const updated = tactics.lineup.map((s, i) =>
      i === idx ? { ...s, number: n } : s
    );
    patch({ lineup: ensureUniqueJerseyNumbers(updated) });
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

  const handleSave = () => {
    onSaveToClub(team.id, tactics);
    setSavedFlag(true);
    window.setTimeout(() => setSavedFlag(false), 2000);
  };

  const styleInfo = PLAY_STYLE_LABELS[lang][tactics.style];
  const squadSuggestions = Array.from(
    new Set([
      ...(team.squadDetails?.map((s) => s.name) ?? []),
      ...team.squad,
    ])
  ).filter(Boolean);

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
          onClick={handleSave}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-1.5 text-xs font-bold text-[var(--ink)] hover:border-[var(--orange)] cursor-pointer whitespace-nowrap"
        >
          {savedFlag ? (
            <>
              <Check className="h-3.5 w-3.5 text-[var(--ok)]" />
              <span>{lang === 'en' ? 'Saved' : lang === 'es' ? 'Guardado' : 'Guardado'}</span>
            </>
          ) : (
            <>
              <Save className="h-3.5 w-3.5 text-[var(--orange)]" />
              <span>
                {lang === 'en'
                  ? 'Save to club'
                  : lang === 'es'
                    ? 'Guardar en club'
                    : 'Guardar no clube'}
              </span>
            </>
          )}
        </button>
      </div>

      {/* Formation + Mini Pitch Preview */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_140px]">
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
              <span>{lang === 'en' ? 'Formation' : lang === 'es' ? 'Formación' : 'Formação'}</span>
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
              <span>{lang === 'en' ? 'Play style' : lang === 'es' ? 'Estilo de juego' : 'Estilo de jogo'}</span>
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

          {/* Mentality */}
          <div className="flex flex-col gap-1">
            <span className="text-xs font-semibold text-[var(--muted)]">
              {lang === 'en' ? 'Mentality' : lang === 'es' ? 'Mentalidad' : 'Mentalidade'}
            </span>
            <div className="flex flex-wrap gap-1">
              {MENTALITY_OPTIONS.map((m: Mentality) => {
                const active = tactics.mentality === m;
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => patch({ mentality: m })}
                    className={`rounded-lg border px-2 py-1 text-[11px] font-bold cursor-pointer whitespace-nowrap ${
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
        </div>

        {/* Crisp mini SVG tactical board preview (Tenika 7v7) */}
        <svg
          viewBox="0 0 100 120"
          className="mx-auto w-full max-w-[140px] rounded-xl border border-[var(--line)] bg-[#1A6D43]"
          aria-label={tactics.formation}
        >
          <rect x="4" y="4" width="92" height="112" fill="none" stroke="rgba(255,255,255,0.65)" strokeWidth="1.2" />
          <line x1="4" y1="60" x2="96" y2="60" stroke="rgba(255,255,255,0.5)" strokeWidth="1" />
          <circle cx="50" cy="60" r="10.5" fill="none" stroke="rgba(255,255,255,0.5)" strokeWidth="1" />
          <rect x="24" y="98" width="52" height="18" fill="none" stroke="rgba(255,255,255,0.5)" strokeWidth="1" />
          <rect x="24" y="4" width="52" height="18" fill="none" stroke="rgba(255,255,255,0.5)" strokeWidth="1" />
          {tactics.lineup.map((s) => {
            const sx = 10 + s.y * 80;
            const sy = 112 - s.x * 104;
            return (
              <g key={s.slotIndex}>
                <circle
                  cx={sx}
                  cy={sy}
                  r="6.8"
                  fill={team.c1}
                  stroke={team.c2 || '#2B2113'}
                  strokeWidth="1.6"
                />
                <text
                  x={sx}
                  y={sy + 2.4}
                  textAnchor="middle"
                  fontSize="6.1"
                  fontWeight="800"
                  fill={textOn(team.c1)}
                >
                  {s.number}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Tactical Sliders (Pressing, Tempo, Width, Defensive Line) */}
      <div className="grid grid-cols-2 gap-3 border-t border-dashed border-[var(--line)] pt-3">
        {(
          [
            ['pressing', lang === 'en' ? 'Pressing' : lang === 'es' ? 'Presión' : 'Pressão', ['low', 'medium', 'high'] as PressingLevel[]],
            ['tempo', lang === 'en' ? 'Tempo' : lang === 'es' ? 'Ritmo' : 'Ritmo', ['slow', 'normal', 'fast'] as TempoLevel[]],
            ['width', lang === 'en' ? 'Width' : lang === 'es' ? 'Amplitud' : 'Largura', ['narrow', 'normal', 'wide'] as WidthLevel[]],
            ['defensiveLine', lang === 'en' ? 'Def. line' : lang === 'es' ? 'Línea def.' : 'Linha def.', ['deep', 'normal', 'high'] as DefensiveLine[]],
          ] as const
        ).map(([key, label, values]) => (
          <div key={key} className="flex flex-col gap-1">
            <span className="text-[11px] font-semibold text-[var(--muted)]">{label}</span>
            <div className="flex gap-1">
              {values.map((val) => {
                const active = tactics[key] === val;
                const textMap = LEVEL_LABELS[lang][key] as Record<string, string>;
                return (
                  <button
                    key={val}
                    type="button"
                    onClick={() => patch({ [key]: val })}
                    className={`flex-1 rounded-lg border px-1.5 py-1 text-[11px] font-bold cursor-pointer whitespace-nowrap ${
                      active
                        ? 'border-[var(--orange)] bg-[var(--tint2)] text-[var(--orange-ink)]'
                        : 'border-[var(--line)] bg-[var(--bg)] text-[var(--muted)] hover:text-[var(--ink)]'
                    }`}
                  >
                    {textMap[val]}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Starting XI Lineup */}
      <div className="space-y-2 border-t border-dashed border-[var(--line)] pt-3">
        <div className="flex items-center justify-between gap-2">
          <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--muted)]">
            {lang === 'en'
              ? 'Starting VII — Tenika (7 buttons)'
              : lang === 'es'
                ? 'Titulares — Tenika (7 botones)'
                : 'Titulares — Tenika (7 botões)'}
          </h4>
          {swapIdx !== null && (
            <span className="text-[11px] font-semibold text-[var(--orange-ink)]">
              {lang === 'en'
                ? 'Pick another player to swap'
                : lang === 'es'
                  ? 'Elige otro jugador para cambiar'
                  : 'Escolhe outro jogador para trocar'}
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
            return (
              <div
                key={slot.slotIndex}
                className={`flex items-center gap-2 rounded-xl border px-2 py-1.5 ${
                  isSwapping
                    ? 'border-[var(--orange)] bg-[var(--tint2)]'
                    : 'border-[var(--line)] bg-[var(--bg)]'
                }`}
              >
                <span className="w-8 shrink-0 text-center font-mono-num text-[10px] font-bold text-[var(--muted)]">
                  {slot.posCode}
                </span>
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
                  onClick={() => handleSwap(idx)}
                  title={lang === 'en' ? 'Swap position' : 'Trocar posição'}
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
    </section>
  );
}
