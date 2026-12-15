/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React, { useEffect, useState } from 'react';
import { AlertTriangle, Bell, Briefcase, Clock, Menu, Moon, Scale, Sun, X } from 'lucide-react';
import { AppProvider, useApp, type AppNotification } from './contexts/AppContext';
import { PublicWorkspace, type MatterRecord } from './components/PublicWorkspace';
import { PremiumShowcaseWorkspace } from './components/PremiumShowcaseWorkspace';
import { WelcomeAndAuthGate } from './components/WelcomeAndAuthGate';
import { AppMenuDrawer, type MenuTab } from './components/AppMenuDrawer';
import { NotificationPanel } from './components/NotificationPanel';
import { ChatbotWidget } from './components/ChatbotWidget';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';
import { useLiveDateTime } from './lib/datetime';
import { UI_TEXT, type Lang } from './lib/i18n';
import { BILLING_CYCLES, getSubscriptionStatus } from './lib/pricing-and-districts';

type TopRoute = 'public' | 'pro';

const NeethiShell: React.FC = () => {
  const {
    lang,
    setLang,
    theme,
    toggleTheme,
    isAuthenticated,
    profile,
    authError,
    clearAuthError,
    unreadNotificationsCount,
    markNotificationRead,
    apiFetch,
    refreshProfile,
  } = useApp();
  const t = UI_TEXT[lang];
  const liveClock = useLiveDateTime(lang);
  const subStatus = getSubscriptionStatus(profile || {});

  // Welcome Screen shows on EVERY app opening: 7s on first-ever open, 5s default thereafter
  const [showWelcomeSplash, setShowWelcomeSplash] = useState(true);
  const [gatePassed, setGatePassed] = useState(false);
  const [route, setRoute] = useState<TopRoute>('public');
  const [proSectionRequest, setProSectionRequest] = useState<string>('practice');
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuTab, setMenuTab] = useState<MenuTab>('general');
  const [bellOpen, setBellOpen] = useState(false);
  const [resumeMatter, setResumeMatter] = useState<MatterRecord | null>(null);
  const [deletedMatterId, setDeletedMatterId] = useState<number | null>(null);
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);
  const [ackBusy, setAckBusy] = useState(false);

  const handleAckExpiryBanner = async () => {
    setAckBusy(true);
    try {
      await apiFetch('/api/me/ack-expiry-notice', { method: 'POST' });
      await refreshProfile();
    } catch {
      // ignore transient dismiss failure
    } finally {
      setAckBusy(false);
    }
  };

  useEffect(() => {
    let durationMs = 5000;
    try {
      const seen = window.localStorage.getItem('neethi_welcome_seen');
      if (!seen) {
        durationMs = 7000;
        window.localStorage.setItem('neethi_welcome_seen', '1');
      }
    } catch {
      durationMs = 5000;
    }
    const timer = window.setTimeout(() => {
      setShowWelcomeSplash(false);
    }, durationMs);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    const handler = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handler);
    return () => window.removeEventListener('gmp-quota-exceeded', handler);
  }, []);

  // Reset gate and default route cleanly on sign-out or expired status check
  useEffect(() => {
    if (!isAuthenticated) {
      setGatePassed(false);
      setBellOpen(false);
      setMenuOpen(false);
      setRoute('public');
    }
  }, [isAuthenticated]);

  const handleNavigate = (nextRoute: TopRoute) => {
    setRoute(nextRoute);
    setBellOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavigateNotification = async (n: AppNotification) => {
    markNotificationRead(n.id);
    setBellOpen(false);

    if (n.actionTarget === 'menu:subscription' || n.kind === 'premium_activation' || n.kind === 'refund') {
      setMenuTab('subscription');
      setMenuOpen(true);
      return;
    }
    if (n.actionTarget === 'menu:queries' || n.kind === 'user_query') {
      setMenuTab('tokens');
      setMenuOpen(true);
      return;
    }
    if (n.kind === 'subscription_expiry' || n.kind === 'subscription_expiry_expired') {
      setProSectionRequest('fee-builder');
      setRoute('pro');
      setMenuOpen(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (n.matterId || n.actionTarget?.startsWith('matter:')) {
      const stepMatch = n.actionTarget?.match(/^matter:(\d+)$/);
      const targetStep = stepMatch ? Number(stepMatch[1]) : undefined;
      try {
        const list = await apiFetch<MatterRecord[]>('/api/matters');
        const found = n.matterId ? list.find((m) => m.id === n.matterId) : list[0];
        if (found) {
          setRoute('public');
          setMenuOpen(false);
          setResumeMatter(
            targetStep ? { ...found, activeWindow: targetStep } : found
          );
          window.scrollTo({ top: 0, behavior: 'smooth' });
          return;
        }
      } catch {
        // fallback below
      }
    }

    setRoute('public');
    setMenuOpen(false);
  };

  if (showWelcomeSplash) {
    return (
      <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black text-white px-6 select-none">
        <div className="flex flex-col items-center text-center max-w-md animate-[fadeIn_0.5s_ease-out]">
          <img
            src="/assets/aistudio/Logo-square_c1450035.png"
            alt="Neethi"
            referrerPolicy="no-referrer"
            className="h-24 w-24 rounded-xl object-cover border border-zinc-800 shadow-2xl mb-6"
          />
          <h1 className="text-4xl font-bold tracking-tight text-white">NEETHI</h1>
          <p className="mt-2 text-base font-medium tracking-wide text-zinc-300">Know your right. Claim it.</p>
          <p className="mt-6 text-xs text-zinc-500">Sri Lanka · English · සිංහල · தமிழ்</p>
          <p className="mt-2 text-[11px] font-mono text-zinc-400">{liveClock.fullStamp}</p>
        </div>
      </div>
    );
  }

  if (!gatePassed || !isAuthenticated || !profile?.pdpaConsentAt) {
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
      {/* Global Google Maps Platform Demo Key Quota Banner */}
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

      {/* Centered Logo & Navigation Tabs Header */}
      <header className="sticky top-0 z-30 border-b border-zinc-200 dark:border-zinc-800 bg-white/95 dark:bg-zinc-950/95 backdrop-blur-md no-print">
        <div className="mx-auto max-w-[1600px] px-3 sm:px-6 pt-2.5 pb-1.5">
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
            {/* Left Balance Spacer */}
            <div className="hidden sm:flex items-center text-[11px] font-medium text-zinc-500 truncate">
              {t.tagline}
            </div>
            <div className="sm:hidden" />

            {/* Centered Enlarged Logo & Name */}
            <button
              type="button"
              onClick={() => handleNavigate('public')}
              className="flex items-center justify-center gap-2.5 px-2 py-1 text-zinc-950 dark:text-white whitespace-nowrap"
            >
              <img
                src="/assets/aistudio/Logo-square_c1450035.png"
                alt="Neethi"
                referrerPolicy="no-referrer"
                className="h-9 w-9 sm:h-10 sm:w-10 rounded-lg object-cover border border-zinc-200 dark:border-zinc-800 shadow-xs"
              />
              <span className="text-lg sm:text-xl font-extrabold tracking-tight">{t.brand}</span>
            </button>

            {/* Right: Bell Notifications + App Menu Button */}
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                data-bell-trigger="true"
                onClick={() => setBellOpen((prev) => !prev)}
                aria-label="Open notifications panel"
                aria-expanded={bellOpen}
                className={`relative inline-flex h-10 w-10 items-center justify-center rounded-lg border transition-colors ${
                  bellOpen
                    ? 'border-zinc-950 bg-zinc-950 text-white dark:border-white dark:bg-white dark:text-zinc-950'
                    : 'border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-900'
                }`}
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
                  setBellOpen(false);
                  setMenuTab('general');
                  setMenuOpen(true);
                }}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-zinc-950 dark:bg-white px-3.5 text-xs font-semibold text-white dark:text-zinc-950 hover:opacity-90 whitespace-nowrap"
              >
                <Menu className="h-3.5 w-3.5" />
                <span>Menu</span>
              </button>
            </div>
          </div>

          {/* Centered Public Tier | Premium Tier Tabs Directly Under Centered Logo */}
          <nav
            aria-label="Primary Tier Switcher"
            className="mt-1.5 flex items-center justify-center gap-6 sm:gap-10 border-t border-zinc-100 dark:border-zinc-900 pt-1.5 text-xs sm:text-sm font-medium text-zinc-600 dark:text-zinc-400"
          >
            {(
              [
                ['public', t.navPublic, <Scale className="h-3.5 w-3.5 shrink-0" />],
                ['pro', t.navPro, <Briefcase className="h-3.5 w-3.5 shrink-0" />],
              ] as const
            ).map(([key, label, icon]) => (
              <button
                key={key}
                type="button"
                onClick={() => handleNavigate(key)}
                className={`inline-flex items-center gap-1.5 py-1.5 px-2 transition-colors whitespace-nowrap shrink-0 hover:text-zinc-950 dark:hover:text-white ${
                  route === key
                    ? 'border-b-2 border-zinc-950 font-bold text-zinc-950 dark:border-white dark:text-white'
                    : ''
                }`}
              >
                {icon}
                <span>{label}</span>
              </button>
            ))}
          </nav>
        </div>
      </header>

      {/* Utility Strip: Language Switch, Live Synced Calendar & Time, PWA, Theme */}
      <div className="border-b border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/70 no-print">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-2.5 px-3 py-2 sm:px-6">
          <div className="flex items-center gap-3 flex-wrap">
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

            <div className="inline-flex items-center gap-1.5 rounded-md border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-2.5 py-1 text-[11px] font-mono text-zinc-700 dark:text-zinc-300">
              <Clock className="h-3 w-3 shrink-0" />
              <span>{liveClock.fullStamp}</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden xl:inline text-[11px] text-zinc-500">{t.tagline}</span>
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

      {subStatus.showRenewalBanner && (
        <div className="mx-auto mt-3 max-w-[1440px] px-4 md:px-6 no-print">
          <div
            className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs ${
              subStatus.isExpired
                ? 'border-red-300 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-red-900 dark:text-red-200'
                : 'border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-amber-950 dark:text-amber-200'
            }`}
          >
            <div className="flex items-start gap-2.5 min-w-0">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <div className="font-bold">
                  {subStatus.isExpired
                    ? 'Subscription Expired - Paid Desks & Add-ons Paused'
                    : `Renewal Notice - ${subStatus.daysRemaining} Day(s) Remaining (${BILLING_CYCLES[subStatus.cycle].labelEn})`}
                </div>
                <div className="font-mono tabular-nums text-[11px] opacity-90">
                  Expiry Date: {subStatus.expiresAtIso?.slice(0, 10) || ''} | Active: {subStatus.activeDesks.length} Desk(s), {subStatus.activeAddons.length} Add-on(s)
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setProSectionRequest('fee-builder');
                  setRoute('pro');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="rounded-md bg-zinc-950 dark:bg-white px-3 py-1.5 text-[11px] font-semibold text-white dark:text-zinc-950 hover:opacity-90"
              >
                Renew Now
              </button>
              {!subStatus.isExpired && (
                <button
                  type="button"
                  disabled={ackBusy}
                  onClick={handleAckExpiryBanner}
                  aria-label="Dismiss 7-day renewal reminder"
                  className="rounded-md border border-amber-400 dark:border-amber-700 px-2.5 py-1.5 text-[11px] font-semibold hover:bg-amber-100 dark:hover:bg-amber-900/40"
                >
                  Dismiss
                </button>
              )}
            </div>
          </div>
        </div>
      )}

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
      <div className="pb-20 md:pb-6">
        {route === 'pro' ? (
          <PremiumShowcaseWorkspace
            requestedSection={proSectionRequest}
            onReturnToPublic={() => handleNavigate('public')}
          />
        ) : (
          <PublicWorkspace
            activeSubTab="areas"
            resumeMatter={resumeMatter}
            onClearResumeMatter={() => setResumeMatter(null)}
            deletedMatterId={deletedMatterId}
            onClearDeletedMatter={() => setDeletedMatterId(null)}
          />
        )}
      </div>

      {/* Standalone User Notification Panel (separate from Menu Drawer) */}
      <NotificationPanel
        open={bellOpen}
        onClose={() => setBellOpen(false)}
        onNavigateNotification={handleNavigateNotification}
      />

      {/* Application Menu Drawer (retains merged Notifications tab inside Menu) */}
      <AppMenuDrawer
        open={menuOpen}
        initialTab={menuTab}
        onClose={() => setMenuOpen(false)}
        onResumeMatter={(m) => {
          setRoute('public');
          setResumeMatter(m);
        }}
        onMatterDeleted={(id) => setDeletedMatterId(id)}
        onNavigateProSection={(sectionKey) => {
          setProSectionRequest(sectionKey);
          setRoute('pro');
        }}
        onNavigateNotification={handleNavigateNotification}
      />

      {/* Floating Responsive AI Assistant (Neethi AI / Neethi AI Pro) */}
      <ChatbotWidget tier={route === 'pro' ? 'premium' : 'public'} />

      {/* Mobile Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 z-30 grid h-14 grid-cols-2 border-t border-zinc-200 dark:border-zinc-800 bg-white/95 dark:bg-zinc-950/95 backdrop-blur-md md:hidden no-print">
        {(
          [
            ['public', t.navPublic, <Scale className="h-4 w-4" />],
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
            <span className="truncate max-w-[120px]">{label}</span>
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
