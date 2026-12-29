import * as THREE from 'three';
import { Employee } from '../../../types/sike';
import {
  createCrosswalkTexture,
  createRoleLabelTexture,
} from './terrainAndTextures';
import { createNeonFlowMaterial, SceneShaderUniforms } from './materialsAndShaders';
import { AvatarRig } from './avatarLocomotion';

type Tracker = <T extends { dispose: () => void }>(item: T) => T;

export interface WalkablePathSegment {
  id: string;
  label: string;
  from: [number, number];
  to: [number, number];
  width: number;
  tone: 'cyan' | 'amber' | 'violet';
}

/**
 * Flush, low-glare walkable circulation corridors across the polished terrazzo studio floor.
 * Central axis connects directly to the centered double glass front entrance doors (x = 0, z = +11.45).
 */
export const INDOOR_WALKABLE_PATHS: WalkablePathSegment[] = [
  // Primary entrance promenade from double glass doors straight into studio center
  { id: 'entry-spine', label: 'Main Entrance Promenade', from: [0, 11.2], to: [0, -3.4], width: 2.1, tone: 'cyan' },
  // Cross-studio main circulation corridor linking Brain Corner <-> Entrance <-> Server/Ops Wing
  { id: 'mid-boulevard', label: 'Central Studio Corridor', from: [-15.2, -3.2], to: [15.2, -3.2], width: 1.5, tone: 'cyan' },
  // Secondary southern corridor separating open-floor pod rows & linking reception to right wing
  { id: 'south-boulevard', label: 'South Reception Corridor', from: [-15.2, 1.5], to: [15.2, 1.5], width: 1.3, tone: 'amber' },
  // Lower entrance apron corridor connecting lobby & Security desk
  { id: 'front-apron', label: 'Glass Facade Perimeter Walkway', from: [-15.2, 9.75], to: [15.2, 9.75], width: 1.2, tone: 'cyan' },
  // Corner Brain hub entry aisle
  { id: 'brain-entry', label: 'Central Brain Corner Access', from: [-11.2, -3.2], to: [-11.2, -5.0], width: 1.35, tone: 'violet' },
  // Open-floor left pod aisle
  { id: 'left-aisle', label: 'Open Floor West Aisle', from: [-7.65, -3.2], to: [-7.65, 9.75], width: 1.1, tone: 'cyan' },
  // Dedicated Server & Operations right wing interior hallway (straight north to 5 racks)
  { id: 'wing-spine', label: 'Server & Ops Wing Hallway', from: [11.6, 9.75], to: [11.6, -7.2], width: 1.4, tone: 'amber' },
  // Server rack inspection apron right in front of the 5 approved racks
  { id: 'rack-apron', label: 'Social Server Rack Apron', from: [7.8, -6.9], to: [15.4, -6.9], width: 1.15, tone: 'cyan' },
  // Rear executive studio aisle connecting Creative & Intel desks
  { id: 'rear-aisle', label: 'Creative & Intel Aisle', from: [-5.2, -7.3], to: [5.6, -7.3], width: 1.1, tone: 'violet' },
];

/**
 * Staggered floating role-label elevation per employee code so dense groups stay
 * crisp, legible, and overlap-free from all 3 bird's-eye camera views.
 */
const LABEL_HEIGHT_BY_CODE: Record<string, number> = {
  E01: 2.55,
  E18: 2.55,
  E02: 2.45,
  E03: 3.18,
  E04: 2.45,
  E05: 2.45,
  E06: 3.18,
  E07: 2.45,
  E08: 2.48,
  E09: 2.48,
  E10: 2.48,
  E11: 2.45,
  E12: 3.18,
  E13: 2.45,
  E14: 2.45,
  E15: 3.18,
  E16: 2.45,
  E17: 2.48,
  E19: 2.48,
  E20: 2.48,
};

export interface IndoorWalkwayHandles {
  group: THREE.Group;
  applyLedMood: (preset: 'golden' | 'dusk' | 'noon') => void;
  updatePerimeter: (halfW: number, frontZ: number, backZ: number) => void;
}

/**
 * Renders ultra-thin, low-glare flush-floor recessed LED perimeter & pathway light strips
 * over the light terrazzo floor (NO oversized dark glowing floor blocks!) plus crisp
 * minimal pedestrian crosswalk markings at hallway junctions.
 */
export function buildIndoorWalkwaysAndCrosswalks(
  scene: THREE.Scene,
  uniforms: SceneShaderUniforms,
  maxAnisotropy: number,
  track: Tracker,
  dims?: {
    ledPerimeterHalfW: number;
    ledPerimeterFrontZ: number;
    ledPerimeterBackZ: number;
  }
): IndoorWalkwayHandles {
  const pathGroup = new THREE.Group();
  const baseY = 0.008;

  // Ultra-subtle, low-glare architectural recessed LED strip shaders
  const ledCyan = track(createNeonFlowMaterial(uniforms, '#0ea5e9', 1.2, 5.0, 0.36));
  const ledViolet = track(createNeonFlowMaterial(uniforms, '#8b5cf6', 1.0, 4.5, 0.34));
  const ledAmber = track(createNeonFlowMaterial(uniforms, '#d97706', 0.9, 4.0, 0.34));

  const getTone = (t: WalkablePathSegment['tone']) =>
    t === 'violet' ? ledViolet : t === 'amber' ? ledAmber : ledCyan;

  // Subtle brushed concrete/terrazzo pathway tint slightly darker than main floor for gentle legibility
  const runnerMat = track(
    new THREE.MeshStandardMaterial({
      color: '#d4d2cc',
      roughness: 0.62,
      metalness: 0.04,
      transparent: true,
      opacity: 0.62,
    })
  );

  for (const seg of INDOOR_WALKABLE_PATHS) {
    const [x1, z1] = seg.from;
    const [x2, z2] = seg.to;
    const dx = x2 - x1;
    const dz = z2 - z1;
    const length = Math.hypot(dx, dz);
    if (length < 0.05) continue;

    const g = new THREE.Group();
    g.position.set((x1 + x2) / 2, baseY, (z1 + z2) / 2);
    g.rotation.y = -Math.atan2(dz, dx);

    // Subtle flush terrazzo lane inlay
    const lane = new THREE.Mesh(track(new THREE.PlaneGeometry(length, seg.width)), runnerMat);
    lane.rotation.x = -Math.PI / 2;
    lane.receiveShadow = true;
    g.add(lane);

    // Thin, refined flush-floor recessed LED edge strips (0.048m wide — architectural restraint)
    const stripGeo = track(new THREE.PlaneGeometry(length, 0.048));
    const mat = getTone(seg.tone);
    [-seg.width / 2 + 0.024, seg.width / 2 - 0.024].forEach((oz) => {
      const strip = new THREE.Mesh(stripGeo, mat);
      strip.rotation.x = -Math.PI / 2;
      strip.position.set(0, 0.004, oz);
      strip.renderOrder = 2;
      g.add(strip);
    });

    pathGroup.add(g);
  }

  // Thin perimeter recessed LED frame right inside the studio glass facade & walls
  const perimHalfW = dims?.ledPerimeterHalfW ?? 16.05;
  const perimFrontZ = dims?.ledPerimeterFrontZ ?? 11.12;
  const perimBackZ = dims?.ledPerimeterBackZ ?? -11.55;
  const perimW = perimHalfW * 2 + 0.1;
  const perimD = Math.abs(perimFrontZ - perimBackZ);
  const perimCenterZ = (perimFrontZ + perimBackZ) / 2;

  const perimStrip = (w: number, d: number, x: number, z: number, mat: THREE.Material) => {
    const s = new THREE.Mesh(track(new THREE.PlaneGeometry(w, d)), mat);
    s.rotation.x = -Math.PI / 2;
    s.position.set(x, baseY + 0.004, z);
    s.renderOrder = 2;
    pathGroup.add(s);
    return s;
  };
  const perimFront = perimStrip(perimW, 0.05, 0, perimFrontZ, ledCyan);
  const perimBack = perimStrip(perimW, 0.05, 0, perimBackZ, ledViolet);
  const perimWest = perimStrip(0.05, perimD, -perimHalfW, perimCenterZ, ledViolet);
  const perimEast = perimStrip(0.05, perimD, perimHalfW, perimCenterZ, ledAmber);

  // Subtle pedestrian zebra crosswalk markings at key hallway intersections
  const addCrosswalk = (x: number, z: number, w: number, d: number, rotZ = 0, accent = '#0ea5e9') => {
    const tex = track(createCrosswalkTexture(accent, maxAnisotropy));
    const mat = track(
      new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.58,
        metalness: 0.06,
        transparent: true,
        opacity: 0.72,
      })
    );
    const m = new THREE.Mesh(track(new THREE.PlaneGeometry(w, d)), mat);
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = rotZ;
    m.position.set(x, baseY + 0.007, z);
    m.renderOrder = 3;
    pathGroup.add(m);
  };

  addCrosswalk(0, 9.75, 2.0, 1.15, 0, '#0ea5e9'); // Inside double glass entrance doors
  addCrosswalk(0, 1.5, 2.0, 1.25, 0, '#0ea5e9'); // Central promenade / south corridor
  addCrosswalk(0, -3.2, 2.0, 1.45, 0, '#8b5cf6'); // Central promenade / main cross-corridor
  addCrosswalk(-11.2, -3.2, 1.35, 1.45, 0, '#8b5cf6'); // Central Brain corner entry
  addCrosswalk(7.35, 1.5, 1.2, 1.25, Math.PI / 2, '#d97706'); // Right wing lower entry
  addCrosswalk(7.35, -3.2, 1.2, 1.45, Math.PI / 2, '#d97706'); // Right wing upper entry
  addCrosswalk(11.6, -6.9, 1.35, 1.12, 0, '#0ea5e9'); // Server rack inspection apron

  // Thin recessed ring framing the relocated corner Central Brain dais
  const brainRing = new THREE.Mesh(track(new THREE.RingGeometry(2.58, 2.66, 48)), ledViolet);
  brainRing.rotation.x = -Math.PI / 2;
  brainRing.position.set(-11.2, baseY + 0.006, -7.8);
  brainRing.renderOrder = 2;
  pathGroup.add(brainRing);

  const applyLedMood = (preset: 'golden' | 'dusk' | 'noon') => {
    if (preset === 'dusk') {
      ledCyan.uniforms.uBase.value = 0.62;
      ledViolet.uniforms.uBase.value = 0.58;
      ledAmber.uniforms.uBase.value = 0.56;
    } else if (preset === 'noon') {
      ledCyan.uniforms.uBase.value = 0.24;
      ledViolet.uniforms.uBase.value = 0.22;
      ledAmber.uniforms.uBase.value = 0.22;
    } else {
      ledCyan.uniforms.uBase.value = 0.36;
      ledViolet.uniforms.uBase.value = 0.34;
      ledAmber.uniforms.uBase.value = 0.34;
    }
  };

  const updatePerimeter = (halfW: number, frontZ: number, backZ: number) => {
    const w = halfW * 2 + 0.1;
    const d = Math.abs(frontZ - backZ);
    const cz = (frontZ + backZ) / 2;
    perimFront.position.z = frontZ;
    perimFront.scale.x = w / perimW;
    perimBack.position.z = backZ;
    perimBack.scale.x = w / perimW;
    perimWest.position.set(-halfW, baseY + 0.004, cz);
    perimWest.scale.y = d / perimD;
    perimEast.position.set(halfW, baseY + 0.004, cz);
    perimEast.scale.y = d / perimD;
  };

  scene.add(pathGroup);
  return { group: pathGroup, applyLedMood, updatePerimeter };
}

/**
 * Shared geometry pool for distinct articulated procedural employee figures.
 */
export interface CharacterSharedGeos {
  torso: THREE.BufferGeometry;
  shoulderTrim: THREE.BufferGeometry;
  neck: THREE.BufferGeometry;
  head: THREE.BufferGeometry;
  eye: THREE.BufferGeometry;
  armUpper: THREE.BufferGeometry;
  armFore: THREE.BufferGeometry;
  thigh: THREE.BufferGeometry;
  calf: THREE.BufferGeometry;
  shoe: THREE.BufferGeometry;
  hairCrown: THREE.BufferGeometry;
  hairTuft: THREE.BufferGeometry;
  hairBobSide: THREE.BufferGeometry;
  hairLongBack: THREE.BufferGeometry;
  hairCurl: THREE.BufferGeometry;
  glassesBar: THREE.BufferGeometry;
  headphoneBand: THREE.BufferGeometry;
  headphoneCup: THREE.BufferGeometry;
  pinGeo: THREE.BufferGeometry;
  keyboardGeo: THREE.BufferGeometry;
  propBoxGeo: THREE.BufferGeometry;
  badgeChipGeo: THREE.BufferGeometry;
  ringGeo: THREE.BufferGeometry;
  avatarProxyGeo: THREE.BufferGeometry;
  lodSilhouetteGeo: THREE.BufferGeometry;
}

export function createCharacterSharedGeos(track: Tracker): CharacterSharedGeos {
  return {
    torso: track(new THREE.BoxGeometry(0.46, 0.56, 0.28)),
    shoulderTrim: track(new THREE.BoxGeometry(0.49, 0.08, 0.3)),
    neck: track(new THREE.CylinderGeometry(0.075, 0.085, 0.12, 8)),
    head: track(new THREE.SphereGeometry(0.24, 16, 14)),
    eye: track(new THREE.SphereGeometry(0.032, 8, 8)),
    armUpper: track(new THREE.CapsuleGeometry(0.068, 0.22, 4, 8)),
    armFore: track(new THREE.CapsuleGeometry(0.058, 0.22, 4, 8)),
    // Vertical thigh aligned to hipPivot -> kneePivot downward axis (-Y) for seated/walking blend
    thigh: track(new THREE.BoxGeometry(0.14, 0.38, 0.14)),
    calf: track(new THREE.BoxGeometry(0.13, 0.36, 0.13)),
    shoe: track(new THREE.BoxGeometry(0.14, 0.09, 0.22)),
    hairCrown: track(new THREE.SphereGeometry(0.258, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56)),
    hairTuft: track(new THREE.ConeGeometry(0.07, 0.22, 5)),
    hairBobSide: track(new THREE.BoxGeometry(0.1, 0.28, 0.26)),
    hairLongBack: track(new THREE.BoxGeometry(0.44, 0.48, 0.14)),
    hairCurl: track(new THREE.SphereGeometry(0.105, 8, 8)),
    glassesBar: track(new THREE.BoxGeometry(0.32, 0.075, 0.06)),
    headphoneBand: track(new THREE.TorusGeometry(0.26, 0.028, 8, 20, Math.PI)),
    headphoneCup: track(new THREE.CylinderGeometry(0.085, 0.085, 0.06, 10)),
    pinGeo: track(new THREE.CylinderGeometry(0.015, 0.015, 1, 6)),
    keyboardGeo: track(new THREE.BoxGeometry(0.64, 0.03, 0.22)),
    propBoxGeo: track(new THREE.BoxGeometry(0.28, 0.04, 0.22)),
    badgeChipGeo: track(new THREE.BoxGeometry(0.09, 0.11, 0.03)),
    ringGeo: track(new THREE.RingGeometry(0.58, 0.74, 28)),
    avatarProxyGeo: track(new THREE.BoxGeometry(0.95, 2.55, 0.95)),
    lodSilhouetteGeo: track(new THREE.CapsuleGeometry(0.28, 0.95, 3, 6)),
  };
}

function getStatusAccentHex(status: string): string {
  const s = status.toLowerCase();
  if (s.includes('working')) return '#34d399';
  if (s.includes('review')) return '#60a5fa';
  if (s.includes('available')) return '#22d3ee';
  if (s.includes('wait')) return '#fbbf24';
  if (s.includes('pause')) return '#f472b6';
  return '#94a3b8';
}

/**
 * Builds a distinct articulated employee character with hip/knee/shoulder/elbow/torso/head
 * pivots suitable for seated-to-walking locomotion. Anchors keyboard and prop on the desk (ws),
 * and returns a movable AvatarRig whose avatarRoot carries the figure, selection ring, tethered
 * floating role nameplate, and raycast hitbox.
 */
export function buildDistinctEmployeeAvatar(
  emp: Employee,
  ws: THREE.Group,
  geos: CharacterSharedGeos,
  proxyMat: THREE.Material,
  hoverLabel: string,
  maxAnisotropy: number,
  track: Tracker,
  options?: { skipDeskProps?: boolean }
): { rig: AvatarRig; proxy: THREE.Mesh } {
  const shirtMat = track(
    new THREE.MeshStandardMaterial({ color: emp.avatar.shirt, roughness: 0.72, metalness: 0.06 })
  );
  const accentHex = emp.avatar.accent || '#38bdf8';
  const accentMat = track(
    new THREE.MeshStandardMaterial({
      color: accentHex,
      roughness: 0.35,
      metalness: 0.28,
      emissive: accentHex,
      emissiveIntensity: 0.2,
    })
  );
  const skinMat = track(new THREE.MeshStandardMaterial({ color: emp.avatar.skin, roughness: 0.58 }));
  const hairMat = track(new THREE.MeshStandardMaterial({ color: emp.avatar.hair, roughness: 0.84 }));
  const pantsMat = track(new THREE.MeshStandardMaterial({ color: '#1f2937', roughness: 0.82 }));
  const darkMat = track(new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.5 }));
  const statusMat = track(new THREE.MeshBasicMaterial({ color: getStatusAccentHex(emp.status) }));

  // Desk-anchored keyboard and department prop stay on ws (skipped when batched via InstancedMesh)
  if (!options?.skipDeskProps) {
    const kb = new THREE.Mesh(geos.keyboardGeo, darkMat);
    kb.position.set(0, 0.825, 0.05);
    ws.add(kb);

    const propMat = track(
      new THREE.MeshStandardMaterial({
        color: emp.department === 'Engineering' ? '#1e293b' : accentHex,
        emissive: emp.department === 'Engineering' ? '#38bdf8' : accentHex,
        emissiveIntensity: 0.26,
        roughness: 0.32,
        metalness: 0.25,
      })
    );
    const deskProp = new THREE.Mesh(geos.propBoxGeo, propMat);
    deskProp.position.set(0.68, 0.835, 0.14);
    deskProp.rotation.y = -0.28;
    ws.add(deskProp);
  }
  const lodCloseParts: THREE.Object3D[] = [];

  // Movable avatar root (positioned at floor level y = 0 in world coordinates)
  const avatarRoot = new THREE.Group();

  // Hip-centered character container (standing y = 0.885 plants shoes flush at y = 0.00; seated y = 0.52)
  const fig = new THREE.Group();
  fig.position.set(0, 0.52, 0);
  fig.scale.setScalar(1.1);
  avatarRoot.add(fig);

  // Pivoted legs: hipPivot -> thigh + kneePivot -> calf + shoe
  const buildLeg = (lx: number) => {
    const hipPivot = new THREE.Group();
    hipPivot.position.set(lx, 0, 0);
    const thigh = new THREE.Mesh(geos.thigh, pantsMat);
    thigh.position.set(0, -0.19, 0);
    thigh.castShadow = true;
    hipPivot.add(thigh);

    const kneePivot = new THREE.Group();
    kneePivot.position.set(0, -0.38, 0);
    const calf = new THREE.Mesh(geos.calf, pantsMat);
    calf.position.set(0, -0.18, 0);
    calf.castShadow = true;
    kneePivot.add(calf);

    const shoe = new THREE.Mesh(geos.shoe, darkMat);
    shoe.position.set(0, -0.38, 0.05);
    shoe.castShadow = true;
    kneePivot.add(shoe);

    hipPivot.add(kneePivot);
    fig.add(hipPivot);
    return { hipPivot, kneePivot };
  };

  const legL = buildLeg(-0.12);
  const legR = buildLeg(0.12);
  // Default seated posture on initial frame before first tick
  legL.hipPivot.rotation.x = -Math.PI * 0.46;
  legR.hipPivot.rotation.x = -Math.PI * 0.46;
  legL.kneePivot.rotation.x = Math.PI * 0.46;
  legR.kneePivot.rotation.x = Math.PI * 0.46;

  // Pivoted torso carrying chest trim, badge, shoulders/arms, neck, and headPivot
  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, 0, 0);
  fig.add(torsoPivot);

  const torso = new THREE.Mesh(geos.torso, shirtMat);
  torso.position.set(0, 0.32, 0);
  torso.castShadow = true;
  torsoPivot.add(torso);

  const shoulderTrim = new THREE.Mesh(geos.shoulderTrim, accentMat);
  shoulderTrim.position.set(0, 0.56, 0);
  torsoPivot.add(shoulderTrim);

  const idBadge = new THREE.Mesh(geos.badgeChipGeo, statusMat);
  idBadge.position.set(0.13, 0.4, 0.145);
  torsoPivot.add(idBadge);
  lodCloseParts.push(idBadge);

  const buildArm = (ax: number) => {
    const shoulderPivot = new THREE.Group();
    shoulderPivot.position.set(ax, 0.52, 0);
    const upper = new THREE.Mesh(geos.armUpper, shirtMat);
    upper.position.set(0, -0.14, 0);
    upper.castShadow = true;
    shoulderPivot.add(upper);

    const elbowPivot = new THREE.Group();
    elbowPivot.position.set(0, -0.28, 0);
    const fore = new THREE.Mesh(geos.armFore, skinMat);
    fore.position.set(0, -0.13, 0);
    fore.castShadow = true;
    elbowPivot.add(fore);

    shoulderPivot.add(elbowPivot);
    torsoPivot.add(shoulderPivot);
    return { shoulderPivot, elbowPivot };
  };

  const armL = buildArm(-0.29);
  const armR = buildArm(0.29);
  armL.shoulderPivot.rotation.set(-0.64, 0, -0.06);
  armR.shoulderPivot.rotation.set(-0.64, 0, 0.06);
  armL.elbowPivot.rotation.set(-0.82, 0, 0);
  armR.elbowPivot.rotation.set(-0.82, 0, 0);

  const neck = new THREE.Mesh(geos.neck, skinMat);
  neck.position.set(0, 0.65, 0.01);
  torsoPivot.add(neck);

  // Head pivot centered at neck top (0, 0.65, 0.01) so nods/turns look natural
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.65, 0.01);
  torsoPivot.add(headPivot);

  const head = new THREE.Mesh(geos.head, skinMat);
  head.position.set(0, 0.24, 0.01);
  head.castShadow = true;
  headPivot.add(head);

  [-0.085, 0.085].forEach((ex) => {
    const eye = new THREE.Mesh(geos.eye, darkMat);
    eye.position.set(ex, 0.25, 0.225);
    headPivot.add(eye);
    lodCloseParts.push(eye);
  });

  const style = emp.avatar.hairStyle;
  const crown = new THREE.Mesh(geos.hairCrown, hairMat);
  crown.position.set(0, 0.28, -0.01);
  headPivot.add(crown);

  if (style === 'spiky') {
    [
      [-0.12, 0.5, 0.03, -0.35],
      [0, 0.54, 0.04, 0],
      [0.12, 0.5, 0.03, 0.35],
      [-0.07, 0.49, -0.1, -0.25],
      [0.07, 0.49, -0.1, 0.25],
    ].forEach(([tx, ty, tz, rz]) => {
      const tuft = new THREE.Mesh(geos.hairTuft, hairMat);
      tuft.position.set(tx, ty, tz);
      tuft.rotation.z = rz;
      tuft.rotation.x = -0.2;
      headPivot.add(tuft);
    });
  } else if (style === 'bob') {
    [-0.22, 0.22].forEach((sx) => {
      const side = new THREE.Mesh(geos.hairBobSide, hairMat);
      side.position.set(sx, 0.19, -0.03);
      headPivot.add(side);
    });
    const backBob = new THREE.Mesh(track(new THREE.BoxGeometry(0.46, 0.3, 0.14)), hairMat);
    backBob.position.set(0, 0.18, -0.19);
    headPivot.add(backBob);
  } else if (style === 'long') {
    const backLong = new THREE.Mesh(geos.hairLongBack, hairMat);
    backLong.position.set(0, 0.07, -0.19);
    headPivot.add(backLong);
    [-0.23, 0.23].forEach((sx) => {
      const lock = new THREE.Mesh(geos.hairBobSide, hairMat);
      lock.position.set(sx, 0.11, -0.05);
      lock.scale.set(0.85, 1.35, 0.9);
      headPivot.add(lock);
    });
  } else if (style === 'curly') {
    for (let i = 0; i < 7; i++) {
      const ang = (i / 6) * Math.PI * 1.15 - Math.PI * 0.08;
      const curl = new THREE.Mesh(geos.hairCurl, hairMat);
      curl.position.set(
        Math.cos(ang) * 0.24,
        0.35 + Math.sin(ang * 2) * 0.05,
        Math.sin(ang) * 0.16 - 0.09
      );
      headPivot.add(curl);
    }
  } else if (style === 'parted') {
    const wave = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 0.09, 0.18)), hairMat);
    wave.position.set(0.08, 0.46, 0.09);
    wave.rotation.z = -0.22;
    headPivot.add(wave);
  }

  if (['E08', 'E09', 'E10'].includes(emp.employeeCode)) {
    const band = new THREE.Mesh(geos.headphoneBand, accentMat);
    band.position.set(0, 0.26, 0.01);
    headPivot.add(band);
    lodCloseParts.push(band);
    [-0.26, 0.26].forEach((cx) => {
      const cup = new THREE.Mesh(geos.headphoneCup, darkMat);
      cup.rotation.z = Math.PI / 2;
      cup.position.set(cx, 0.24, 0.01);
      headPivot.add(cup);
      lodCloseParts.push(cup);
    });
  }
  if (['E01', 'E15', 'E17', 'E19', 'E20'].includes(emp.employeeCode)) {
    const frame = new THREE.Mesh(geos.glassesBar, accentMat);
    frame.position.set(0, 0.26, 0.235);
    headPivot.add(frame);
    lodCloseParts.push(frame);
  }

  // Tethered floating role nameplate & pin mounted centered on avatarRoot so labels follow walkers
  const labelY = LABEL_HEIGHT_BY_CODE[emp.employeeCode] ?? 2.48;
  const headTopY = 1.84;
  const pinLen = Math.max(0.18, labelY - 0.44 - headTopY);
  const pinMat = track(
    new THREE.MeshBasicMaterial({ color: accentHex, transparent: true, opacity: 0.72 })
  );
  const pin = new THREE.Mesh(geos.pinGeo, pinMat);
  pin.position.set(0, headTopY + pinLen / 2, 0);
  pin.scale.set(1, pinLen, 1);
  avatarRoot.add(pin);

  const primaryTask = emp.responsibilities[0] ?? emp.department;
  const labelTex = track(
    createRoleLabelTexture(
      emp.employeeCode,
      emp.role,
      primaryTask,
      emp.status,
      accentHex,
      maxAnisotropy
    )
  );
  const labelMat = track(
    new THREE.SpriteMaterial({
      map: labelTex,
      transparent: true,
      depthWrite: false,
      depthTest: true,
    })
  );
  const labelSprite = new THREE.Sprite(labelMat);
  labelSprite.position.set(0, labelY, 0);
  labelSprite.scale.set(2.38, 0.86, 1);
  labelSprite.renderOrder = 8;
  avatarRoot.add(labelSprite);

  // Selection highlight ring travels beneath the walking avatar's shoes
  const hlMat = track(
    new THREE.MeshBasicMaterial({
      color: accentHex,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.0,
    })
  );
  const highlightRing = new THREE.Mesh(geos.ringGeo, hlMat);
  highlightRing.rotation.x = -Math.PI / 2;
  highlightRing.position.y = 0.032;
  avatarRoot.add(highlightRing);

  // Moving hitbox proxy so clicking a walking employee always selects them
  const proxy = new THREE.Mesh(geos.avatarProxyGeo, proxyMat);
  proxy.position.set(0, 1.28, 0);
  proxy.userData = { kind: 'employee', id: emp.employeeCode, label: hoverLabel };
  avatarRoot.add(proxy);

  // Level 2 distant silhouette proxy (hidden by default at close/mid range)
  const lodProxy = new THREE.Mesh(geos.lodSilhouetteGeo, shirtMat);
  lodProxy.position.set(0, 0.85, 0);
  lodProxy.visible = false;
  avatarRoot.add(lodProxy);

  return {
    rig: {
      avatarRoot,
      fig,
      torsoPivot,
      headPivot,
      hipLeft: legL.hipPivot,
      hipRight: legR.hipPivot,
      kneeLeft: legL.kneePivot,
      kneeRight: legR.kneePivot,
      shoulderLeft: armL.shoulderPivot,
      shoulderRight: armR.shoulderPivot,
      elbowLeft: armL.elbowPivot,
      elbowRight: armR.elbowPivot,
      highlightRing,
      labelPin: pin,
      labelSprite,
      lodCloseParts,
      lodProxy,
      lodTier: 0,
    },
    proxy,
  };
}
