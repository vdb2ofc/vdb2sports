import { Plus } from 'lucide-react';
import { editionLabel } from '../data/engine';
import { fill, TRANSLATIONS } from '../i18n/translations';
import type { CompCategory, Competition, Lang, UniverseData } from '../types/sports';
import { CompLogo } from '../components/Badges';

const CATEGORIES: CompCategory[] = ['nations', 'leagues', 'continental'];

interface CompetitionsViewProps {
  universe: UniverseData;
  lang: Lang;
  onSelectComp: (compId: string) => void;
  onOpenTeamManager?: () => void;
}

export function CompetitionsView({
  universe,
  lang,
  onSelectComp,
  onOpenTeamManager,
}: CompetitionsViewProps) {
  const L = TRANSLATIONS[lang];
  const isCustomized = (comp: Competition) =>
    Boolean(comp.isCustom) ||
    comp.years.some((y) => Boolean(universe.editions[`${comp.id}-${y}`]));

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-3xl font-extrabold tracking-tight text-[var(--ink)]">
          {L.competitions}
        </h1>
        {onOpenTeamManager && (
          <button
            type="button"
            onClick={onOpenTeamManager}
            className="inline-flex items-center gap-2 rounded-xl bg-[var(--yellow)] px-4 py-2 text-sm font-bold text-[var(--on-accent)] transition-colors hover:brightness-95 cursor-pointer whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>{L.manager.newComp}</span>
          </button>
        )}
      </div>

      <div className="space-y-8">
        {CATEGORIES.map((cat) => {
          const list = universe.competitions.filter((c) => c.cat === cat);
          if (list.length === 0) return null;
          return (
            <section key={cat}>
              <div className="mb-3.5 flex items-center gap-3">
                <h2 className="font-display text-lg font-bold text-[var(--ink)] whitespace-nowrap">
                  {L.cat[cat]}
                </h2>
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
                  const customized = isCustomized(comp);
                  const teamCount =
                    comp.fmt === 'league' && comp.pool !== 'clubs'
                      ? universe.teams.filter((t) => t.lg === comp.id).length
                      : comp.n ?? 0;

                  return (
                    <button
                      key={comp.id}
                      type="button"
                      onClick={() => onSelectComp(comp.id)}
                      className="flex items-center gap-4 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4 text-left transition-colors hover:border-[var(--orange)] cursor-pointer"
                    >
                      <CompLogo comp={comp} size="md" />
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-display text-lg font-bold text-[var(--ink)]">
                          {comp.name}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-x-1.5 text-xs text-[var(--muted)] tabular-nums">
                          <span>{fill(L.editionsN, { n: comp.years.length })}</span>
                          <span aria-hidden="true">·</span>
                          <span>{rangeLabel}</span>
                          {teamCount > 0 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{teamCount} {L.tabs.equipas.toLowerCase()}</span>
                            </>
                          )}
                        </div>
                        <div className="mt-1 text-xs font-semibold">
                          <span className={customized ? 'text-[var(--ok)]' : 'text-[var(--muted)]'}>
                            {customized ? L.customBadge : L.sampleBadge}
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
