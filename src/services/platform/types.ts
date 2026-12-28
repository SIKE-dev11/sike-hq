/**
 * Provider-agnostic platform abstraction contracts for authentication and data persistence.
 *
 * Frontend state and UI components depend strictly on these interfaces so the underlying
 * backend (currently Firebase) can be swapped for another platform without modifying UI code.
 */

export type AuthProviderKind =
  | 'google'
  | 'email'
  | 'credentials'
  | 'build-config'
  | 'passcode'
  | 'multi'
  | 'unknown';

export type PersistenceMode = 'local' | 'session' | 'none';

export type DataOperationType = 'create' | 'update' | 'delete' | 'list' | 'get' | 'write';

export type AuthErrorCode =
  | 'popup-closed'
  | 'popup-blocked'
  | 'invalid-credential'
  | 'email-already-in-use'
  | 'weak-password'
  | 'invalid-email'
  | 'provider-disabled'
  | 'too-many-requests'
  | 'network-error'
  | 'unauthorized-domain'
  | 'unknown';

export class PlatformAuthError extends Error {
  readonly code: AuthErrorCode;

  constructor(code: AuthErrorCode, message: string) {
    super(message);
    this.name = 'PlatformAuthError';
    this.code = code;
  }
}

/**
 * Normalized user model exposed to the frontend regardless of auth provider.
 */
export interface AuthUser {
  id: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  emailVerified: boolean;
  provider: AuthProviderKind;
  providerLabel: string;
  sessionToken?: string;
  sessionExpiresAt?: number;
}

/**
 * Normalized user profile record stored by the active data adapter.
 */
export interface UserProfileRecord {
  id: string;
  email: string;
  displayName: string;
  photoURL?: string;
  provider: AuthProviderKind;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AuthAdapter {
  readonly name: string;
  readonly persistenceMode: PersistenceMode;
  ensurePersistence(): Promise<void>;
  getCurrentUser(): AuthUser | null;
  onAuthStateChange(listener: (user: AuthUser | null) => void): () => void;
  signInWithGoogle(): Promise<AuthUser>;
  signInWithEmail(email: string, password: string): Promise<AuthUser>;
  registerWithEmail(email: string, password: string, displayName?: string): Promise<AuthUser>;
  sendPasswordReset(email: string): Promise<void>;
  sendEmailVerification(): Promise<void>;
  signOut(): Promise<void>;
}

export interface DataAdapter {
  readonly name: string;
  getUserProfile(userId: string): Promise<UserProfileRecord | null>;
  upsertUserProfile(user: AuthUser): Promise<void>;
  getDocument<T extends Record<string, unknown>>(path: string): Promise<T | null>;
  setDocument<T extends Record<string, unknown>>(
    path: string,
    data: T,
    options?: { merge?: boolean }
  ): Promise<void>;
  updateDocument(path: string, patch: Record<string, unknown>): Promise<void>;
  deleteDocument(path: string): Promise<void>;
}

export interface PlatformServices {
  readonly providerName: string;
  readonly auth: AuthAdapter;
  readonly data: DataAdapter;
}
