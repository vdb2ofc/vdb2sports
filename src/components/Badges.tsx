import { useEffect, useState } from 'react';
import { textOn } from '../data/engine';
import type { Competition, Team } from '../types/sports';

interface TeamBadgeProps {
  team?: Team | null;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

export function TeamBadge({ team, size = 'md' }: TeamBadgeProps) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [team?.logoUrl]);

  const sizeClass =
    size === 'sm'
      ? 'h-7 w-7 text-[10px]'
      : size === 'lg'
        ? 'h-14 w-14 text-base'
        : size === 'xl'
          ? 'h-20 w-20 sm:h-24 sm:w-24 text-2xl'
          : 'h-9 w-9 text-[11px]';

  if (!team) {
    return (
      <span
        aria-hidden="true"
        className={`${sizeClass} inline-grid shrink-0 place-items-center rounded-full border border-[var(--line)] bg-[var(--surface-alt)] font-display font-bold text-[var(--muted)]`}
      >
        ?
      </span>
    );
  }

  if (team.logoUrl && !imgFailed) {
    return (
      <span
        className={`${sizeClass} inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-[var(--surface)] ring-1 ring-black/10 dark:ring-white/15`}
      >
        <img
          src={team.logoUrl}
          alt={team.name}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-contain p-[2px]"
        />
      </span>
    );
  }

  const fg = textOn(team.c1);
  return (
    <span
      aria-hidden="true"
      className={`${sizeClass} inline-grid shrink-0 place-items-center rounded-full font-display font-extrabold tracking-tight ring-1 ring-black/10 dark:ring-white/15`}
      style={{
        background: `linear-gradient(135deg, ${team.c1} 0 64%, ${team.c2} 64% 100%)`,
        color: fg,
      }}
    >
      {team.short.slice(0, 3).toUpperCase()}
    </span>
  );
}

interface CompLogoProps {
  comp: Competition;
  size?: 'sm' | 'md' | 'lg';
  inverted?: boolean;
}

export function CompLogo({ comp, size = 'md', inverted = false }: CompLogoProps) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [comp.logoUrl]);

  const c1 = inverted ? comp.colors[1] ?? '#FFFFFF' : comp.colors[0] ?? '#FFC72C';
  const c2 = inverted ? comp.colors[0] ?? '#FFC72C' : comp.colors[1] ?? '#FFFFFF';
  const fg = textOn(c1);
  const sizeClass =
    size === 'sm'
      ? 'h-9 w-9 text-[11px]'
      : size === 'lg'
        ? 'h-[72px] w-[72px] text-lg'
        : 'h-12 w-12 text-xs';

  if (comp.logoUrl && !imgFailed) {
    return (
      <span
        className={`${sizeClass} inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-white p-1 ring-2 ring-white/80 dark:ring-white/25`}
      >
        <img
          src={comp.logoUrl}
          alt={comp.name}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-contain"
        />
      </span>
    );
  }

  return (
    <span
      aria-hidden="true"
      className={`${sizeClass} inline-grid shrink-0 place-items-center rounded-full font-display font-extrabold tracking-tight ring-2 ring-white/80 dark:ring-white/20`}
      style={{
        background: `linear-gradient(135deg, ${c1} 0 60%, ${c2} 60% 100%)`,
        color: fg,
      }}
    >
      {comp.abbr.slice(0, 4).toUpperCase()}
    </span>
  );
}

/** Quiet inline logo/color dot + competition code without pill box enclosure */
export function CompInlineTag({
  comp,
  showFullName = false,
}: {
  comp: Competition;
  showFullName?: boolean;
}) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [comp.logoUrl]);

  return (
    <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--ink)]">
      {comp.logoUrl && !imgFailed ? (
        <img
          src={comp.logoUrl}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="h-4 w-4 shrink-0 rounded-full object-contain bg-white ring-1 ring-black/10"
        />
      ) : (
        <span
          aria-hidden="true"
          className="inline-block h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-black/15 dark:ring-white/20"
          style={{ backgroundColor: comp.colors[0] }}
        />
      )}
      <span>{showFullName ? comp.name : comp.abbr}</span>
    </span>
  );
}
