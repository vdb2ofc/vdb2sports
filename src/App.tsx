/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef, useState } from 'react';
import { Lock, Shield } from 'lucide-react';
import { AccountModal } from './components/AccountModal';
import { Header, type NavSection } from './components/Header';
import {
  deduplicateTeams,
  loadUniverse,
  reconcileGroupsWithFormat,
  saveUniverse,
} from './data/storage';
import { TRANSLATIONS } from './i18n/translations';
import { useAuth } from './lib/AuthContext';
import {
  loadPublicWorld,
  PRINCIPAL_MODERATOR_EMAIL,
  publishPublicWorld,
} from './lib/cloudSync';
import {
  fetchAllTeamPhilosophies,
  fetchAllTeamTacticsOverrides,
  fetchApprovedCoachesDirectory,
} from './lib/coachSync';
import { syncUniverseToGitHub } from './lib/githubSync';
import type {
  ClubPhilosophy,
  CoachDirectoryEntry,
  Lang,
  TeamTactics,
  Theme,
  UniverseData,
} from './types/sports';
import { CoachMailView } from './views/CoachMailView';
import { CoachProfileView } from './views/CoachProfileView';
import { CoachTacticsView } from './views/CoachTacticsView';
import { CompetitionDetailView } from './views/CompetitionDetailView';
import { CompetitionsView } from './views/CompetitionsView';
import { DataManagerView, type ManagerSubTab } from './views/DataManagerView';
import { HomeView } from './views/HomeView';
import { LiveHubView, type SelectedFixtureTarget } from './views/LiveHubView';
import { LiveMatchesView } from './views/LiveMatchesView';
import { NewsView } from './views/NewsView';
import { ProfileView } from './views/ProfileView';
import { TeamProfileView } from './views/TeamProfileView';
import { TeamsDirectoryView } from './views/TeamsDirectoryView';

function getInitialLang(): Lang {
  try {
    const saved = localStorage.getItem('md-lang');
    if (saved === 'pt' || saved === 'en' || saved === 'es') return saved;
  } catch {
    // Ignore storage errors
  }
  const nav = (navigator.language || 'pt').slice(0, 2);
  if (nav === 'en' || nav === 'es') return nav;
  return 'pt';
}

function getInitialTheme(): Theme {
  try {
    const saved = localStorage.getItem('md-theme');
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // Ignore storage errors
  }
  if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
    return 'dark';
  }
  return 'light';
}

function getHashView(): string {
  const h = (window.location.hash || '').replace('#', '').trim();
  return h || 'inicio';
}

const RESTRICTED_COPY = {
  pt: {
    title: 'Área reservada ao Moderador Principal',
    body: `Apenas a conta verificada ${PRINCIPAL_MODERATOR_EMAIL} pode gerir e editar os dados oficiais do site.`,
    cta: 'Entrar como Moderador',
    modLink: 'Perfil do Moderador',
  },
  en: {
    title: 'Restricted to Principal Moderator',
    body: `Only the verified account ${PRINCIPAL_MODERATOR_EMAIL} can manage and edit official site data.`,
    cta: 'Sign in as Moderator',
    modLink: 'Moderator Profile',
  },
  es: {
    title: 'Área reservada al Moderador Principal',
    body: `Solo la cuenta verificada ${PRINCIPAL_MODERATOR_EMAIL} puede gestionar y editar los datos oficiales del sitio.`,
    cta: 'Entrar como Moderador',
    modLink: 'Perfil del Moderador',
  },
};

export default function App() {
  const { user, userProfile, isModerator, coachApp, isApprovedCoach, setPublicMeta } = useAuth();
  const [universe, setUniverse] = useState<UniverseData>(() => loadUniverse());
  const [lang, setLang] = useState<Lang>(() => getInitialLang());
  const [theme, setTheme] = useState<Theme>(() => getInitialTheme());
  const [view, setView] = useState<string>(() => getHashView());
  const [liveSubView, setLiveSubView] = useState<'hub' | 'moderator' | 'coach'>('hub');
  const [liveFixture, setLiveFixture] = useState<SelectedFixtureTarget | null>(null);
  const [accountOpen, setAccountOpen] = useState(false);
  const [coachesDirectory, setCoachesDirectory] = useState<CoachDirectoryEntry[]>([]);
  const [tacticsTargetTeamId, setTacticsTargetTeamId] = useState<string | null>(null);
  const [ghToast, setGhToast] = useState<{ ok: boolean; msg: string; url?: string } | null>(null);
  const publicSyncRanRef = useRef(false);
  const tacticsOverridesRef = useRef<Record<string, TeamTactics>>({});
  const philosophiesRef = useRef<Record<string, ClubPhilosophy>>({});
  const ghSyncTimerRef = useRef<number | null>(null);
  const cloudPublishTimerRef = useRef<number | null>(null);

  const [managerTarget, setManagerTarget] = useState<{
    subTab: ManagerSubTab;
    compId?: string;
    year?: number;
    matchId?: string | null;
    nonce: number;
  }>({ subTab: 'matches', nonce: 0 });

  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      localStorage.setItem('md-lang', lang);
    } catch {
      // Ignore storage errors
    }
  }, [lang]);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('md-theme', theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

  useEffect(() => {
    document.title = universe.branding?.siteName?.trim() || 'Mundo Desportivo';
  }, [universe.branding?.siteName]);

  useEffect(() => {
    const rawLogo = universe.branding?.siteLogoUrl?.trim();
    const safeLogo =
      rawLogo &&
      (/^(https?:\/\/|data:image\/(png|jpeg|jpg|webp|gif|svg\+xml);base64,|\.\/|\/)/i.test(rawLogo))
        ? rawLogo
        : './favicon.svg';

    const updateIcon = (rel: string) => {
      let link = document.querySelector(`link[rel="${rel}"]`) as HTMLLinkElement | null;
      if (!link) {
        link = document.createElement('link');
        link.rel = rel;
        document.head.appendChild(link);
      }
      link.href = safeLogo;
      if (safeLogo.endsWith('.svg') || safeLogo.startsWith('data:image/svg+xml')) {
        link.type = 'image/svg+xml';
      } else {
        link.removeAttribute('type');
      }
    };

    updateIcon('icon');
    updateIcon('apple-touch-icon');
  }, [universe.branding?.siteLogoUrl]);

  useEffect(() => {
    const onHash = () => {
      setView(getHashView());
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    return () => {
      if (ghSyncTimerRef.current !== null) {
        window.clearTimeout(ghSyncTimerRef.current);
      }
      if (cloudPublishTimerRef.current !== null) {
        window.clearTimeout(cloudPublishTimerRef.current);
      }
    };
  }, []);

  const applyCloudOverlays = (
    data: UniverseData,
    tacticsMap: Record<string, TeamTactics>,
    philMap: Record<string, ClubPhilosophy>,
    coaches: CoachDirectoryEntry[]
  ): UniverseData => {
    const coachByTeam = new Map<string, string>();
    coaches.forEach((c) => {
      if (c.assignedTeamId) {
        coachByTeam.set(c.assignedTeamId, c.displayName);
      }
    });

    let changed = false;
    const teams = data.teams.map((t) => {
      const ov = tacticsMap[t.id];
      const ph = philMap[t.id];
      const assignedCoach = coachByTeam.get(t.id);
      if (!ov && !ph && (!assignedCoach || t.coach === assignedCoach)) {
        return t;
      }
      changed = true;
      return {
        ...t,
        ...(ov ? { tactics: ov } : {}),
        ...(ph ? { philosophy: ph } : {}),
        ...(assignedCoach ? { coach: assignedCoach } : {}),
      };
    });
    return changed ? { ...data, teams } : data;
  };

  const refreshCoachesDirectory = async () => {
    try {
      const list = await fetchApprovedCoachesDirectory();
      setCoachesDirectory(list);
      setUniverse((prev) =>
        applyCloudOverlays(prev, tacticsOverridesRef.current, philosophiesRef.current, list)
      );
    } catch {
      // Ignore transient offline failures
    }
  };

  useEffect(() => {
    if (publicSyncRanRef.current) return;
    publicSyncRanRef.current = true;
    let active = true;
    const baseline = universe;
    let loadedCoaches: CoachDirectoryEntry[] = [];

    loadPublicWorld(baseline)
      .then((pub) => {
        if (!active || !pub || pub.teams.length === 0) return;
        const pubTs = pub.updatedAt ? Date.parse(pub.updatedAt) : NaN;
        const localTs = baseline.updatedAt ? Date.parse(baseline.updatedAt) : NaN;
        if (Number.isFinite(pubTs) && (!Number.isFinite(localTs) || pubTs > localTs)) {
          const cleaned = reconcileGroupsWithFormat(deduplicateTeams(pub).data).data;
          const merged = applyCloudOverlays(
            cleaned,
            tacticsOverridesRef.current,
            philosophiesRef.current,
            loadedCoaches
          );
          setUniverse(merged);
          saveUniverse(merged, true);
        }
      })
      .catch(() => {
        // Ignore public sync failures when offline or before first publish
      });

    Promise.allSettled([
      fetchAllTeamTacticsOverrides(),
      fetchAllTeamPhilosophies(),
      fetchApprovedCoachesDirectory(),
    ]).then(([tacticsRes, philRes, coachesRes]) => {
      if (!active) return;
      if (tacticsRes.status === 'fulfilled') {
        tacticsOverridesRef.current = tacticsRes.value;
      }
      if (philRes.status === 'fulfilled') {
        philosophiesRef.current = philRes.value;
      }
      if (coachesRes.status === 'fulfilled') {
        loadedCoaches = coachesRes.value;
        setCoachesDirectory(loadedCoaches);
      }
      setUniverse((prev) => {
        const merged = applyCloudOverlays(
          prev,
          tacticsOverridesRef.current,
          philosophiesRef.current,
          loadedCoaches
        );
        if (merged !== prev) saveUniverse(merged, true);
        return merged;
      });
    });

    return () => {
      active = false;
    };
  }, []);

  const scheduleCloudPublish = (next: UniverseData) => {
    if (!isModerator || !user) return;
    if (cloudPublishTimerRef.current !== null) {
      window.clearTimeout(cloudPublishTimerRef.current);
    }
    cloudPublishTimerRef.current = window.setTimeout(() => {
      cloudPublishTimerRef.current = null;
      publishPublicWorld(user.uid, next)
        .then(({ meta }) => {
          setPublicMeta(meta);
          setGhToast({ ok: true, msg: 'Alterações guardadas para todos os utilizadores.' });
          window.setTimeout(() => setGhToast(null), 4000);
        })
        .catch(() => {
          setGhToast({
            ok: false,
            msg: 'Não foi possível guardar na nuvem. Verifica a ligação e tenta novamente.',
          });
          window.setTimeout(() => setGhToast(null), 6000);
        });
    }, 1800);
  };

  const scheduleGitHubSync = (next: UniverseData) => {
    if (!isModerator || !user) return;
    if (ghSyncTimerRef.current !== null) {
      window.clearTimeout(ghSyncTimerRef.current);
    }
    ghSyncTimerRef.current = window.setTimeout(() => {
      ghSyncTimerRef.current = null;
      syncUniverseToGitHub(user, next, `Atualização VDB2 Sports (${new Date().toISOString()})`)
        .then((res) => {
          if (res.ok) {
            setGhToast({ ok: true, msg: 'Guardado na nuvem e no GitHub', url: res.commitUrl });
            window.setTimeout(() => setGhToast(null), 5000);
          } else if (res.configured) {
            setGhToast({ ok: false, msg: res.message || 'Erro ao guardar no GitHub.' });
            window.setTimeout(() => setGhToast(null), 6500);
          }
        })
        .catch(() => {
          // Non-blocking background sync
        });
    }, 3000);
  };

  const handleUpdateUniverse = (next: UniverseData, preserveTimestamp = false) => {
    setUniverse(next);
    saveUniverse(next, preserveTimestamp);
    if (!preserveTimestamp) {
      scheduleCloudPublish(next);
      scheduleGitHubSync(next);
    }
  };

  const handleCoachAssigned = (teamId: string, coachName: string) => {
    setUniverse((prev) => {
      const next: UniverseData = {
        ...prev,
        updatedAt: new Date().toISOString(),
        teams: prev.teams.map((t) => (t.id === teamId ? { ...t, coach: coachName } : t)),
      };
      saveUniverse(next, true);
      if (isModerator) {
        scheduleCloudPublish(next);
        scheduleGitHubSync(next);
      }
      return next;
    });
    void refreshCoachesDirectory();
  };

  const navigate = (nextView: string) => {
    setView(nextView);
    if (nextView === 'direto') {
      setLiveSubView('hub');
    }
    try {
      window.history.replaceState(null, '', `#${nextView}`);
    } catch {
      // Ignore history errors
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const openTeamProfile = (teamId: string) => {
    navigate(`equipa:${encodeURIComponent(teamId)}`);
  };

  const openCoachProfile = (coachUid: string) => {
    void refreshCoachesDirectory();
    navigate(`treinador-perfil:${encodeURIComponent(coachUid)}`);
  };

  const openTacticsStudio = (teamId?: string) => {
    setTacticsTargetTeamId(teamId ?? null);
    navigate('taticas');
  };

  const openManager = (
    subTab: ManagerSubTab,
    compId?: string,
    year?: number,
    matchId?: string | null
  ) => {
    if (!isModerator) {
      setAccountOpen(true);
      return;
    }
    setManagerTarget({ subTab, compId, year, matchId: matchId ?? null, nonce: Date.now() });
    navigate('gerir');
  };

  const currentTeamId = view.startsWith('equipa:')
    ? decodeURIComponent(view.slice('equipa:'.length))
    : null;
  const currentTeam = currentTeamId
    ? universe.teams.find((t) => t.id === currentTeamId) ?? null
    : null;

  const currentCoachUid = view.startsWith('treinador-perfil:')
    ? decodeURIComponent(view.slice('treinador-perfil:'.length))
    : null;
  const currentCoach = currentCoachUid
    ? coachesDirectory.find((c) => c.uid === currentCoachUid) ?? null
    : null;

  const currentComp =
    !currentTeam && !currentCoach
      ? universe.competitions.find((c) => c.id === view) ?? null
      : null;

  const activeSection: NavSection =
    view === 'direto'
      ? 'direto'
      : view === 'noticias'
        ? 'noticias'
        : view === 'treinador'
          ? 'treinador'
          : view === 'taticas'
            ? 'taticas'
            : view === 'gerir'
              ? 'gerir'
              : view === 'clubes' || Boolean(currentTeam) || Boolean(currentCoach)
                ? 'clubes'
                : view === 'competicoes' || currentComp
                  ? 'competicoes'
                  : 'inicio';

  const L = TRANSLATIONS[lang];
  const R = RESTRICTED_COPY[lang];

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg)] text-[var(--ink)]">
      <Header
        activeSection={activeSection}
        onNavigate={navigate}
        lang={lang}
        onLangChange={setLang}
        theme={theme}
        onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
        branding={universe.branding}
        user={user}
        userProfile={userProfile}
        isModerator={isModerator}
        isApprovedCoach={isApprovedCoach}
        onOpenAccount={() => setAccountOpen(true)}
      />

      <main className="mx-auto w-full max-w-[1160px] flex-1 px-4 pb-16 pt-6 sm:px-6 sm:pt-8">
        {view === 'perfil' ? (
          <ProfileView
            lang={lang}
            mode="self"
            teams={universe.teams}
            onBack={() => navigate('inicio')}
            onRequireAuth={() => setAccountOpen(true)}
            onOpenCoachMail={() => navigate('treinador')}
            onOpenCoachTactics={() => openTacticsStudio()}
            onOpenCoachProfile={openCoachProfile}
          />
        ) : view === 'treinador' ? (
          <CoachMailView
            universe={universe}
            lang={lang}
            onBackToProfile={() => navigate('perfil')}
            onOpenTactics={() => openTacticsStudio()}
            onOpenCoachProfile={openCoachProfile}
            onCoachAssigned={handleCoachAssigned}
            onRequireAuth={() => setAccountOpen(true)}
          />
        ) : view === 'taticas' ? (
          <CoachTacticsView
            universe={universe}
            lang={lang}
            initialTeamId={tacticsTargetTeamId}
            onUpdateUniverse={(next) => {
              next.teams.forEach((t) => {
                if (t.tactics) tacticsOverridesRef.current[t.id] = t.tactics;
                if (t.philosophy) philosophiesRef.current[t.id] = t.philosophy;
              });
              handleUpdateUniverse(next);
            }}
            onOpenMail={() => navigate('treinador')}
            onBackToProfile={() => navigate('perfil')}
            onRequireAuth={() => setAccountOpen(true)}
          />
        ) : currentCoach ? (
          <CoachProfileView
            coach={currentCoach}
            universe={universe}
            coachesDirectory={coachesDirectory}
            lang={lang}
            onBack={() => navigate('clubes')}
            onSelectTeam={openTeamProfile}
            onSelectCoach={openCoachProfile}
            onOpenMail={() => navigate('treinador')}
            onOpenTactics={(teamId) => openTacticsStudio(teamId)}
            onRequireAuth={() => setAccountOpen(true)}
          />
        ) : view === 'moderador' ? (
          <ProfileView
            lang={lang}
            mode="moderator"
            onBack={() => navigate('inicio')}
            onRequireAuth={() => setAccountOpen(true)}
          />
        ) : currentTeam ? (
          <TeamProfileView
            universe={universe}
            team={currentTeam}
            lang={lang}
            coachesDirectory={coachesDirectory}
            onBack={() => navigate('clubes')}
            onSelectTeam={openTeamProfile}
            onSelectComp={(compId) => navigate(compId)}
            onSelectCoach={openCoachProfile}
            onOpenTacticsStudio={isModerator ? openTacticsStudio : undefined}
            onEditMatch={
              isModerator
                ? (compId, year, matchId) => openManager('matches', compId, year, matchId)
                : undefined
            }
            onUpdateUniverse={
              isModerator
                ? (next) => {
                    next.teams.forEach((t) => {
                      if (t.philosophy) philosophiesRef.current[t.id] = t.philosophy;
                    });
                    handleUpdateUniverse(next);
                  }
                : undefined
            }
            onRequireAuth={() => setAccountOpen(true)}
          />
        ) : currentComp ? (
          <CompetitionDetailView
            universe={universe}
            comp={currentComp}
            lang={lang}
            onBack={() => navigate('competicoes')}
            onSelectTeam={openTeamProfile}
            onEditEdition={
              isModerator
                ? (compId, year, matchId) => openManager('matches', compId, year, matchId ?? null)
                : undefined
            }
            onUpdateUniverse={isModerator ? handleUpdateUniverse : undefined}
          />
        ) : view === 'direto' ? (
          liveSubView === 'moderator' && isModerator ? (
            <LiveMatchesView
              universe={universe}
              lang={lang}
              isModerator
              panelMode="moderator"
              initialFixture={liveFixture}
              onBackToHub={() => setLiveSubView('hub')}
              onUpdateUniverse={handleUpdateUniverse}
              onSelectTeam={openTeamProfile}
            />
          ) : liveSubView === 'coach' && isApprovedCoach && coachApp?.assignedTeamId ? (
            <LiveMatchesView
              universe={universe}
              lang={lang}
              isModerator={false}
              panelMode="coach"
              coachTeamId={coachApp.assignedTeamId}
              initialFixture={liveFixture}
              onBackToHub={() => setLiveSubView('hub')}
              onUpdateUniverse={() => {}}
              onSelectTeam={openTeamProfile}
            />
          ) : (
            <LiveHubView
              universe={universe}
              lang={lang}
              onSelectTeam={openTeamProfile}
              onOpenModeratorPanel={(fx) => {
                if (!isModerator) return;
                setLiveFixture(fx ?? null);
                setLiveSubView('moderator');
              }}
              onOpenCoachPanel={(fx) => {
                if (!isApprovedCoach || !coachApp?.assignedTeamId) return;
                if (fx) {
                  const ed = universe.editions[`${fx.compId}-${fx.year}`];
                  const match = ed?.matches?.find((m) => m.id === fx.matchId);
                  if (
                    match &&
                    match.home !== coachApp.assignedTeamId &&
                    match.away !== coachApp.assignedTeamId
                  ) {
                    return;
                  }
                }
                setLiveFixture(fx ?? null);
                setLiveSubView('coach');
              }}
            />
          )
        ) : view === 'clubes' ? (
          <TeamsDirectoryView
            universe={universe}
            lang={lang}
            coachesDirectory={coachesDirectory}
            onSelectTeam={openTeamProfile}
            onSelectCoach={openCoachProfile}
            onOpenTeamManager={isModerator ? () => openManager('teams') : undefined}
            onRequireAuth={() => setAccountOpen(true)}
          />
        ) : view === 'competicoes' ? (
          <CompetitionsView
            universe={universe}
            lang={lang}
            onSelectComp={(compId) => navigate(compId)}
            onOpenTeamManager={isModerator ? () => openManager('teams') : undefined}
          />
        ) : view === 'noticias' ? (
          <NewsView
            universe={universe}
            lang={lang}
            onOpenNewsManager={isModerator ? () => openManager('news') : undefined}
          />
        ) : view === 'gerir' ? (
          isModerator ? (
            <DataManagerView
              key={managerTarget.nonce}
              universe={universe}
              lang={lang}
              initialSubTab={managerTarget.subTab}
              initialCompId={managerTarget.compId}
              initialYear={managerTarget.year}
              initialMatchId={managerTarget.matchId}
              onUpdateUniverse={(next) => {
                next.teams.forEach((t) => {
                  if (t.philosophy) philosophiesRef.current[t.id] = t.philosophy;
                });
                handleUpdateUniverse(next);
              }}
              onClearInitialMatch={() =>
                setManagerTarget((prev) => ({ ...prev, matchId: null }))
              }
              onOpenTacticsStudio={openTacticsStudio}
              onDirectoryChanged={() => void refreshCoachesDirectory()}
            />
          ) : (
            <section className="mx-auto max-w-lg rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-8 text-center space-y-4">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--tint2)] text-[var(--orange-ink)]">
                <Lock className="h-6 w-6" />
              </div>
              <h1 className="font-display text-2xl font-extrabold text-[var(--ink)]">
                {R.title}
              </h1>
              <p className="text-sm leading-relaxed text-[var(--muted)]">{R.body}</p>
              <button
                type="button"
                onClick={() => setAccountOpen(true)}
                className="inline-flex items-center gap-2 rounded-xl bg-[var(--yellow)] px-5 py-2.5 text-sm font-bold text-[var(--on-accent)] hover:brightness-95 cursor-pointer"
              >
                <Shield className="h-4 w-4" />
                <span>{R.cta}</span>
              </button>
            </section>
          )
        ) : (
          <HomeView
            universe={universe}
            lang={lang}
            onSelectComp={(compId) => navigate(compId)}
            onSelectTeam={openTeamProfile}
            onNavigate={navigate}
            canManage={isModerator}
            onEditMatch={
              isModerator
                ? (compId, year, matchId) => openManager('matches', compId, year, matchId)
                : undefined
            }
          />
        )}
      </main>

      <footer className="border-t border-[var(--line)] py-6 text-xs text-[var(--muted)]">
        <div className="mx-auto flex max-w-[1160px] flex-wrap items-center justify-between gap-3 px-4 sm:px-6">
          <span>{L.notePrefix}</span>
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => navigate('moderador')}
              className="inline-flex items-center gap-1 font-semibold text-[var(--ink)] hover:text-[var(--orange)] hover:underline cursor-pointer whitespace-nowrap"
            >
              <Shield className="h-3.5 w-3.5 text-[var(--orange)]" />
              <span>{R.modLink}</span>
            </button>
            {isModerator && (
              <button
                type="button"
                onClick={() => openManager('github')}
                className="font-semibold text-[var(--orange-ink)] hover:underline cursor-pointer whitespace-nowrap"
              >
                {L.manager.subTabs.github}
              </button>
            )}
          </div>
        </div>
      </footer>

      {accountOpen && (
        <AccountModal
          lang={lang}
          universe={universe}
          onUpdateUniverse={handleUpdateUniverse}
          onOpenProfile={() => navigate('perfil')}
          onClose={() => setAccountOpen(false)}
        />
      )}

      {isModerator && ghToast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-2.5 rounded-xl border px-4 py-2.5 text-xs font-bold shadow-lg ${
            ghToast.ok
              ? 'border-emerald-500/40 bg-[var(--surface)] text-emerald-700 dark:text-emerald-300'
              : 'border-[var(--orange)]/50 bg-[var(--surface)] text-[var(--orange-ink)]'
          }`}
        >
          <span>{ghToast.msg}</span>
          {ghToast.url && (
            <a
              href={ghToast.url}
              target="_blank"
              rel="noopener noreferrer"
              className="underline"
            >
              Ver
            </a>
          )}
        </div>
      )}
    </div>
  );
}
