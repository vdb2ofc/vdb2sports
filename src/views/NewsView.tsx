import { useMemo, useState } from 'react';
import { buildAllNews, formatFullDate } from '../data/engine';
import { TRANSLATIONS } from '../i18n/translations';
import type { Lang, UniverseData } from '../types/sports';
import { CompInlineTag } from '../components/Badges';

interface NewsViewProps {
  universe: UniverseData;
  lang: Lang;
  onOpenNewsManager?: () => void;
}

export function NewsView({ universe, lang, onOpenNewsManager }: NewsViewProps) {
  const L = TRANSLATIONS[lang];
  const [compFilter, setCompFilter] = useState('');

  const items = useMemo(() => {
    const all = buildAllNews(universe, lang);
    return compFilter ? all.filter((item) => item.comp.id === compFilter) : all;
  }, [universe, lang, compFilter]);

  const featured = items[0] ?? null;
  const rest = items.slice(1, 25);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-3xl font-extrabold tracking-tight text-[var(--ink)]">
          {L.news}
        </h1>
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={compFilter}
            onChange={(e) => setCompFilter(e.target.value)}
            aria-label={L.allComps}
            className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3.5 py-2 text-sm font-semibold text-[var(--ink)]"
          >
            <option value="">{L.allComps}</option>
            {universe.competitions.map((comp) => (
              <option key={comp.id} value={comp.id}>
                {comp.name}
              </option>
            ))}
          </select>
          {onOpenNewsManager && (
            <button
              type="button"
              onClick={onOpenNewsManager}
              className="rounded-xl bg-[var(--yellow)] px-4 py-2 text-sm font-bold text-[var(--on-accent)] hover:brightness-95 transition-colors cursor-pointer whitespace-nowrap"
            >
              {L.manager.addCustomNews}
            </button>
          )}
        </div>
      </div>

      {featured ? (
        <article
          className="overflow-hidden rounded-3xl border border-[var(--line)] bg-[var(--surface)]"
          style={{ borderTopWidth: '7px', borderTopColor: featured.comp.colors[0] }}
        >
          {featured.imageUrl && (
            <div className="max-h-[300px] w-full overflow-hidden border-b border-[var(--line)] bg-[var(--surface-alt)]">
              <img
                src={featured.imageUrl}
                alt={featured.title}
                referrerPolicy="no-referrer"
                className="h-full max-h-[300px] w-full object-cover"
              />
            </div>
          )}
          <div className="p-6 sm:p-8">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--muted)] tabular-nums">
              <CompInlineTag comp={featured.comp} showFullName />
              <span aria-hidden="true">·</span>
              <span>{formatFullDate(featured.date, lang)}</span>
            </div>
            <h2 className="mt-2 font-display text-2xl font-extrabold leading-tight tracking-tight text-[var(--ink)] sm:text-4xl">
              {featured.title}
            </h2>
            <p className="mt-3 max-w-[66ch] text-base text-[var(--muted)] sm:text-lg">
              {featured.body}
            </p>
          </div>
        </article>
      ) : (
        <div className="rounded-2xl border border-dashed border-[var(--line)] bg-[var(--surface)] p-10 text-center text-sm text-[var(--muted)]">
          {L.noNews}
        </div>
      )}

      {rest.length > 0 && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {rest.map((item) => (
            <article
              key={item.id}
              className="overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface)]"
              style={{ borderTopWidth: '5px', borderTopColor: item.comp.colors[0] }}
            >
              {item.imageUrl && (
                <div className="h-40 w-full overflow-hidden border-b border-[var(--line)] bg-[var(--surface-alt)]">
                  <img
                    src={item.imageUrl}
                    alt={item.title}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                </div>
              )}
              <div className="p-5">
                <div className="mb-2 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--muted)] tabular-nums">
                  <CompInlineTag comp={item.comp} />
                  <span aria-hidden="true">·</span>
                  <span>{formatFullDate(item.date, lang)}</span>
                </div>
                <h3 className="font-display text-lg font-bold leading-snug text-[var(--ink)]">
                  {item.title}
                </h3>
                <p className="mt-1.5 text-sm text-[var(--muted)]">{item.body}</p>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
