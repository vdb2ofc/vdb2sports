/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef, useState } from 'react';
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
import { loadPublicWorld } from './lib/cloudSync';
import type { Lang, Theme, UniverseData } from './types/sports';
import { CompetitionDetailView } from './views/CompetitionDetailView';
import { CompetitionsView } from './views/CompetitionsView';
import { DataManagerView, type ManagerSubTab } from './views/DataManagerView';
import { HomeView } from './views/HomeView';
import { LiveMatchesView } from './views/LiveMatchesView';
import { NewsView } from './views/NewsView';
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

export default function App() {
  const { user, isModerator } = useAuth();
  const [universe, setUniverse] = useState<UniverseData>(() => loadUniverse());
  const [lang, setLang] = useState<Lang>(() => getInitialLang());
  const [theme, setTheme] = useState<Theme>(() => getInitialTheme());
  const [view, setView] = useState<string>(() => getHashView());
  const [accountOpen, setAccountOpen] = useState(false);
  const publicSyncRanRef = useRef(false);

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
    const onHash = () => {
      setView(getHashView());
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    if (publicSyncRanRef.current) return;
    publicSyncRanRef.current = true;
    let active = true;
    const baseline = universe;
    loadPublicWorld(baseline)
      .then((pub) => {
        if (!active || !pub || pub.teams.length === 0) return;
        const pubTs = pub.updatedAt ? Date.parse(pub.updatedAt) : NaN;
        const localTs = baseline.updatedAt ? Date.parse(baseline.updatedAt) : NaN;
        if (Number.isFinite(pubTs) && (!Number.isFinite(localTs) || pubTs > localTs)) {
          const cleaned = reconcileGroupsWithFormat(deduplicateTeams(pub).data).data;
          setUniverse(cleaned);
          saveUniverse(cleaned, true);
        }
      })
      .catch(() => {
        // Ignore public sync failures when offline or before first publish
      });
    return () => {
      active = false;
    };
  }, []);

  const handleUpdateUniverse = (next: UniverseData, preserveTimestamp = false) => {
    setUniverse(next);
    saveUniverse(next, preserveTimestamp);
  };

  const navigate = (nextView: string) => {
    setView(nextView);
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

  const openManager = (
    subTab: ManagerSubTab,
    compId?: string,
    year?: number,
    matchId?: string | null
  ) => {
    setManagerTarget({ subTab, compId, year, matchId: matchId ?? null, nonce: Date.now() });
    navigate('gerir');
  };

  const currentTeamId = view.startsWith('equipa:')
    ? decodeURIComponent(view.slice('equipa:'.length))
    : null;
  const currentTeam = currentTeamId
    ? universe.teams.find((t) => t.id === currentTeamId) ?? null
    : null;
  const currentComp = !currentTeam ? universe.competitions.find((c) => c.id === view) ?? null : null;

  const activeSection: NavSection =
    view === 'direto'
      ? 'direto'
      : view === 'noticias'
        ? 'noticias'
        : view === 'gerir'
          ? 'gerir'
          : view === 'clubes' || Boolean(currentTeam)
            ? 'clubes'
            : view === 'competicoes' || currentComp
              ? 'competicoes'
              : 'inicio';

  const L = TRANSLATIONS[lang];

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
        isModerator={isModerator}
        onOpenAccount={() => setAccountOpen(true)}
      />

      <main className="mx-auto w-full max-w-[1160px] flex-1 px-4 pb-16 pt-6 sm:px-6 sm:pt-8">
        {currentTeam ? (
          <TeamProfileView
            universe={universe}
            team={currentTeam}
            lang={lang}
            onBack={() => navigate('clubes')}
            onSelectTeam={openTeamProfile}
            onSelectComp={(compId) => navigate(compId)}
            onEditMatch={(compId, year, matchId) =>
              openManager('matches', compId, year, matchId)
            }
            onUpdateUniverse={handleUpdateUniverse}
            onRequireAuth={() => setAccountOpen(true)}
          />
        ) : currentComp ? (
          <CompetitionDetailView
            universe={universe}
            comp={currentComp}
            lang={lang}
            onBack={() => navigate('competicoes')}
            onSelectTeam={openTeamProfile}
            onEditEdition={(compId, year, matchId) =>
              openManager('matches', compId, year, matchId ?? null)
            }
            onUpdateUniverse={handleUpdateUniverse}
          />
        ) : view === 'direto' ? (
          <LiveMatchesView
            universe={universe}
            lang={lang}
            onUpdateUniverse={handleUpdateUniverse}
            onSelectTeam={openTeamProfile}
          />
        ) : view === 'clubes' ? (
          <TeamsDirectoryView
            universe={universe}
            lang={lang}
            onSelectTeam={openTeamProfile}
            onOpenTeamManager={() => openManager('teams')}
            onRequireAuth={() => setAccountOpen(true)}
          />
        ) : view === 'competicoes' ? (
          <CompetitionsView
            universe={universe}
            lang={lang}
            onSelectComp={(compId) => navigate(compId)}
            onOpenTeamManager={() => openManager('teams')}
          />
        ) : view === 'noticias' ? (
          <NewsView
            universe={universe}
            lang={lang}
            onOpenNewsManager={() => openManager('news')}
          />
        ) : view === 'gerir' ? (
          <DataManagerView
            key={managerTarget.nonce}
            universe={universe}
            lang={lang}
            initialSubTab={managerTarget.subTab}
            initialCompId={managerTarget.compId}
            initialYear={managerTarget.year}
            initialMatchId={managerTarget.matchId}
            onUpdateUniverse={handleUpdateUniverse}
            onClearInitialMatch={() =>
              setManagerTarget((prev) => ({ ...prev, matchId: null }))
            }
          />
        ) : (
          <HomeView
            universe={universe}
            lang={lang}
            onSelectComp={(compId) => navigate(compId)}
            onSelectTeam={openTeamProfile}
            onNavigate={navigate}
            onEditMatch={(compId, year, matchId) =>
              openManager('matches', compId, year, matchId)
            }
          />
        )}
      </main>

      <footer className="border-t border-[var(--line)] py-6 text-xs text-[var(--muted)]">
        <div className="mx-auto flex max-w-[1160px] flex-wrap items-center justify-between gap-3 px-4 sm:px-6">
          <span>{L.notePrefix}</span>
          <button
            type="button"
            onClick={() => openManager('github')}
            className="font-semibold text-[var(--orange-ink)] hover:underline cursor-pointer whitespace-nowrap"
          >
            {L.manager.subTabs.github}
          </button>
        </div>
      </footer>

      {accountOpen && (
        <AccountModal
          lang={lang}
          universe={universe}
          onUpdateUniverse={handleUpdateUniverse}
          onClose={() => setAccountOpen(false)}
        />
      )}
    </div>
  );
}
