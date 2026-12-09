import React, { useEffect, useState } from 'react';
import { ArrowRight, CheckSquare, Globe, ShieldCheck } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { UI_TEXT, type Lang } from '../lib/i18n';

interface WelcomeAndAuthGateProps {
  onEnteredHome: () => void;
}

export const WelcomeAndAuthGate: React.FC<WelcomeAndAuthGateProps> = ({ onEnteredHome }) => {
  const { lang, setLang, user, profile, authLoading, authError, clearAuthError, signInWithGoogle, apiFetch, refreshProfile } =
    useApp();
  const t = UI_TEXT[lang];

  const [showSplash, setShowSplash] = useState(true);
  const [displayName, setDisplayName] = useState('');
  const [consentChecked, setConsentChecked] = useState(false);
  const [savingGate, setSavingGate] = useState(false);
  const [gateError, setGateError] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setShowSplash(false);
    }, 3000);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (profile?.displayName && !displayName) {
      setDisplayName(profile.displayName);
    } else if (user?.displayName && !displayName) {
      setDisplayName(user.displayName);
    }
    if (profile?.pdpaConsentAt) {
      setConsentChecked(true);
    }
  }, [profile, user, displayName]);

  // If 3s splash finished AND user already completed registration + PDPA consent, let them straight into Home
  useEffect(() => {
    if (!showSplash && !authLoading && user && profile?.pdpaConsentAt) {
      onEnteredHome();
    }
  }, [showSplash, authLoading, user, profile?.pdpaConsentAt, onEnteredHome]);

  const handleCompleteRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    setGateError(null);
    if (!user) {
      setGateError(t.signInRequiredHint);
      return;
    }
    if (!displayName.trim()) {
      setGateError('Please enter your name for complaint drafting.');
      return;
    }
    if (!consentChecked) {
      setGateError('PDPA No. 9 of 2022 explicit consent is mandatory before entering.');
      return;
    }
    setSavingGate(true);
    try {
      await apiFetch('/api/me', {
        method: 'PATCH',
        body: JSON.stringify({
          displayName: displayName.trim(),
          preferredLang: lang,
          consentGranted: true,
          consentType: 'pdpa_public_and_uploads',
        }),
      });
      await refreshProfile();
      onEnteredHome();
    } catch (err: unknown) {
      setGateError(err instanceof Error ? err.message : 'Unable to save registration.');
    } finally {
      setSavingGate(false);
    }
  };

  if (showSplash) {
    return (
      <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black text-white px-6 select-none">
        <div className="flex flex-col items-center text-center max-w-md animate-[fadeIn_0.5s_ease-out]">
          <img
            src="/assets/aistudio/Logo_34ee5143.jpg"
            alt="Neethi"
            referrerPolicy="no-referrer"
            className="h-24 w-24 rounded-xl object-cover border border-zinc-800 shadow-2xl mb-6"
          />
          <h1 className="text-4xl font-bold tracking-tight text-white">NEETHI</h1>
          <p className="mt-2 text-base font-medium tracking-wide text-zinc-300">Know your right. Claim it.</p>
          <p className="mt-8 text-xs text-zinc-500">Sri Lanka · English · සිංහල · தமிழ்</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 text-zinc-950 dark:text-zinc-100 flex flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-lg rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 sm:p-8 shadow-sm space-y-6">
        <div className="flex items-center justify-between gap-4 border-b border-zinc-200 dark:border-zinc-800 pb-5">
          <div className="flex items-center gap-3">
            <img
              src="/assets/aistudio/Logo_34ee5143.jpg"
              alt="Neethi"
              referrerPolicy="no-referrer"
              className="h-10 w-10 rounded-lg object-cover border border-zinc-200 dark:border-zinc-800"
            />
            <div>
              <h1 className="text-lg font-bold tracking-tight text-zinc-950 dark:text-white">{t.gateTitle}</h1>
              <p className="text-xs text-zinc-500">{t.tagline}</p>
            </div>
          </div>

          {/* Trilingual switch right inside registration wall */}
          <div className="flex items-center gap-1 rounded-lg bg-zinc-100 dark:bg-zinc-800 p-0.5">
            {(['en', 'si', 'ta'] as Lang[]).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setLang(code)}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${
                  lang === code
                    ? 'bg-white text-zinc-950 shadow-sm dark:bg-zinc-950 dark:text-white'
                    : 'text-zinc-600 dark:text-zinc-400'
                }`}
              >
                {code === 'en' ? 'EN' : code === 'si' ? 'සිං' : 'தமி'}
              </button>
            ))}
          </div>
        </div>

        <p className="text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">{t.gateSubtitle}</p>

        {(authError || gateError) && (
          <div className="rounded-lg border border-red-300 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300 flex items-center justify-between gap-2">
            <span>{gateError || authError}</span>
            <button
              type="button"
              onClick={() => {
                setGateError(null);
                clearAuthError();
              }}
              className="underline shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Step 1: Google Sign-In */}
        <div className="space-y-2">
          <div className="text-xs font-semibold text-zinc-500 uppercase tracking-wider">
            1 · Google Account Verification
          </div>
          {user ? (
            <div className="flex items-center justify-between rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-4 py-3 text-sm">
              <div className="min-w-0">
                <div className="font-semibold text-zinc-950 dark:text-white truncate">{user.email}</div>
                <div className="text-xs text-zinc-500">Signed in · Authenticated</div>
              </div>
              <ShieldCheck className="h-5 w-5 text-zinc-950 dark:text-white shrink-0" />
            </div>
          ) : (
            <button
              type="button"
              onClick={signInWithGoogle}
              disabled={authLoading}
              className="w-full inline-flex items-center justify-center gap-3 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-4 py-3 text-sm font-semibold text-zinc-900 dark:text-white hover:bg-zinc-50 dark:hover:bg-zinc-900 transition-colors"
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                />
              </svg>
              <span>{t.googleSignInBtn}</span>
            </button>
          )}
        </div>

        {/* Step 2: Profile & PDPA Consent */}
        <form onSubmit={handleCompleteRegistration} className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
              {t.preferredLangLabel}
            </label>
            <div className="grid grid-cols-3 gap-2">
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
                  onClick={() => setLang(code)}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold ${
                    lang === code
                      ? 'border-zinc-950 bg-zinc-950 text-white dark:border-white dark:bg-white dark:text-zinc-950'
                      : 'border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300'
                  }`}
                >
                  <Globe className="h-3.5 w-3.5" />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="gate-display-name" className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
              {t.displayNameLabel}
            </label>
            <input
              id="gate-display-name"
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="e.g. Nimal Perera"
              className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3.5 py-2.5 text-sm outline-none focus:border-zinc-950 dark:focus:border-white"
            />
          </div>

          <label className="flex items-start gap-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-3.5 cursor-pointer">
            <input
              type="checkbox"
              checked={consentChecked}
              onChange={(e) => setConsentChecked(e.target.checked)}
              className="mt-1 h-4 w-4 accent-zinc-950 dark:accent-white shrink-0"
            />
            <span className="text-xs leading-relaxed text-zinc-700 dark:text-zinc-300">{t.pdpaConsentLabel}</span>
          </label>

          <button
            type="submit"
            disabled={savingGate || !user}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-zinc-950 dark:bg-white px-5 py-3 text-sm font-semibold text-white dark:text-zinc-950 hover:opacity-90 disabled:opacity-50"
          >
            <CheckSquare className="h-4 w-4" />
            <span>{savingGate ? 'Saving...' : t.enterWorkspaceBtn}</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        <p className="text-[11px] text-center text-zinc-500 border-t border-zinc-200 dark:border-zinc-800 pt-4">
          {t.disclaimer}
        </p>
      </div>
    </div>
  );
};
