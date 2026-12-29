import * as THREE from 'three';
import { ZoneBounds } from './zoneConfig';

export type LodTier = 0 | 1 | 2;

export const LOD_THRESHOLDS = {
  /** Near (0–12m) -> Mid (12–30m) */
  highToMid: 12,
  /** Mid (12–30m) -> Far (>30m) */
  midToLow: 30,
} as const;

export interface InstancedWorkstationEntry {
  x: number;
  y: number;
  z: number;
  rotY: number;
  propColorHex: string;
  propEmissiveHex: string;
}

export interface InstancedWorkstationHandles {
  group: THREE.Group;
  slabMesh: THREE.InstancedMesh;
  legMesh: THREE.InstancedMesh;
  monitorMesh: THREE.InstancedMesh;
  seatMesh: THREE.InstancedMesh;
  backMesh: THREE.InstancedMesh;
  keyboardMesh: THREE.InstancedMesh;
  propMesh: THREE.InstancedMesh;
  /** Toggle visibility/shadows per LOD tier cleanly without rebuilding buffers */
  setLodTier: (tier: LodTier) => void;
  dispose: () => void;
}

const _dummy = new THREE.Object3D();
const _mat4 = new THREE.Matrix4();
const _localMat = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _pos = new THREE.Vector3();
const _scale = new THREE.Vector3(1, 1, 1);
const _euler = new THREE.Euler();
const _color = new THREE.Color();

/**
 * Batches repeated workstation furniture inside a zone into InstancedMeshes.
 * Reduces per-desk draw calls from ~9 meshes/desk down to 7 total meshes per zone
 * while keeping identical world geometry, transforms, shadows, and PBR materials.
 */
export function createInstancedWorkstations(
  entries: InstancedWorkstationEntry[],
  materials: {
    timberMat: THREE.Material;
    darkMetalMat: THREE.Material;
    monitorScreenMat: THREE.Material;
    chairMat: THREE.Material;
    keyboardMat: THREE.Material;
    propMat: THREE.Material;
  },
  geos: {
    deskSlabGeo: THREE.BufferGeometry;
    deskLegGeo: THREE.BufferGeometry;
    monitorGeo: THREE.BufferGeometry;
    chairSeatGeo: THREE.BufferGeometry;
    chairBackGeo: THREE.BufferGeometry;
    keyboardGeo: THREE.BufferGeometry;
    propBoxGeo: THREE.BufferGeometry;
  }
): InstancedWorkstationHandles {
  const count = entries.length;
  const group = new THREE.Group();
  group.name = 'instanced-workstations';

  const slabMesh = new THREE.InstancedMesh(geos.deskSlabGeo, materials.timberMat, count);
  const legMesh = new THREE.InstancedMesh(geos.deskLegGeo, materials.darkMetalMat, count * 2);
  const monitorMesh = new THREE.InstancedMesh(geos.monitorGeo, materials.monitorScreenMat, count * 2);
  const seatMesh = new THREE.InstancedMesh(geos.chairSeatGeo, materials.chairMat, count);
  const backMesh = new THREE.InstancedMesh(geos.chairBackGeo, materials.chairMat, count);
  const keyboardMesh = new THREE.InstancedMesh(geos.keyboardGeo, materials.keyboardMat, count);
  const propMesh = new THREE.InstancedMesh(geos.propBoxGeo, materials.propMat, count);

  slabMesh.castShadow = true;
  slabMesh.receiveShadow = true;
  legMesh.castShadow = true;

  let legIdx = 0;
  let monIdx = 0;

  entries.forEach((e, i) => {
    _euler.set(0, e.rotY, 0);
    _quat.setFromEuler(_euler);
    _pos.set(e.x, e.y, e.z);
    _scale.set(1, 1, 1);
    _mat4.compose(_pos, _quat, _scale);

    const setLocal = (
      mesh: THREE.InstancedMesh,
      idx: number,
      lx: number,
      ly: number,
      lz: number,
      lRotY = 0
    ) => {
      _dummy.position.set(lx, ly, lz);
      _dummy.rotation.set(0, lRotY, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      _localMat.multiplyMatrices(_mat4, _dummy.matrix);
      mesh.setMatrixAt(idx, _localMat);
    };

    setLocal(slabMesh, i, 0, 0.76, 0.25);
    setLocal(legMesh, legIdx++, -0.95, 0.36, 0.25);
    setLocal(legMesh, legIdx++, 0.95, 0.36, 0.25);
    setLocal(monitorMesh, monIdx++, -0.44, 1.06, 0.42, 0.18);
    setLocal(monitorMesh, monIdx++, 0.44, 1.06, 0.42, -0.18);
    setLocal(seatMesh, i, 0, 0.46, -0.42);
    setLocal(backMesh, i, 0, 0.76, -0.66);
    setLocal(keyboardMesh, i, 0, 0.825, 0.05);
    setLocal(propMesh, i, 0.68, 0.835, 0.14, -0.28);

    _color.set(e.propColorHex);
    propMesh.setColorAt(i, _color);
  });

  [slabMesh, legMesh, monitorMesh, seatMesh, backMesh, keyboardMesh, propMesh].forEach((m) => {
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
    m.frustumCulled = true;
    group.add(m);
  });
  if (propMesh.instanceColor) propMesh.instanceColor.needsUpdate = true;

  // Full detail preserved across all distances (zero LOD downgrade / no geometry simplification)
  const setLodTier = (_tier: LodTier) => {
    keyboardMesh.visible = true;
    propMesh.visible = true;
    monitorMesh.visible = true;
    legMesh.visible = true;
    seatMesh.visible = true;
    backMesh.visible = true;
    slabMesh.castShadow = true;
    legMesh.castShadow = true;
  };

  return {
    group,
    slabMesh,
    legMesh,
    monitorMesh,
    seatMesh,
    backMesh,
    keyboardMesh,
    propMesh,
    setLodTier,
    dispose: () => {
      group.parent?.remove(group);
      // Geometries and materials are owned & disposed by the parent campus tracker
    },
  };
}

/**
 * Lightweight wireframe bounding-box placeholder shown while a deferred zone streams in
 * or after a distant zone is evicted under memory pressure (zero layout shift).
 */
export function createZoneWireframePlaceholder(
  bounds: ZoneBounds,
  accentHex: string,
  label: string
): {
  group: THREE.Group;
  setFade: (opacity: number) => void;
  dispose: () => void;
} {
  const group = new THREE.Group();
  group.name = `zone-placeholder-${label}`;

  const w = Math.max(1, bounds.maxX - bounds.minX);
  const h = Math.max(0.8, bounds.maxY - bounds.minY);
  const d = Math.max(1, bounds.maxZ - bounds.minZ);
  const cx = (bounds.minX + bounds.maxX) * 0.5;
  const cy = (bounds.minY + bounds.maxY) * 0.5;
  const cz = (bounds.minZ + bounds.maxZ) * 0.5;

  const boxGeo = new THREE.BoxGeometry(w, h, d);
  const edgesGeo = new THREE.EdgesGeometry(boxGeo);
  boxGeo.dispose();

  const lineMat = new THREE.LineBasicMaterial({
    color: accentHex,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const wireframe = new THREE.LineSegments(edgesGeo, lineMat);
  wireframe.position.set(cx, cy, cz);
  group.add(wireframe);

  // Subtle translucent floor footprint pad for instant spatial anchoring
  const padGeo = new THREE.PlaneGeometry(w, d);
  const padMat = new THREE.MeshBasicMaterial({
    color: accentHex,
    transparent: true,
    opacity: 0.08,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const pad = new THREE.Mesh(padGeo, padMat);
  pad.rotation.x = -Math.PI / 2;
  pad.position.set(cx, Math.max(0.02, bounds.minY + 0.02), cz);
  group.add(pad);

  const setFade = (factor: number) => {
    const clamped = Math.max(0, Math.min(1, factor));
    lineMat.opacity = 0.42 * clamped;
    padMat.opacity = 0.08 * clamped;
    group.visible = clamped > 0.01;
  };

  return {
    group,
    setFade,
    dispose: () => {
      group.parent?.remove(group);
      edgesGeo.dispose();
      lineMat.dispose();
      padGeo.dispose();
      padMat.dispose();
    },
  };
}

/**
 * Computes distance-based LOD tier using pre-allocated math to avoid GC churn in tick().
 */
export function computeLodTier(
  camX: number,
  camY: number,
  camZ: number,
  objX: number,
  objY: number,
  objZ: number
): LodTier {
  const dx = camX - objX;
  const dy = camY - objY;
  const dz = camZ - objZ;
  const distSq = dx * dx + dy * dy + dz * dz;
  if (distSq <= LOD_THRESHOLDS.highToMid * LOD_THRESHOLDS.highToMid) return 0;
  if (distSq <= LOD_THRESHOLDS.midToLow * LOD_THRESHOLDS.midToLow) return 1;
  return 2;
}

/**
 * Safely disposes unique geometries, materials, and canvas/data textures inside a group.
 * Tracks seen objects to avoid double-disposing shared pools when zones are unloaded.
 */
export function disposeZoneObjectTree(
  root: THREE.Object3D,
  sharedExclude?: Set<{ dispose: () => void }>
): { geometries: number; materials: number; textures: number } {
  const geos = new Set<THREE.BufferGeometry>();
  const mats = new Set<THREE.Material>();
  const texs = new Set<THREE.Texture>();

  const collectMat = (m: THREE.Material) => {
    if (sharedExclude?.has(m)) return;
    mats.add(m);
    const rec = m as unknown as Record<string, unknown>;
    for (const key of [
      'map',
      'roughnessMap',
      'normalMap',
      'metalnessMap',
      'emissiveMap',
      'aoMap',
      'alphaMap',
    ]) {
      const val = rec[key];
      if (val && val instanceof THREE.Texture && !sharedExclude?.has(val)) {
        texs.add(val);
      }
    }
  };

  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments || obj instanceof THREE.Points) {
      if (obj.geometry && !sharedExclude?.has(obj.geometry)) {
        geos.add(obj.geometry);
      }
      if (Array.isArray(obj.material)) {
        obj.material.forEach(collectMat);
      } else if (obj.material) {
        collectMat(obj.material);
      }
    } else if (obj instanceof THREE.Sprite && obj.material) {
      collectMat(obj.material);
    }
  });

  geos.forEach((g) => {
    try {
      g.dispose();
    } catch {
      // ignore already-disposed
    }
  });
  mats.forEach((m) => {
    try {
      m.dispose();
    } catch {
      // ignore already-disposed
    }
  });
  texs.forEach((t) => {
    try {
      t.dispose();
    } catch {
      // ignore already-disposed
    }
  });

  return { geometries: geos.size, materials: mats.size, textures: texs.size };
}
