import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  AuthAdapter,
  AuthUser,
  DataAdapter,
  getPlatformServices,
  PersistenceMode,
} from '../services/platform';

export type AuthAction =
  | 'session-check'
  | 'credentials'
  | 'google'
  | 'verify'
  | 'signout'
  | null;

interface SessionApiResponse {
  authenticated?: boolean;
  method?: 'credentials' | null;
  user?: AuthUser | null;
}

interface AuthContextValue {
  user: AuthUser | null;
  sessionLocked: boolean;
  authReady: boolean;
  providerName: string;
  persistenceMode: PersistenceMode;
  loadingAction: AuthAction;
  error: string | null;
  notice: string | null;
  postAuthTargetView: 'dashboard' | null;
  clearPostAuthTargetView: () => void;
  clearMessages: () => void;
  signInWithCredentials: (username: string, password: string) => Promise<boolean>;
  signInWithGoogle: () => Promise<boolean>;
  resendVerificationEmail: () => Promise<boolean>;
  signOutUser: () => Promise<void>;
}

interface AuthProviderProps {
  children: React.ReactNode;
  authAdapter?: AuthAdapter;
  dataAdapter?: DataAdapter;
  providerName?: string;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<AuthProviderProps> = ({
  children,
  authAdapter,
  dataAdapter,
  providerName,
}) => {
  const defaultServices = getPlatformServices();
  const auth = authAdapter ?? defaultServices.auth;
  const data = dataAdapter ?? defaultServices.data;
  const resolvedProviderName = providerName ?? defaultServices.providerName;

  const [serverUser, setServerUser] = useState<AuthUser | null>(null);
  const [providerUser, setProviderUser] = useState<AuthUser | null>(null);
  const [sessionLocked, setSessionLocked] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [loadingAction, setLoadingAction] = useState<AuthAction>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [postAuthTargetView, setPostAuthTargetView] = useState<'dashboard' | null>(null);

  const clearMessages = useCallback(() => {
    setError(null);
    setNotice(null);
  }, []);

  const clearPostAuthTargetView = useCallback(() => {
    setPostAuthTargetView(null);
  }, []);

  // Check persistent session cookie only (no owner bypass or env shortcuts)
  useEffect(() => {
    let active = true;

    void (async () => {
      try {
        const res = await fetch('/api/auth/session', {
          method: 'GET',
          credentials: 'include',
          cache: 'no-store',
        });
        if (!active) return;

        if (res.ok) {
          const payload = (await res.json()) as SessionApiResponse;
          if (payload.authenticated && payload.user) {
            setServerUser(payload.user);
            setSessionLocked(false);
            setPostAuthTargetView('dashboard');
          } else {
            setServerUser(null);
          }
        }
      } catch {
        if (active) {
          setServerUser(null);
        }
      } finally {
        if (active) {
          setAuthReady(true);
        }
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  // Keep optional external auth adapter listener synchronized
  useEffect(() => {
    let active = true;
    const unsubscribe = auth.onAuthStateChange((nextUser) => {
      if (!active) return;
      setProviderUser(nextUser);
      if (nextUser?.emailVerified && nextUser.provider !== 'credentials') {
        void data.upsertUserProfile(nextUser).catch(() => {
          // Swallowed intentionally after adapter-level structured logging
        });
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [auth, data]);

  const user = useMemo<AuthUser | null>(() => {
    if (sessionLocked) return null;
    if (serverUser) return serverUser;
    if (providerUser) return providerUser;
    return null;
  }, [sessionLocked, serverUser, providerUser]);

  /**
   * Verifies username and password against the server.
   * On failure, sets no generic error message and keeps post-auth state untouched
   * so the UI displays the untouched 'Access Configuration Required' modal.
   */
  const signInWithCredentials = useCallback(
    async (username: string, password: string): Promise<boolean> => {
      clearMessages();
      setLoadingAction('credentials');
      try {
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'sike-client',
          },
          body: JSON.stringify({ username, password }),
        });

        if (!res.ok) {
          return false;
        }

        const payload = (await res.json()) as SessionApiResponse;
        if (!payload.authenticated || !payload.user) {
          return false;
        }

        setServerUser(payload.user);
        setSessionLocked(false);
        setPostAuthTargetView('dashboard');
        return true;
      } catch {
        return false;
      } finally {
        setLoadingAction(null);
      }
    },
    [clearMessages]
  );

  const signInWithGoogle = useCallback(async () => {
    clearMessages();
    setLoadingAction('google');
    try {
      await auth.signInWithGoogle();
      setSessionLocked(false);
      setPostAuthTargetView('dashboard');
      return true;
    } catch {
      return false;
    } finally {
      setLoadingAction(null);
    }
  }, [auth, clearMessages]);

  const resendVerificationEmail = useCallback(async () => {
    clearMessages();
    if (!auth.getCurrentUser()) return false;
    setLoadingAction('verify');
    try {
      await auth.sendEmailVerification();
      setNotice('Verification email sent. Refresh after verifying.');
      return true;
    } catch {
      return false;
    } finally {
      setLoadingAction(null);
    }
  }, [auth, clearMessages]);

  const signOutUser = useCallback(async () => {
    clearMessages();
    setLoadingAction('signout');
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'X-Requested-With': 'sike-client',
        },
      }).catch(() => undefined);

      setServerUser(null);
      setSessionLocked(true);
      setPostAuthTargetView(null);
      if (auth.getCurrentUser()) {
        await auth.signOut();
      }
    } finally {
      setLoadingAction(null);
    }
  }, [auth, clearMessages]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      sessionLocked,
      authReady,
      providerName: resolvedProviderName,
      persistenceMode: auth.persistenceMode,
      loadingAction,
      error,
      notice,
      postAuthTargetView,
      clearPostAuthTargetView,
      clearMessages,
      signInWithCredentials,
      signInWithGoogle,
      resendVerificationEmail,
      signOutUser,
    }),
    [
      user,
      sessionLocked,
      authReady,
      resolvedProviderName,
      auth.persistenceMode,
      loadingAction,
      error,
      notice,
      postAuthTargetView,
      clearPostAuthTargetView,
      clearMessages,
      signInWithCredentials,
      signInWithGoogle,
      resendVerificationEmail,
      signOutUser,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
