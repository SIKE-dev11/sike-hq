import { createFirebasePlatformServices } from './adapters/firebase';
import { AuthAdapter, DataAdapter, PlatformServices } from './types';

export * from './types';

/**
 * Single composition root for platform services (auth + data persistence).
 *
 * To migrate off Firebase in the future, implement AuthAdapter and DataAdapter for
 * the target provider and swap the factory passed here—or call
 * `configurePlatformServices(customBundle)` before rendering the app.
 */
let activeServices: PlatformServices = createFirebasePlatformServices();

export function configurePlatformServices(services: PlatformServices): void {
  activeServices = services;
}

export function getPlatformServices(): PlatformServices {
  return activeServices;
}

export function getAuthAdapter(): AuthAdapter {
  return activeServices.auth;
}

export function getDataAdapter(): DataAdapter {
  return activeServices.data;
}
