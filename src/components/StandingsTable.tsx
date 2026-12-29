import { textOn } from '../data/engine';
import { TRANSLATIONS } from '../i18n/translations';
import type {
  Lang,
  QualificationZone,
  ResolvedEdition,
  ScorerRow,
  StandingRow,
} from '../types/sports';
import { TeamBadge } from './Badges';

interface StandingsTableProps {
  ed: ResolvedEdition;
  rows: StandingRow[];
  lang: Lang;
  top?: number;
  bottom?: number;
  compact?: boolean;
  onSelectTeam?: (teamId: string) => void;
}

export function getEffectiveQualifications(ed: ResolvedEdition, lang: Lang): QualificationZone[] {
  if (ed.comp.qualifications && ed.comp.qualifications.length > 0) {
    return ed.comp.qualifications;
  }
  const L = TRANSLATIONS[lang];
  if (ed.comp.fmt === 'cup') {
    return [{ id: 'ko', label: L.zKo, color: '#FFC72C' }];
  }
  if (ed.comp.cat === 'leagues') {
    return [
      { id: 'cont', label: L.zCont, color: '#FFC72C' },
      { id: 'rel', label: L.zRel, color: '#FF7A1A' },
    ];
  }
  return [{ id: 'champ', label: L.zChamp, color: '#FFC72C' }];
}

export function StandingsTable({
  ed,
  rows,
  lang,
  top = 0,
  bottom = 0,
  compact = false,
  onSelectTeam,
}: StandingsTableProps) {
  const L = TRANSLATIONS[lang];
  const cols = L.c;
  const total = rows.length;

  const qualDefs = getEffectiveQualifications(ed, lang);
  const qualById: Record<string, QualificationZone> = {};
  qualDefs.forEach((q) => {
    qualById[q.id] = q;
  });
  const hasCustomTeamQuals = Boolean(
    ed.teamQualifications && Object.keys(ed.teamQualifications).length > 0
  );

  return (
    <div className="overflow-x-auto rounded-2xl border border-[var(--line)] bg-[var(--surface)]">
      <table className="w-full border-collapse text-sm tabular-nums">
        <thead>
          <tr className="border-b border-[var(--line)] text-xs font-semibold text-[var(--muted)]">
            <th className="w-11 px-2.5 py-3 text-center">#</th>
            <th className="px-2.5 py-3 text-left">{L.team}</th>
            <th className="px-2 py-3 text-center">{cols.p}</th>
            {!compact && (
              <>
                <th className="hidden px-2 py-3 text-center sm:table-cell">{cols.w}</th>
                <th className="hidden px-2 py-3 text-center sm:table-cell">{cols.d}</th>
                <th className="hidden px-2 py-3 text-center sm:table-cell">{cols.l}</th>
                <th className="hidden px-2 py-3 text-center md:table-cell">{cols.gf}</th>
                <th className="hidden px-2 py-3 text-center md:table-cell">{cols.ga}</th>
              </>
            )}
            <th className="px-2 py-3 text-center">{cols.gd}</th>
            <th className="px-3 py-3 text-center font-bold text-[var(--ink)]">{cols.pts}</th>
            {!compact && (
              <th className="hidden px-3 py-3 text-center lg:table-cell">{cols.form}</th>
            )}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => {
            const tm = ed.byId[r.id];
            const assignedQuals: QualificationZone[] = hasCustomTeamQuals
              ? (ed.teamQualifications?.[r.id] ?? [])
                  .map((qId) => qualById[qId])
                  .filter(Boolean)
              : [];

            const primaryQual = assignedQuals[0];
            const isTop = !hasCustomTeamQuals && i < top;
            const isBottom = !hasCustomTeamQuals && bottom > 0 && i >= total - bottom;

            const posStyle = primaryQual
              ? { backgroundColor: primaryQual.color, color: textOn(primaryQual.color) }
              : undefined;

            return (
              <tr
                key={r.id}
                className="border-b border-[var(--line)] last:border-b-0 transition-colors hover:bg-[var(--surface-alt)]"
              >
                <td className="px-2.5 py-2.5 text-center font-mono-num text-xs font-semibold">
                  <span
                    style={posStyle}
                    title={assignedQuals.map((q) => q.label).join(' · ') || undefined}
                    className={`inline-flex h-6 w-6 items-center justify-center rounded-md ${
                      primaryQual
                        ? 'font-bold ring-1 ring-black/10 dark:ring-white/15'
                        : isTop
                          ? 'bg-[var(--yellow)] font-bold text-[var(--on-accent)]'
                          : isBottom
                            ? 'bg-[var(--orange)] font-bold text-[var(--on-accent)]'
                            : 'text-[var(--muted)]'
                    }`}
                  >
                    {i + 1}
                  </span>
                </td>
                <td className="min-w-[165px] px-2.5 py-2.5 text-left">
                  <div className="flex items-center gap-2.5">
                    <TeamBadge team={tm} size="sm" />
                    <div className="min-w-0">
                      {onSelectTeam && tm ? (
                        <button
                          type="button"
                          onClick={() => onSelectTeam(tm.id)}
                          className="truncate text-left font-semibold text-[var(--ink)] hover:text-[var(--orange-ink)] hover:underline cursor-pointer"
                        >
                          {tm.name}
                        </button>
                      ) : (
                        <div className="truncate font-semibold text-[var(--ink)]">
                          {tm?.name ?? r.id}
                        </div>
                      )}
                      {assignedQuals.length > 0 && (
                        <div className="flex flex-wrap items-center gap-x-2 text-[11px] font-medium text-[var(--muted)]">
                          {assignedQuals.map((q) => (
                            <span key={q.id} className="inline-flex items-center gap-1">
                              <span
                                aria-hidden="true"
                                className="inline-block h-2 w-2 rounded-full ring-1 ring-black/15"
                                style={{ backgroundColor: q.color }}
                              />
                              <span>{q.label}</span>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </td>
                <td className="px-2 py-2.5 text-center font-mono-num text-[var(--muted)]">{r.p}</td>
                {!compact && (
                  <>
                    <td className="hidden px-2 py-2.5 text-center font-mono-num sm:table-cell">{r.w}</td>
                    <td className="hidden px-2 py-2.5 text-center font-mono-num sm:table-cell">{r.d}</td>
                    <td className="hidden px-2 py-2.5 text-center font-mono-num sm:table-cell">{r.l}</td>
                    <td className="hidden px-2 py-2.5 text-center font-mono-num text-[var(--muted)] md:table-cell">{r.gf}</td>
                    <td className="hidden px-2 py-2.5 text-center font-mono-num text-[var(--muted)] md:table-cell">{r.ga}</td>
                  </>
                )}
                <td className="px-2 py-2.5 text-center font-mono-num">
                  {r.gd > 0 ? `+${r.gd}` : r.gd}
                </td>
                <td className="px-3 py-2.5 text-center font-mono-num text-base font-bold text-[var(--ink)]">
                  {r.pts}
                </td>
                {!compact && (
                  <td className="hidden px-3 py-2.5 text-center lg:table-cell">
                    <div className="inline-flex items-center gap-1">
                      {r.form.map((f, fi) => (
                        <span
                          key={fi}
                          title={L.fl[f]}
                          className={`inline-grid h-5 w-5 place-items-center rounded text-[10px] font-bold ${
                            f === 'w'
                              ? 'bg-[var(--yellow)] text-[var(--on-accent)]'
                              : f === 'l'
                                ? 'bg-[var(--orange)] text-[var(--on-accent)]'
                                : 'bg-[var(--line)] text-[var(--ink)]'
                          }`}
                        >
                          {L.fl[f]}
                        </span>
                      ))}
                    </div>
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function ScorersTable({
  ed,
  list,
  lang,
  onSelectTeam,
}: {
  ed: ResolvedEdition;
  list: ScorerRow[];
  lang: Lang;
  onSelectTeam?: (teamId: string) => void;
}) {
  const L = TRANSLATIONS[lang];
  if (list.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-[var(--line)] bg-[var(--surface)] px-4 py-8 text-center text-sm text-[var(--muted)]">
        {L.noMatches}
      </div>
    );
  }
  return (
    <div className="overflow-x-auto rounded-2xl border border-[var(--line)] bg-[var(--surface)]">
      <table className="w-full border-collapse text-sm tabular-nums">
        <thead>
          <tr className="border-b border-[var(--line)] text-xs font-semibold text-[var(--muted)]">
            <th className="w-11 px-2.5 py-3 text-center">#</th>
            <th className="px-2.5 py-3 text-left">{L.player}</th>
            <th className="hidden px-2.5 py-3 text-left sm:table-cell">{L.team}</th>
            <th className="px-3 py-3 text-center font-bold text-[var(--ink)]">{L.goals}</th>
          </tr>
        </thead>
        <tbody>
          {list.map((sc, i) => {
            const tm = ed.byId[sc.team];
            return (
              <tr
                key={`${sc.team}-${sc.player}`}
                className="border-b border-[var(--line)] last:border-b-0 hover:bg-[var(--surface-alt)]"
              >
                <td className="px-2.5 py-2.5 text-center font-mono-num text-xs font-semibold text-[var(--muted)]">
                  {i + 1}
                </td>
                <td className="px-2.5 py-2.5 text-left font-semibold text-[var(--ink)]">
                  {sc.player}
                </td>
                <td className="hidden px-2.5 py-2.5 text-left sm:table-cell">
                  {onSelectTeam && tm ? (
                    <button
                      type="button"
                      onClick={() => onSelectTeam(tm.id)}
                      className="inline-flex items-center gap-2 text-[var(--muted)] hover:text-[var(--orange-ink)] hover:underline cursor-pointer"
                    >
                      <TeamBadge team={tm} size="sm" />
                      <span>{tm.name}</span>
                    </button>
                  ) : (
                    <div className="inline-flex items-center gap-2 text-[var(--muted)]">
                      <TeamBadge team={tm} size="sm" />
                      <span>{tm?.name ?? sc.team}</span>
                    </div>
                  )}
                </td>
                <td className="px-3 py-2.5 text-center font-mono-num text-base font-bold text-[var(--ink)]">
                  {sc.g}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
