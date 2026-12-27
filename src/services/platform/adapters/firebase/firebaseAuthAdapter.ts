import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification as firebaseSendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  updateProfile,
  User as FirebaseUser,
} from 'firebase/auth';
import { auth, googleProvider, persistenceReady } from '../../../../firebase';
import {
  AuthAdapter,
  AuthErrorCode,
  AuthProviderKind,
  AuthUser,
  PlatformAuthError,
} from '../../types';

function resolveProvider(user: FirebaseUser): { kind: AuthProviderKind; label: string } {
  const ids = new Set(user.providerData.map((p) => p.providerId));
  if (ids.has('google.com') && ids.has('password')) {
    return { kind: 'multi', label: 'Google + Email' };
  }
  if (ids.has('google.com')) {
    return { kind: 'google', label: 'Google' };
  }
  if (ids.has('password')) {
    return { kind: 'email', label: 'Email' };
  }
  return { kind: 'unknown', label: 'Account' };
}

function toAuthUser(user: FirebaseUser): AuthUser {
  const { kind, label } = resolveProvider(user);
  return {
    id: user.uid,
    email: user.email,
    displayName: user.displayName,
    photoURL: user.photoURL,
    emailVerified: user.emailVerified,
    provider: kind,
    providerLabel: label,
  };
}

function toPlatformAuthError(err: unknown): PlatformAuthError {
  if (err instanceof PlatformAuthError) return err;

  const rawCode =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code)
      : '';

  const map: Record<string, { code: AuthErrorCode; message: string }> = {
    'auth/popup-closed-by-user': {
      code: 'popup-closed',
      message: '',
    },
    'auth/cancelled-popup-request': {
      code: 'popup-closed',
      message: '',
    },
    'auth/popup-blocked': {
      code: 'popup-blocked',
      message:
        'Browser blocked the Google sign-in popup. Please allow popups for this site and try again.',
    },
    'auth/invalid-credential': {
      code: 'invalid-credential',
      message: 'Invalid email or password. Double-check your credentials or reset your password.',
    },
    'auth/wrong-password': {
      code: 'invalid-credential',
      message: 'Invalid email or password. Double-check your credentials or reset your password.',
    },
    'auth/user-not-found': {
      code: 'invalid-credential',
      message: 'Invalid email or password. Double-check your credentials or reset your password.',
    },
    'auth/email-already-in-use': {
      code: 'email-already-in-use',
      message: 'An account already exists with this email. Try signing in or using password reset.',
    },
    'auth/weak-password': {
      code: 'weak-password',
      message: 'Please choose a password with at least 6 characters.',
    },
    'auth/invalid-email': {
      code: 'invalid-email',
      message: 'Please enter a valid email address.',
    },
    'auth/operation-not-allowed': {
      code: 'provider-disabled',
      message:
        'Email/Password sign-in is not enabled yet in Firebase Console (Authentication → Sign-in method → Email/Password). Use Continue with Google or enable it in the console.',
    },
    'auth/too-many-requests': {
      code: 'too-many-requests',
      message: 'Too many attempts. Please wait a moment and try again.',
    },
    'auth/network-request-failed': {
      code: 'network-error',
      message: 'Network connection error. Please check your connection and retry.',
    },
    'auth/unauthorized-domain': {
      code: 'unauthorized-domain',
      message: 'This domain is not authorized for Google Sign-In in the auth provider console.',
    },
  };

  const entry = map[rawCode];
  if (entry) {
    return new PlatformAuthError(entry.code, entry.message);
  }
  return new PlatformAuthError(
    'unknown',
    err instanceof Error ? err.message : 'Authentication failed. Please try again.'
  );
}

export function createFirebaseAuthAdapter(): AuthAdapter {
  return {
    name: 'firebase-auth',
    persistenceMode: 'local',

    async ensurePersistence(): Promise<void> {
      await persistenceReady;
    },

    getCurrentUser(): AuthUser | null {
      return auth.currentUser ? toAuthUser(auth.currentUser) : null;
    },

    onAuthStateChange(listener: (user: AuthUser | null) => void): () => void {
      let active = true;
      let unsubscribe: (() => void) | undefined;

      void persistenceReady.finally(() => {
        if (!active) return;
        unsubscribe = onAuthStateChanged(auth, (fbUser) => {
          if (!active) return;
          listener(fbUser ? toAuthUser(fbUser) : null);
        });
      });

      return () => {
        active = false;
        if (unsubscribe) unsubscribe();
      };
    },

    async signInWithGoogle(): Promise<AuthUser> {
      try {
        await persistenceReady;
        const cred = await signInWithPopup(auth, googleProvider);
        return toAuthUser(cred.user);
      } catch (err) {
        throw toPlatformAuthError(err);
      }
    },

    async signInWithEmail(email: string, password: string): Promise<AuthUser> {
      try {
        await persistenceReady;
        const cred = await signInWithEmailAndPassword(auth, email, password);
        return toAuthUser(cred.user);
      } catch (err) {
        throw toPlatformAuthError(err);
      }
    },

    async registerWithEmail(
      email: string,
      password: string,
      displayName?: string
    ): Promise<AuthUser> {
      try {
        await persistenceReady;
        const cred = await createUserWithEmailAndPassword(auth, email, password);
        if (displayName) {
          await updateProfile(cred.user, { displayName });
        }
        try {
          await firebaseSendEmailVerification(cred.user);
        } catch {
          // Non-fatal if verification email rate-limited
        }
        return toAuthUser(cred.user);
      } catch (err) {
        throw toPlatformAuthError(err);
      }
    },

    async sendPasswordReset(email: string): Promise<void> {
      try {
        await sendPasswordResetEmail(auth, email);
      } catch (err) {
        throw toPlatformAuthError(err);
      }
    },

    async sendEmailVerification(): Promise<void> {
      if (!auth.currentUser) return;
      try {
        await firebaseSendEmailVerification(auth.currentUser);
      } catch (err) {
        throw toPlatformAuthError(err);
      }
    },

    async signOut(): Promise<void> {
      try {
        await firebaseSignOut(auth);
      } catch (err) {
        throw toPlatformAuthError(err);
      }
    },
  };
}
