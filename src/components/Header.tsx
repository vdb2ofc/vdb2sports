import { useEffect, useState } from 'react';
import { Moon, Shield, Sun, User } from 'lucide-react';
import { TRANSLATIONS } from '../i18n/translations';
import type { Lang, SiteBranding, Theme } from '../types/sports';

export type NavSection =
  | 'inicio'
  | 'direto'
  | 'competicoes'
  | 'clubes'
  | 'noticias'
  | 'treinador'
  | 'taticas'
  | 'gerir';

interface HeaderUser {
  displayName?: string | null;
  email?: string | null;
  photoURL?: string | null;
}

interface HeaderProfile {
  displayName?: string;
  photoURL?: string;
}

interface HeaderProps {
  activeSection: NavSection;
  onNavigate: (view: string) => void;
  lang: Lang;
  onLangChange: (lang: Lang) => void;
  theme: Theme;
  onToggleTheme: () => void;
  branding?: SiteBranding;
  user?: HeaderUser | null;
  userProfile?: HeaderProfile | null;
  isModerator?: boolean;
  isApprovedCoach?: boolean;
  onOpenAccount: () => void;
}

export function Header({
  activeSection,
  onNavigate,
  lang,
  onLangChange,
  theme,
  onToggleTheme,
  branding,
  user,
  userProfile,
  isModerator,
  isApprovedCoach,
  onOpenAccount,
}: HeaderProps) {
  const L = TRANSLATIONS[lang];
  const [logoFailed, setLogoFailed] = useState(false);

  useEffect(() => {
    setLogoFailed(false);
  }, [branding?.siteLogoUrl]);

  const links: { key: NavSection; label: string; live?: boolean }[] = [
    { key: 'inicio', label: L.nav.inicio },
    { key: 'direto', label: L.nav.direto, live: true },
    { key: 'competicoes', label: L.nav.competicoes },
    { key: 'clubes', label: L.nav.clubes },
    { key: 'noticias', label: L.nav.noticias },
    ...(isApprovedCoach || isModerator
      ? [
          {
            key: 'treinador' as NavSection,
            label: lang === 'en' ? 'Coach Mail' : lang === 'es' ? 'Correo' : 'Email',
          },
          {
            key: 'taticas' as NavSection,
            label: lang === 'en' ? 'Tactics' : lang === 'es' ? 'Tácticas' : 'Táticas',
          },
        ]
      : []),
    ...(isModerator ? [{ key: 'gerir' as NavSection, label: L.nav.gerir }] : []),
  ];

  const siteName = branding?.siteName?.trim() || 'Mundo Desportivo';
  const avatarUrl = userProfile?.photoURL || user?.photoURL;
  const accountLabel = user
    ? userProfile?.displayName || user.displayName || user.email?.split('@')[0] || 'Conta'
    : lang === 'en'
      ? 'Sign in'
      : lang === 'es'
        ? 'Entrar'
        : 'Entrar';

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--line)] bg-[var(--bg)]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-[1160px] flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-2.5 sm:px-6 md:flex-nowrap md:gap-8">
        {/* Zone 1: Brand wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('inicio')}
          className="inline-flex shrink-0 items-center gap-2.5 whitespace-nowrap font-display text-xl font-extrabold tracking-tight text-[var(--ink)] cursor-pointer"
        >
          {branding?.siteLogoUrl && !logoFailed ? (
            <img
              src={branding.siteLogoUrl}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              onError={() => setLogoFailed(true)}
              className="h-7 w-7 shrink-0 rounded-full object-contain bg-white ring-1 ring-black/10"
            />
          ) : (
            <svg viewBox="0 0 32 32" aria-hidden="true" className="h-7 w-7 shrink-0">
              <circle cx="16" cy="16" r="15" fill="#FFC72C" />
              <circle cx="21" cy="11" r="9" fill="#FF7A1A" />
            </svg>
          )}
          <span>{siteName}</span>
        </button>

        {/* Zone 2: Primary nav links */}
        <nav
          aria-label="Menu"
          className="order-3 flex w-full items-center gap-1 overflow-x-auto pb-0.5 md:order-0 md:w-auto md:gap-6 md:overflow-visible md:pb-0 thin-scroll"
        >
          {links.map((item) => {
            const active = activeSection === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => onNavigate(item.key)}
                aria-current={active ? 'page' : undefined}
                className={`relative inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap px-2 py-1.5 text-sm font-semibold transition-colors md:px-0 cursor-pointer ${
                  active
                    ? 'text-[var(--ink)] after:absolute after:inset-x-0 after:-bottom-0.5 after:h-[2.5px] after:rounded-full after:bg-[var(--orange)]'
                    : 'text-[var(--muted)] hover:text-[var(--ink)]'
                }`}
              >
                {item.live && (
                  <span
                    aria-hidden="true"
                    className="h-1.5 w-1.5 shrink-0 rounded-full bg-red-500 animate-pulse"
                  />
                )}
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Language, Theme & Account controls */}
        <div className="flex shrink-0 items-center gap-2">
          <div
            role="group"
            aria-label="Idioma / Language"
            className="inline-flex items-center rounded-lg bg-[var(--tint)] p-0.5"
          >
            {(['pt', 'en', 'es'] as Lang[]).map((code) => {
              const selected = lang === code;
              return (
                <button
                  key={code}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => onLangChange(code)}
                  className={`shrink-0 whitespace-nowrap rounded-md px-2 py-1 text-[11px] font-bold uppercase tracking-wide transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[var(--surface)] text-[var(--ink)] shadow-xs'
                      : 'text-[var(--muted)] hover:text-[var(--ink)]'
                  }`}
                >
                  {code}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? L.themeLight : L.themeDark}
            title={theme === 'dark' ? L.themeLight : L.themeDark}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--orange)] transition-colors cursor-pointer"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={onOpenAccount}
            title={accountLabel}
            aria-label={accountLabel}
            className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 text-xs font-bold text-[var(--ink)] hover:border-[var(--orange)] transition-colors cursor-pointer whitespace-nowrap"
          >
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt=""
                referrerPolicy="no-referrer"
                className="h-5 w-5 rounded-full object-cover ring-1 ring-black/10"
              />
            ) : (
              <User className="h-3.5 w-3.5 text-[var(--orange)]" />
            )}
            <span className="hidden max-w-[96px] truncate sm:inline">{accountLabel}</span>
            {isModerator && (
              <Shield className="h-3 w-3 shrink-0 text-[var(--orange)]" aria-label="Moderator" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
