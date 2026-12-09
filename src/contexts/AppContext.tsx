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
  role: string;
  subscriptionTier: 'public' | 'premium';
  preferredLang: Lang;
  dailyTokensUsed: number;
  dailyTokenLimit: number;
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
  isRead: boolean;
  createdAt: string;
}

interface AppContextValue {
  lang: Lang;
  setLang: (l: Lang) => void;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  user: User | null;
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
  const [idToken, setIdToken] = useState<string | null>(null);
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

  const fetchNotificationsWithToken = useCallback(async (token: string) => {
    try {
      const res = await fetch('/api/notifications', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const list = (await res.json()) as AppNotification[];
        setNotifications(Array.isArray(list) ? list : []);
      }
    } catch {
      // ignore transient notification polling issues
    }
  }, []);

  const fetchProfileWithToken = useCallback(
    async (token: string) => {
      try {
        const res = await fetch('/api/me', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const data = (await res.json()) as UserProfile;
          setProfile(data);
          if (data.preferredLang && ['en', 'si', 'ta'].includes(data.preferredLang)) {
            setLangState(data.preferredLang);
          }
          await fetchNotificationsWithToken(token);
        } else {
          const errData = await res.json().catch(() => ({}));
          setAuthError((errData as { error?: string }).error || 'Unable to verify account profile.');
        }
      } catch (err) {
        console.error('Failed to sync profile:', err);
        setAuthError('Unable to reach server to synchronize account profile.');
      }
    },
    [fetchNotificationsWithToken]
  );

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      setUser(fbUser);
      if (fbUser) {
        try {
          const token = await fbUser.getIdToken();
          setIdToken(token);
          await fetchProfileWithToken(token);
        } catch (err) {
          console.error('Token sync failed:', err);
        }
      } else {
        setIdToken(null);
        setProfile(null);
        setGmailAccessToken(null);
        setNotifications([]);
      }
      setAuthLoading(false);
    });
    return () => unsub();
  }, [fetchProfileWithToken]);

  const apiFetch = useCallback(
    async <T = unknown>(url: string, init: RequestInit = {}): Promise<T> => {
      const activeUser = auth.currentUser;
      const freshToken = activeUser ? await activeUser.getIdToken() : idToken;
      const headers = new Headers(init.headers);
      if (!headers.has('Content-Type') && init.body) {
        headers.set('Content-Type', 'application/json');
      }
      if (freshToken) {
        headers.set('Authorization', `Bearer ${freshToken}`);
      }
      if (gmailAccessToken && !headers.has('x-gmail-token')) {
        headers.set('x-gmail-token', gmailAccessToken);
      }

      const res = await fetch(url, { ...init, headers });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
      }
      return data as T;
    },
    [idToken, gmailAccessToken]
  );

  const setLang = useCallback(
    (newLang: Lang) => {
      setLangState(newLang);
      if (auth.currentUser) {
        apiFetch('/api/me', {
          method: 'PATCH',
          body: JSON.stringify({ preferredLang: newLang }),
        }).catch(() => {});
      }
    },
    [apiFetch]
  );

  const toggleTheme = () => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  const clearAuthError = () => setAuthError(null);

  const signInWithGoogle = async (): Promise<User | null> => {
    setAuthError(null);
    try {
      const cred = await signInWithPopup(auth, googleAuthProvider);
      const token = await cred.user.getIdToken();
      setIdToken(token);
      await fetchProfileWithToken(token);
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
      const provider = createGmailAuthProvider(auth.currentUser?.email);
      const result = await signInWithPopup(auth, provider);
      const credential = GoogleAuthProvider.credentialFromResult(result);
      const accessToken = credential?.accessToken || null;
      if (!accessToken) {
        setAuthError('Google did not grant a Gmail access token. You may retry or use Reply-To Courier.');
        return null;
      }
      setGmailAccessToken(accessToken);
      const fbToken = await result.user.getIdToken();
      setIdToken(fbToken);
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
      await fbSignOut(auth);
      setUser(null);
      setIdToken(null);
      setProfile(null);
    } catch (err: unknown) {
      setAuthError(err instanceof Error ? err.message : 'Sign-out failed.');
    }
  };

  const refreshProfile = useCallback(async () => {
    if (auth.currentUser) {
      const token = await auth.currentUser.getIdToken(true);
      setIdToken(token);
      await fetchProfileWithToken(token);
    }
  }, [fetchProfileWithToken]);

  const refreshNotifications = useCallback(async () => {
    if (auth.currentUser) {
      const token = await auth.currentUser.getIdToken();
      await fetchNotificationsWithToken(token);
    }
  }, [fetchNotificationsWithToken]);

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
