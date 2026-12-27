import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  AuthAdapter,
  AuthUser,
  DataAdapter,
  getPlatformServices,
  PersistenceMode,
  PlatformAuthError,
} from '../services/platform';

export type AuthAction = 'google' | 'email-signin' | 'email-signup' | 'reset' | 'verify' | 'signout' | null;

interface AuthContextValue {
  user: AuthUser | null;
  authReady: boolean;
  providerName: string;
  persistenceMode: PersistenceMode;
  loadingAction: AuthAction;
  error: string | null;
  notice: string | null;
  clearMessages: () => void;
  signInWithGoogle: () => Promise<boolean>;
  signInWithEmail: (email: string, password: string) => Promise<boolean>;
  registerWithEmail: (email: string, password: string, displayName: string) => Promise<boolean>;
  sendRecoveryEmail: (email: string) => Promise<boolean>;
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

function extractUserMessage(err: unknown): string {
  if (err instanceof PlatformAuthError) {
    return err.message;
  }
  return err instanceof Error ? err.message : 'Authentication failed. Please try again.';
}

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

  const [user, setUser] = useState<AuthUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [loadingAction, setLoadingAction] = useState<AuthAction>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const clearMessages = useCallback(() => {
    setError(null);
    setNotice(null);
  }, []);

  useEffect(() => {
    let active = true;
    const unsubscribe = auth.onAuthStateChange((nextUser) => {
      if (!active) return;
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser?.emailVerified) {
        void data.upsertUserProfile(nextUser).catch(() => {
          // Swallowed intentionally after adapter-level structured logging so session stays usable
        });
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [auth, data]);

  const signInWithGoogle = useCallback(async () => {
    clearMessages();
    setLoadingAction('google');
    try {
      await auth.signInWithGoogle();
      return true;
    } catch (err) {
      const msg = extractUserMessage(err);
      if (msg) setError(msg);
      return false;
    } finally {
      setLoadingAction(null);
    }
  }, [auth, clearMessages]);

  const signInWithEmail = useCallback(
    async (email: string, password: string) => {
      clearMessages();
      const trimmed = email.trim();
      if (!trimmed || !password) {
        setError('Please enter both your email address and password.');
        return false;
      }
      setLoadingAction('email-signin');
      try {
        await auth.signInWithEmail(trimmed, password);
        return true;
      } catch (err) {
        const msg = extractUserMessage(err);
        if (msg) setError(msg);
        return false;
      } finally {
        setLoadingAction(null);
      }
    },
    [auth, clearMessages]
  );

  const registerWithEmail = useCallback(
    async (email: string, password: string, displayName: string) => {
      clearMessages();
      const trimmedEmail = email.trim();
      const trimmedName = displayName.trim().slice(0, 120);
      if (!trimmedEmail || !password) {
        setError('Please fill in your email and a password.');
        return false;
      }
      if (password.length < 6) {
        setError('Password must be at least 6 characters.');
        return false;
      }
      setLoadingAction('email-signup');
      try {
        await auth.registerWithEmail(trimmedEmail, password, trimmedName || undefined);
        return true;
      } catch (err) {
        const msg = extractUserMessage(err);
        if (msg) setError(msg);
        return false;
      } finally {
        setLoadingAction(null);
      }
    },
    [auth, clearMessages]
  );

  const sendRecoveryEmail = useCallback(
    async (email: string) => {
      clearMessages();
      const trimmed = email.trim();
      if (!trimmed) {
        setError('Enter the email address associated with your backup account.');
        return false;
      }
      setLoadingAction('reset');
      try {
        await auth.sendPasswordReset(trimmed);
        setNotice(`Password reset link sent to ${trimmed}. Check your inbox and spam folder.`);
        return true;
      } catch (err) {
        const msg = extractUserMessage(err);
        if (msg) setError(msg);
        return false;
      } finally {
        setLoadingAction(null);
      }
    },
    [auth, clearMessages]
  );

  const resendVerificationEmail = useCallback(async () => {
    clearMessages();
    if (!auth.getCurrentUser()) return false;
    setLoadingAction('verify');
    try {
      await auth.sendEmailVerification();
      setNotice('Verification email sent. Refresh after verifying.');
      return true;
    } catch (err) {
      const msg = extractUserMessage(err);
      if (msg) setError(msg);
      return false;
    } finally {
      setLoadingAction(null);
    }
  }, [auth, clearMessages]);

  const signOutUser = useCallback(async () => {
    clearMessages();
    setLoadingAction('signout');
    try {
      await auth.signOut();
    } catch (err) {
      const msg = extractUserMessage(err);
      if (msg) setError(msg);
    } finally {
      setLoadingAction(null);
    }
  }, [auth, clearMessages]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      authReady,
      providerName: resolvedProviderName,
      persistenceMode: auth.persistenceMode,
      loadingAction,
      error,
      notice,
      clearMessages,
      signInWithGoogle,
      signInWithEmail,
      registerWithEmail,
      sendRecoveryEmail,
      resendVerificationEmail,
      signOutUser,
    }),
    [
      user,
      authReady,
      resolvedProviderName,
      auth.persistenceMode,
      loadingAction,
      error,
      notice,
      clearMessages,
      signInWithGoogle,
      signInWithEmail,
      registerWithEmail,
      sendRecoveryEmail,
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
