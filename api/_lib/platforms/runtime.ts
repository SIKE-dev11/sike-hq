export type RuntimePlatform =
  | 'vercel'
  | 'docker'
  | 'replit'
  | 'cloudflare'
  | 'firebase'
  | 'aws'
  | 'node';

export interface RuntimeInfo {
  platform: RuntimePlatform;
  ephemeralFilesystem: boolean;
  supportsGracefulShutdown: boolean;
  recommendedDatabase: string;
  recommendedStorage: string;
}

export function detectRuntimePlatform(): RuntimeInfo {
  const env = process.env;
  if (env.VERCEL === '1' || Boolean(env.VERCEL_ENV)) {
    return {
      platform: 'vercel',
      ephemeralFilesystem: true,
      supportsGracefulShutdown: false,
      recommendedDatabase: 'postgres',
      recommendedStorage: 's3',
    };
  }
  if (env.CF_PAGES === '1' || env.CLOUDFLARE_WORKERS === '1') {
    return {
      platform: 'cloudflare',
      ephemeralFilesystem: true,
      supportsGracefulShutdown: false,
      recommendedDatabase: 'postgres',
      recommendedStorage: 's3',
    };
  }
  if (env.FUNCTION_TARGET || env.FIREBASE_CONFIG) {
    return {
      platform: 'firebase',
      ephemeralFilesystem: true,
      supportsGracefulShutdown: false,
      recommendedDatabase: 'postgres',
      recommendedStorage: 's3',
    };
  }
  if (env.AWS_LAMBDA_FUNCTION_NAME || env.AWS_EXECUTION_ENV) {
    return {
      platform: 'aws',
      ephemeralFilesystem: true,
      supportsGracefulShutdown: false,
      recommendedDatabase: 'postgres',
      recommendedStorage: 's3',
    };
  }
  if (env.REPL_ID || env.REPLIT_DB_URL) {
    return {
      platform: 'replit',
      ephemeralFilesystem: false,
      supportsGracefulShutdown: true,
      recommendedDatabase: 'postgres',
      recommendedStorage: 's3',
    };
  }
  if (env.SIKE_RUNTIME === 'docker') {
    return {
      platform: 'docker',
      ephemeralFilesystem: false,
      supportsGracefulShutdown: true,
      recommendedDatabase: 'postgres',
      recommendedStorage: 's3',
    };
  }
  return {
    platform: 'node',
    ephemeralFilesystem: false,
    supportsGracefulShutdown: true,
    recommendedDatabase: 'postgres',
    recommendedStorage: 'local',
  };
}
