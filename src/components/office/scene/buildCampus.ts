import * as THREE from 'three';
import { Employee, SocialServerStation } from '../../../types/sike';
import {
  createArchitecturalSignTexture,
  createBrushedMetalTextures,
  createContactShadowTexture,
  createRng,
  createServerFaceTexture,
  createSignTexture,
  createStoneTileTextures,
  createTimberDeckTextures,
} from './terrainAndTextures';
import {
  applySubsurfaceWrap,
  createBrainFresnelMaterial,
  createFoliagePbrMaterial,
  createSheerCurtainMaterial,
  createVolumetricRayMaterial,
  createWindowGlowMaterial,
  SceneShaderUniforms,
} from './materialsAndShaders';
import {
  buildDistinctEmployeeAvatar,
  buildIndoorWalkwaysAndCrosswalks,
  createCharacterSharedGeos,
} from './buildCharactersAndPaths';
import { buildUrbanOfficeCampus } from './buildUrbanCampus';
import {
  AvatarAgent,
  AvatarLocomotionSystem,
  DESK_NAVIGATION_META,
} from './avatarLocomotion';
import {
  computeStudioDimensions,
  DEFAULT_STUDIO_LAYOUT,
} from './studioLayoutConfig';

export interface CampusBuildResult {
  interactiveTargets: THREE.Object3D[];
  brainOrbGroup: THREE.Group;
  brainRings: THREE.Mesh[];
  employeeHighlights: Map<string, THREE.Mesh>;
  employeeGroups: Map<string, THREE.Group>;
  employeePositions: Map<string, [number, number, number]>;
  serverHighlights: Map<string, THREE.Mesh>;
  serverPositions: Map<string, [number, number, number]>;
  volumetricGroup: THREE.Group;
  dustPoints: THREE.Points;
  locomotion: AvatarLocomotionSystem;
  updateServerAnimations: (elapsed: number, reducedMotion: boolean) => void;
  setExpansionBays: (bays: 0 | 1 | 2) => void;
  applyUrbanMood: (preset: 'golden' | 'dusk' | 'noon') => void;
  dispose: () => void;
}

/**
 * Spatial module assignment label for each employee shown inside the Roster Management Widget.
 */
export const EMPLOYEE_MODULE_LABELS: Record<string, string> = {
  E01: 'Central Brain Corner Hub',
  E18: 'Central Brain Corner Hub',
  E02: 'Creative & Intel Studio',
  E03: 'Creative & Intel Studio',
  E04: 'Creative & Intel Studio',
  E05: 'Creative & Intel Studio',
  E06: 'Creative & Intel Studio',
  E07: 'Creative & Intel Studio',
  E08: 'Server & Operations Wing',
  E09: 'Server & Operations Wing',
  E10: 'Server & Operations Wing',
  E19: 'Server & Operations Wing',
  E20: 'Server & Operations Wing',
  E11: 'Main Open Floor',
  E12: 'Main Open Floor',
  E13: 'Main Open Floor',
  E14: 'Main Open Floor',
  E15: 'Main Open Floor',
  E16: 'Main Open Floor',
  E17: 'Main Open Floor',
};

/**
 * Refined indoor coordinates (y = 0.0):
 * - Central Brain relocated to the back-left corner glass hub (-11.2, -7.8)
 * - Social Media Server (5 racks) + Operations Hub grouped inside dedicated right side wing (+7.4..+15.9)
 * - Open central promenade from centered double glass entrance doors (x = 0, z = +11.45) stays completely clear!
 */
const STUDIO_EMPLOYEE_POS: Record<string, { x: number; y: number; z: number; rotY?: number }> = {
  // Back-Left Corner Central Brain Hub
  E01: { x: -13.7, y: 0.0, z: -4.9 },
  E18: { x: -8.3, y: 0.0, z: -4.9 },

  // Rear Creative & Intelligence Studio Bays (2 airy rows of 3)
  E02: { x: -3.8, y: 0.0, z: -9.3 },
  E03: { x: 0.0, y: 0.0, z: -9.3 },
  E04: { x: 3.8, y: 0.0, z: -9.3 },
  E05: { x: -3.8, y: 0.0, z: -5.4 },
  E06: { x: 0.0, y: 0.0, z: -5.4 },
  E07: { x: 3.8, y: 0.0, z: -5.4 },

  // Main Open Floor Left (uncluttered separation from central entrance doors)
  E11: { x: -13.2, y: 0.0, z: -0.7 },
  E12: { x: -9.6, y: 0.0, z: -0.7 },
  E13: { x: -5.6, y: 0.0, z: -0.7 },
  E14: { x: -13.2, y: 0.0, z: 4.0 },
  E15: { x: -9.6, y: 0.0, z: 4.0 },
  E16: { x: -5.6, y: 0.0, z: 4.0 },
  E17: { x: -11.4, y: 0.0, z: 7.7 },

  // Dedicated Right Side Wing — Social Server & Operations Hub
  E08: { x: 9.4, y: 0.0, z: -1.6 },
  E09: { x: 13.7, y: 0.0, z: -1.6 },
  E10: { x: 9.4, y: 0.0, z: 3.2 },
  E19: { x: 13.7, y: 0.0, z: 3.2 },
  E20: { x: 11.6, y: 0.0, z: 7.4 },
};

export function buildSikeCampus(
  scene: THREE.Scene,
  uniforms: SceneShaderUniforms,
  employees: Employee[],
  socialServers: SocialServerStation[],
  isSoftwareGl: boolean,
  maxAnisotropy: number
): CampusBuildResult {
  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const interactiveTargets: THREE.Object3D[] = [];
  const employeeHighlights = new Map<string, THREE.Mesh>();
  const employeeGroups = new Map<string, THREE.Group>();
  const employeePositions = new Map<string, [number, number, number]>();
  const serverHighlights = new Map<string, THREE.Mesh>();
  const serverPositions = new Map<string, [number, number, number]>();
  const avatarAgents: AvatarAgent[] = [];

  // ====== 1. SURROUNDING 3D URBAN OFFICE CAMPUS ======
  const urban = buildUrbanOfficeCampus(scene, uniforms, maxAnisotropy, track);

  // ====== 2. SHARED PBR MATERIAL LIBRARY (POLISHED LIGHT TERRAZZO & IMPERFECTIONS) ======
  const stoneTex = createStoneTileTextures(maxAnisotropy, 8, 6);
  const timberTex = createTimberDeckTextures(maxAnisotropy, 4, 3);
  const metalTex = createBrushedMetalTextures(maxAnisotropy);
  [stoneTex, timberTex, metalTex].forEach((set) => {
    track(set.map);
    track(set.roughnessMap);
    track(set.normalMap);
  });

  // Clean polished light terrazzo/concrete studio flooring
  const terrazzoFloorMat = track(
    new THREE.MeshStandardMaterial({
      map: stoneTex.map,
      roughnessMap: stoneTex.roughnessMap,
      normalMap: stoneTex.normalMap,
      normalScale: new THREE.Vector2(0.32, 0.32),
      roughness: 0.36,
      metalness: 0.06,
      color: '#ece9e2',
      envMapIntensity: 0.95,
    })
  );

  // Architectural warm-light concrete interior walls
  const interiorWallMat = track(
    new THREE.MeshStandardMaterial({
      map: stoneTex.map,
      roughnessMap: stoneTex.roughnessMap,
      normalMap: stoneTex.normalMap,
      normalScale: new THREE.Vector2(0.3, 0.3),
      roughness: 0.82,
      metalness: 0.02,
      color: '#dcd8cf',
    })
  );
  applySubsurfaceWrap(interiorWallMat, '#ffe0b5', uniforms);

  const plinthMat = track(
    new THREE.MeshStandardMaterial({
      roughness: 0.65,
      metalness: 0.14,
      color: '#2c333f',
    })
  );

  const timberMat = track(
    new THREE.MeshStandardMaterial({
      map: timberTex.map,
      roughnessMap: timberTex.roughnessMap,
      normalMap: timberTex.normalMap,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughness: 0.54,
      metalness: 0.04,
      color: '#cfa276',
    })
  );

  const darkMetalMat = track(
    new THREE.MeshPhysicalMaterial({
      map: metalTex.map,
      roughnessMap: metalTex.roughnessMap,
      normalMap: metalTex.normalMap,
      normalScale: new THREE.Vector2(0.35, 0.35),
      color: '#2e333c',
      metalness: 0.88,
      roughness: 0.28,
      anisotropy: 0.7,
      envMapIntensity: 1.25,
    })
  );

  const brassMat = track(
    new THREE.MeshPhysicalMaterial({
      color: '#d8aa5c',
      metalness: 0.92,
      roughness: 0.22,
      anisotropy: 0.75,
      envMapIntensity: 1.25,
    })
  );

  // Full floor-to-ceiling transparent architectural Fresnel glass
  const facadeGlassMat = track(
    new THREE.MeshPhysicalMaterial({
      color: '#d8ecff',
      roughness: 0.06,
      metalness: 0.05,
      ior: 1.52,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      thickness: 0.22,
      transmission: isSoftwareGl ? 0 : 0.76,
      transparent: true,
      opacity: isSoftwareGl ? 0.2 : 0.72,
      depthWrite: false,
      envMapIntensity: 1.5,
    })
  );

  // Acoustic glass divider tint (low-height dividers & corner Brain enclosure)
  const partitionGlassMat = track(
    new THREE.MeshPhysicalMaterial({
      color: '#cae5ff',
      roughness: 0.08,
      metalness: 0.04,
      ior: 1.5,
      clearcoat: 0.9,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      envMapIntensity: 1.35,
    })
  );

  const monitorScreenMat = track(
    new THREE.MeshStandardMaterial({
      color: '#0f172a',
      emissive: '#38bdf8',
      emissiveIntensity: 0.82,
      roughness: 0.16,
      metalness: 0.25,
    })
  );

  const ledWarmMat = track(new THREE.MeshBasicMaterial({ color: '#ffecd0' }));
  const proxyMat = track(new THREE.MeshBasicMaterial({ visible: false }));

  // ====== 3. PARAMETERIZED MODULAR STUDIO FLOORPLATE & POLISHED LIGHT TERRAZZO ======
  const layoutCfg = DEFAULT_STUDIO_LAYOUT;
  const dims = computeStudioDimensions(layoutCfg);
  const { studioW, studioD, studioCenterZ, facadeZ, backZ, wallH } = dims;

  const baseSlab = new THREE.Mesh(track(new THREE.BoxGeometry(studioW + 0.6, 0.36, studioD + 0.6)), plinthMat);
  baseSlab.position.set(0, -0.18, studioCenterZ);
  baseSlab.receiveShadow = true;
  scene.add(baseSlab);

  const floorPlane = new THREE.Mesh(track(new THREE.PlaneGeometry(studioW, studioD)), terrazzoFloorMat);
  floorPlane.rotation.x = -Math.PI / 2;
  floorPlane.position.set(0, 0.002, studioCenterZ);
  floorPlane.receiveShadow = true;
  scene.add(floorPlane);

  // Soft radial contact shadow material (zero extra shadow-map cost, crisp grounding!)
  const contactShadowTex = track(createContactShadowTexture(maxAnisotropy));
  const contactShadowMat = track(
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const contactShadowGeo = track(new THREE.PlaneGeometry(1, 1));
  const addContactShadow = (parent: THREE.Object3D, x: number, z: number, sx: number, sz: number) => {
    const sh = new THREE.Mesh(contactShadowGeo, contactShadowMat);
    sh.rotation.x = -Math.PI / 2;
    sh.position.set(x, 0.011, z);
    sh.scale.set(sx, sz, 1);
    parent.add(sh);
  };

  // Matte architectural perimeter columns at modular bay junctions (zero walkway collision)
  const colGeo = track(new THREE.BoxGeometry(0.42, wallH, 0.42));
  const colMat = track(
    new THREE.MeshStandardMaterial({
      color: '#d8d4cb',
      roughness: 0.78,
      metalness: 0.06,
    })
  );
  const colTrimGeo = track(new THREE.BoxGeometry(0.48, 0.14, 0.48));
  const colEntries: { col: THREE.Mesh; baseCap: THREE.Mesh; baseX: number; baseZ: number }[] = [];
  dims.columnCoords.forEach(([cx, cz]) => {
    const col = new THREE.Mesh(colGeo, colMat);
    col.position.set(cx, wallH / 2, cz);
    col.castShadow = true;
    col.receiveShadow = true;
    scene.add(col);
    const baseCap = new THREE.Mesh(colTrimGeo, darkMetalMat);
    baseCap.position.set(cx, 0.07, cz);
    scene.add(baseCap);
    colEntries.push({ col, baseCap, baseX: cx, baseZ: cz });
  });

  // Subtle muted zone inlays (light warm architectural tones)
  const addZoneInlay = (x: number, z: number, w: number, d: number, colorHex: string) => {
    const m = track(
      new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.86, metalness: 0.02 })
    );
    const p = new THREE.Mesh(track(new THREE.PlaneGeometry(w, d)), m);
    p.rotation.x = -Math.PI / 2;
    p.position.set(x, 0.004, z);
    p.receiveShadow = true;
    scene.add(p);
  };
  addZoneInlay(-11.0, -7.6, 9.6, 7.6, '#d8e3f0'); // Central Brain Corner zone
  addZoneInlay(0.0, -7.4, 10.6, 7.2, '#e1e2e8'); // Creative & Intel studio zone
  addZoneInlay(11.6, -0.6, 8.6, 20.8, '#dde1e6'); // Dedicated Server & Operations Wing
  addZoneInlay(-9.4, 2.2, 10.8, 9.6, '#e2e0da'); // Open floor left pod zone

  // ====== 4. FULL FLOOR-TO-CEILING GLASS FRONT FACADE + DOUBLE GLASS ENTRANCE DOORS ======
  const facadeH = dims.wallH;

  // Perimeter structural top header beam across the entire front facade
  const facadeTopBeam = new THREE.Mesh(
    track(new THREE.BoxGeometry(studioW + 0.4, 0.28, 0.34)),
    darkMetalMat
  );
  facadeTopBeam.position.set(0, facadeH, facadeZ);
  facadeTopBeam.castShadow = true;
  scene.add(facadeTopBeam);

  // Left & Right full floor-to-ceiling transparent glass facade bays flanking centered double doors
  const doorOpeningW = 4.2;
  const sideBayW = (studioW - doorOpeningW) / 2;
  const mullionGeo = track(new THREE.BoxGeometry(0.11, facadeH, 0.16));
  const facadeSideGroups: { grp: THREE.Group; dir: number }[] = [];

  [-1, 1].forEach((dir) => {
    const fg = new THREE.Group();
    const bayCenterX = dir * (doorOpeningW / 2 + sideBayW / 2);
    const bayPane = new THREE.Mesh(
      track(new THREE.BoxGeometry(sideBayW - 0.12, facadeH - 0.22, 0.06)),
      facadeGlassMat
    );
    bayPane.position.set(bayCenterX, facadeH / 2, facadeZ);
    bayPane.renderOrder = 3;
    fg.add(bayPane);

    // Brushed dark metal vertical mullions dividing panoramic glass facade
    for (let i = 0; i <= 4; i++) {
      const mx = dir * (doorOpeningW / 2 + (sideBayW / 4) * i);
      const m = new THREE.Mesh(mullionGeo, darkMetalMat);
      m.position.set(mx, facadeH / 2, facadeZ);
      m.castShadow = true;
      fg.add(m);
    }
    scene.add(fg);
    facadeSideGroups.push({ grp: fg, dir });
  });

  // Prominent Centered Double Glass Entrance Doors framed with brushed dark metal
  const portalGroup = new THREE.Group();
  portalGroup.position.set(0, 0, facadeZ);

  const doorH = 3.2;
  // Heavy brushed dark metal portal jambs & transom
  const jambGeo = track(new THREE.BoxGeometry(0.24, facadeH, 0.36));
  [-doorOpeningW / 2, doorOpeningW / 2].forEach((jx) => {
    const j = new THREE.Mesh(jambGeo, darkMetalMat);
    j.position.set(jx, facadeH / 2, 0);
    j.castShadow = true;
    portalGroup.add(j);
  });
  const transom = new THREE.Mesh(
    track(new THREE.BoxGeometry(doorOpeningW + 0.24, 0.22, 0.36)),
    darkMetalMat
  );
  transom.position.set(0, doorH, 0);
  portalGroup.add(transom);

  // Subtle projecting entrance canopy awning
  const canopy = new THREE.Mesh(
    track(new THREE.BoxGeometry(doorOpeningW + 1.6, 0.16, 1.85)),
    darkMetalMat
  );
  canopy.position.set(0, doorH + 0.12, 0.92);
  canopy.castShadow = true;
  portalGroup.add(canopy);

  // Illuminated studio entrance fascia header above double doors
  const entrySignTex = track(
    createSignTexture('SIKE AI STUDIO', 'MAIN ENTRANCE · 20 ROLES', '#111827', '#38bdf8', maxAnisotropy, 512, 112)
  );
  const entrySign = new THREE.Mesh(
    track(new THREE.BoxGeometry(4.4, 0.78, 0.12)),
    track(
      new THREE.MeshStandardMaterial({
        map: entrySignTex,
        roughness: 0.26,
        emissive: '#ffffff',
        emissiveMap: entrySignTex,
        emissiveIntensity: 0.3,
      })
    )
  );
  entrySign.position.set(0, doorH + 0.85, 0.18);
  portalGroup.add(entrySign);

  // Dual framed glass entrance door leaves with brushed metal pull handles
  const leafW = doorOpeningW / 2 - 0.14;
  [-1, 1].forEach((side) => {
    const leafX = side * (leafW / 2 + 0.04);
    const leafGlass = new THREE.Mesh(
      track(new THREE.BoxGeometry(leafW - 0.14, doorH - 0.2, 0.06)),
      facadeGlassMat
    );
    leafGlass.position.set(leafX, doorH / 2, 0.02);
    leafGlass.renderOrder = 4;
    portalGroup.add(leafGlass);

    // Thin top/bottom door rail trim
    const railTop = new THREE.Mesh(track(new THREE.BoxGeometry(leafW, 0.12, 0.1)), darkMetalMat);
    railTop.position.set(leafX, doorH - 0.1, 0.02);
    const railBot = new THREE.Mesh(track(new THREE.BoxGeometry(leafW, 0.16, 0.1)), darkMetalMat);
    railBot.position.set(leafX, 0.08, 0.02);
    portalGroup.add(railTop, railBot);

    // Vertical brushed brass double-door pull handles
    const handle = new THREE.Mesh(track(new THREE.CylinderGeometry(0.032, 0.032, 1.05, 8)), brassMat);
    handle.position.set(side * 0.18, 1.28, 0.18);
    portalGroup.add(handle);
    const handleIn = new THREE.Mesh(track(new THREE.CylinderGeometry(0.032, 0.032, 1.05, 8)), brassMat);
    handleIn.position.set(side * 0.18, 1.28, -0.14);
    portalGroup.add(handleIn);
  });

  // Entrance floor mat just inside the double glass doors
  const matMesh = new THREE.Mesh(
    track(new THREE.BoxGeometry(3.8, 0.025, 1.35)),
    track(new THREE.MeshStandardMaterial({ color: '#2b323e', roughness: 0.94 }))
  );
  matMesh.position.set(0, 0.015, -0.85);
  matMesh.receiveShadow = true;
  portalGroup.add(matMesh);
  scene.add(portalGroup);

  // ====== 5. REAR & SIDE WALLS WITH BACKLIT WINDOWS & WIND-ANIMATED CURTAINS ======
  const rearWallGroup = new THREE.Group();
  const backWall = new THREE.Mesh(track(new THREE.BoxGeometry(studioW + 0.3, wallH, 0.34)), interiorWallMat);
  backWall.position.set(0, wallH / 2, backZ);
  backWall.receiveShadow = true;
  rearWallGroup.add(backWall);

  // Architectural warm oak vertical acoustic slat strips on rear wall
  const oakSlatGeo = track(new THREE.BoxGeometry(0.11, wallH - 0.35, 0.08));
  [-15.8, -15.4, -5.9, -5.5, 6.2, 6.6, 15.6, 16.0].forEach((sx) => {
    const s = new THREE.Mesh(oakSlatGeo, timberMat);
    s.position.set(sx, wallH / 2, backZ + 0.21);
    rearWallGroup.add(s);
  });

  // Clerestory rear windows with wind-animated SSS sheer curtains
  const winGlowMat = track(createWindowGlowMaterial(uniforms));
  const curtainMat = track(createSheerCurtainMaterial(uniforms));
  [-11.0, 0.1, 11.4].forEach((wx) => {
    const pane = new THREE.Mesh(track(new THREE.PlaneGeometry(7.6, 2.5)), winGlowMat);
    pane.position.set(wx, 2.95, backZ + 0.2);
    rearWallGroup.add(pane);
    [-2.75, 2.75].forEach((cx) => {
      const c = new THREE.Mesh(track(new THREE.PlaneGeometry(1.7, 2.45, 5, 8)), curtainMat);
      c.position.set(wx + cx, 2.95, backZ + 0.32);
      c.renderOrder = 3;
      rearWallGroup.add(c);
    });
  });
  scene.add(rearWallGroup);

  // Low-profile side architectural walls with glazed top sections keeping bird's-eye sightlines crisp
  const sideWallGroups: { grp: THREE.Group; dir: number }[] = [];
  [-16.65, 16.65].forEach((wx, idx) => {
    const sg = new THREE.Group();
    const lowWall = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 1.85, studioD)), interiorWallMat);
    lowWall.position.set(wx, 0.925, studioCenterZ);
    lowWall.receiveShadow = true;
    sg.add(lowWall);
    const upperGlass = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 2.55, studioD - 0.5)), partitionGlassMat);
    upperGlass.position.set(wx, 3.15, studioCenterZ);
    upperGlass.renderOrder = 3;
    sg.add(upperGlass);
    const topBar = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.16, studioD)), darkMetalMat);
    topBar.position.set(wx, facadeH - 0.08, studioCenterZ);
    sg.add(topBar);
    scene.add(sg);
    sideWallGroups.push({ grp: sg, dir: idx === 0 ? -1 : 1 });
  });

  // Elevated rear architectural soffit with subtle recessed linear LED wash
  const rearSoffit = new THREE.Mesh(track(new THREE.BoxGeometry(studioW + 0.3, 0.24, 1.6)), darkMetalMat);
  rearSoffit.position.set(0, wallH + 0.08, backZ + 0.72);
  rearWallGroup.add(rearSoffit);
  const rearLed = new THREE.Mesh(track(new THREE.BoxGeometry(studioW - 1.2, 0.06, 0.1)), ledWarmMat);
  rearLed.position.set(0, wallH - 0.05, backZ + 1.42);
  rearWallGroup.add(rearLed);

  // ====== 6. FLUSH RECESSED LED PATHWAY LIGHTING & CROSSWALKS ======
  const ledWalkways = buildIndoorWalkwaysAndCrosswalks(
    scene,
    uniforms,
    maxAnisotropy,
    track,
    dims
  );

  // ====== 7. RELOCATED BACK-LEFT CORNER: CENTRAL BRAIN HUB ======
  const brainHubGroup = new THREE.Group();
  const brainX = -11.2;
  const brainZ = -7.8;

  // Sleek L-shaped glass partitioning enclosing the corner hub with clear doorway opening
  const addGlassPartition = (x: number, z: number, w: number, d: number, h = 2.65) => {
    const base = new THREE.Mesh(track(new THREE.BoxGeometry(w, 0.32, d)), darkMetalMat);
    base.position.set(x, 0.16, z);
    base.castShadow = true;
    scene.add(base);
    const glass = new THREE.Mesh(track(new THREE.BoxGeometry(w, h - 0.42, d)), partitionGlassMat);
    glass.position.set(x, 0.32 + (h - 0.42) / 2, z);
    glass.renderOrder = 3;
    scene.add(glass);
    const cap = new THREE.Mesh(track(new THREE.BoxGeometry(w + 0.04, 0.09, d + 0.04)), darkMetalMat);
    cap.position.set(x, h, z);
    scene.add(cap);
  };

  // Helper: Composite multi-part double-sided illuminated 3D architectural signage
  // (brushed dark metal frame, frosted glass diffuser, top/bottom LED rails, brass standoffs, twin front/back crisp faces)
  const build3DArchitecturalSign = (
    title: string,
    subtitle: string,
    accentHex: string,
    width: number,
    height: number
  ): THREE.Group => {
    const g = new THREE.Group();
    const depth = 0.22;

    const frame = new THREE.Mesh(
      track(new THREE.BoxGeometry(width + 0.28, height + 0.24, depth)),
      darkMetalMat
    );
    frame.castShadow = true;
    g.add(frame);

    // Subtle frosted-glass halo backing plate
    const frostedPlate = new THREE.Mesh(
      track(new THREE.BoxGeometry(width + 0.14, height + 0.12, depth + 0.05)),
      partitionGlassMat
    );
    frostedPlate.renderOrder = 4;
    g.add(frostedPlate);

    // Top & bottom illuminated accent LED light bars
    const ledMat = track(
      new THREE.MeshStandardMaterial({
        color: accentHex,
        emissive: accentHex,
        emissiveIntensity: 1.35,
        roughness: 0.2,
      })
    );
    const barGeo = track(new THREE.BoxGeometry(width + 0.2, 0.055, depth + 0.08));
    [-1, 1].forEach((s) => {
      const bar = new THREE.Mesh(barGeo, ledMat);
      bar.position.set(0, s * (height / 2 + 0.13), 0);
      g.add(bar);
    });

    // Crisp double-sided illuminated sign faces (front + rear for full 360° readability)
    const signTex = track(createArchitecturalSignTexture(title, subtitle, accentHex, maxAnisotropy));
    const faceMat = track(
      new THREE.MeshStandardMaterial({
        map: signTex,
        emissive: '#ffffff',
        emissiveMap: signTex,
        emissiveIntensity: 0.72,
        roughness: 0.2,
        metalness: 0.12,
      })
    );
    const faceGeo = track(new THREE.PlaneGeometry(width, height));
    const frontFace = new THREE.Mesh(faceGeo, faceMat);
    frontFace.position.z = depth / 2 + 0.032;
    g.add(frontFace);

    const backFace = new THREE.Mesh(faceGeo, faceMat);
    backFace.rotation.y = Math.PI;
    backFace.position.z = -(depth / 2 + 0.032);
    g.add(backFace);

    // 4 brushed brass corner standoff pins per side
    const boltGeo = track(new THREE.CylinderGeometry(0.04, 0.04, depth + 0.12, 8));
    boltGeo.rotateX(Math.PI / 2);
    [-1, 1].forEach((sx) => {
      [-1, 1].forEach((sy) => {
        const bolt = new THREE.Mesh(boltGeo, brassMat);
        bolt.position.set(sx * (width / 2 + 0.06), sy * (height / 2 + 0.05), 0);
        g.add(bolt);
      });
    });

    return g;
  };

  // East glass partition wall & partial south glass wall leaving wide entrance at (-11.2, -3.7)
  addGlassPartition(-6.15, -7.8, 0.1, 8.2, 2.85);
  addGlassPartition(-14.2, -3.7, 4.1, 0.1, 2.85);
  addGlassPartition(-7.9, -3.7, 3.4, 0.1, 2.85);

  // Structural header lintel & twin stanchions grounding the prominent "SIKE BRAIN" 3D signage
  const brainLintel = new THREE.Mesh(track(new THREE.BoxGeometry(5.6, 0.14, 0.2)), darkMetalMat);
  brainLintel.position.set(-11.2, 2.86, -3.7);
  brainLintel.castShadow = true;
  scene.add(brainLintel);
  [-12.95, -9.45].forEach((sx) => {
    const post = new THREE.Mesh(track(new THREE.CylinderGeometry(0.045, 0.045, 0.92, 8)), darkMetalMat);
    post.position.set(sx, 3.3, -3.7);
    scene.add(post);
  });

  const brainSign = build3DArchitecturalSign(
    'SIKE BRAIN',
    'CORNER COORDINATION HUB',
    '#a78bfa',
    5.0,
    1.18
  );
  brainSign.position.set(-11.2, 3.82, -3.7);
  // Subtle upward pitch so "SIKE BRAIN" stays razor-crisp from elevated bird's-eye camera presets
  brainSign.rotation.x = -0.16;
  scene.add(brainSign);

  // Corner dais + Fresnel holographic SIKE Brain orb + counter-rotating brass gimbals
  brainHubGroup.position.set(brainX, 0, brainZ);
  [
    { r: 2.3, h: 0.18, y: 0.09, m: plinthMat },
    { r: 1.85, h: 0.16, y: 0.26, m: interiorWallMat },
    { r: 1.44, h: 0.12, y: 0.4, m: brassMat },
  ].forEach(({ r, h, y, m }) => {
    const cyl = new THREE.Mesh(track(new THREE.CylinderGeometry(r, r + 0.06, h, 36)), m);
    cyl.position.y = y;
    cyl.castShadow = true;
    cyl.receiveShadow = true;
    brainHubGroup.add(cyl);
  });

  const brainOrbGroup = new THREE.Group();
  brainOrbGroup.position.y = 2.0;

  const coreSphere = new THREE.Mesh(
    track(new THREE.IcosahedronGeometry(0.68, 3)),
    track(
      new THREE.MeshPhysicalMaterial({
        color: '#38bdf8',
        emissive: '#0ea5e9',
        emissiveIntensity: 1.25,
        roughness: 0.14,
        metalness: 0.2,
        clearcoat: 1.0,
      })
    )
  );
  brainOrbGroup.add(coreSphere);

  const fresnelShell = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.94, 32, 24)),
    track(createBrainFresnelMaterial(uniforms))
  );
  fresnelShell.renderOrder = 4;
  brainOrbGroup.add(fresnelShell);

  const ring1 = new THREE.Mesh(track(new THREE.TorusGeometry(1.18, 0.045, 16, 48)), brassMat);
  const ring2 = new THREE.Mesh(track(new THREE.TorusGeometry(1.38, 0.032, 16, 48)), darkMetalMat);
  ring2.rotation.x = Math.PI * 0.38;
  brainOrbGroup.add(ring1, ring2);

  const brainLight = new THREE.PointLight('#7dd3fc', 3.4, 14, 2);
  brainLight.position.set(0, 0.35, 0);
  brainOrbGroup.add(brainLight);
  brainHubGroup.add(brainOrbGroup);

  const brainProxy = new THREE.Mesh(track(new THREE.SphereGeometry(1.75, 12, 12)), proxyMat);
  brainProxy.position.y = 2.0;
  brainProxy.userData = { kind: 'brain', id: 'brain', label: 'SIKE Central Brain — Click to inspect' };
  brainHubGroup.add(brainProxy);
  interactiveTargets.push(brainProxy);
  scene.add(brainHubGroup);

  // ====== 8. DEDICATED RIGHT SIDE WING: SOCIAL MEDIA SERVERS + OPERATIONS ======
  // Low acoustic glass/frame dividers separating right wing cleanly with 2 generous walkways
  addGlassPartition(7.35, -7.8, 0.1, 7.6, 1.72);
  addGlassPartition(7.35, -0.85, 0.1, 3.0, 1.72);
  addGlassPartition(7.35, 6.2, 0.1, 6.6, 1.72);

  // Overhead structural gantry beam spanning cleanly across the wing walls (no floor obstruction!)
  const wingHeaderY = 3.25;
  const wingGantry = new THREE.Mesh(track(new THREE.BoxGeometry(9.35, 0.16, 0.22)), darkMetalMat);
  wingGantry.position.set(12.0, wingHeaderY, -5.6);
  wingGantry.castShadow = true;
  scene.add(wingGantry);
  // Left anchor column resting cleanly onto the acoustic divider top beam (x = 7.35, y = 1.72..3.25)
  const wingLeftAnchor = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 1.62, 0.16)), darkMetalMat);
  wingLeftAnchor.position.set(7.35, 2.5, -5.6);
  scene.add(wingLeftAnchor);
  // Right anchor column connecting directly onto the studio east perimeter beam (x = 16.65)
  const wingRightAnchor = new THREE.Mesh(track(new THREE.BoxGeometry(0.16, 1.4, 0.18)), darkMetalMat);
  wingRightAnchor.position.set(16.6, 2.55, -5.6);
  scene.add(wingRightAnchor);
  // Twin vertical stanchions rising cleanly from gantry to the "SERVER ROOM" 3D sign frame
  [9.65, 13.55].forEach((sx) => {
    const post = new THREE.Mesh(track(new THREE.CylinderGeometry(0.045, 0.045, 0.72, 8)), darkMetalMat);
    post.position.set(sx, 3.6, -5.6);
    scene.add(post);
  });

  const wingSign = build3DArchitecturalSign(
    'SERVER ROOM',
    '5 SOCIAL RACKS (OFFLINE) · OPS WING',
    '#fbbf24',
    5.6,
    1.24
  );
  wingSign.position.set(11.6, 4.12, -5.6);
  // Subtle upward pitch for razor-sharp legibility from elevated bird's-eye overview & wing presets
  wingSign.rotation.x = -0.16;
  scene.add(wingSign);

  // EXACTLY 5 approved Social Media Server Racks (YouTube, Instagram, TikTok, Facebook, X)
  // Includes honest blinking standby diagnostic LEDs & subtle vertical airflow/thermal indicator strips
  const rackFrameGeo = track(new THREE.BoxGeometry(1.18, 2.38, 0.92));
  const rackGlassGeo = track(new THREE.BoxGeometry(1.06, 2.24, 0.06));
  const rackBaseGeo = track(new THREE.BoxGeometry(1.3, 0.18, 1.06));
  const rackHighlightGeo = track(new THREE.RingGeometry(0.72, 0.88, 24));
  const rackProxyGeo = track(new THREE.BoxGeometry(1.35, 2.6, 1.25));
  const statusLedGeo = track(new THREE.BoxGeometry(0.065, 0.045, 0.02));
  const airflowStripGeo = track(new THREE.BoxGeometry(0.032, 1.92, 0.024));

  const serverBlinkLeds: { mat: THREE.MeshBasicMaterial; phase: number; speed: number }[] = [];
  const serverAirflowStrips: { mat: THREE.MeshBasicMaterial; phase: number }[] = [];

  socialServers.forEach((srv, idx) => {
    const rx = layoutCfg.serverRackStartX + idx * layoutCfg.serverRackSpacing;
    const rz = layoutCfg.serverRackZ;
    const rg = new THREE.Group();
    rg.position.set(rx, 0, rz);

    const base = new THREE.Mesh(rackBaseGeo, darkMetalMat);
    base.position.y = 0.09;
    base.castShadow = true;
    base.receiveShadow = true;
    rg.add(base);

    const faceTex = track(createServerFaceTexture(srv.name, srv.rackLabel, srv.accentHex, maxAnisotropy));
    const faceMat = track(
      new THREE.MeshStandardMaterial({
        map: faceTex,
        roughness: 0.34,
        metalness: 0.45,
        emissive: '#ffffff',
        emissiveMap: faceTex,
        emissiveIntensity: 0.22,
      })
    );
    const sideMat = track(
      new THREE.MeshStandardMaterial({ color: '#1b2230', roughness: 0.4, metalness: 0.72 })
    );
    const body = new THREE.Mesh(rackFrameGeo, [sideMat, sideMat, sideMat, sideMat, faceMat, sideMat]);
    body.position.y = 1.36;
    body.castShadow = true;
    body.receiveShadow = true;
    rg.add(body);

    // Subtle vertical airflow/thermal indicator strips flanking the glass rack door
    const airflowMat = track(
      new THREE.MeshBasicMaterial({
        color: '#38bdf8',
        transparent: true,
        opacity: 0.45,
      })
    );
    [-0.51, 0.51].forEach((ax) => {
      const strip = new THREE.Mesh(airflowStripGeo, airflowMat);
      strip.position.set(ax, 1.36, 0.475);
      rg.add(strip);
    });
    serverAirflowStrips.push({ mat: airflowMat, phase: idx * 1.1 });

    // Staggered standby diagnostic LED pips (honest amber/slate offline indicator rhythm)
    for (let row = 0; row < 4; row++) {
      const ledMat = track(
        new THREE.MeshBasicMaterial({
          color: row === 0 ? '#fbbf24' : srv.accentHex,
          transparent: true,
          opacity: 0.5,
        })
      );
      const pip = new THREE.Mesh(statusLedGeo, ledMat);
      pip.position.set(-0.34 + (row % 2) * 0.11, 1.82 - row * 0.28, 0.476);
      rg.add(pip);
      serverBlinkLeds.push({
        mat: ledMat,
        phase: idx * 1.37 + row * 0.91,
        speed: row === 0 ? 1.8 : 2.8 + row * 0.55,
      });
    }

    const door = new THREE.Mesh(rackGlassGeo, facadeGlassMat);
    door.position.set(0, 1.36, 0.49);
    door.renderOrder = 3;
    rg.add(door);

    const hlMat = track(
      new THREE.MeshBasicMaterial({ color: srv.accentHex, side: THREE.DoubleSide, transparent: true, opacity: 0.0 })
    );
    const hl = new THREE.Mesh(rackHighlightGeo, hlMat);
    hl.rotation.x = -Math.PI / 2;
    hl.position.y = 0.036;
    rg.add(hl);
    serverHighlights.set(srv.id, hl);

    const proxy = new THREE.Mesh(rackProxyGeo, proxyMat);
    proxy.position.y = 1.3;
    proxy.userData = { kind: 'server', id: srv.id, label: `${srv.name} (${srv.rackLabel}) — Not connected` };
    rg.add(proxy);
    interactiveTargets.push(proxy);
    addContactShadow(rg, 0, 0, 2.0, 1.7);
    serverPositions.set(srv.id, [rx, 1.2, rz]);

    scene.add(rg);
  });

  // Compact Ergonomic Executive Meeting / Lounge Accent Zone (clear open bay east of promenade)
  const loungeGroup = new THREE.Group();
  loungeGroup.position.set(3.8, 0, 5.8);
  const rugScale = layoutCfg.meetingRoomScale;
  const loungeRug = new THREE.Mesh(
    track(new THREE.CylinderGeometry(2.05 * rugScale, 2.05 * rugScale, 0.02, 28)),
    track(new THREE.MeshStandardMaterial({ color: '#cfd5dc', roughness: 0.92 }))
  );
  loungeRug.position.y = 0.012;
  loungeRug.receiveShadow = true;
  loungeGroup.add(loungeRug);
  addContactShadow(loungeGroup, 0, 0, 2.8 * rugScale, 2.8 * rugScale);

  const tablePedestal = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.14, 0.42, 0.72, 16)),
    darkMetalMat
  );
  tablePedestal.position.y = 0.36;
  tablePedestal.castShadow = true;
  loungeGroup.add(tablePedestal);

  const tableTop = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.95 * rugScale, 0.95 * rugScale, 0.07, 28)),
    timberMat
  );
  tableTop.position.y = 0.74;
  tableTop.castShadow = true;
  tableTop.receiveShadow = true;
  loungeGroup.add(tableTop);

  const ottomanGeo = track(new THREE.CylinderGeometry(0.32, 0.3, 0.42, 16));
  const ottomanColors = ['#3b4960', '#4d5d73', '#364458', '#566478'];
  for (let i = 0; i < 4; i++) {
    const ang = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const ott = new THREE.Mesh(
      ottomanGeo,
      track(new THREE.MeshStandardMaterial({ color: ottomanColors[i], roughness: 0.82 }))
    );
    ott.position.set(Math.cos(ang) * 1.45 * rugScale, 0.21, Math.sin(ang) * 1.45 * rugScale);
    ott.castShadow = true;
    loungeGroup.add(ott);
  }
  scene.add(loungeGroup);

  // ====== 9. LOBBY RECEPTION DESK ("WELCOME TO SIKE AI OFFICE") ======
  const receptionGroup = new THREE.Group();
  receptionGroup.position.set(-5.4, 0, 8.2);
  const marbleMat = track(
    new THREE.MeshStandardMaterial({ color: '#eae5dc', roughness: 0.32, metalness: 0.06 })
  );
  applySubsurfaceWrap(marbleMat, '#ffd8a1', uniforms);
  const recBase = new THREE.Mesh(track(new THREE.BoxGeometry(4.4, 0.96, 1.0)), marbleMat);
  recBase.position.y = 0.48;
  recBase.castShadow = true;
  recBase.receiveShadow = true;
  receptionGroup.add(recBase);

  const recTop = new THREE.Mesh(track(new THREE.BoxGeometry(4.6, 0.08, 1.15)), timberMat);
  recTop.position.y = 1.0;
  receptionGroup.add(recTop);

  const recTex = track(
    createSignTexture('WELCOME TO', 'SIKE AI OFFICE', '#14253d', '#fbbf24', maxAnisotropy, 512, 160)
  );
  const recFace = new THREE.Mesh(
    track(new THREE.PlaneGeometry(3.6, 0.8)),
    track(
      new THREE.MeshStandardMaterial({
        map: recTex,
        roughness: 0.25,
        emissive: '#ffffff',
        emissiveMap: recTex,
        emissiveIntensity: 0.32,
      })
    )
  );
  recFace.position.set(0, 0.52, 0.52);
  receptionGroup.add(recFace);
  scene.add(receptionGroup);

  // Subtle overhead zone label for Creative & Intel studio
  const ciTex = track(
    createSignTexture('CREATIVE & INTELLIGENCE', 'TRENDS · SCRIPTS · SEO', '#111827', '#38bdf8', maxAnisotropy, 512, 112)
  );
  const ciSign = new THREE.Mesh(
    track(new THREE.BoxGeometry(5.2, 0.76, 0.1)),
    track(
      new THREE.MeshStandardMaterial({
        map: ciTex,
        roughness: 0.28,
        emissive: '#ffffff',
        emissiveMap: ciTex,
        emissiveIntensity: 0.26,
      })
    )
  );
  ciSign.position.set(0, 3.6, -11.65);
  scene.add(ciSign);

  // ====== 10. EXACTLY 20 DISTINCT STATIONS, EMPLOYEES & FLOATING ROLE LABELS ======
  const deskSlabGeo = track(new THREE.BoxGeometry(2.15, 0.1, 0.96));
  const deskLegGeo = track(new THREE.BoxGeometry(0.08, 0.72, 0.74));
  const monitorGeo = track(new THREE.BoxGeometry(0.66, 0.38, 0.04));
  const chairSeatGeo = track(new THREE.BoxGeometry(0.56, 0.1, 0.52));
  const chairBackGeo = track(new THREE.BoxGeometry(0.54, 0.54, 0.08));
  const empProxyGeo = track(new THREE.BoxGeometry(2.15, 1.35, 1.05));
  const charGeos = createCharacterSharedGeos(track);

  employees.forEach((emp, idx) => {
    const pos = STUDIO_EMPLOYEE_POS[emp.employeeCode] ?? { x: 0, y: 0, z: 4 };
    const rotY = pos.rotY ?? 0;
    const hoverLabel = `${emp.employeeCode} · ${emp.role} — ${
      EMPLOYEE_MODULE_LABELS[emp.employeeCode] ?? emp.department
    }`;

    // Desk, monitors, chair, keyboard, and desk prop stay anchored at station
    const ws = new THREE.Group();
    ws.position.set(pos.x, pos.y, pos.z);
    if (rotY) ws.rotation.y = rotY;

    const slab = new THREE.Mesh(deskSlabGeo, timberMat);
    slab.position.set(0, 0.76, 0.25);
    slab.castShadow = true;
    slab.receiveShadow = true;
    ws.add(slab);

    [-0.95, 0.95].forEach((lx) => {
      const leg = new THREE.Mesh(deskLegGeo, darkMetalMat);
      leg.position.set(lx, 0.36, 0.25);
      leg.castShadow = true;
      ws.add(leg);
    });

    [-0.44, 0.44].forEach((mx, mi) => {
      const mon = new THREE.Mesh(monitorGeo, monitorScreenMat);
      mon.position.set(mx, 1.06, 0.42);
      mon.rotation.y = mi === 0 ? 0.18 : -0.18;
      ws.add(mon);
    });

    const chairMat = track(new THREE.MeshStandardMaterial({ color: '#272c38', roughness: 0.74, metalness: 0.15 }));
    const seat = new THREE.Mesh(chairSeatGeo, chairMat);
    seat.position.set(0, 0.46, -0.42);
    ws.add(seat);
    const back = new THREE.Mesh(chairBackGeo, chairMat);
    back.position.set(0, 0.76, -0.66);
    ws.add(back);

    const deskProxy = new THREE.Mesh(empProxyGeo, proxyMat);
    deskProxy.position.set(0, 0.78, 0.22);
    deskProxy.userData = {
      kind: 'employee',
      id: emp.employeeCode,
      label: hoverLabel,
    };
    ws.add(deskProxy);
    interactiveTargets.push(deskProxy);
    addContactShadow(ws, 0, -0.04, 3.05, 2.25);

    employeeGroups.set(emp.employeeCode, ws);
    employeePositions.set(emp.employeeCode, [pos.x, pos.y, pos.z]);
    scene.add(ws);

    // Movable articulated avatar rig added directly to scene root so it walks cleanly across studio
    const { rig, proxy: avatarProxy } = buildDistinctEmployeeAvatar(
      emp,
      ws,
      charGeos,
      proxyMat,
      hoverLabel,
      maxAnisotropy,
      track
    );
    const seatX = pos.x - Math.sin(rotY) * 0.4;
    const seatZ = pos.z - Math.cos(rotY) * 0.4;
    rig.avatarRoot.position.set(seatX, 0, seatZ);
    rig.avatarRoot.rotation.y = rotY;
    scene.add(rig.avatarRoot);
    interactiveTargets.push(avatarProxy);
    employeeHighlights.set(emp.employeeCode, rig.highlightRing);

    const navMeta = DESK_NAVIGATION_META[emp.employeeCode] ?? {
      stepOut: [seatX, seatZ - 0.9] as [number, number],
      nodeId: 'c_south',
    };

    avatarAgents.push({
      code: emp.employeeCode,
      rig,
      deskWorldX: pos.x,
      deskWorldZ: pos.z,
      deskRotY: rotY,
      stepOutX: navMeta.stepOut[0],
      stepOutZ: navMeta.stepOut[1],
      deskAccessNodeId: navMeta.nodeId,
      x: seatX,
      z: seatZ,
      yaw: rotY,
      vx: 0,
      vz: 0,
      speed: 0,
      state: 'IDLE_DESK',
      stateTimer: 0,
      sitBlend: 1,
      gaitPhase: idx * 1.15,
      phaseOffset: idx * 0.73,
      idleStyle: idx % 3,
      waypoints: [],
      waypointIdx: 0,
      returningHome: false,
      lookTargetX: 0,
      lookTargetZ: 0,
      hasLookTarget: false,
      walkSpeed: 1.65 + (idx % 4) * 0.14,
      errandCooldown: 0,
    });
  });

  const locomotion = new AvatarLocomotionSystem(avatarAgents);

  // ====== 11. INDOOR CORNER PLANTER BOXES (WIND + SSS) ======
  const planterGeo = track(new THREE.CylinderGeometry(0.36, 0.28, 0.56, 12));
  const planterMat = track(new THREE.MeshStandardMaterial({ color: '#454c57', roughness: 0.68 }));
  const leafGeo = track(new THREE.IcosahedronGeometry(0.32, 1));
  leafGeo.scale(1.0, 1.25, 1.0);
  const leafMat = track(createFoliagePbrMaterial(uniforms, '#3e6f4a', '#9ee6a8'));

  const indoorPlanters: [number, number][] = [
    [-15.4, 10.2], [15.4, 10.2],
    [-3.1, 10.2], [3.1, 10.2],
    [-15.4, -10.8], [6.4, -10.8],
  ];
  const leafInst = new THREE.InstancedMesh(leafGeo, leafMat, indoorPlanters.length * 3);
  const dummy = new THREE.Object3D();
  const rng = createRng(4242);
  let li = 0;

  indoorPlanters.forEach(([px, pz]) => {
    const pot = new THREE.Mesh(planterGeo, planterMat);
    pot.position.set(px, 0.28, pz);
    pot.castShadow = true;
    pot.receiveShadow = true;
    scene.add(pot);

    for (let k = 0; k < 3; k++) {
      dummy.position.set(px + (rng() - 0.5) * 0.22, 0.72 + k * 0.2, pz + (rng() - 0.5) * 0.22);
      dummy.rotation.set(0, rng() * Math.PI * 2, 0);
      const s = 0.7 + rng() * 0.3;
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      leafInst.setMatrixAt(li++, dummy.matrix);
    }
  });
  leafInst.instanceMatrix.needsUpdate = true;
  leafInst.frustumCulled = false;
  scene.add(leafInst);

  // ====== 12. SOFT VOLUMETRIC WINDOW LIGHT SHAFTS & DUST MOTES ======
  const volumetricGroup = new THREE.Group();
  const rayMat = track(createVolumetricRayMaterial(uniforms));
  const rayGeo = track(new THREE.CylinderGeometry(1.1, 3.6, 15, 16, 1, true));
  [-11.0, 0.1, 11.4].forEach((rx) => {
    const cone = new THREE.Mesh(rayGeo, rayMat);
    cone.position.set(rx + 1.0, 3.6, -6.2);
    cone.rotation.x = 0.76;
    cone.rotation.z = 0.26;
    cone.renderOrder = 5;
    volumetricGroup.add(cone);
  });
  scene.add(volumetricGroup);

  const dustCount = 100;
  const dustPos = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    dustPos[i * 3] = (rng() - 0.5) * 30;
    dustPos[i * 3 + 1] = 0.6 + rng() * 4.5;
    dustPos[i * 3 + 2] = (rng() - 0.5) * 20;
  }
  const dustGeo = track(new THREE.BufferGeometry());
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dustMat = track(
    new THREE.PointsMaterial({
      color: '#ffe4b5',
      size: 0.1,
      transparent: true,
      opacity: 0.48,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  scene.add(dustPoints);

  const updateServerAnimations = (elapsed: number, reducedMotion: boolean) => {
    if (reducedMotion) return;
    for (let i = 0; i < serverBlinkLeds.length; i++) {
      const led = serverBlinkLeds[i];
      led.mat.opacity = 0.25 + 0.72 * Math.pow(0.5 + 0.5 * Math.sin(elapsed * led.speed + led.phase), 2.4);
    }
    for (let i = 0; i < serverAirflowStrips.length; i++) {
      const strip = serverAirflowStrips[i];
      strip.mat.opacity = 0.28 + 0.26 * (0.5 + 0.5 * Math.sin(elapsed * 1.9 + strip.phase));
    }
  };

  // Live Modular Expansion Preview: shifts studio slab, glass walls, columns, LED rails, & campus clearances cleanly
  const setExpansionBays = (bays: 0 | 1 | 2) => {
    const dx = bays * (layoutCfg.baySpanX * 0.5);
    const dz = bays * (layoutCfg.baySpanZ * 0.5);
    const newW = studioW + dx * 2;
    const newD = studioD + dz * 2;
    const sx = newW / studioW;
    const sz = newD / studioD;

    baseSlab.scale.set(sx, 1, sz);
    floorPlane.scale.set(sx, sz, 1);

    facadeTopBeam.scale.x = sx;
    facadeTopBeam.position.z = facadeZ + dz;
    portalGroup.position.z = facadeZ + dz;
    facadeSideGroups.forEach(({ grp, dir }) => {
      grp.position.set(dir * dx, 0, dz);
    });

    rearWallGroup.scale.x = sx;
    rearWallGroup.position.z = -dz;

    sideWallGroups.forEach(({ grp, dir }) => {
      grp.position.x = dir * dx;
      grp.scale.z = sz;
    });

    colEntries.forEach(({ col, baseCap, baseX, baseZ }) => {
      const isOuterX = Math.abs(baseX) > 12;
      const nx = isOuterX ? baseX + Math.sign(baseX) * dx : baseX;
      const nz = baseZ > 0 ? baseZ + dz : baseZ - dz;
      col.position.set(nx, wallH / 2, nz);
      baseCap.position.set(nx, 0.07, nz);
    });

    ledWalkways.updatePerimeter(
      dims.ledPerimeterHalfW + dx,
      dims.ledPerimeterFrontZ + dz,
      dims.ledPerimeterBackZ - dz
    );
    urban.setCampusExpand(dx, dz);
  };

  return {
    interactiveTargets,
    brainOrbGroup,
    brainRings: [ring1, ring2],
    employeeHighlights,
    employeeGroups,
    employeePositions,
    serverHighlights,
    serverPositions,
    volumetricGroup,
    dustPoints,
    locomotion,
    updateServerAnimations,
    setExpansionBays,
    applyUrbanMood: (preset) => {
      urban.applyMood(preset);
      ledWalkways.applyLedMood(preset);
    },
    dispose: () => {
      disposables.forEach((d) => {
        try {
          d.dispose();
        } catch {
          // ignore
        }
      });
    },
  };
}
