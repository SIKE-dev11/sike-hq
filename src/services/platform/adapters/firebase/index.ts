import { PlatformServices } from '../../types';
import { createFirebaseAuthAdapter } from './firebaseAuthAdapter';
import { createFirebaseDataAdapter } from './firebaseDataAdapter';

export function createFirebasePlatformServices(): PlatformServices {
  return {
    providerName: 'Firebase',
    auth: createFirebaseAuthAdapter(),
    data: createFirebaseDataAdapter(),
  };
}
