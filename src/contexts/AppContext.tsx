import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut as fbSignOut,
  type User,
} from 'firebase/auth';
import { auth, createGmailAuthProvider, googleAuthProvider } from '../lib/firebase';
import type { Lang } from '../lib/i18n';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  firstName: string;
  lastName: string;
  contactPhone: string;
  contactAddress: string;
  permanentDistrict: string;
  permanentLat: number | null;
  permanentLng: number | null;
  authProvider: 'neethi' | 'google' | string;
  loginCount: number;
  lastLoginAt: string | null;
  role: string;
  subscriptionTier: 'public' | 'premium';
  premiumPlan: string;
  activePrimaryDesksJson: string[];
  activeAddonsJson: string[];
  subscriptionStartedAt: string | null;
  subscriptionExpiresAt: string | null;
  expiryNoticeAckAt: string | null;
  preferredLang: Lang;
  dailyTokensUsed: number;
  dailyTokenLimit: number | null;
  unlimitedQueries?: boolean;
  pdpaConsentAt: string | null;
  recentPayments: Array<{
    id: number;
    matterId?: number | null;
    purpose: string;
    attemptNumber?: number;
    amountLkr: number;
    gatewayRef: string;
    paymentMethod?: string;
    status: string;
    failureReason?: string;
    metadataJson?: Record<string, unknown> | null;
    createdAt: string;
  }>;
}

export interface AppNotification {
  id: number;
  userUid: string;
  matterId: number | null;
  title: string;
  body: string;
  kind: string;
  actionTarget?: string;
  isRead: boolean;
  createdAt: string;
}

export interface NeethiRegisterInput {
  firstName: string;
  lastName: string;
  email: string;
  contactPhone: string;
  contactAddress: string;
  permanentDistrict: string;
  password: string;
  confirmPassword: string;
  preferredLang: Lang;
  consentGranted: boolean;
}

interface AppContextValue {
  lang: Lang;
  setLang: (l: Lang) => void;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  user: User | null;
  isAuthenticated: boolean;
  isFirstSignIn: boolean;
  setIsFirstSignIn: (v: boolean) => void;
  authLoading: boolean;
  authError: string | null;
  clearAuthError: () => void;
  profile: UserProfile | null;
  gmailAccessToken: string | null;
  connectGmailAccess: () => Promise<string | null>;
  clearGmailAccess: () => void;
  notifications: AppNotification[];
  unreadNotificationsCount: number;
  refreshNotifications: () => Promise<void>;
  markNotificationRead: (id: number) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  registerWithNeethi: (input: NeethiRegisterInput) => Promise<UserProfile>;
  loginWithNeethi: (email: string, password: string) => Promise<UserProfile>;
  signInWithGoogle: () => Promise<User | null>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  apiFetch: <T = unknown>(url: string, init?: RequestInit) => Promise<T>;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<Lang>('en');
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [user, setUser] = useState<User | null>(null);
  const [firebaseToken, setFirebaseToken] = useState<string | null>(null);
  const [neethiToken, setNeethiToken] = useState<string | null>(null);
  const [isFirstSignIn, setIsFirstSignIn] = useState(false);
  const [gmailAccessToken, setGmailAccessToken] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  const fetchNotificationsWithAuth = useCallback(async (token?: string | null) => {
    try {
      const headers: Record<string, string> = {};
      if (token) headers.Authorization = `Bearer ${token}`;
      const res = await fetch('/api/notifications', {
        headers,
        credentials: 'include',
      });
      if (res.ok) {
        const list = (await res.json()) as AppNotification[];
        setNotifications(Array.isArray(list) ? list : []);
      }
    } catch {
      // ignore transient notification polling issues
    }
  }, []);

  const fetchProfileWithAuth = useCallback(
    async (token?: string | null) => {
      try {
        const headers: Record<string, string> = {};
        if (token) headers.Authorization = `Bearer ${token}`;
        const res = await fetch('/api/me', {
          headers,
          credentials: 'include',
        });
        if (res.ok) {
          const data = (await res.json()) as UserProfile;
          setProfile(data);
          if (data.preferredLang && ['en', 'si', 'ta'].includes(data.preferredLang)) {
            setLangState(data.preferredLang);
          }
          await fetchNotificationsWithAuth(token);
          return data;
        } else {
          const errData = await res.json().catch(() => ({}));
          setAuthError((errData as { error?: string }).error || 'Unable to verify account profile.');
          return null;
        }
      } catch (err) {
        console.error('Failed to sync profile:', err);
        setAuthError('Unable to reach server to synchronize account profile.');
        return null;
      }
    },
    [fetchNotificationsWithAuth]
  );

  // Listen to Firebase Auth AND restore cookie-backed Neethi session on reload/reopen
  useEffect(() => {
    let active = true;
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (!active) return;
      setUser(fbUser);
      if (fbUser) {
        try {
          const token = await fbUser.getIdToken();
          setFirebaseToken(token);
          setNeethiToken(null);
          const loaded = await fetchProfileWithAuth(token);
          if (loaded) {
            setIsFirstSignIn(false);
          }
        } catch (err) {
          console.error('Token sync failed:', err);
        } finally {
          if (active) setAuthLoading(false);
        }
      } else {
        setFirebaseToken(null);
        try {
          const res = await fetch('/api/auth/session', { credentials: 'include' });
          const session = (await res.json().catch(() => ({ authenticated: false }))) as {
            authenticated: boolean;
            user?: UserProfile | null;
          };
          if (active && session.authenticated && session.user) {
            await fetchProfileWithAuth(null);
            setIsFirstSignIn(false);
          } else if (active) {
            setProfile(null);
            setNotifications([]);
          }
        } catch {
          if (active) {
            setProfile(null);
            setNotifications([]);
          }
        } finally {
          if (active) setAuthLoading(false);
        }
      }
    });
    return () => {
      active = false;
      unsub();
    };
  }, [fetchProfileWithAuth]);

  const apiFetch = useCallback(
    async <T = unknown>(url: string, init: RequestInit = {}): Promise<T> => {
      const activeUser = auth.currentUser;
      const bearer = activeUser ? await activeUser.getIdToken() : neethiToken || firebaseToken;
      const headers = new Headers(init.headers);
      if (!headers.has('Content-Type') && init.body) {
        headers.set('Content-Type', 'application/json');
      }
      headers.set('X-Requested-With', 'NeethiClient');
      if (bearer) {
        headers.set('Authorization', `Bearer ${bearer}`);
      }
      if (gmailAccessToken && !headers.has('x-gmail-token')) {
        headers.set('x-gmail-token', gmailAccessToken);
      }

      const res = await fetch(url, { ...init, headers, credentials: 'include' });
      const rawText = await res.text();
      let data: unknown = {};
      if (rawText.trim()) {
        try {
          data = JSON.parse(rawText);
        } catch {
          if (res.ok) {
            throw new Error('Server returned an unexpected response format. Please retry.');
          }
          data = { error: `Request failed (${res.status})` };
        }
      }
      if (!res.ok) {
        const errMsg =
          data && typeof data === 'object' && 'error' in data && typeof (data as { error?: unknown }).error === 'string'
            ? (data as { error: string }).error
            : `Request failed (${res.status})`;
        throw new Error(errMsg);
      }
      return data as T;
    },
    [firebaseToken, neethiToken, gmailAccessToken]
  );

  const isAuthenticated = Boolean(user || (profile && profile.uid));

  const setLang = useCallback(
    (newLang: Lang) => {
      setLangState(newLang);
      if (auth.currentUser || profile) {
        apiFetch('/api/me', {
          method: 'PATCH',
          body: JSON.stringify({ preferredLang: newLang }),
        }).catch(() => {});
      }
    },
    [apiFetch, profile]
  );

  const toggleTheme = () => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  const clearAuthError = () => setAuthError(null);

  const registerWithNeethi = async (input: NeethiRegisterInput): Promise<UserProfile> => {
    setAuthError(null);
    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'NeethiClient',
      },
      credentials: 'include',
      body: JSON.stringify(input),
    });
    const data = (await res.json().catch(() => ({}))) as {
      token?: string;
      user?: UserProfile;
      isFirstSignIn?: boolean;
      error?: string;
    };
    if (!res.ok || !data.user || !data.token) {
      throw new Error(data.error || 'Failed to create Neethi account.');
    }
    setNeethiToken(data.token);
    setIsFirstSignIn(true);
    setLangState(data.user.preferredLang || input.preferredLang);
    await fetchProfileWithAuth(data.token);
    return data.user;
  };

  const loginWithNeethi = async (email: string, password: string): Promise<UserProfile> => {
    setAuthError(null);
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'NeethiClient',
      },
      credentials: 'include',
      body: JSON.stringify({ email, password }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      token?: string;
      user?: UserProfile;
      isFirstSignIn?: boolean;
      error?: string;
    };
    if (!res.ok || !data.user || !data.token) {
      throw new Error(data.error || 'Invalid email or password.');
    }
    setNeethiToken(data.token);
    setIsFirstSignIn(false);
    await fetchProfileWithAuth(data.token);
    return data.user;
  };

  const signInWithGoogle = async (): Promise<User | null> => {
    setAuthError(null);
    try {
      const cred = await signInWithPopup(auth, googleAuthProvider);
      const token = await cred.user.getIdToken();
      setFirebaseToken(token);
      setNeethiToken(null);
      const loaded = await fetchProfileWithAuth(token);
      if (loaded && loaded.pdpaConsentAt) {
        await fetch('/api/auth/record-visit', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'X-Requested-With': 'NeethiClient',
          },
          credentials: 'include',
        }).catch(() => {});
        setIsFirstSignIn(false);
      } else {
        setIsFirstSignIn(true);
      }
      return cred.user;
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/popup-closed-by-user') return null;
      if (code === 'auth/popup-blocked') {
        setAuthError('Sign-in popup was blocked by your browser. Allow popups for this site and try again.');
      } else {
        setAuthError(err instanceof Error ? err.message : 'Google Sign-In failed.');
      }
      return null;
    }
  };

  const connectGmailAccess = async (): Promise<string | null> => {
    setAuthError(null);
    try {
      const provider = createGmailAuthProvider(auth.currentUser?.email || profile?.email);
      const result = await signInWithPopup(auth, provider);
      const credential = GoogleAuthProvider.credentialFromResult(result);
      const accessToken = credential?.accessToken || null;
      if (!accessToken) {
        setAuthError('Google did not grant a Gmail access token. You may retry or use Reply-To Courier.');
        return null;
      }
      setGmailAccessToken(accessToken);
      const fbToken = await result.user.getIdToken();
      setFirebaseToken(fbToken);
      return accessToken;
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/popup-closed-by-user') return null;
      setAuthError(err instanceof Error ? err.message : 'Gmail authorization failed.');
      return null;
    }
  };

  const clearGmailAccess = () => setGmailAccessToken(null);

  const signOut = async () => {
    setAuthError(null);
    try {
      setGmailAccessToken(null);
      setNotifications([]);
      setNeethiToken(null);
      setFirebaseToken(null);
      setProfile(null);
      setIsFirstSignIn(false);
      await fetch('/api/auth/logout', {
        method: 'POST',
        headers: { 'X-Requested-With': 'NeethiClient' },
        credentials: 'include',
      }).catch(() => {});
      if (auth.currentUser) {
        await fbSignOut(auth);
      }
      setUser(null);
    } catch (err: unknown) {
      setAuthError(err instanceof Error ? err.message : 'Sign-out failed.');
    }
  };

  const refreshProfile = useCallback(async () => {
    if (auth.currentUser) {
      const token = await auth.currentUser.getIdToken(true);
      setFirebaseToken(token);
      await fetchProfileWithAuth(token);
    } else if (neethiToken || profile) {
      await fetchProfileWithAuth(neethiToken);
    }
  }, [fetchProfileWithAuth, neethiToken, profile]);

  const refreshNotifications = useCallback(async () => {
    if (auth.currentUser) {
      const token = await auth.currentUser.getIdToken();
      await fetchNotificationsWithAuth(token);
    } else if (neethiToken || profile) {
      await fetchNotificationsWithAuth(neethiToken);
    }
  }, [fetchNotificationsWithAuth, neethiToken, profile]);

  const markNotificationRead = useCallback(
    async (id: number) => {
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
      await apiFetch(`/api/notifications/${id}/read`, { method: 'PATCH' }).catch(() => {});
    },
    [apiFetch]
  );

  const markAllNotificationsRead = useCallback(async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    await apiFetch('/api/notifications/read-all', { method: 'POST' }).catch(() => {});
  }, [apiFetch]);

  const unreadNotificationsCount = notifications.filter((n) => !n.isRead).length;

  return (
    <AppContext.Provider
      value={{
        lang,
        setLang,
        theme,
        toggleTheme,
        user,
        isAuthenticated,
        isFirstSignIn,
        setIsFirstSignIn,
        authLoading,
        authError,
        clearAuthError,
        profile,
        gmailAccessToken,
        connectGmailAccess,
        clearGmailAccess,
        notifications,
        unreadNotificationsCount,
        refreshNotifications,
        markNotificationRead,
        markAllNotificationsRead,
        registerWithNeethi,
        loginWithNeethi,
        signInWithGoogle,
        signOut,
        refreshProfile,
        apiFetch,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
