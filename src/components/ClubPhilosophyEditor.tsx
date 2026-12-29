import { Compass } from 'lucide-react';
import {
  getEffectiveClubPhilosophy,
  LICENSE_LEVELS,
  PHILOSOPHY_LABELS,
  PHILOSOPHY_STYLES,
} from '../simulation/clubPhilosophy';
import { FORMATION_OPTIONS, MENTALITY_LABELS, MENTALITY_OPTIONS } from '../simulation/tactics';
import type {
  ClubPhilosophy,
  CoachLicenseLevel,
  FormationId,
  Lang,
  Mentality,
  PhilosophyStyle,
  Team,
} from '../types/sports';

interface ClubPhilosophyEditorProps {
  team: Team;
  lang: Lang;
  value?: ClubPhilosophy;
  onChange: (next: ClubPhilosophy) => void;
}

export function ClubPhilosophyEditor({ team, lang, value, onChange }: ClubPhilosophyEditorProps) {
  const phil = value ?? getEffectiveClubPhilosophy(team);
  const patch = (p: Partial<ClubPhilosophy>) => {
    onChange({ ...phil, ...p });
  };
  const weights = phil.weights ?? { compatibility: 35, history: 35, currentCoachResults: 30 };

  return (
    <div className="space-y-3 rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-4">
      <div className="flex items-center gap-2">
        <Compass className="h-4 w-4 text-[var(--orange)]" />
        <h4 className="text-xs font-extrabold uppercase tracking-wider text-[var(--ink)]">
          Filosofia de Jogo & Critérios de Contratação
        </h4>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
          <span>Estilo / Identidade</span>
          <select
            value={phil.style}
            onChange={(e) => patch({ style: e.target.value as PhilosophyStyle })}
            className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-2.5 py-2 text-xs font-bold text-[var(--ink)]"
          >
            {PHILOSOPHY_STYLES.map((st) => (
              <option key={st} value={st}>
                {PHILOSOPHY_LABELS[lang][st].label}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
          <span>Formação preferida</span>
          <select
            value={phil.preferredFormation}
            onChange={(e) => patch({ preferredFormation: e.target.value as FormationId })}
            className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-2.5 py-2 font-mono-num text-xs font-bold text-[var(--ink)]"
          >
            {FORMATION_OPTIONS.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
          <span>Mentalidade preferida</span>
          <select
            value={phil.preferredMentality}
            onChange={(e) => patch({ preferredMentality: e.target.value as Mentality })}
            className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-2.5 py-2 text-xs font-bold text-[var(--ink)]"
          >
            {MENTALITY_OPTIONS.map((m) => (
              <option key={m} value={m}>
                {MENTALITY_LABELS[lang][m]}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
          <span>Licença mínima</span>
          <select
            value={phil.minLicense}
            onChange={(e) => patch({ minLicense: e.target.value as CoachLicenseLevel })}
            className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-2.5 py-2 text-xs font-bold text-[var(--ink)]"
          >
            {LICENSE_LEVELS.map((lv) => (
              <option key={lv} value={lv}>
                {lv}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {(
          [
            ['prestige', 'Prestígio / Exigência', phil.prestige],
            ['patience', 'Paciência com treinador atual', phil.patience],
            ['youthFocus', 'Aposta em jovens', phil.youthFocus],
          ] as const
        ).map(([field, label, val]) => (
          <div key={field} className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-2.5">
            <div className="mb-1 flex justify-between text-[11px]">
              <span className="font-bold text-[var(--ink)]">{label}</span>
              <span className="font-mono-num font-bold text-[var(--orange-ink)]">{val}</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={val}
              onChange={(e) => patch({ [field]: Number(e.target.value) })}
              className="w-full accent-[var(--orange)] cursor-pointer"
            />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
          <span>Nome do treinador atual</span>
          <input
            type="text"
            maxLength={80}
            placeholder={team.coach || 'Ex.: Treinador Interino'}
            value={phil.currentCoachName ?? ''}
            onChange={(e) => patch({ currentCoachName: e.target.value })}
            className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-xs text-[var(--ink)]"
          />
        </label>
        <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-2.5">
          <div className="mb-1 flex items-center justify-between text-[11px]">
            <span className="font-bold text-[var(--ink)]">Estabilidade manual (opcional)</span>
            <span className="font-mono-num font-bold text-[var(--orange-ink)]">
              {typeof phil.coachSecurityOverride === 'number'
                ? `${phil.coachSecurityOverride}%`
                : 'Auto (pelos resultados)'}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="range"
              min={0}
              max={100}
              value={phil.coachSecurityOverride ?? 50}
              onChange={(e) => patch({ coachSecurityOverride: Number(e.target.value) })}
              className="flex-1 accent-[var(--orange)] cursor-pointer"
            />
            {typeof phil.coachSecurityOverride === 'number' && (
              <button
                type="button"
                onClick={() => patch({ coachSecurityOverride: undefined })}
                className="text-[10px] font-bold text-[var(--orange-ink)] hover:underline cursor-pointer"
              >
                Auto
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {(
          [
            ['compatibility', 'Peso Compatibilidade'],
            ['history', 'Peso Histórico'],
            ['currentCoachResults', 'Peso Resultados Atuais'],
          ] as const
        ).map(([k, lbl]) => (
          <label key={k} className="flex flex-col gap-1 text-[10px] font-semibold text-[var(--muted)]">
            <span>{lbl}</span>
            <input
              type="number"
              min={0}
              max={100}
              value={weights[k]}
              onChange={(e) =>
                patch({
                  weights: {
                    ...weights,
                    [k]: Math.max(0, Math.min(100, Number(e.target.value) || 0)),
                  },
                })
              }
              className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2 py-1 font-mono-num text-xs font-bold text-[var(--ink)]"
            />
          </label>
        ))}
      </div>

      <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
        <span>Manifesto / Descrição da filosofia</span>
        <textarea
          rows={2}
          maxLength={400}
          placeholder="Ex.: Valorizamos futebol ofensivo com posse de bola e aposta nos jovens da formação..."
          value={phil.manifesto ?? ''}
          onChange={(e) => patch({ manifesto: e.target.value })}
          className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-xs text-[var(--ink)]"
        />
      </label>
    </div>
  );
}
