import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckSquare,
  Clock,
  Eye,
  EyeOff,
  Globe,
  LogIn,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { useLiveDateTime } from '../lib/datetime';
import { UI_TEXT, type Lang } from '../lib/i18n';
import { SRI_LANKA_DISTRICTS } from '../lib/pricing-and-districts';

interface WelcomeAndAuthGateProps {
  onEnteredHome: () => void;
}

export const WelcomeAndAuthGate: React.FC<WelcomeAndAuthGateProps> = ({ onEnteredHome }) => {
  const {
    lang,
    setLang,
    user,
    isAuthenticated,
    setIsFirstSignIn,
    profile,
    authLoading,
    authError,
    clearAuthError,
    registerWithNeethi,
    loginWithNeethi,
    signInWithGoogle,
    signOut,
    apiFetch,
    refreshProfile,
  } = useApp();
  const t = UI_TEXT[lang];
  const liveClock = useLiveDateTime(lang);

  const [mode, setMode] = useState<'register' | 'login'>('register');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactAddress, setContactAddress] = useState('');
  const [permanentDistrict, setPermanentDistrict] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [consentChecked, setConsentChecked] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [gateError, setGateError] = useState<string | null>(null);

  // Sync Google user fields if Google session exists awaiting PDPA/contact completion
  useEffect(() => {
    if (profile) {
      if (profile.firstName && !firstName) setFirstName(profile.firstName);
      if (profile.lastName && !lastName) setLastName(profile.lastName);
      if (profile.contactPhone && !contactPhone) setContactPhone(profile.contactPhone);
      if (profile.contactAddress && !contactAddress) setContactAddress(profile.contactAddress);
      if (profile.permanentDistrict) setPermanentDistrict(profile.permanentDistrict);
      if (profile.pdpaConsentAt) setConsentChecked(true);
    } else if (user?.displayName && !firstName) {
      const parts = user.displayName.trim().split(/\s+/);
      setFirstName(parts[0] || '');
      if (parts.length > 1) setLastName(parts.slice(1).join(' '));
    }
  }, [profile, user, firstName, lastName, contactPhone, contactAddress]);

  // If authenticated AND PDPA consent already exists, enter home cleanly
  useEffect(() => {
    if (!authLoading && isAuthenticated && profile?.pdpaConsentAt) {
      onEnteredHome();
    }
  }, [authLoading, isAuthenticated, profile?.pdpaConsentAt, onEnteredHome]);

  const validatePhone = (val: string) => {
    const digits = val.replace(/[^\d]/g, '');
    return digits.length >= 9 && digits.length <= 15;
  };

  const handleNativeRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setGateError(null);
    if (firstName.trim().length < 2) {
      setGateError('Please enter a valid First Name (at least 2 characters).');
      return;
    }
    if (lastName.trim().length < 2) {
      setGateError('Please enter a valid Last Name (at least 2 characters).');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setGateError('Please enter a valid Contact Email address.');
      return;
    }
    if (!validatePhone(contactPhone)) {
      setGateError('Please enter a valid Contact Phone number (9 to 15 digits, Example: +94 77 123 4567).');
      return;
    }
    if (contactAddress.trim().length < 5) {
      setGateError('Please enter your Contact / Postal Address (at least 5 characters).');
      return;
    }
    if (!permanentDistrict.trim()) {
      setGateError('Please choose your Permanent Administrative District.');
      return;
    }
    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
      setGateError('Password must be at least 8 characters and include both letters and numbers.');
      return;
    }
    if (password !== confirmPassword) {
      setGateError('Password and Confirm Password do not match.');
      return;
    }
    if (!consentChecked) {
      setGateError('PDPA No. 9 of 2022 explicit consent is mandatory before creating an account.');
      return;
    }

    setSubmitting(true);
    try {
      await registerWithNeethi({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: email.trim().toLowerCase(),
        contactPhone: contactPhone.trim(),
        contactAddress: contactAddress.trim(),
        permanentDistrict,
        password,
        confirmPassword,
        preferredLang: lang,
        consentGranted: true,
      });
      onEnteredHome();
    } catch (err: unknown) {
      setGateError(err instanceof Error ? err.message : 'Unable to complete Neethi Sign In.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleNativeLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setGateError(null);
    if (!email.trim() || !password) {
      setGateError('Please enter both your Email and Password.');
      return;
    }
    setSubmitting(true);
    try {
      await loginWithNeethi(email.trim().toLowerCase(), password);
      onEnteredHome();
    } catch (err: unknown) {
      setGateError(err instanceof Error ? err.message : 'Invalid login credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCompleteGoogleProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setGateError(null);
    if (firstName.trim().length < 2) {
      setGateError('Please enter your First Name.');
      return;
    }
    if (!validatePhone(contactPhone)) {
      setGateError('Please enter a valid Contact Phone number (9 to 15 digits).');
      return;
    }
    if (contactAddress.trim().length < 5) {
      setGateError('Please enter your Contact Address.');
      return;
    }
    if (!permanentDistrict.trim()) {
      setGateError('Please choose your Permanent Administrative District.');
      return;
    }
    if (!consentChecked) {
      setGateError('PDPA No. 9 of 2022 explicit consent is mandatory before entering.');
      return;
    }
    setSubmitting(true);
    try {
      await apiFetch('/api/me', {
        method: 'PATCH',
        body: JSON.stringify({
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          displayName: `${firstName.trim()} ${lastName.trim()}`.trim(),
          contactPhone: contactPhone.trim(),
          contactAddress: contactAddress.trim(),
          permanentDistrict,
          preferredLang: lang,
          consentGranted: true,
          consentType: 'pdpa_public_and_uploads',
        }),
      });
      setIsFirstSignIn(true);
      await refreshProfile();
      onEnteredHome();
    } catch (err: unknown) {
      setGateError(err instanceof Error ? err.message : 'Unable to save registration.');
    } finally {
      setSubmitting(false);
    }
  };

  // Pending Google user completing profile & PDPA consent
  const pendingGoogleConsent = Boolean(user && !profile?.pdpaConsentAt);

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 text-zinc-950 dark:text-zinc-100 flex flex-col items-center justify-center px-4 py-8">
      <div className="w-full max-w-xl rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 sm:p-8 shadow-sm space-y-5">
        {/* Header with Square Logo + Live Date/Time + Trilingual Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 dark:border-zinc-800 pb-4">
          <div className="flex items-center gap-3">
            <img
              src="/assets/aistudio/Logo-square_c1450035.png"
              alt="Neethi"
              referrerPolicy="no-referrer"
              className="h-11 w-11 rounded-lg object-cover border border-zinc-200 dark:border-zinc-800"
            />
            <div>
              <h1 className="text-lg font-bold tracking-tight text-zinc-950 dark:text-white">{t.gateTitle}</h1>
              <div className="flex items-center gap-1.5 text-[11px] font-mono text-zinc-500">
                <Clock className="h-3 w-3 shrink-0" />
                <span>{liveClock.fullStamp}</span>
              </div>
            </div>
          </div>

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

        {pendingGoogleConsent ? (
          <form onSubmit={handleCompleteGoogleProfile} className="space-y-4">
            <div className="flex items-center justify-between rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-4 py-3 text-xs">
              <div>
                <div className="font-bold text-zinc-950 dark:text-white">{user?.email}</div>
                <div className="text-zinc-500">Google Verified - Complete Personal & Contact Details</div>
              </div>
              <button type="button" onClick={signOut} className="underline text-zinc-600 dark:text-zinc-400">
                Switch Account
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">{t.firstNameLabel} *</label>
                <input
                  type="text"
                  required
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">{t.lastNameLabel} *</label>
                <input
                  type="text"
                  required
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">{t.phoneLabel} *</label>
                <input
                  type="tel"
                  required
                  placeholder="+94 77 123 4567"
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">{t.addressLabel} *</label>
                <input
                  type="text"
                  required
                  placeholder="Colombo, Sri Lanka"
                  value={contactAddress}
                  onChange={(e) => setContactAddress(e.target.value)}
                  className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold mb-1">{t.districtLabel} *</label>
                <select
                  required
                  value={permanentDistrict}
                  onChange={(e) => setPermanentDistrict(e.target.value)}
                  className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm"
                >
                  <option value="" disabled>
                    {t.chooseDistrictOption}
                  </option>
                  {SRI_LANKA_DISTRICTS.map((d) => (
                    <option key={d.nameEn} value={d.nameEn}>
                      {lang === 'si' ? `${d.nameSi} (${d.nameEn})` : lang === 'ta' ? `${d.nameTa} (${d.nameEn})` : `${d.nameEn} - ${d.province} Province`}
                    </option>
                  ))}
                </select>
              </div>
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
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-zinc-950 dark:bg-white px-5 py-3 text-sm font-semibold text-white dark:text-zinc-950 hover:opacity-90 disabled:opacity-50"
            >
              <CheckSquare className="h-4 w-4" />
              <span>{submitting ? 'Saving...' : t.enterWorkspaceBtn}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>
        ) : (
          <>
            {/* Mode Switch: Neethi Sign In (Registration) vs Neethi Log In */}
            <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 p-1">
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setGateError(null);
                }}
                className={`inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-bold transition-colors ${
                  mode === 'register'
                    ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 shadow-sm'
                    : 'text-zinc-600 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white'
                }`}
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>Neethi {t.signIn}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setGateError(null);
                }}
                className={`inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-bold transition-colors ${
                  mode === 'login'
                    ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 shadow-sm'
                    : 'text-zinc-600 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white'
                }`}
              >
                <LogIn className="h-3.5 w-3.5" />
                <span>Neethi {t.logIn}</span>
              </button>
            </div>

            {mode === 'register' ? (
              <form onSubmit={handleNativeRegister} className="space-y-4">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                  1. Limited Personal Details & Contact Verification
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="neethi-fname" className="block text-xs font-semibold mb-1">
                      {t.firstNameLabel} *
                    </label>
                    <input
                      id="neethi-fname"
                      type="text"
                      required
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      placeholder="Example: Nimal"
                      className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-zinc-950 dark:focus:border-white"
                    />
                  </div>
                  <div>
                    <label htmlFor="neethi-lname" className="block text-xs font-semibold mb-1">
                      {t.lastNameLabel} *
                    </label>
                    <input
                      id="neethi-lname"
                      type="text"
                      required
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      placeholder="Example: Perera"
                      className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-zinc-950 dark:focus:border-white"
                    />
                  </div>
                  <div>
                    <label htmlFor="neethi-email" className="block text-xs font-semibold mb-1">
                      {t.emailLabel} *
                    </label>
                    <input
                      id="neethi-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@example.com"
                      className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-zinc-950 dark:focus:border-white"
                    />
                  </div>
                  <div>
                    <label htmlFor="neethi-phone" className="block text-xs font-semibold mb-1">
                      {t.phoneLabel} *
                    </label>
                    <input
                      id="neethi-phone"
                      type="tel"
                      required
                      value={contactPhone}
                      onChange={(e) => setContactPhone(e.target.value)}
                      placeholder="+94 77 123 4567"
                      className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-zinc-950 dark:focus:border-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="neethi-address" className="block text-xs font-semibold mb-1">
                      {t.addressLabel} *
                    </label>
                    <input
                      id="neethi-address"
                      type="text"
                      required
                      value={contactAddress}
                      onChange={(e) => setContactAddress(e.target.value)}
                      placeholder="No. 45, Galle Road, Colombo 03"
                      className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-zinc-950 dark:focus:border-white"
                    />
                  </div>
                  <div>
                    <label htmlFor="neethi-district" className="block text-xs font-semibold mb-1">
                      {t.districtLabel} *
                    </label>
                    <select
                      id="neethi-district"
                      required
                      value={permanentDistrict}
                      onChange={(e) => setPermanentDistrict(e.target.value)}
                      className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-zinc-950 dark:focus:border-white"
                    >
                      <option value="" disabled>
                        {t.chooseDistrictOption}
                      </option>
                      {SRI_LANKA_DISTRICTS.map((d) => (
                        <option key={d.nameEn} value={d.nameEn}>
                          {lang === 'si' ? `${d.nameSi} (${d.nameEn})` : lang === 'ta' ? `${d.nameTa} (${d.nameEn})` : `${d.nameEn} - ${d.province}`}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="neethi-pass" className="block text-xs font-semibold mb-1">
                      {t.passwordLabel} *
                    </label>
                    <div className="relative">
                      <input
                        id="neethi-pass"
                        type={showPassword ? 'text' : 'password'}
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Min 8 chars (A-Z + 0-9)"
                        className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 pr-9 text-sm outline-none focus:border-zinc-950 dark:focus:border-white"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((p) => !p)}
                        aria-label="Toggle password visibility"
                        className="absolute right-2.5 top-2.5 text-zinc-500"
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label htmlFor="neethi-cpass" className="block text-xs font-semibold mb-1">
                      {t.confirmPasswordLabel} *
                    </label>
                    <input
                      id="neethi-cpass"
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter password"
                      className={`w-full rounded-lg border bg-white dark:bg-zinc-950 px-3 py-2 text-sm outline-none ${
                        confirmPassword && confirmPassword !== password
                          ? 'border-red-500'
                          : 'border-zinc-300 dark:border-zinc-700 focus:border-zinc-950 dark:focus:border-white'
                      }`}
                    />
                  </div>
                </div>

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

                <label className="flex items-start gap-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={consentChecked}
                    onChange={(e) => setConsentChecked(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-zinc-950 dark:accent-white shrink-0"
                  />
                  <span className="text-xs leading-relaxed text-zinc-700 dark:text-zinc-300">
                    {t.pdpaConsentLabel}
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-zinc-950 dark:bg-white px-5 py-3 text-sm font-semibold text-white dark:text-zinc-950 hover:opacity-90 disabled:opacity-50"
                >
                  <ShieldCheck className="h-4 w-4" />
                  <span>{submitting ? 'Creating Account...' : t.createAccountBtn}</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </form>
            ) : (
              <form onSubmit={handleNativeLogin} className="space-y-4">
                <div>
                  <label htmlFor="login-email" className="block text-xs font-semibold mb-1">
                    {t.emailLabel} *
                  </label>
                  <input
                    id="login-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3.5 py-2.5 text-sm outline-none focus:border-zinc-950 dark:focus:border-white"
                  />
                </div>
                <div>
                  <label htmlFor="login-pass" className="block text-xs font-semibold mb-1">
                    Password *
                  </label>
                  <div className="relative">
                    <input
                      id="login-pass"
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your Neethi password"
                      className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3.5 py-2.5 pr-9 text-sm outline-none focus:border-zinc-950 dark:focus:border-white"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((p) => !p)}
                      aria-label="Toggle password visibility"
                      className="absolute right-2.5 top-2.5 text-zinc-500"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-zinc-950 dark:bg-white px-5 py-3 text-sm font-semibold text-white dark:text-zinc-950 hover:opacity-90 disabled:opacity-50"
                >
                  <LogIn className="h-4 w-4" />
                  <span>{submitting ? 'Logging In...' : t.logInBtn}</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </form>
            )}

            {/* OR Divider + Social / Google Sign-In Below Neethi Auth */}
            <div className="relative py-2">
              <div className="absolute inset-0 flex items-center" aria-hidden="true">
                <div className="w-full border-t border-zinc-200 dark:border-zinc-800" />
              </div>
              <div className="relative flex justify-center">
                <span className="bg-white dark:bg-zinc-900 px-3 text-xs font-bold tracking-widest text-zinc-500">
                  {t.orDivider}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={signInWithGoogle}
              disabled={authLoading || submitting}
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
          </>
        )}

        <p className="text-[11px] text-center text-zinc-500 border-t border-zinc-200 dark:border-zinc-800 pt-3">
          {t.disclaimer}
        </p>
      </div>
    </div>
  );
};
