import {
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../../../../firebase';
import {
  AuthProviderKind,
  AuthUser,
  DataAdapter,
  UserProfileRecord,
} from '../../types';

type FirestoreProviderTag = 'google.com' | 'password' | 'multi';

function toFirestoreProviderTag(kind: AuthProviderKind): FirestoreProviderTag {
  if (kind === 'multi') return 'multi';
  if (kind === 'google') return 'google.com';
  return 'password';
}

function fromFirestoreProviderTag(raw: unknown): AuthProviderKind {
  if (raw === 'multi') return 'multi';
  if (raw === 'google.com') return 'google';
  if (raw === 'password') return 'email';
  return 'unknown';
}

function profilePathFor(userId: string): string {
  return `users/${userId}/private/profile`;
}

function resolveDocRef(path: string) {
  const segments = path
    .split('/')
    .map((s) => s.trim())
    .filter(Boolean);
  if (segments.length < 2 || segments.length % 2 !== 0) {
    throw new Error(`Invalid document path "${path}": expected an even number of segments.`);
  }
  const [first, ...rest] = segments;
  return doc(db, first, ...rest);
}

export function createFirebaseDataAdapter(): DataAdapter {
  return {
    name: 'firebase-firestore',

    async getUserProfile(userId: string): Promise<UserProfileRecord | null> {
      const path = profilePathFor(userId);
      try {
        const snap = await getDoc(resolveDocRef(path));
        if (!snap.exists()) return null;
        const data = snap.data() as Record<string, unknown>;
        return {
          id: typeof data.uid === 'string' ? data.uid : userId,
          email: typeof data.email === 'string' ? data.email : '',
          displayName: typeof data.displayName === 'string' ? data.displayName : 'SIKE User',
          photoURL: typeof data.photoURL === 'string' ? data.photoURL : undefined,
          provider: fromFirestoreProviderTag(data.authProvider),
          createdAt: data.createdAt,
          updatedAt: data.updatedAt,
        };
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, path);
      }
    },

    async upsertUserProfile(user: AuthUser): Promise<void> {
      // Only sync verified user profiles to satisfy hardened Firestore security rules
      if (!user.emailVerified || !user.email) return;

      const path = profilePathFor(user.id);
      const ref = resolveDocRef(path);

      const safeDisplayName = (user.displayName ?? user.email.split('@')[0] ?? 'SIKE User').slice(
        0,
        120
      );
      const safeEmail = user.email.slice(0, 254);
      const safePhoto = user.photoURL ? user.photoURL.slice(0, 512) : undefined;
      const providerTag = toFirestoreProviderTag(user.provider);

      try {
        const snap = await getDoc(ref);
        if (!snap.exists()) {
          const payload: Record<string, unknown> = {
            uid: user.id,
            email: safeEmail,
            displayName: safeDisplayName,
            authProvider: providerTag,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          if (safePhoto) payload.photoURL = safePhoto;
          await setDoc(ref, payload);
        } else {
          const updatePayload: Record<string, unknown> = {
            email: safeEmail,
            displayName: safeDisplayName,
            authProvider: providerTag,
            updatedAt: serverTimestamp(),
          };
          if (safePhoto) updatePayload.photoURL = safePhoto;
          await updateDoc(ref, updatePayload);
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, path);
      }
    },

    async getDocument<T extends Record<string, unknown>>(path: string): Promise<T | null> {
      try {
        const snap = await getDoc(resolveDocRef(path));
        return snap.exists() ? (snap.data() as T) : null;
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, path);
      }
    },

    async setDocument<T extends Record<string, unknown>>(
      path: string,
      data: T,
      options?: { merge?: boolean }
    ): Promise<void> {
      try {
        await setDoc(resolveDocRef(path), data, options ? { merge: options.merge } : {});
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, path);
      }
    },

    async updateDocument(path: string, patch: Record<string, unknown>): Promise<void> {
      try {
        await updateDoc(resolveDocRef(path), patch);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },

    async deleteDocument(path: string): Promise<void> {
      try {
        await deleteDoc(resolveDocRef(path));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
  };
}
