import { AuthUser } from '../platform/types';

export const OFFICIAL_REPO_URL = 'https://github.com/SIKE-dev11/sike-hq';
export const BUILD_CONFIG_URL = '/sike-build.config.json';
export const BUILD_SESSION_STORAGE_KEY = 'sike_build_session_v1';
export const BUILD_SESSION_TTL_MS = 24 * 60 * 60 * 1000;

export interface SikeBuildConfig {
  app: string;
  schemaVersion: number;
  edition: string;
  repository: string;
  integrityTag: string;
  features?: {
    office3d?: boolean;
    analytics?: boolean;
    persistence?: boolean;
  };
}

export interface BuildSession {
  token: string;
  edition: string;
  integrityTag: string;
  verifiedAt: number;
  expiresAt: number;
}

export interface BuildCheckResult {
  valid: boolean;
  config: SikeBuildConfig | null;
  reason?: string;
}

function isValidConfigObject(raw: unknown): raw is SikeBuildConfig {
  if (typeof raw !== 'object' || raw === null) return false;
  const candidate = raw as Record<string, unknown>;
  if (candidate.app !== 'SIKE') return false;
  if (candidate.schemaVersion !== 1) return false;
  if (typeof candidate.edition !== 'string' || candidate.edition.trim().length === 0) return false;
  if (typeof candidate.repository !== 'string' || !candidate.repository.startsWith('https://')) {
    return false;
  }
  if (
    typeof candidate.integrityTag !== 'string' ||
    !candidate.integrityTag.startsWith('sike-cfg-') ||
    candidate.integrityTag.length < 16
  ) {
    return false;
  }
  return true;
}

/**
 * Automated startup check verifying that the internal configuration manifest
 * exists and conforms to the expected schema before granting dashboard access.
 */
export async function checkInternalBuildConfig(): Promise<BuildCheckResult> {
  if (typeof window === 'undefined' || typeof fetch !== 'function') {
    return {
      valid: false,
      config: null,
      reason: 'Runtime environment cannot verify the internal configuration file.',
    };
  }

  try {
    const response = await fetch(BUILD_CONFIG_URL, {
      method: 'GET',
      cache: 'no-store',
      headers: { Accept: 'application/json' },
    });

    if (!response.ok) {
      return {
        valid: false,
        config: null,
        reason: `Internal configuration file is missing or unreadable (HTTP ${response.status}).`,
      };
    }

    const contentType = response.headers.get('content-type') || '';
    if (!contentType.includes('application/json') && !contentType.includes('text/json')) {
      // Fallback parse check in case static server omits explicit JSON header
      const text = await response.text();
      if (!text.trim().startsWith('{')) {
        return {
          valid: false,
          config: null,
          reason: 'Internal configuration file returned unexpected non-JSON content.',
        };
      }
      const parsed = JSON.parse(text) as unknown;
      if (!isValidConfigObject(parsed)) {
        return {
          valid: false,
          config: null,
          reason: 'Internal configuration file failed schema validation.',
        };
      }
      return { valid: true, config: parsed };
    }

    const data = (await response.json()) as unknown;
    if (!isValidConfigObject(data)) {
      return {
        valid: false,
        config: null,
        reason: 'Internal configuration file is invalid or incomplete.',
      };
    }

    return { valid: true, config: data };
  } catch {
    return {
      valid: false,
      config: null,
      reason: 'Unable to load or parse the internal configuration file.',
    };
  }
}

export function createBuildSession(config: SikeBuildConfig): BuildSession {
  const verifiedAt = Date.now();
  const randomPart =
    typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function'
      ? Array.from(crypto.getRandomValues(new Uint8Array(10)))
          .map((b) => b.toString(16).padStart(2, '0'))
          .join('')
      : `${Math.random().toString(16).slice(2)}${verifiedAt.toString(16)}`;

  const session: BuildSession = {
    token: `sike_build_${randomPart}`,
    edition: config.edition,
    integrityTag: config.integrityTag,
    verifiedAt,
    expiresAt: verifiedAt + BUILD_SESSION_TTL_MS,
  };

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(BUILD_SESSION_STORAGE_KEY, JSON.stringify(session));
    } catch {
      // Continue in memory if storage is restricted
    }
  }
  return session;
}

export function clearBuildSession(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(BUILD_SESSION_STORAGE_KEY);
  } catch {
    // Non-fatal
  }
}

export function toBuildAuthUser(session: BuildSession): AuthUser {
  return {
    id: `build_${session.token.slice(11, 21)}`,
    email: null,
    displayName: 'SIKE Owner',
    photoURL: null,
    emailVerified: false,
    provider: 'build-config',
    providerLabel: 'Verified Build',
    sessionToken: session.token,
    sessionExpiresAt: session.expiresAt,
  };
}
