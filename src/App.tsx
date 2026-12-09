/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React, { useEffect, useState } from 'react';
import { Bell, BookOpen, Briefcase, Compass, Menu, Moon, Scale, Sun, X } from 'lucide-react';
import { AppProvider, useApp } from './contexts/AppContext';
import { PublicWorkspace, type MatterRecord } from './components/PublicWorkspace';
import { PremiumShowcaseWorkspace } from './components/PremiumShowcaseWorkspace';
import { WelcomeAndAuthGate } from './components/WelcomeAndAuthGate';
import { AppMenuDrawer, type MenuTab } from './components/AppMenuDrawer';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';
import { UI_TEXT, type Lang } from './lib/i18n';

type TopRoute = 'public' | 'areas' | 'track' | 'pro';

const NeethiShell: React.FC = () => {
  const {
    lang,
    setLang,
    theme,
    toggleTheme,
    user,
    profile,
    authError,
    clearAuthError,
    unreadNotificationsCount,
  } = useApp();
  const t = UI_TEXT[lang];

  const [gatePassed, setGatePassed] = useState(false);
  const [route, setRoute] = useState<TopRoute>('public');
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuTab, setMenuTab] = useState<MenuTab>('general');
  const [resumeMatter, setResumeMatter] = useState<MatterRecord | null>(null);
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  useEffect(() => {
    const handler = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handler);
    return () => window.removeEventListener('gmp-quota-exceeded', handler);
  }, []);

  // Reset gate if signed out
  useEffect(() => {
    if (!user) {
      setGatePassed(false);
    }
  }, [user]);

  const handleNavigate = (nextRoute: TopRoute) => {
    setRoute(nextRoute);
    if (nextRoute === 'areas') {
      requestAnimationFrame(() => {
        document.getElementById('legal-areas-grid')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    } else if (nextRoute === 'public') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  if (!gatePassed || !user || !profile?.pdpaConsentAt) {
    return (
      <>
        {mapsQuotaExceeded && (
          <div className="bg-zinc-950 text-white px-4 py-2 text-xs text-center border-b border-zinc-800">
            Google Maps demo quota exceeded.{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noreferrer"
              className="underline font-semibold"
            >
              View Google Maps AI Studio quota guide
            </a>
          </div>
        )}
        <WelcomeAndAuthGate onEnteredHome={() => setGatePassed(true)} />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-950 dark:bg-zinc-950 dark:text-zinc-100">
      {/* Tier 1: Global Google Maps Platform Demo Key Quota Banner */}
      {mapsQuotaExceeded && (
        <div className="bg-amber-950 text-amber-100 px-4 py-2 text-xs flex items-center justify-between gap-3 no-print">
          <span>
            Google Maps Platform demo quota reached (100 req/day limit).{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noreferrer"
              className="underline font-semibold"
            >
              Upgrade key or learn more
            </a>
          </span>
          <button
            type="button"
            onClick={() => setMapsQuotaExceeded(false)}
            aria-label="Dismiss maps quota alert"
            className="p-0.5 hover:opacity-80"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 border-b border-zinc-200 dark:border-zinc-800 bg-white/95 dark:bg-zinc-950/95 backdrop-blur-md no-print">
        <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-6 px-4 md:px-6">
          {/* Zone 1: Brand + Tagline */}
          <button
            type="button"
            onClick={() => setRoute('public')}
            className="flex items-center gap-2.5 text-base font-bold tracking-tight text-zinc-950 dark:text-white whitespace-nowrap shrink-0"
          >
            <img
              src="/assets/aistudio/Logo_34ee5143.jpg"
              alt="Neethi"
              referrerPolicy="no-referrer"
              className="h-7 w-7 rounded object-cover"
            />
            <span>{t.brand}</span>
          </button>

          {/* Zone 2: Navigation Links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-zinc-600 dark:text-zinc-400">
            {(
              [
                ['public', t.navPublic],
                ['areas', t.navAreas],
                ['track', t.navTrack],
                ['pro', t.navPro],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => handleNavigate(key)}
                className={`py-1 transition-colors whitespace-nowrap shrink-0 hover:text-zinc-950 dark:hover:text-white ${
                  route === key
                    ? 'border-b-2 border-zinc-950 font-semibold text-zinc-950 dark:border-white dark:text-white'
                    : ''
                }`}
              >
                {label}
              </button>
            ))}
          </nav>

          {/* Zone 3: Notification Bell + App Menu Button */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setMenuTab('notifications');
                setMenuOpen(true);
              }}
              aria-label="Open notifications"
              className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-900"
            >
              <Bell className="h-4 w-4" />
              {unreadNotificationsCount > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
                  {unreadNotificationsCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setMenuTab('general');
                setMenuOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-950 dark:bg-white px-3.5 py-1.5 text-xs font-semibold text-white dark:text-zinc-950 hover:opacity-90 whitespace-nowrap"
            >
              <Menu className="h-3.5 w-3.5" />
              <span>Menu</span>
            </button>
          </div>
        </div>
      </header>

      {/* Utility Strip: Language Switch (EN | සිංහල | தமிழ்), Theme & PWA Install */}
      <div className="border-b border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/70 no-print">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-2 md:px-6">
          <div className="flex items-center gap-1 rounded-lg bg-zinc-100 dark:bg-zinc-800 p-0.5">
            {(
              [
                ['en', 'English'],
                ['si', 'සිංහල'],
                ['ta', 'தமிழ்'],
              ] as const
            ).map(([code, label]) => (
              <button
                key={code}
                type="button"
                onClick={() => setLang(code as Lang)}
                className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                  lang === code
                    ? 'bg-white text-zinc-950 shadow-sm dark:bg-zinc-950 dark:text-white'
                    : 'text-zinc-600 hover:text-zinc-950 dark:text-zinc-300 dark:hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden lg:inline text-[11px] text-zinc-500">{t.tagline}</span>
            <PWAInstallButton />
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-700 dark:text-zinc-200"
            >
              {theme === 'light' ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>
      </div>

      {authError && (
        <div className="mx-auto mt-3 max-w-[1440px] px-4 md:px-6 no-print">
          <div className="flex items-center justify-between gap-3 rounded-lg border border-red-300 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-4 py-2.5 text-xs text-red-700 dark:text-red-300">
            <span>{authError}</span>
            <button
              type="button"
              onClick={clearAuthError}
              aria-label="Dismiss alert"
              className="rounded p-1 hover:bg-red-100 dark:hover:bg-red-900/50"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Main Content View */}
      {route === 'pro' ? (
        <PremiumShowcaseWorkspace />
      ) : (
        <PublicWorkspace
          activeSubTab={route === 'track' ? 'track' : 'areas'}
          resumeMatter={resumeMatter}
          onClearResumeMatter={() => setResumeMatter(null)}
        />
      )}

      {/* Application Menu Drawer */}
      <AppMenuDrawer
        open={menuOpen}
        initialTab={menuTab}
        onClose={() => setMenuOpen(false)}
        onResumeMatter={(m) => {
          setRoute('public');
          setResumeMatter(m);
        }}
      />

      {/* Mobile Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 grid h-14 grid-cols-4 border-t border-zinc-200 dark:border-zinc-800 bg-white/95 dark:bg-zinc-950/95 backdrop-blur-md md:hidden no-print">
        {(
          [
            ['public', t.navPublic, <Scale className="h-4 w-4" />],
            ['areas', t.navAreas, <BookOpen className="h-4 w-4" />],
            ['track', t.navTrack, <Compass className="h-4 w-4" />],
            ['pro', t.navPro, <Briefcase className="h-4 w-4" />],
          ] as const
        ).map(([key, label, icon]) => (
          <button
            key={key}
            type="button"
            onClick={() => handleNavigate(key)}
            className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
              route === key ? 'text-zinc-950 dark:text-white font-bold' : 'text-zinc-500'
            }`}
          >
            {icon}
            <span className="truncate max-w-[78px]">{label}</span>
          </button>
        ))}
      </nav>

      <OfflineIndicator lang={lang} />
    </div>
  );
};

export default function App() {
  return (
    <AppProvider>
      <NeethiShell />
    </AppProvider>
  );
}
