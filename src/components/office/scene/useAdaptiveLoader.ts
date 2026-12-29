import { useCallback, useMemo, useState } from 'react';

export type HardwareTier = 'high' | 'mid' | 'low';
export type HydrationPhase = 'shell' | 'priority' | 'waves' | 'ready';

export interface HardwareProfile {
  tier: HardwareTier;
  gpuLabel: string;
  isSoftwareGl: boolean;
  isIntegratedOrMobile: boolean;
  cores: number;
  deviceMemoryGb: number;
  baseDpr: number;
  /** Default resolution scale multiplier (1.0 on high-end, 0.75 on lower-end hardware). */
  recommendedScale: number;
  /** Number of avatars hydrated per idle/staggered wave. */
  waveSize: number;
  /** Minimum delay between staggered waves (ms) to prevent frame spikes. */
  waveIntervalMs: number;
  /** Prefer requestIdleCallback when available on mid/high tiers; setTimeout fallback on low tier. */
  preferIdleCallback: boolean;
}

export interface HydrationProgress {
  loadedRoles: number;
  totalRoles: number;
  phase: HydrationPhase;
  label: string;
}

export const RESOLUTION_SCALE_STORAGE_KEY = 'sike_office_res_scale';

/**
 * Pure hardware capability detector using safe feature guards.
 * Runs synchronously once (with a short throwaway WebGL probe that immediately loses its context).
 */
export function detectHardwareProfile(): HardwareProfile {
  if (typeof window === 'undefined') {
    return {
      tier: 'high',
      gpuLabel: 'SSR',
      isSoftwareGl: false,
      isIntegratedOrMobile: false,
      cores: 8,
      deviceMemoryGb: 8,
      baseDpr: 1,
      recommendedScale: 1.0,
      waveSize: 3,
      waveIntervalMs: 16,
      preferIdleCallback: true,
    };
  }

  const nav = navigator as Navigator & { deviceMemory?: number };
  const cores = typeof nav.hardwareConcurrency === 'number' && nav.hardwareConcurrency > 0
    ? nav.hardwareConcurrency
    : 4;
  const deviceMemoryGb = typeof nav.deviceMemory === 'number' && nav.deviceMemory > 0
    ? nav.deviceMemory
    : 4;

  let gpuLabel = 'WebGL GPU';
  let isSoftwareGl = false;
  let isDedicated = false;
  let isIntegratedOrMobile = false;

  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) {
      isSoftwareGl = true;
      gpuLabel = 'No WebGL';
    } else {
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const rawRenderer = String(
        gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || ''
      );
      gpuLabel = rawRenderer.slice(0, 48) || 'WebGL GPU';

      isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rawRenderer);
      isDedicated = /NVIDIA|GeForce|RTX|GTX|Quadro|Radeon\s*RX|Radeon\s*Pro|RX\s*\d|Intel\s*Arc|Apple\s*M[1-9]\s*(Pro|Max|Ultra)/i.test(
        rawRenderer
      );
      isIntegratedOrMobile =
        !isDedicated &&
        /Intel|UHD|Iris|HD\s*Graphics|Mali|Adreno|PowerVR|Apple\s*GPU|Apple\s*A\d|Vega|Radeon\(TM\)|AMD\s*Radeon\s*Graphics/i.test(
          rawRenderer
        );

      gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
  } catch {
    isIntegratedOrMobile = true;
  }

  const rawDpr = window.devicePixelRatio || 1;
  const baseDpr = isSoftwareGl ? 1 : Math.min(Math.max(rawDpr, 1), 1.5);

  let tier: HardwareTier = 'mid';
  if (isSoftwareGl || cores <= 2 || deviceMemoryGb <= 2) {
    tier = 'low';
  } else if (isDedicated && cores >= 6 && deviceMemoryGb >= 6) {
    tier = 'high';
  } else if (isIntegratedOrMobile || cores <= 4 || deviceMemoryGb <= 4) {
    tier = 'mid';
  }

  const recommendedScale = tier === 'high' ? 1.0 : 0.75;
  const waveSize = tier === 'high' ? 3 : 2;
  const waveIntervalMs = tier === 'high' ? 18 : tier === 'mid' ? 40 : 75;
  const preferIdleCallback =
    tier !== 'low' &&
    typeof (window as Window & { requestIdleCallback?: unknown }).requestIdleCallback ===
      'function';

  return {
    tier,
    gpuLabel,
    isSoftwareGl,
    isIntegratedOrMobile,
    cores,
    deviceMemoryGb,
    baseDpr,
    recommendedScale,
    waveSize,
    waveIntervalMs,
    preferIdleCallback,
  };
}

/**
 * Schedules a single staggered hydration task via requestIdleCallback (when preferred)
 * or setTimeout fallback on lower-end hardware. Returns a cancel handle.
 */
export function scheduleHydrationWave(
  cb: () => void,
  profile: HardwareProfile,
  priority = false
): () => void {
  const win = window as Window & {
    requestIdleCallback?: (fn: () => void, opts?: { timeout: number }) => number;
    cancelIdleCallback?: (id: number) => void;
  };

  if (!priority && profile.preferIdleCallback && typeof win.requestIdleCallback === 'function') {
    const idleId = win.requestIdleCallback(cb, { timeout: Math.max(120, profile.waveIntervalMs * 4) });
    return () => {
      win.cancelIdleCallback?.(idleId);
    };
  }

  const timerId = window.setTimeout(cb, priority ? 0 : profile.waveIntervalMs);
  return () => {
    window.clearTimeout(timerId);
  };
}

export function clampResolutionScale(value: number): number {
  const clamped = Math.max(0.5, Math.min(1.0, value));
  return Math.round(clamped * 20) / 20; // crisp 0.05 steps
}

export function loadPersistedResolutionScale(fallback: number): number {
  try {
    const raw = window.localStorage.getItem(RESOLUTION_SCALE_STORAGE_KEY);
    if (raw !== null) {
      const parsed = Number(raw);
      if (Number.isFinite(parsed) && parsed >= 0.5 && parsed <= 1.0) {
        return clampResolutionScale(parsed);
      }
    }
  } catch {
    // ignore storage errors
  }
  return clampResolutionScale(fallback);
}

/**
 * React hook providing hardware capability detection, persisted resolution scaling,
 * and live staggered hydration progress tracking for the 3D AI Office.
 */
export function useAdaptiveLoader(totalRoles: number) {
  const profile = useMemo(() => detectHardwareProfile(), []);

  const [resolutionScale, setResolutionScaleState] = useState<number>(() =>
    loadPersistedResolutionScale(profile.recommendedScale)
  );

  const [hydration, setHydration] = useState<HydrationProgress>({
    loadedRoles: 0,
    totalRoles,
    phase: 'shell',
    label: `Loading studio: 0/${totalRoles} roles`,
  });

  const setResolutionScale = useCallback((nextScale: number) => {
    const clean = clampResolutionScale(nextScale);
    setResolutionScaleState(clean);
    try {
      window.localStorage.setItem(RESOLUTION_SCALE_STORAGE_KEY, String(clean));
    } catch {
      // ignore storage errors
    }
  }, []);

  const resetHydration = useCallback(() => {
    setHydration({
      loadedRoles: 0,
      totalRoles,
      phase: 'shell',
      label: `Loading studio: 0/${totalRoles} roles`,
    });
  }, [totalRoles]);

  const updateHydration = useCallback(
    (loadedRoles: number, phase: HydrationPhase) => {
      const safeLoaded = Math.min(totalRoles, Math.max(0, loadedRoles));
      setHydration({
        loadedRoles: safeLoaded,
        totalRoles,
        phase,
        label:
          phase === 'ready'
            ? `Studio ready: ${safeLoaded}/${totalRoles} roles`
            : `Loading studio: ${safeLoaded}/${totalRoles} roles`,
      });
    },
    [totalRoles]
  );

  return {
    profile,
    resolutionScale,
    setResolutionScale,
    effectiveDpr: profile.baseDpr * resolutionScale,
    hydration,
    resetHydration,
    updateHydration,
  };
}
