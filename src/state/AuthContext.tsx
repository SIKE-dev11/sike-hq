import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  AuthAdapter,
  AuthUser,
  DataAdapter,
  getPlatformServices,
  PersistenceMode,
  PlatformAuthError,
} from '../services/platform';
import {
  BuildSession,
  checkInternalBuildConfig,
  clearBuildSession,
  createBuildSession,
  SikeBuildConfig,
  toBuildAuthUser,
} from '../services/auth/buildConfigCheck';

export type AuthAction =
  | 'build-check'
  | 'google'
  | 'email-signin'
  | 'email-signup'
  | 'reset'
  | 'verify'
  | 'signout'
  | null;

export type BuildCheckStatus = 'checking' | 'valid' | 'invalid';

interface AuthContextValue {
  user: AuthUser | null;
  buildSession: BuildSession | null;
  buildConfig: SikeBuildConfig | null;
  buildCheckStatus: BuildCheckStatus;
  buildCheckReason: string | null;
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
  retryBuildCheck: () => Promise<boolean>;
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

  const [providerUser, setProviderUser] = useState<AuthUser | null>(null);
  const [buildSession, setBuildSession] = useState<BuildSession | null>(null);
  const [buildConfig, setBuildConfig] = useState<SikeBuildConfig | null>(null);
  const [buildCheckStatus, setBuildCheckStatus] = useState<BuildCheckStatus>('checking');
  const [buildCheckReason, setBuildCheckReason] = useState<string | null>(null);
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

  const runBuildCheck = useCallback(async (redirectToDashboard: boolean): Promise<boolean> => {
    setBuildCheckStatus('checking');
    setBuildCheckReason(null);
    const result = await checkInternalBuildConfig();

    if (result.valid && result.config) {
      const session = createBuildSession(result.config);
      setBuildConfig(result.config);
      setBuildSession(session);
      setBuildCheckStatus('valid');
      setSessionLocked(false);
      if (redirectToDashboard) {
        setPostAuthTargetView('dashboard');
      }
      return true;
    }

    clearBuildSession();
    setBuildConfig(null);
    setBuildSession(null);
    setBuildCheckStatus('invalid');
    setBuildCheckReason(result.reason ?? 'Internal configuration is missing or invalid.');
    return false;
  }, []);

  // Run automated build configuration check at startup
  useEffect(() => {
    let active = true;
    void (async () => {
      await runBuildCheck(true);
      if (active) {
        setAuthReady(true);
      }
    })();

    return () => {
      active = false;
    };
  }, [runBuildCheck]);

  // Keep optional external auth adapter listeners synchronized when valid
  useEffect(() => {
    let active = true;
    const unsubscribe = auth.onAuthStateChange((nextUser) => {
      if (!active) return;
      setProviderUser(nextUser);
      if (nextUser?.emailVerified && nextUser.provider !== 'build-config') {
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
    if (buildCheckStatus !== 'valid' || sessionLocked) return null;
    if (providerUser) return providerUser;
    if (buildSession) return toBuildAuthUser(buildSession);
    return null;
  }, [buildCheckStatus, sessionLocked, providerUser, buildSession]);

  const retryBuildCheck = useCallback(async (): Promise<boolean> => {
    clearMessages();
    setLoadingAction('build-check');
    try {
      return await runBuildCheck(true);
    } finally {
      setLoadingAction(null);
    }
  }, [clearMessages, runBuildCheck]);

  const signInWithGoogle = useCallback(async () => {
    clearMessages();
    if (buildCheckStatus !== 'valid') {
      return false;
    }
    setLoadingAction('google');
    try {
      await auth.signInWithGoogle();
      setSessionLocked(false);
      setPostAuthTargetView('dashboard');
      return true;
    } catch (err) {
      const msg = extractUserMessage(err);
      if (msg) setError(msg);
      return false;
    } finally {
      setLoadingAction(null);
    }
  }, [auth, buildCheckStatus, clearMessages]);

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
      clearBuildSession();
      setBuildSession(null);
      setSessionLocked(true);
      setPostAuthTargetView(null);
      if (auth.getCurrentUser()) {
        await auth.signOut();
      }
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
      buildSession,
      buildConfig,
      buildCheckStatus,
      buildCheckReason,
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
      retryBuildCheck,
      signInWithGoogle,
      resendVerificationEmail,
      signOutUser,
    }),
    [
      user,
      buildSession,
      buildConfig,
      buildCheckStatus,
      buildCheckReason,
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
      retryBuildCheck,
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
