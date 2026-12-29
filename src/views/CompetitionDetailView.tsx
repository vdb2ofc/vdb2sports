import { useMemo, useState } from 'react';
import { ArrowLeft, MapPin, Pencil, SlidersHorizontal } from 'lucide-react';
import {
  allRows,
  editionLabel,
  groupRows,
  leagueRows,
  nextMatchOf,
  stageChipLabel,
  textOn,
  topScorers,
} from '../data/engine';
import {
  formatSummaryChips,
  getEffectiveFormatConfig,
  scaffoldEditionFromFormat,
} from '../data/formatUtils';
import { resolveEdition, snapshotEditionToStored } from '../data/seedData';
import { fill, TRANSLATIONS } from '../i18n/translations';
import type { Competition, Lang, Stadium, UniverseData } from '../types/sports';
import { CompLogo, TeamBadge } from '../components/Badges';
import { CompetitionFormatEditor, type FormatEditorTab } from '../components/CompetitionFormatEditor';
import { MatchCard } from '../components/MatchCard';
import { StadiumsEditorModal } from '../components/StadiumsEditorModal';
import {
  getEffectiveQualifications,
  ScorersTable,
  StandingsTable,
} from '../components/StandingsTable';

type CompTab = 'tabela' | 'elim' | 'jogos' | 'stats' | 'equipas';

interface CompetitionDetailViewProps {
  universe: UniverseData;
  comp: Competition;
  lang: Lang;
  onBack: () => void;
  onSelectTeam?: (teamId: string) => void;
  onEditEdition?: (compId: string, year: number, matchId?: string) => void;
  onUpdateUniverse?: (next: UniverseData) => void;
}

export function CompetitionDetailView({
  universe,
  comp,
  lang,
  onBack,
  onSelectTeam,
  onEditEdition,
  onUpdateUniverse,
}: CompetitionDetailViewProps) {
  const L = TRANSLATIONS[lang];
  const yearsDesc = useMemo(() => comp.years.slice().sort((a, b) => b - a), [comp.years]);
  const [year, setYear] = useState<number>(yearsDesc[0] ?? 2026);
  const [tab, setTab] = useState<CompTab>('tabela');
  const [selectedStage, setSelectedStage] = useState<string | null>(null);
  const [teamFilter, setTeamFilter] = useState('');
  const [formatEditorOpen, setFormatEditorOpen] = useState(false);
  const [formatEditorTab, setFormatEditorTab] = useState<FormatEditorTab>('structure');
  const [stadiumsEditorOpen, setStadiumsEditorOpen] = useState(false);

  const safeYear = yearsDesc.includes(year) ? year : yearsDesc[0] ?? 2026;
  const ed = useMemo(() => resolveEdition(universe, comp, safeYear), [universe, comp, safeYear]);
  const fmtCfg = useMemo(() => getEffectiveFormatConfig(comp), [comp]);
  const isCup = comp.fmt === 'cup' || Boolean(ed.groups && ed.groups.length > 0);
  const showTableTab = fmtCfg.hasGroupOrLeaguePhase || Boolean(ed.groups && ed.groups.length > 0) || !isCup;
  const showElimTab = fmtCfg.hasKnockoutPhase || ed.koKeys.length > 0;

  const tabs: CompTab[] = [
    ...(showTableTab ? (['tabela'] as CompTab[]) : []),
    ...(showElimTab ? (['elim'] as CompTab[]) : []),
    'jogos',
    'stats',
    'equipas',
  ];
  const activeTab = tabs.includes(tab) ? tab : tabs[0];

  const primaryBg = comp.colors[0] ?? '#FFC72C';
  const secondaryBg = comp.colors[1] ?? '#FFFFFF';
  const bannerFg = textOn(primaryBg);

  const formatChips = useMemo(() => formatSummaryChips(comp, lang), [comp, lang]);
  const lRows = useMemo(() => (ed.groups && ed.groups.length > 0 ? [] : leagueRows(ed)), [ed]);
  const scorers = useMemo(() => topScorers(ed), [ed]);
  const statsRows = useMemo(() => allRows(ed), [ed]);

  const handleSaveFormat = (
    updated: Competition,
    applyStructureYear?: number,
    customGroups?: string[][]
  ) => {
    if (!onUpdateUniverse) return;
    const nextComps = universe.competitions.map((c) => (c.id === updated.id ? updated : c));
    let nextEditions = universe.editions;
    if (applyStructureYear) {
      const key = `${updated.id}-${applyStructureYear}`;
      const existing = universe.editions[key] ?? snapshotEditionToStored(ed);
      const uCfg = getEffectiveFormatConfig(updated);
      let teamPool = ed.teams.slice();
      if (customGroups && customGroups.flat().length >= 2) {
        const byId = new Map(universe.teams.map((t) => [t.id, t]));
        const seen = new Set<string>();
        teamPool = [];
        customGroups.flat().forEach((id) => {
          const tm = byId.get(id);
          if (tm && !seen.has(id)) {
            seen.add(id);
            teamPool.push(tm);
          }
        });
      } else if (uCfg.hasGroupOrLeaguePhase && uCfg.groupCount > 1) {
        const desired = uCfg.groupCount * Math.max(2, uCfg.teamsPerGroup || 4);
        if (teamPool.length > desired) {
          teamPool = teamPool.slice(0, desired);
        } else if (teamPool.length < desired) {
          const seen = new Set(teamPool.map((t) => t.id));
          const candidates = universe.teams.filter((t) => {
            if (seen.has(t.id)) return false;
            if (updated.pool === 'clubs') return t.lg !== 'nations';
            if (updated.pool === 'nations') return t.lg === 'nations';
            return true;
          });
          teamPool = [...teamPool, ...candidates.slice(0, desired - teamPool.length)];
        }
      }
      const scaffold = scaffoldEditionFromFormat(
        updated,
        applyStructureYear,
        teamPool,
        existing.stadiums ?? updated.stadiums,
        customGroups
      );
      nextEditions = {
        ...nextEditions,
        [key]: {
          ...existing,
          teamIds: scaffold.teamIds,
          stages: scaffold.stages,
          groups: scaffold.groups,
          koKeys: scaffold.koKeys,
          matches: scaffold.matches,
          updatedAt: new Date().toISOString(),
        },
      };
    }
    onUpdateUniverse({
      ...universe,
      updatedAt: new Date().toISOString(),
      competitions: nextComps,
      editions: nextEditions,
    });
    setFormatEditorOpen(false);
  };

  const handleSaveEditionStadiums = (nextStadiums: Stadium[]) => {
    if (!onUpdateUniverse) return;
    const key = `${comp.id}-${safeYear}`;
    const existing = universe.editions[key] ?? snapshotEditionToStored(ed);
    onUpdateUniverse({
      ...universe,
      updatedAt: new Date().toISOString(),
      editions: {
        ...universe.editions,
        [key]: {
          ...existing,
          stadiums: nextStadiums.length > 0 ? nextStadiums : undefined,
          updatedAt: new Date().toISOString(),
        },
      },
    });
    setStadiumsEditorOpen(false);
  };

  const activeStageId =
    selectedStage && ed.stages.some((s) => s.id === selectedStage)
      ? selectedStage
      : nextMatchOf(ed)?.stage ?? ed.stages[ed.stages.length - 1]?.id ?? '';

  const filteredMatches = useMemo(() => {
    const base = teamFilter
      ? ed.matches.filter((m) => m.home === teamFilter || m.away === teamFilter)
      : ed.matches.filter((m) => m.stage === activeStageId);
    return base.slice().sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  }, [ed.matches, teamFilter, activeStageId]);

  const matchHeading = useMemo(() => {
    if (teamFilter) return ed.byId[teamFilter]?.name ?? L.team;
    const st = ed.stages.find((s) => s.id === activeStageId);
    if (!st) return L.tabs.jogos;
    if (st.kind === 'round') return `${L.round} ${st.n}`;
    if (st.kind === 'md') return `${L.groupStage} · ${L.round} ${st.n}`;
    return st.key ? L.st[st.key] : st.id;
  }, [teamFilter, activeStageId, ed.stages, ed.byId, L]);

  const playedMatches = ed.matches.filter((m) => m.played && m.hg !== null && m.ag !== null);
  const totalGoals = playedMatches.reduce((sum, m) => sum + (m.hg ?? 0) + (m.ag ?? 0), 0);
  const avgGoals =
    playedMatches.length > 0
      ? (totalGoals / playedMatches.length).toFixed(2).replace('.', lang === 'en' ? '.' : ',')
      : '0';

  const pickBest = (key: 'gf' | 'ga' | 'w' | 'cs', desc: boolean) =>
    statsRows.slice().sort((a, b) => (desc ? b[key] - a[key] : a[key] - b[key]) || b.pts - a.pts)[0];

  const bestAtk = pickBest('gf', true);
  const bestDef = pickBest('ga', false);
  const mostWins = pickBest('w', true);
  const bestCs = pickBest('cs', true);
  const maxGF = Math.max(1, ...statsRows.map((x) => x.gf));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer whitespace-nowrap"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{L.competitions}</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          {onUpdateUniverse && (
            <>
              <button
                type="button"
                onClick={() => setStadiumsEditorOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3.5 py-2 text-xs font-bold text-[var(--ink)] hover:border-[var(--orange)] transition-colors cursor-pointer whitespace-nowrap"
              >
                <MapPin className="h-3.5 w-3.5 text-[var(--orange)]" />
                <span>
                  {lang === 'en' ? 'Venues' : lang === 'es' ? 'Estadios' : 'Estádios'}
                  {(ed.stadiums?.length ?? 0) > 0 ? ` (${ed.stadiums!.length})` : ''}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setFormatEditorTab('structure');
                  setFormatEditorOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3.5 py-2 text-xs font-bold text-[var(--ink)] hover:border-[var(--orange)] transition-colors cursor-pointer whitespace-nowrap"
              >
                <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--orange)]" />
                <span>
                  {lang === 'en' ? 'Customize format' : lang === 'es' ? 'Editar formato' : 'Personalizar formato'}
                </span>
              </button>
            </>
          )}
          {onEditEdition && (
            <button
              type="button"
              onClick={() => onEditEdition(comp.id, safeYear)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3.5 py-2 text-xs font-bold text-[var(--ink)] hover:border-[var(--orange)] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Pencil className="h-3.5 w-3.5" />
              <span>{L.editInManager}</span>
            </button>
          )}
        </div>
      </div>

      {/* Competition Banner */}
      <section
        className="relative overflow-hidden rounded-3xl p-6 sm:p-8"
        style={{ backgroundColor: primaryBg, color: bannerFg }}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-28 -right-16 h-72 w-72 rounded-full opacity-85"
          style={{ backgroundColor: secondaryBg }}
        />
        <div className="relative z-10 flex flex-wrap items-center gap-5">
          <CompLogo comp={comp} size="lg" inverted />
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold opacity-85">
              {L.cat[comp.cat]} · {ed.isCustom ? L.customBadge : L.sampleBadge}
            </div>
            <h1 className="mt-1 font-display text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              {comp.name} {editionLabel(comp, safeYear)}
            </h1>
            <p className="mt-1.5 text-sm font-semibold opacity-95">
              {ed.finished ? (
                ed.champion ? (
                  <>
                    {lang === 'en' ? 'Finished' : lang === 'es' ? 'Finalizada' : 'Terminada'} ·{' '}
                    {L.champion}: <strong>{ed.byId[ed.champion]?.name ?? ed.champion}</strong>
                  </>
                ) : lang === 'en' ? (
                  'Finished'
                ) : lang === 'es' ? (
                  'Finalizada'
                ) : (
                  'Terminada'
                )
              ) : (
                L.ongoing
              )}
            </p>
          </div>

          <label className="flex flex-col gap-1 text-xs font-bold">
            <span className="opacity-85">{L.edition}</span>
            <select
              value={safeYear}
              onChange={(e) => {
                setYear(Number(e.target.value));
                setSelectedStage(null);
                setTeamFilter('');
              }}
              className="min-w-[126px] rounded-xl bg-[var(--surface)] px-3.5 py-2 text-sm font-bold text-[var(--ink)] shadow-sm"
            >
              {yearsDesc.map((y) => (
                <option key={y} value={y}>
                  {editionLabel(comp, y)}
                </option>
              ))}
            </select>
          </label>
        </div>
      </section>

      {/* Format Summary Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--muted)]">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          {formatChips.map((chip, i) => (
            <span key={i} className="inline-flex items-center gap-2">
              {i > 0 && <span aria-hidden="true">·</span>}
              <span className="font-semibold">{chip}</span>
            </span>
          ))}
        </div>
        {fmtCfg.customRulesNote && (
          <span className="max-w-xl text-[11px] italic">{fmtCfg.customRulesNote}</span>
        )}
      </div>

      {/* Live Group Format Mismatch Banner */}
      {onUpdateUniverse &&
        fmtCfg.hasGroupOrLeaguePhase &&
        fmtCfg.groupCount > 1 &&
        ed.groups &&
        (ed.groups.length !== fmtCfg.groupCount ||
          ed.groups.some((g) => g.length > Math.max(2, fmtCfg.teamsPerGroup || 4))) && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--orange)]/50 bg-[var(--tint2)] px-4 py-3 text-xs text-[var(--orange-ink)]">
            <span className="font-semibold">
              {lang === 'en'
                ? `This edition currently has ${ed.groups.length} groups (${ed.groups.map((g) => g.length).join('/')} teams), while the format is set to ${fmtCfg.groupCount} groups × ${fmtCfg.teamsPerGroup} teams.`
                : lang === 'es'
                  ? `Esta edición tiene ${ed.groups.length} grupos (${ed.groups.map((g) => g.length).join('/')} equipos), pero el formato está configurado como ${fmtCfg.groupCount} grupos × ${fmtCfg.teamsPerGroup} equipos.`
                  : `Esta edição tem atualmente ${ed.groups.length} grupos (${ed.groups.map((g) => g.length).join('/')} equipas), mas o formato está definido para ${fmtCfg.groupCount} grupos × ${fmtCfg.teamsPerGroup} equipas.`}
            </span>
            <button
              type="button"
              onClick={() => handleSaveFormat(comp, safeYear)}
              className="shrink-0 rounded-xl bg-[var(--yellow)] px-3.5 py-1.5 text-xs font-bold text-[var(--on-accent)] hover:brightness-95 cursor-pointer whitespace-nowrap"
            >
              {lang === 'en'
                ? `Apply ${fmtCfg.groupCount} × ${fmtCfg.teamsPerGroup}`
                : lang === 'es'
                  ? `Aplicar ${fmtCfg.groupCount} × ${fmtCfg.teamsPerGroup}`
                  : `Aplicar ${fmtCfg.groupCount} grupos × ${fmtCfg.teamsPerGroup}`}
            </button>
          </div>
        )}

      {/* Tabs */}
      <div
        role="tablist"
        className="flex gap-1 overflow-x-auto border-b border-[var(--line)] thin-scroll"
      >
        {tabs.map((k) => {
          const label = k === 'tabela' ? (isCup ? L.tabs.groups : L.tabs.tabela) : L.tabs[k];
          const active = activeTab === k;
          return (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(k)}
              className={`-mb-px shrink-0 whitespace-nowrap border-b-[3px] px-4 py-2.5 text-sm font-bold transition-colors cursor-pointer ${
                active
                  ? 'border-[var(--orange)] text-[var(--ink)]'
                  : 'border-transparent text-[var(--muted)] hover:text-[var(--ink)]'
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      {activeTab === 'tabela' && !(ed.groups && ed.groups.length > 0) && (
        <div>
          <StandingsTable
            ed={ed}
            rows={lRows}
            lang={lang}
            top={fmtCfg.promoteCount ?? (comp.cat === 'leagues' ? 2 : 1)}
            bottom={fmtCfg.relegateCount ?? (comp.cat === 'leagues' ? 1 : 0)}
            onSelectTeam={onSelectTeam}
          />
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-[var(--muted)]">
            {getEffectiveQualifications(ed, lang).map((q) => (
              <span key={q.id} className="inline-flex items-center gap-1.5">
                <i
                  className="inline-block h-3 w-3 rounded ring-1 ring-black/15"
                  style={{ backgroundColor: q.color }}
                />
                <span>{q.label}</span>
              </span>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'tabela' && ed.groups && ed.groups.length > 0 && (
        <div className="space-y-4">
          {onUpdateUniverse && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => {
                  setFormatEditorTab('groups');
                  setFormatEditorOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-xs font-bold text-[var(--ink)] hover:border-[var(--orange)] cursor-pointer whitespace-nowrap"
              >
                <Pencil className="h-3.5 w-3.5 text-[var(--orange)]" />
                <span>
                  {lang === 'en'
                    ? 'Customize groups'
                    : lang === 'es'
                      ? 'Personalizar grupos'
                      : 'Personalizar grupos'}
                </span>
              </button>
            </div>
          )}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {ed.groups.map((_, gi) => (
              <section key={gi}>
                <h2 className="mb-2.5 font-display text-lg font-extrabold text-[var(--ink)]">
                  {L.group} {String.fromCharCode(65 + gi)}
                </h2>
                <StandingsTable
                  ed={ed}
                  rows={groupRows(ed, gi)}
                  lang={lang}
                  top={fmtCfg.qualifyPerGroup || 2}
                  compact
                  onSelectTeam={onSelectTeam}
                />
              </section>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-[var(--muted)]">
            {getEffectiveQualifications(ed, lang).map((q) => (
              <span key={q.id} className="inline-flex items-center gap-1.5">
                <i
                  className="inline-block h-3 w-3 rounded ring-1 ring-black/15"
                  style={{ backgroundColor: q.color }}
                />
                <span>{q.label}</span>
              </span>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'elim' && showElimTab && (
        <div className="space-y-4">
          {ed.champion && (
            <div className="flex items-center gap-3 rounded-2xl bg-[var(--yellow)] px-5 py-3.5 text-sm font-bold text-[var(--on-accent)]">
              <TeamBadge team={ed.byId[ed.champion]} size="md" />
              <span>
                {L.champion}: {ed.byId[ed.champion]?.name ?? ed.champion}
              </span>
            </div>
          )}
          <div className="grid grid-flow-col auto-cols-[minmax(300px,1fr)] gap-4 overflow-x-auto pb-2 thin-scroll">
            {ed.koKeys.map((k) => {
              const stMeta = ed.stages.find((s) => s.id === k);
              const koCfg = fmtCfg.koStages.find((s) => s.key === k);
              const stageTitle = stMeta?.customLabel || koCfg?.label || L.st[k];
              const stageMatches = ed.matches
                .filter((m) => m.stage === k)
                .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
              return (
                <section key={k} className="space-y-3">
                  <h2 className="font-display text-sm font-extrabold text-[var(--orange-ink)]">
                    {stageTitle}
                  </h2>
                  {stageMatches.map((m) => (
                    <MatchCard
                      key={m.id}
                      match={m}
                      ed={ed}
                      lang={lang}
                      onEdit={onEditEdition ? (mt) => onEditEdition(comp.id, safeYear, mt.id) : undefined}
                      onSelectTeam={onSelectTeam}
                    />
                  ))}
                </section>
              );
            })}
          </div>
        </div>
      )}

      {activeTab === 'jogos' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div
              role="group"
              className="flex max-w-full gap-1.5 overflow-x-auto pb-1 thin-scroll"
            >
              {ed.stages.map((st) => {
                const pressed = !teamFilter && st.id === activeStageId;
                return (
                  <button
                    key={st.id}
                    type="button"
                    aria-pressed={pressed}
                    onClick={() => {
                      setSelectedStage(st.id);
                      setTeamFilter('');
                    }}
                    className={`shrink-0 whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                      pressed
                        ? 'border-[var(--yellow)] bg-[var(--yellow)] text-[var(--on-accent)]'
                        : 'border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--orange)]'
                    }`}
                  >
                    {stageChipLabel(st, lang)}
                  </button>
                );
              })}
            </div>

            <select
              value={teamFilter}
              onChange={(e) => setTeamFilter(e.target.value)}
              aria-label={L.allTeams}
              className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm font-semibold text-[var(--ink)]"
            >
              <option value="">{L.allTeams}</option>
              {ed.teams
                .slice()
                .sort((a, b) => a.name.localeCompare(b.name))
                .map((tm) => (
                  <option key={tm.id} value={tm.id}>
                    {tm.name}
                  </option>
                ))}
            </select>
          </div>

          <h2 className="font-display text-xl font-extrabold text-[var(--ink)]">{matchHeading}</h2>

          {filteredMatches.length > 0 ? (
            <div className="grid gap-3">
              {filteredMatches.map((m) => (
                <MatchCard
                  key={m.id}
                  match={m}
                  ed={ed}
                  lang={lang}
                  onEdit={onEditEdition ? (mt) => onEditEdition(comp.id, safeYear, mt.id) : undefined}
                  onSelectTeam={onSelectTeam}
                />
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-[var(--line)] bg-[var(--surface)] p-8 text-center text-sm text-[var(--muted)]">
              {L.noMatches}
            </div>
          )}
        </div>
      )}

      {activeTab === 'stats' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
            <div className="rounded-2xl bg-[var(--yellow)] p-5 text-[var(--on-accent)]">
              <div className="text-xs font-semibold opacity-80">{L.totalGoals}</div>
              <div className="mt-1 font-mono-num text-4xl font-bold leading-none">{totalGoals}</div>
              <div className="mt-2 text-xs font-semibold opacity-85">
                {playedMatches.length} {L.unitGames}
              </div>
            </div>
            <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5">
              <div className="text-xs font-semibold text-[var(--muted)]">{L.avgGoals}</div>
              <div className="mt-1 font-mono-num text-4xl font-bold leading-none text-[var(--ink)]">
                {avgGoals}
              </div>
              <div className="mt-2 text-xs text-[var(--muted)]">
                {playedMatches.length} {L.unitGames}
              </div>
            </div>
            {bestAtk && (
              <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5">
                <div className="text-xs font-semibold text-[var(--muted)]">{L.bestAttack}</div>
                <div className="mt-1 font-mono-num text-4xl font-bold leading-none text-[var(--ink)]">
                  {bestAtk.gf}
                </div>
                <div className="mt-2 flex items-center gap-2 text-xs font-semibold text-[var(--ink)]">
                  <TeamBadge team={ed.byId[bestAtk.id]} size="sm" />
                  <span className="truncate">{ed.byId[bestAtk.id]?.name}</span>
                </div>
              </div>
            )}
            {bestDef && (
              <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5">
                <div className="text-xs font-semibold text-[var(--muted)]">{L.bestDefence}</div>
                <div className="mt-1 font-mono-num text-4xl font-bold leading-none text-[var(--ink)]">
                  {bestDef.ga}
                </div>
                <div className="mt-2 flex items-center gap-2 text-xs font-semibold text-[var(--ink)]">
                  <TeamBadge team={ed.byId[bestDef.id]} size="sm" />
                  <span className="truncate">{ed.byId[bestDef.id]?.name}</span>
                </div>
              </div>
            )}
            {mostWins && (
              <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5">
                <div className="text-xs font-semibold text-[var(--muted)]">{L.mostWins}</div>
                <div className="mt-1 font-mono-num text-4xl font-bold leading-none text-[var(--ink)]">
                  {mostWins.w}
                </div>
                <div className="mt-2 flex items-center gap-2 text-xs font-semibold text-[var(--ink)]">
                  <TeamBadge team={ed.byId[mostWins.id]} size="sm" />
                  <span className="truncate">{ed.byId[mostWins.id]?.name}</span>
                </div>
              </div>
            )}
            {bestCs && (
              <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5">
                <div className="text-xs font-semibold text-[var(--muted)]">{L.cleanSheets}</div>
                <div className="mt-1 font-mono-num text-4xl font-bold leading-none text-[var(--ink)]">
                  {bestCs.cs}
                </div>
                <div className="mt-2 flex items-center gap-2 text-xs font-semibold text-[var(--ink)]">
                  <TeamBadge team={ed.byId[bestCs.id]} size="sm" />
                  <span className="truncate">{ed.byId[bestCs.id]?.name}</span>
                </div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <section className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5">
              <h2 className="mb-4 font-display text-lg font-extrabold text-[var(--ink)]">
                {L.goalsByTeam}
              </h2>
              <div className="space-y-2.5">
                {statsRows
                  .slice()
                  .sort((a, b) => b.gf - a.gf)
                  .map((r) => (
                    <div
                      key={r.id}
                      className="grid grid-cols-[minmax(120px,160px)_1fr_36px] items-center gap-3 text-sm font-semibold"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <TeamBadge team={ed.byId[r.id]} size="sm" />
                        <span className="truncate text-[var(--ink)]">{ed.byId[r.id]?.name}</span>
                      </div>
                      <div className="h-3 overflow-hidden rounded-full bg-[var(--line)]">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${Math.round((r.gf / maxGF) * 100)}%`,
                            background: 'linear-gradient(90deg, var(--yellow), var(--orange))',
                          }}
                        />
                      </div>
                      <span className="text-right font-mono-num font-bold text-[var(--ink)]">
                        {r.gf}
                      </span>
                    </div>
                  ))}
              </div>
            </section>

            <section>
              <h2 className="mb-3 font-display text-lg font-extrabold text-[var(--ink)]">
                {L.scorers}
              </h2>
              <ScorersTable ed={ed} list={scorers.slice(0, 10)} lang={lang} onSelectTeam={onSelectTeam} />
            </section>
          </div>
        </div>
      )}

      {activeTab === 'equipas' && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {(isCup
            ? ed.teams.slice().sort((a, b) => a.name.localeCompare(b.name))
            : lRows.map((r) => ed.byId[r.id]).filter(Boolean)
          ).map((tm) => {
            let posText = '';
            let pts = 0;
            if (isCup && ed.groups) {
              const gIdx = ed.groups.findIndex((ids) => ids.includes(tm.id));
              if (gIdx >= 0) {
                const gr = groupRows(ed, gIdx);
                const pos = gr.findIndex((r) => r.id === tm.id);
                posText = fill(L.groupPos, { g: String.fromCharCode(65 + gIdx), n: pos + 1 });
                pts = gr[pos]?.pts ?? 0;
              }
            } else {
              const pos = lRows.findIndex((r) => r.id === tm.id);
              posText = fill(L.position, { n: pos + 1 });
              pts = lRows[pos]?.pts ?? 0;
            }

            const squadList = tm.squad.length > 0 ? tm.squad : [];

            return (
              <article
                key={tm.id}
                className="flex flex-col gap-3 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5"
              >
                <div className="flex items-center gap-3">
                  <TeamBadge team={tm} size="lg" />
                  <div className="min-w-0">
                    {onSelectTeam ? (
                      <button
                        type="button"
                        onClick={() => onSelectTeam(tm.id)}
                        className="truncate text-left font-display text-lg font-extrabold text-[var(--ink)] hover:text-[var(--orange-ink)] hover:underline cursor-pointer"
                      >
                        {tm.name}
                      </button>
                    ) : (
                      <h3 className="truncate font-display text-lg font-extrabold text-[var(--ink)]">
                        {tm.name}
                      </h3>
                    )}
                    <div className="text-xs font-semibold text-[var(--muted)]">{tm.short}</div>
                  </div>
                </div>

                {posText && (
                  <div className="flex items-center justify-between rounded-xl bg-[var(--tint)] px-3 py-2 text-xs font-bold text-[var(--ink)] tabular-nums">
                    <span>{posText}</span>
                    <span>
                      {pts} {L.ptsLong}
                    </span>
                  </div>
                )}

                {squadList.length > 0 && (
                  <div>
                    <h4 className="mb-1.5 text-xs font-semibold text-[var(--muted)]">{L.squad}</h4>
                    <ul className="space-y-1 text-sm">
                      {squadList.map((player) => {
                        const sc = scorers.find((s) => s.team === tm.id && s.player === player);
                        return (
                          <li key={player} className="flex items-center justify-between gap-2">
                            <span className="truncate text-[var(--ink)]">{player}</span>
                            <span className="shrink-0 font-mono-num text-xs text-[var(--muted)]">
                              {sc ? sc.g : 0} {L.unitGoals}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {formatEditorOpen && onUpdateUniverse && (
        <CompetitionFormatEditor
          competition={comp}
          isNew={false}
          canDelete={false}
          lang={lang}
          currentYear={safeYear}
          allTeams={universe.teams}
          initialGroups={ed.groups}
          initialTab={formatEditorTab}
          onSave={handleSaveFormat}
          onClose={() => setFormatEditorOpen(false)}
        />
      )}

      {stadiumsEditorOpen && onUpdateUniverse && (
        <StadiumsEditorModal
          title={`${comp.name} ${editionLabel(comp, safeYear)} · ${lang === 'en' ? 'Venues' : lang === 'es' ? 'Estadios' : 'Estádios'}`}
          subtitle={
            lang === 'en'
              ? 'Host stadiums exclusively for this edition.'
              : lang === 'es'
                ? 'Estadios sede exclusivos para esta edición.'
                : 'Estádios-sede exclusivos desta edição (ex.: KWC Flores 2027).'
          }
          stadiums={ed.stadiums ?? []}
          lang={lang}
          onSave={handleSaveEditionStadiums}
          onClose={() => setStadiumsEditorOpen(false)}
        />
      )}
    </div>
  );
}
