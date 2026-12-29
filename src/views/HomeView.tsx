import {
  buildAllNews,
  editionLabel,
  formatFullDate,
  formatShortDate,
  formatTime,
  lastPlayedOf,
  stageLabel,
} from '../data/engine';
import { resolveEdition } from '../data/seedData';
import { fill, TRANSLATIONS } from '../i18n/translations';
import type { CompCategory, Competition, Lang, Match, ResolvedEdition, UniverseData } from '../types/sports';
import { CompInlineTag, CompLogo, TeamBadge } from '../components/Badges';
import { MatchCard } from '../components/MatchCard';

const CATEGORIES: CompCategory[] = ['nations', 'leagues', 'continental'];

interface HomeViewProps {
  universe: UniverseData;
  lang: Lang;
  onSelectComp: (compId: string) => void;
  onSelectTeam?: (teamId: string) => void;
  onNavigate: (view: string) => void;
  canManage?: boolean;
  onEditMatch?: (compId: string, year: number, matchId: string) => void;
}

export function HomeView({
  universe,
  lang,
  onSelectComp,
  onSelectTeam,
  onNavigate,
  canManage = false,
  onEditMatch,
}: HomeViewProps) {
  const L = TRANSLATIONS[lang];

  // Next scheduled match across all competitions
  let spotlight: { match: Match; ed: ResolvedEdition } | null = null;
  for (const comp of universe.competitions) {
    if (!comp.years.length) continue;
    const latestYear = Math.max(...comp.years);
    const ed = resolveEdition(universe, comp, latestYear);
    const next = ed.matches
      .filter((m) => !m.played && m.home && m.away)
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())[0];
    if (next && (!spotlight || new Date(next.date).getTime() < new Date(spotlight.match.date).getTime())) {
      spotlight = { match: next, ed };
    }
  }

  // Latest results across competitions
  const latestResults = universe.competitions
    .map((comp) => {
      if (!comp.years.length) return null;
      const latestYear = Math.max(...comp.years);
      const ed = resolveEdition(universe, comp, latestYear);
      const m = lastPlayedOf(ed);
      return m ? { match: m, ed } : null;
    })
    .filter((x): x is { match: Match; ed: ResolvedEdition } => x !== null)
    .sort((a, b) => new Date(b.match.date).getTime() - new Date(a.match.date).getTime())
    .slice(0, 6);

  const newsItems = buildAllNews(universe, lang).slice(0, 3);

  const isCompCustomized = (comp: Competition) =>
    Boolean(comp.isCustom) ||
    comp.years.some((y) => Boolean(universe.editions[`${comp.id}-${y}`]));

  return (
    <div className="space-y-10">
      {/* Editorial Hero */}
      <section className="relative overflow-hidden rounded-3xl bg-[var(--yellow)] p-6 text-[var(--on-accent)] sm:p-9 lg:p-11">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-36 h-[380px] w-[380px] rounded-full bg-[var(--orange)] sm:h-[440px] sm:w-[440px]"
        />
        <div className="relative z-10 grid grid-cols-1 items-center gap-8 lg:grid-cols-[1.08fr_1fr]">
          <div>
            <p className="text-xs font-semibold tracking-wide text-[var(--on-accent)]/80">
              {L.eyebrow}
            </p>
            <h1 className="mt-2 font-display text-[clamp(2rem,4.5vw,3.35rem)] font-extrabold leading-[1.05] tracking-tight text-[var(--on-accent)]">
              {L.heroTitle}
            </h1>
            <p className="mt-3.5 max-w-[48ch] text-base font-medium text-[var(--on-accent)]/90">
              {L.heroSub}
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              {canManage && (
                <button
                  type="button"
                  onClick={() => onNavigate('gerir')}
                  className="rounded-full bg-[var(--on-accent)] px-5 py-2.5 text-sm font-bold text-[#FFF3DA] transition-transform hover:-translate-y-0.5 cursor-pointer whitespace-nowrap"
                >
                  {L.manageData}
                </button>
              )}
              <button
                type="button"
                onClick={() => onNavigate('competicoes')}
                className="rounded-full border-2 border-[var(--on-accent)] px-5 py-2 text-sm font-bold text-[var(--on-accent)] transition-colors hover:bg-[var(--on-accent)]/10 cursor-pointer whitespace-nowrap"
              >
                {L.seeComps}
              </button>
            </div>
          </div>

          {spotlight && (
            <div className="rounded-2xl bg-[var(--surface)] p-5 text-[var(--ink)] shadow-[0_14px_34px_rgba(90,45,0,0.18)]">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-bold text-[var(--orange-ink)]">{L.nextMatch}</span>
                <div className="flex items-center gap-1.5 text-[var(--muted)]">
                  <CompInlineTag comp={spotlight.ed.comp} showFullName />
                </div>
              </div>

              <div className="mt-5 grid grid-cols-[1fr_auto_1fr] items-center gap-3 text-center">
                <div className="flex flex-col items-center gap-2 font-bold">
                  <TeamBadge team={spotlight.ed.byId[spotlight.match.home!]} size="lg" />
                  <span className="text-sm leading-tight">
                    {spotlight.ed.byId[spotlight.match.home!]?.name ?? L.tbd}
                  </span>
                </div>
                <span className="font-display text-2xl font-extrabold text-[var(--orange-ink)]">
                  vs
                </span>
                <div className="flex flex-col items-center gap-2 font-bold">
                  <TeamBadge team={spotlight.ed.byId[spotlight.match.away!]} size="lg" />
                  <span className="text-sm leading-tight">
                    {spotlight.ed.byId[spotlight.match.away!]?.name ?? L.tbd}
                  </span>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 border-t border-dashed border-[var(--line)] pt-3 text-xs text-[var(--muted)] tabular-nums">
                <span>
                  {formatShortDate(spotlight.match.date, lang)} · {formatTime(spotlight.match.date, lang)}
                </span>
                <span aria-hidden="true">·</span>
                <span>{stageLabel(spotlight.match, spotlight.ed, lang)}</span>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Competitions Directory */}
      <section className="space-y-6">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="font-display text-2xl font-extrabold tracking-tight">
            {L.competitions}
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('competicoes')}
            className="text-sm font-semibold text-[var(--orange-ink)] hover:underline cursor-pointer whitespace-nowrap"
          >
            {L.viewAll}
          </button>
        </div>

        <div className="space-y-7">
          {CATEGORIES.map((cat) => {
            const list = universe.competitions.filter((c) => c.cat === cat);
            if (list.length === 0) return null;
            return (
              <div key={cat}>
                <div className="mb-3 flex items-center gap-3">
                  <h3 className="font-display text-base font-bold text-[var(--ink)] whitespace-nowrap">
                    {L.cat[cat]}
                  </h3>
                  <div className="h-px flex-1 bg-[var(--line)]" />
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {list.map((comp) => {
                    const sortedYears = comp.years.slice().sort((a, b) => a - b);
                    const rangeLabel =
                      sortedYears.length > 0
                        ? `${editionLabel(comp, sortedYears[0])}–${editionLabel(
                            comp,
                            sortedYears[sortedYears.length - 1]
                          )}`
                        : '';
                    const customized = isCompCustomized(comp);
                    return (
                      <button
                        key={comp.id}
                        type="button"
                        onClick={() => onSelectComp(comp.id)}
                        className="flex items-center gap-3.5 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4 text-left transition-colors hover:border-[var(--orange)] cursor-pointer"
                      >
                        <CompLogo comp={comp} size="md" />
                        <div className="min-w-0 flex-1">
                          <div className="truncate font-display text-base font-bold text-[var(--ink)]">
                            {comp.name}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-[var(--muted)] tabular-nums">
                            <span>{fill(L.editionsN, { n: comp.years.length })}</span>
                            <span aria-hidden="true">·</span>
                            <span>{rangeLabel}</span>
                            <span aria-hidden="true">·</span>
                            <span className={customized ? 'font-semibold text-[var(--ok)]' : ''}>
                              {customized ? L.customBadge : L.sampleBadge}
                            </span>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Latest Results + News */}
      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[1.35fr_1fr]">
        <section>
          <div className="mb-3.5 flex items-baseline justify-between gap-4">
            <h2 className="font-display text-2xl font-extrabold tracking-tight">
              {L.latest}
            </h2>
          </div>
          <div className="grid gap-3">
            {latestResults.map(({ match, ed }) => (
              <MatchCard
                key={match.id}
                match={match}
                ed={ed}
                lang={lang}
                showComp
                onEdit={onEditMatch ? (m) => onEditMatch(ed.comp.id, ed.year, m.id) : undefined}
                onSelectTeam={onSelectTeam}
              />
            ))}
          </div>
        </section>

        <section>
          <div className="mb-3.5 flex items-baseline justify-between gap-4">
            <h2 className="font-display text-2xl font-extrabold tracking-tight">
              {L.news}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('noticias')}
              className="text-sm font-semibold text-[var(--orange-ink)] hover:underline cursor-pointer whitespace-nowrap"
            >
              {L.viewAll}
            </button>
          </div>
          <div className="grid gap-3">
            {newsItems.map((item) => (
              <article
                key={item.id}
                className="overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface)]"
                style={{ borderTopWidth: '4px', borderTopColor: item.comp.colors[0] }}
              >
                {item.imageUrl && (
                  <div className="h-32 w-full overflow-hidden border-b border-[var(--line)] bg-[var(--surface-alt)]">
                    <img
                      src={item.imageUrl}
                      alt={item.title}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  </div>
                )}
                <div className="p-4">
                  <div className="mb-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--muted)] tabular-nums">
                    <CompInlineTag comp={item.comp} />
                    <span aria-hidden="true">·</span>
                    <span>{formatFullDate(item.date, lang)}</span>
                  </div>
                  <h3 className="font-display text-lg font-bold leading-snug text-[var(--ink)]">
                    {item.title}
                  </h3>
                  <p className="mt-1 text-sm text-[var(--muted)]">{item.body}</p>
                </div>
              </article>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
