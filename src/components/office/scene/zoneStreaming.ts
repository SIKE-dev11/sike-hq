import * as THREE from 'three';
import { createZoneWireframePlaceholder } from './officeLodAndInstancing';
import { STREAMABLE_ZONE_IDS, StreamableZoneId, ZONE_META_BY_ID } from './zoneConfig';

export type ZoneLoadState = 'unloaded' | 'loading' | 'loaded';

export interface ZoneRegistration {
  id: StreamableZoneId;
  mount: () => Promise<THREE.Object3D | null> | THREE.Object3D | null;
  dispose?: () => void;
  /** Optional priority override; lower mounts sooner. */
  priority?: number;
}

export interface ZoneStreamingSnapshot {
  loaded: StreamableZoneId[];
  loading: StreamableZoneId[];
  unloaded: StreamableZoneId[];
  total: number;
}

interface InternalZoneRecord {
  id: StreamableZoneId;
  state: ZoneLoadState;
  root: THREE.Object3D | null;
  placeholder: ReturnType<typeof createZoneWireframePlaceholder>;
  box: THREE.Box3;
  center: THREE.Vector3;
  fadeProgress: number; // 0 = placeholder only, 1 = fully visible
  mount: () => Promise<THREE.Object3D | null> | THREE.Object3D | null;
  disposeFn?: () => void;
  lastVisibleTs: number;
}

const _frustum = new THREE.Frustum();
const _projScreenMatrix = new THREE.Matrix4();

/**
 * Spatial lazy-loading & frustum-aware zone streaming manager.
 * - Shows lightweight wireframe bounding-box placeholders for deferred zones (zero layout shift).
 * - Immediately loads the focused/initial zone first, then streams visible & adjacent zones cleanly.
 * - Smoothly fades placeholders out when real zone geometry mounts.
 * - Supports explicit eviction & disposal of distant zones under memory pressure.
 */
export class ZoneStreamingManager {
  private readonly scene: THREE.Scene;
  private readonly zones = new Map<StreamableZoneId, InternalZoneRecord>();
  private readonly pendingQueue: StreamableZoneId[] = [];
  private activeLoad = false;
  private disposed = false;
  private activeFocusZone: StreamableZoneId | null = null;
  private readonly onZoneMounted?: (id: StreamableZoneId) => void;

  constructor(
    scene: THREE.Scene,
    registrations: ZoneRegistration[],
    onZoneMounted?: (id: StreamableZoneId) => void
  ) {
    this.scene = scene;
    this.onZoneMounted = onZoneMounted;

    for (const reg of registrations) {
      const meta = ZONE_META_BY_ID[reg.id];
      const b = meta.bounds;
      const box = new THREE.Box3(
        new THREE.Vector3(b.minX, b.minY, b.minZ),
        new THREE.Vector3(b.maxX, b.maxY, b.maxZ)
      );
      const center = new THREE.Vector3(...meta.center);
      const placeholder = createZoneWireframePlaceholder(b, meta.accentHex, meta.id);
      this.scene.add(placeholder.group);

      this.zones.set(reg.id, {
        id: reg.id,
        state: 'unloaded',
        root: null,
        placeholder,
        box,
        center,
        fadeProgress: 0,
        mount: reg.mount,
        disposeFn: reg.dispose,
        lastVisibleTs: performance.now(),
      });
    }
  }

  /** Set which zone the camera is focused on so it never gets evicted during memory trimming. */
  setFocusZone(id: StreamableZoneId | null): void {
    this.activeFocusZone = id;
    if (id) {
      this.requestLoad(id, true);
    }
  }

  /** Mount a zone synchronously/immediately when needed for initial frame (zero flash). */
  mountImmediate(id: StreamableZoneId): void {
    const rec = this.zones.get(id);
    if (!rec || rec.state !== 'unloaded' || this.disposed) return;

    rec.state = 'loading';
    try {
      const result = rec.mount();
      if (result instanceof Promise) {
        result
          .then((obj) => {
            if (this.disposed) return;
            this.finishMount(rec, obj);
          })
          .catch(() => {
            if (!this.disposed) rec.state = 'unloaded';
          });
      } else {
        this.finishMount(rec, result);
      }
    } catch {
      rec.state = 'unloaded';
    }
  }

  /** Queue a zone for streaming (high priority puts it at the front of the queue). */
  requestLoad(id: StreamableZoneId, highPriority = false): void {
    const rec = this.zones.get(id);
    if (!rec || rec.state !== 'unloaded' || this.disposed) return;

    const existingIdx = this.pendingQueue.indexOf(id);
    if (existingIdx !== -1) {
      if (highPriority && existingIdx > 0) {
        this.pendingQueue.splice(existingIdx, 1);
        this.pendingQueue.unshift(id);
      }
      return;
    }

    if (highPriority) this.pendingQueue.unshift(id);
    else this.pendingQueue.push(id);
    this.pumpQueue();
  }

  /** Schedule adjacent zones to stream gently on idle time after initial frame renders. */
  scheduleBackgroundAdjacent(centerZone: StreamableZoneId | null): void {
    const order: StreamableZoneId[] = centerZone
      ? [
          ...ZONE_META_BY_ID[centerZone].adjacentZones,
          ...STREAMABLE_ZONE_IDS.filter(
            (id) => id !== centerZone && !ZONE_META_BY_ID[centerZone].adjacentZones.includes(id)
          ),
        ]
      : ['openfloor', 'creative', 'brain', 'serverwing', 'urban'];

    order.forEach((id) => {
      if (this.zones.get(id)?.state === 'unloaded') {
        this.requestLoad(id, false);
      }
    });
  }

  private pumpQueue(): void {
    if (this.activeLoad || this.pendingQueue.length === 0 || this.disposed) return;
    const nextId = this.pendingQueue.shift()!;
    const rec = this.zones.get(nextId);
    if (!rec || rec.state !== 'unloaded') {
      this.pumpQueue();
      return;
    }

    this.activeLoad = true;
    rec.state = 'loading';

    const run = async () => {
      try {
        const obj = await rec.mount();
        if (!this.disposed) {
          this.finishMount(rec, obj);
        }
      } catch {
        if (!this.disposed) rec.state = 'unloaded';
      } finally {
        this.activeLoad = false;
        if (!this.disposed && this.pendingQueue.length > 0) {
          // Yield to browser paint between deferred zone mounts so UI stays smooth
          window.setTimeout(() => this.pumpQueue(), 45);
        }
      }
    };

    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
    };
    if (typeof win.requestIdleCallback === 'function' && nextId !== this.activeFocusZone) {
      win.requestIdleCallback(() => {
        void run();
      }, { timeout: 220 });
    } else {
      window.setTimeout(() => {
        void run();
      }, 16);
    }
  }

  private finishMount(rec: InternalZoneRecord, obj: THREE.Object3D | null): void {
    rec.state = 'loaded';
    rec.root = obj;
    rec.lastVisibleTs = performance.now();
    if (obj) {
      obj.visible = true;
      if (!obj.parent) {
        this.scene.add(obj);
      }
    }
    this.onZoneMounted?.(rec.id);
  }

  /**
   * Checks frustum visibility & camera proximity each throttled update (~10Hz)
   * and animates placeholder fade-out as deferred zones stream in.
   */
  update(camera: THREE.Camera, delta: number, nowMs: number): void {
    if (this.disposed) return;

    camera.updateMatrixWorld();
    _projScreenMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    _frustum.setFromProjectionMatrix(_projScreenMatrix);

    this.zones.forEach((rec) => {
      const inFrustum = _frustum.intersectsBox(rec.box);
      const dist = camera.position.distanceTo(rec.center);

      if (inFrustum || dist < 28) {
        rec.lastVisibleTs = nowMs;
        if (rec.state === 'unloaded') {
          this.requestLoad(rec.id, dist < 20);
        }
      }

      if (rec.state === 'loaded') {
        if (rec.fadeProgress < 1) {
          rec.fadeProgress = Math.min(1, rec.fadeProgress + delta * 3.8);
          rec.placeholder.setFade(1 - rec.fadeProgress);
        }
      } else {
        rec.fadeProgress = 0;
        rec.placeholder.setFade(inFrustum ? 1 : 0.35);
      }
    });
  }

  /**
   * Evicts and disposes non-focused distant zones when memory pressure rises.
   * Restores their lightweight wireframe bounding-box placeholders so layout never shifts.
   */
  evictDistantZones(camera: THREE.Camera, minDistance = 26): StreamableZoneId[] {
    const evicted: StreamableZoneId[] = [];
    this.zones.forEach((rec) => {
      if (rec.state !== 'loaded') return;
      if (rec.id === this.activeFocusZone) return;
      if (!rec.disposeFn) return;
      const dist = camera.position.distanceTo(rec.center);
      if (dist >= minDistance || rec.id === 'urban') {
        try {
          rec.disposeFn();
        } catch {
          // ignore
        }
        rec.root = null;
        rec.state = 'unloaded';
        rec.fadeProgress = 0;
        rec.placeholder.setFade(1);
        evicted.push(rec.id);
      }
    });
    return evicted;
  }

  getSnapshot(): ZoneStreamingSnapshot {
    const loaded: StreamableZoneId[] = [];
    const loading: StreamableZoneId[] = [];
    const unloaded: StreamableZoneId[] = [];
    this.zones.forEach((rec) => {
      if (rec.state === 'loaded') loaded.push(rec.id);
      else if (rec.state === 'loading') loading.push(rec.id);
      else unloaded.push(rec.id);
    });
    return {
      loaded,
      loading,
      unloaded,
      total: this.zones.size,
    };
  }

  isZoneLoaded(id: StreamableZoneId): boolean {
    return this.zones.get(id)?.state === 'loaded';
  }

  dispose(): void {
    this.disposed = true;
    this.pendingQueue.length = 0;
    this.zones.forEach((rec) => {
      rec.placeholder.dispose();
    });
    this.zones.clear();
  }
}
