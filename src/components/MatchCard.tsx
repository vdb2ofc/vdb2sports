import { MapPin, Pencil } from 'lucide-react';
import { formatShortDate, formatTime, stageLabel } from '../data/engine';
import { TRANSLATIONS } from '../i18n/translations';
import type { Lang, Match, ResolvedEdition } from '../types/sports';
import { CompInlineTag, TeamBadge } from './Badges';

interface MatchCardProps {
  match: Match;
  ed: ResolvedEdition;
  lang: Lang;
  showComp?: boolean;
  onEdit?: (match: Match) => void;
  onSelectTeam?: (teamId: string) => void;
}

export function MatchCard({
  match,
  ed,
  lang,
  showComp = false,
  onEdit,
  onSelectTeam,
}: MatchCardProps) {
  const L = TRANSLATIONS[lang];
  const home = match.home ? ed.byId[match.home] : null;
  const away = match.away ? ed.byId[match.away] : null;

  let homeWin = false;
  let awayWin = false;
  if (match.played && match.hg !== null && match.ag !== null) {
    homeWin = match.hg > match.ag || Boolean(match.pens && match.pens[0] > match.pens[1]);
    awayWin = match.ag > match.hg || Boolean(match.pens && match.pens[1] > match.pens[0]);
  }

  const homeGoals = match.goals.filter((g) => g.team === match.home);
  const awayGoals = match.goals.filter((g) => g.team === match.away);
  const homeReds = (match.redCards ?? []).filter((rc) => rc.team === match.home);
  const awayReds = (match.redCards ?? []).filter((rc) => rc.team === match.away);
  const hasEvents =
    homeGoals.length > 0 || awayGoals.length > 0 || homeReds.length > 0 || awayReds.length > 0;

  return (
    <article className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-4 py-3.5 transition-colors hover:border-[var(--orange)]/60">
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs text-[var(--muted)]">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
          {showComp && (
            <>
              <CompInlineTag comp={ed.comp} />
              <span aria-hidden="true">·</span>
            </>
          )}
          <span className="font-semibold text-[var(--orange-ink)]">
            {stageLabel(match, ed, lang)}
          </span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{formatShortDate(match.date, lang)}</span>
          {match.stadium && (
            <>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3 w-3 shrink-0" />
                <span>{match.stadium}</span>
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-2">
          {match.played && <span className="font-medium">{L.ft}</span>}
          {onEdit && (
            <button
              type="button"
              onClick={() => onEdit(match)}
              className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-semibold text-[var(--orange-ink)] hover:bg-[var(--tint2)] whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              aria-label={L.editInManager}
            >
              <Pencil className="h-3 w-3" />
              <span>{L.editInManager}</span>
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
        {home && onSelectTeam ? (
          <button
            type="button"
            onClick={() => onSelectTeam(home.id)}
            className={`group flex min-w-0 items-center gap-2.5 text-left cursor-pointer ${homeWin ? 'font-bold text-[var(--ink)]' : 'font-medium text-[var(--ink)]'}`}
          >
            <TeamBadge team={home} size="md" />
            <span className="min-w-0 break-words text-sm leading-tight group-hover:text-[var(--orange-ink)] group-hover:underline sm:text-[15px]">
              {home.name}
            </span>
          </button>
        ) : (
          <div className={`flex min-w-0 items-center gap-2.5 ${homeWin ? 'font-bold text-[var(--ink)]' : 'font-medium text-[var(--ink)]'}`}>
            <TeamBadge team={home} size="md" />
            <span className="min-w-0 break-words text-sm leading-tight sm:text-[15px]">
              {home ? home.name : L.tbd}
            </span>
          </div>
        )}

        {match.played && match.hg !== null && match.ag !== null ? (
          <div className="min-w-[82px] rounded-xl bg-[var(--tint)] px-3 py-1.5 text-center font-mono-num text-xl font-bold leading-none text-[var(--ink)] sm:min-w-[92px] sm:text-2xl">
            <span>
              {match.hg}–{match.ag}
            </span>
            {match.pens && (
              <span className="mt-1 block font-sans text-[11px] font-semibold text-[var(--muted)]">
                ({match.pens[0]}–{match.pens[1]} {L.pens})
              </span>
            )}
          </div>
        ) : (
          <div className="min-w-[72px] rounded-xl bg-[var(--tint2)] px-3 py-2 text-center font-mono-num text-sm font-bold text-[var(--orange-ink)] sm:min-w-[82px]">
            {formatTime(match.date, lang)}
          </div>
        )}

        {away && onSelectTeam ? (
          <button
            type="button"
            onClick={() => onSelectTeam(away.id)}
            className={`group flex min-w-0 flex-row-reverse items-center gap-2.5 text-right cursor-pointer ${awayWin ? 'font-bold text-[var(--ink)]' : 'font-medium text-[var(--ink)]'}`}
          >
            <TeamBadge team={away} size="md" />
            <span className="min-w-0 break-words text-sm leading-tight group-hover:text-[var(--orange-ink)] group-hover:underline sm:text-[15px]">
              {away.name}
            </span>
          </button>
        ) : (
          <div className={`flex min-w-0 flex-row-reverse items-center gap-2.5 text-right ${awayWin ? 'font-bold text-[var(--ink)]' : 'font-medium text-[var(--ink)]'}`}>
            <TeamBadge team={away} size="md" />
            <span className="min-w-0 break-words text-sm leading-tight sm:text-[15px]">
              {away ? away.name : L.tbd}
            </span>
          </div>
        )}
      </div>

      {match.played && hasEvents && (
        <div className="mt-3 grid grid-cols-2 gap-3 border-t border-dashed border-[var(--line)] pt-2 text-xs text-[var(--muted)]">
          <div className="space-y-0.5">
            {homeGoals.map((g, i) => (
              <div key={`g-${g.player}-${g.min}-${i}`} className="tabular-nums">
                {g.player} {g.min}&apos;
              </div>
            ))}
            {homeReds.map((rc, i) => (
              <div
                key={`r-${rc.player}-${rc.min}-${i}`}
                className="inline-flex items-center gap-1.5 text-[#B91C1C] dark:text-[#FCA5A5] font-semibold tabular-nums mr-2"
              >
                <span
                  aria-hidden="true"
                  className="inline-block h-3 w-2 rounded-[1.5px] bg-[#DC2626]"
                />
                <span>
                  {rc.player} {rc.min}&apos;
                </span>
              </div>
            ))}
          </div>
          <div className="space-y-0.5 text-right">
            {awayGoals.map((g, i) => (
              <div key={`g-${g.player}-${g.min}-${i}`} className="tabular-nums">
                {g.player} {g.min}&apos;
              </div>
            ))}
            {awayReds.map((rc, i) => (
              <div
                key={`r-${rc.player}-${rc.min}-${i}`}
                className="inline-flex items-center justify-end gap-1.5 text-[#B91C1C] dark:text-[#FCA5A5] font-semibold tabular-nums ml-2"
              >
                <span>
                  {rc.player} {rc.min}&apos;
                </span>
                <span
                  aria-hidden="true"
                  className="inline-block h-3 w-2 rounded-[1.5px] bg-[#DC2626]"
                />
              </div>
            ))}
          </div>
        </div>
      )}
    </article>
  );
}
