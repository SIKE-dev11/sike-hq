import * as THREE from 'three';
import { createRng, createSignTexture } from './terrainAndTextures';
import {
  createFoliagePbrMaterial,
  createSkyDomeMaterial,
  SceneShaderUniforms,
} from './materialsAndShaders';

type Tracker = <T extends { dispose: () => void }>(item: T) => T;

export interface UrbanCampusHandles {
  lampBulbMats: THREE.MeshBasicMaterial[];
  windowGlowMats: THREE.MeshStandardMaterial[];
  applyMood: (preset: 'golden' | 'dusk' | 'noon') => void;
  setCampusExpand: (dx: number, dz: number) => void;
  dispose: () => void;
}

/**
 * Generates a subtle procedural asphalt texture with micro-aggregate speckles and slight wear.
 */
function createAsphaltTexture(maxAnisotropy: number, repeatX: number, repeatY: number): THREE.CanvasTexture {
  const size = 256;
  const rng = createRng(808);
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#33373e';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 2400; i++) {
    const v = 38 + Math.floor(rng() * 34);
    ctx.fillStyle = `rgb(${v},${v + 1},${v + 3})`;
    ctx.fillRect(rng() * size, rng() * size, 1.5, 1.5);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Generates a clean architectural curtain-wall window grid texture for mid-rise campus buildings.
 */
function createBuildingFacadeTexture(
  baseHex: string,
  glassHex: string,
  maxAnisotropy: number,
  seed: number
): { map: THREE.CanvasTexture; emissiveMap: THREE.CanvasTexture } {
  const w = 256;
  const h = 512;
  const rng = createRng(seed);
  const aC = document.createElement('canvas');
  const eC = document.createElement('canvas');
  aC.width = eC.width = w;
  aC.height = eC.height = h;
  const a = aC.getContext('2d')!;
  const e = eC.getContext('2d')!;

  a.fillStyle = baseHex;
  a.fillRect(0, 0, w, h);
  e.fillStyle = '#000000';
  e.fillRect(0, 0, w, h);

  const cols = 6;
  const rows = 12;
  const cw = w / cols;
  const rh = h / rows;

  for (let r = 0; r < rows; r++) {
    // Architectural spandrel slab band
    a.fillStyle = 'rgba(0,0,0,0.12)';
    a.fillRect(0, r * rh, w, 5);
    for (let c = 0; c < cols; c++) {
      const px = c * cw + 6;
      const py = r * rh + 10;
      const pw = cw - 12;
      const ph = rh - 18;
      a.fillStyle = glassHex;
      a.fillRect(px, py, pw, ph);

      // Subtle random softly lit interior offices
      if (rng() > 0.56) {
        const warm = rng() > 0.35;
        e.fillStyle = warm ? 'rgba(255, 224, 166, 0.85)' : 'rgba(186, 224, 255, 0.7)';
        e.fillRect(px + 1, py + 1, pw - 2, ph - 2);
      }
    }
  }

  const map = new THREE.CanvasTexture(aC);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;

  const emissiveMap = new THREE.CanvasTexture(eC);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.anisotropy = maxAnisotropy;
  return { map, emissiveMap };
}

/**
 * Generates crisp outdoor road crosswalk stripe texture.
 */
function createOutdoorCrosswalkTex(maxAnisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 128);
  ctx.fillStyle = '#e5e7eb';
  for (let i = 0; i < 6; i++) {
    ctx.fillRect(10, 8 + i * 20, 108, 11);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Builds a rich, vibrant yet visually restrained 3D urban office campus surrounding
 * the SIKE AI Office indoor studio: sky dome, paved roads with lane markings & crosswalks,
 * sidewalks, surface parking with low-poly parked vehicles, mid-rise office buildings,
 * streetlamps, wind-animated trees/shrubs/planters, and ambient campus signage.
 */
export function buildUrbanOfficeCampus(
  scene: THREE.Scene,
  uniforms: SceneShaderUniforms,
  maxAnisotropy: number,
  track: Tracker
): UrbanCampusHandles {
  const group = new THREE.Group();
  const northGroup = new THREE.Group();
  const southGroup = new THREE.Group();
  const westGroup = new THREE.Group();
  const eastGroup = new THREE.Group();
  group.add(northGroup, southGroup, westGroup, eastGroup);
  const targetParent = (x: number, z: number): THREE.Group => {
    if (z > 12.2) return southGroup;
    if (z < -12.4) return northGroup;
    if (x < -17.5) return westGroup;
    if (x > 17.5) return eastGroup;
    return group;
  };
  const lampBulbMats: THREE.MeshBasicMaterial[] = [];
  const windowGlowMats: THREE.MeshStandardMaterial[] = [];
  const localDisposables: { dispose: () => void }[] = [];
  const localTrack = <T extends { dispose: () => void }>(item: T): T => {
    localDisposables.push(item);
    track(item);
    return item;
  };

  // 1. Dynamic atmospheric sky dome (responds coherently to Golden Hour / Twilight / Crisp Day)
  const skyGeo = track(new THREE.SphereGeometry(148, 28, 18));
  const skyMat = track(createSkyDomeMaterial(uniforms));
  group.add(new THREE.Mesh(skyGeo, skyMat));

  // 2. Vast campus ground lawn/plaza base (just below y = -0.22 studio slab skirt)
  const campusGroundMat = track(
    new THREE.MeshStandardMaterial({
      color: '#5f7350',
      roughness: 0.94,
      metalness: 0.0,
    })
  );
  const ground = new THREE.Mesh(track(new THREE.PlaneGeometry(240, 240)), campusGroundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.24;
  ground.receiveShadow = true;
  group.add(ground);

  // Raised concrete plaza sidewalk apron wrapping the SIKE studio + entrance forecourt
  const sidewalkMat = track(
    new THREE.MeshStandardMaterial({
      color: '#cbc9c3',
      roughness: 0.82,
      metalness: 0.02,
    })
  );
  const mainApron = new THREE.Mesh(track(new THREE.BoxGeometry(40.5, 0.22, 29.8)), sidewalkMat);
  mainApron.position.set(0, -0.13, -0.2);
  mainApron.receiveShadow = true;
  group.add(mainApron);

  // Central entrance walkway pavement from studio double glass doors directly to street crosswalk
  const entryWalk = new THREE.Mesh(track(new THREE.BoxGeometry(6.8, 0.23, 5.4)), sidewalkMat);
  entryWalk.position.set(0, -0.12, 13.8);
  entryWalk.receiveShadow = true;
  group.add(entryWalk);

  // 3. Paved access roads surrounding the studio block
  const asphaltTexH = track(createAsphaltTexture(maxAnisotropy, 16, 2));
  const asphaltTexV = track(createAsphaltTexture(maxAnisotropy, 2, 16));
  const roadMatH = track(new THREE.MeshStandardMaterial({ map: asphaltTexH, roughness: 0.86, metalness: 0.04 }));
  const roadMatV = track(new THREE.MeshStandardMaterial({ map: asphaltTexV, roughness: 0.86, metalness: 0.04 }));
  const dashMat = track(new THREE.MeshBasicMaterial({ color: '#e6c66a' }));
  const whiteLineMat = track(new THREE.MeshBasicMaterial({ color: '#e5e7eb' }));

  const addRoad = (x: number, z: number, w: number, d: number, horiz: boolean) => {
    const r = new THREE.Mesh(track(new THREE.PlaneGeometry(w, d)), horiz ? roadMatH : roadMatV);
    r.rotation.x = -Math.PI / 2;
    r.position.set(x, -0.21, z);
    r.receiveShadow = true;
    const rParent = targetParent(x, z);
    rParent.add(r);

    // Subtle edge lines
    if (horiz) {
      [-d / 2 + 0.22, d / 2 - 0.22].forEach((oz) => {
        const ln = new THREE.Mesh(track(new THREE.PlaneGeometry(w - 1, 0.14)), whiteLineMat);
        ln.rotation.x = -Math.PI / 2;
        ln.position.set(x, -0.2, z + oz);
        rParent.add(ln);
      });
      for (let sx = x - w / 2 + 2; sx < x + w / 2 - 2; sx += 5.2) {
        const dash = new THREE.Mesh(track(new THREE.PlaneGeometry(2.4, 0.14)), dashMat);
        dash.rotation.x = -Math.PI / 2;
        dash.position.set(sx, -0.2, z);
        rParent.add(dash);
      }
    } else {
      [-w / 2 + 0.22, w / 2 - 0.22].forEach((ox) => {
        const ln = new THREE.Mesh(track(new THREE.PlaneGeometry(0.14, d - 1)), whiteLineMat);
        ln.rotation.x = -Math.PI / 2;
        ln.position.set(x + ox, -0.2, z);
        rParent.add(ln);
      });
      for (let sz = z - d / 2 + 2; sz < z + d / 2 - 2; sz += 5.2) {
        const dash = new THREE.Mesh(track(new THREE.PlaneGeometry(0.14, 2.4)), dashMat);
        dash.rotation.x = -Math.PI / 2;
        dash.position.set(x, -0.2, sz);
        rParent.add(dash);
      }
    }
  };

  // Front boulevard (z = +18.2), Rear lane (z = -18.5), West street (x = -24.2), East street (x = +24.2)
  addRoad(0, 18.2, 146, 6.8, true);
  addRoad(0, -18.5, 146, 5.8, true);
  addRoad(-24.2, 0, 6.2, 130, false);
  addRoad(24.2, 0, 6.2, 130, false);

  // Crisp pedestrian zebra crosswalks linking double entrance doors & corner sidewalks
  const xwalkTex = track(createOutdoorCrosswalkTex(maxAnisotropy));
  const xwalkMat = track(
    new THREE.MeshBasicMaterial({ map: xwalkTex, transparent: true, opacity: 0.92 })
  );
  const addRoadCrosswalk = (x: number, z: number, w: number, d: number, rotZ = 0) => {
    const m = new THREE.Mesh(track(new THREE.PlaneGeometry(w, d)), xwalkMat);
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = rotZ;
    m.position.set(x, -0.19, z);
    targetParent(x, z).add(m);
  };
  addRoadCrosswalk(0, 18.2, 4.4, 6.2, 0); // Centered straight out from SIKE double entrance doors!
  addRoadCrosswalk(-24.2, 11.4, 5.8, 3.6, Math.PI / 2);
  addRoadCrosswalk(24.2, 11.4, 5.8, 3.6, Math.PI / 2);
  addRoadCrosswalk(-24.2, -11.4, 5.8, 3.6, Math.PI / 2);
  addRoadCrosswalk(24.2, -11.4, 5.8, 3.6, Math.PI / 2);

  // 4. Surface Parking Lots with neatly striped stalls & low-poly parked vehicles
  const parkingLots: { x: number; z: number; w: number; d: number; stalls: number; orient: 'front' | 'side' }[] = [
    { x: -12.5, z: 27.6, w: 18.5, d: 9.8, stalls: 6, orient: 'front' },
    { x: 12.5, z: 27.6, w: 18.5, d: 9.8, stalls: 6, orient: 'front' },
  ];

  const carBodyColors = ['#dce2e8', '#2b3b52', '#70343a', '#48594f', '#3d4147', '#c4a87e', '#325a7a'];
  const carGlassMat = track(
    new THREE.MeshPhysicalMaterial({ color: '#1b2636', roughness: 0.14, metalness: 0.3, clearcoat: 0.9 })
  );
  const wheelMat = track(new THREE.MeshStandardMaterial({ color: '#181a1f', roughness: 0.9 }));
  const headMat = track(new THREE.MeshBasicMaterial({ color: '#fef3c7' }));
  const tailMat = track(new THREE.MeshBasicMaterial({ color: '#ef4444' }));

  const carBodyGeo = track(new THREE.BoxGeometry(1.78, 0.56, 3.85));
  const carCabinGeo = track(new THREE.BoxGeometry(1.56, 0.48, 2.1));
  const wheelGeo = track(new THREE.CylinderGeometry(0.3, 0.3, 0.22, 10));
  wheelGeo.rotateZ(Math.PI / 2);

  const addLowPolyCar = (x: number, z: number, rotY: number, colorHex: string) => {
    const cg = new THREE.Group();
    cg.position.set(x, -0.18, z);
    cg.rotation.y = rotY;
    const bMat = track(new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.32, metalness: 0.45 }));
    const body = new THREE.Mesh(carBodyGeo, bMat);
    body.position.y = 0.52;
    body.castShadow = true;
    cg.add(body);
    const cabin = new THREE.Mesh(carCabinGeo, carGlassMat);
    cabin.position.set(0, 0.98, -0.16);
    cabin.castShadow = true;
    cg.add(cabin);
    [
      [-0.86, 0.3, 1.2],
      [0.86, 0.3, 1.2],
      [-0.86, 0.3, -1.2],
      [0.86, 0.3, -1.2],
    ].forEach(([wx, wy, wz]) => {
      const wh = new THREE.Mesh(wheelGeo, wheelMat);
      wh.position.set(wx, wy, wz);
      cg.add(wh);
    });
    [-0.6, 0.6].forEach((lx) => {
      const hl = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 0.12, 0.06)), headMat);
      hl.position.set(lx, 0.58, 1.93);
      const tl = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 0.12, 0.06)), tailMat);
      tl.position.set(lx, 0.58, -1.93);
      cg.add(hl, tl);
    });
    southGroup.add(cg);
  };

  const rng = createRng(5521);
  parkingLots.forEach((lot) => {
    const lotPad = new THREE.Mesh(track(new THREE.PlaneGeometry(lot.w, lot.d)), roadMatH);
    lotPad.rotation.x = -Math.PI / 2;
    lotPad.position.set(lot.x, -0.2, lot.z);
    lotPad.receiveShadow = true;
    southGroup.add(lotPad);

    const curb = new THREE.Mesh(track(new THREE.BoxGeometry(lot.w + 0.8, 0.18, lot.d + 0.8)), sidewalkMat);
    curb.position.set(lot.x, -0.29, lot.z);
    southGroup.add(curb);

    const stallW = lot.w / lot.stalls;
    for (let i = 0; i <= lot.stalls; i++) {
      const sx = lot.x - lot.w / 2 + i * stallW;
      const line = new THREE.Mesh(track(new THREE.PlaneGeometry(0.11, 5.2)), whiteLineMat);
      line.rotation.x = -Math.PI / 2;
      line.position.set(sx, -0.18, lot.z + 1.4);
      southGroup.add(line);
    }

    for (let i = 0; i < lot.stalls; i++) {
      if (rng() > 0.25) {
        const cx = lot.x - lot.w / 2 + (i + 0.5) * stallW;
        const cCol = carBodyColors[Math.floor(rng() * carBodyColors.length)];
        addLowPolyCar(cx, lot.z + 1.4, rng() > 0.5 ? 0 : Math.PI, cCol);
      }
    }
  });

  // 5. Neighboring Mid-Rise Modern Office Buildings framing the horizon cleanly
  // (Kept outside all 3 bird's-eye camera sightlines!)
  const midRiseSpecs: { x: number; z: number; w: number; h: number; d: number; base: string; glass: string }[] = [
    { x: -38, z: -30, w: 14, h: 19, d: 11, base: '#c5c1b8', glass: '#4f6d8a' },
    { x: -16, z: -35, w: 18, h: 24, d: 12, base: '#9da5ad', glass: '#3f5a75' },
    { x: 9, z: -34, w: 16, h: 17, d: 11, base: '#cfc4b4', glass: '#587085' },
    { x: 34, z: -31, w: 15, h: 22, d: 12, base: '#8e98a4', glass: '#384f68' },
    { x: -40, z: -6, w: 12, h: 14, d: 16, base: '#b9b4ab', glass: '#4b657d' },
    { x: -42, z: 18, w: 14, h: 12, d: 14, base: '#a5abb2', glass: '#465e75' },
    { x: 40, z: -5, w: 12, h: 15, d: 15, base: '#c6bfb2', glass: '#526b82' },
    { x: 42, z: 20, w: 15, h: 13, d: 14, base: '#979fa8', glass: '#3c536a' },
    { x: -30, z: 42, w: 16, h: 11, d: 11, base: '#bbb5aa', glass: '#4b6177' },
    { x: 28, z: 44, w: 18, h: 12, d: 12, base: '#a1a8b0', glass: '#42586e' },
  ];

  midRiseSpecs.forEach((b, idx) => {
    const { map, emissiveMap } = createBuildingFacadeTexture(b.base, b.glass, maxAnisotropy, 900 + idx * 17);
    track(map);
    track(emissiveMap);
    const fMat = track(
      new THREE.MeshStandardMaterial({
        map,
        emissiveMap,
        emissive: '#ffe2ad',
        emissiveIntensity: 0.22,
        roughness: 0.55,
        metalness: 0.16,
      })
    );
    windowGlowMats.push(fMat);

    const roofMat = track(new THREE.MeshStandardMaterial({ color: '#696e75', roughness: 0.85 }));
    const tower = new THREE.Mesh(
      track(new THREE.BoxGeometry(b.w, b.h, b.d)),
      [fMat, fMat, roofMat, roofMat, fMat, fMat]
    );
    tower.position.set(b.x, b.h / 2 - 0.24, b.z);
    tower.castShadow = true;
    tower.receiveShadow = true;
    const bParent = targetParent(b.x, b.z);
    bParent.add(tower);

    // Subtle rooftop mechanical penthouse
    const pent = new THREE.Mesh(track(new THREE.BoxGeometry(b.w * 0.45, 2.1, b.d * 0.42)), roofMat);
    pent.position.set(b.x, b.h + 0.8, b.z);
    bParent.add(pent);
  });

  // 6. Sidewalk Streetlamps (InstancedMesh: 33 meshes -> 3 draw calls; brightens in Twilight mode)
  const poleMat = localTrack(new THREE.MeshStandardMaterial({ color: '#272d38', roughness: 0.45, metalness: 0.72 }));
  const poleGeo = localTrack(new THREE.CylinderGeometry(0.08, 0.1, 4.4, 8));
  const armGeo = localTrack(new THREE.BoxGeometry(0.9, 0.08, 0.1));
  const bulbMat = localTrack(new THREE.MeshBasicMaterial({ color: '#ffe8b8' }));
  lampBulbMats.push(bulbMat);
  const bulbGeo = localTrack(new THREE.BoxGeometry(0.45, 0.08, 0.16));

  const lampCoords: [number, number, number][] = [
    [-16.5, 14.3, 0], [-6.5, 14.3, 0], [6.5, 14.3, 0], [16.5, 14.3, 0],
    [-20.4, -7.5, Math.PI / 2], [-20.4, 5.5, Math.PI / 2],
    [20.4, -7.5, -Math.PI / 2], [20.4, 5.5, -Math.PI / 2],
    [-14.5, 22.4, Math.PI], [0, 22.4, Math.PI], [14.5, 22.4, Math.PI],
  ];
  const lampPolesInst = new THREE.InstancedMesh(poleGeo, poleMat, lampCoords.length);
  const lampArmsInst = new THREE.InstancedMesh(armGeo, poleMat, lampCoords.length);
  const lampBulbsInst = new THREE.InstancedMesh(bulbGeo, bulbMat, lampCoords.length);
  lampPolesInst.castShadow = true;

  const _lampDummy = new THREE.Object3D();
  const _lampParentMat = new THREE.Matrix4();
  const _lampLocalMat = new THREE.Matrix4();
  const _lampQuat = new THREE.Quaternion();
  const _lampPos = new THREE.Vector3();
  const _lampScale = new THREE.Vector3(1, 1, 1);
  const _lampEuler = new THREE.Euler();

  const updateLampInstances = (dx: number, dz: number) => {
    lampCoords.forEach(([lx, lz, rot], i) => {
      const ox = lx < -17.5 ? -dx : lx > 17.5 ? dx : 0;
      const oz = lz > 12.2 ? dz : lz < -12.4 ? -dz : 0;
      _lampEuler.set(0, rot, 0);
      _lampQuat.setFromEuler(_lampEuler);
      _lampPos.set(lx + ox, -0.18, lz + oz);
      _lampParentMat.compose(_lampPos, _lampQuat, _lampScale);

      _lampDummy.position.set(0, 2.2, 0);
      _lampDummy.rotation.set(0, 0, 0);
      _lampDummy.updateMatrix();
      _lampLocalMat.multiplyMatrices(_lampParentMat, _lampDummy.matrix);
      lampPolesInst.setMatrixAt(i, _lampLocalMat);

      _lampDummy.position.set(0, 4.35, 0.35);
      _lampDummy.rotation.set(0, Math.PI / 2, 0);
      _lampDummy.updateMatrix();
      _lampLocalMat.multiplyMatrices(_lampParentMat, _lampDummy.matrix);
      lampArmsInst.setMatrixAt(i, _lampLocalMat);

      _lampDummy.position.set(0, 4.28, 0.65);
      _lampDummy.rotation.set(0, 0, 0);
      _lampDummy.updateMatrix();
      _lampLocalMat.multiplyMatrices(_lampParentMat, _lampDummy.matrix);
      lampBulbsInst.setMatrixAt(i, _lampLocalMat);
    });
    lampPolesInst.instanceMatrix.needsUpdate = true;
    lampArmsInst.instanceMatrix.needsUpdate = true;
    lampBulbsInst.instanceMatrix.needsUpdate = true;
    lampPolesInst.computeBoundingSphere();
    lampArmsInst.computeBoundingSphere();
    lampBulbsInst.computeBoundingSphere();
  };
  updateLampInstances(0, 0);
  group.add(lampPolesInst, lampArmsInst, lampBulbsInst);

  // 7. Instanced Campus Trees & Shrubs with Wind Sway + SSS Backlighting
  const treeCoords: [number, number][] = [
    [-19.2, 13.0], [-14.0, 13.4], [-9.2, 13.4], [9.2, 13.4], [14.0, 13.4], [19.2, 13.0],
    [-19.6, -13.6], [19.6, -13.6], [-19.6, 0], [19.6, 0],
    [-28.8, -14], [-28.8, -2], [-28.8, 12], [28.8, -14], [28.8, -2], [28.8, 12],
    [-2.5, 27.6], [2.5, 27.6], [-23.5, 27.6], [23.5, 27.6],
    [-10, -24.2], [0, -24.2], [10, -24.2], [-21, -24.2], [21, -24.2],
  ];

  const trunkGeo = track(new THREE.CylinderGeometry(0.14, 0.24, 2.5, 7));
  trunkGeo.translate(0, 1.25, 0);
  const trunkMat = track(new THREE.MeshStandardMaterial({ color: '#584130', roughness: 0.92 }));
  const canopyGeo = track(new THREE.DodecahedronGeometry(1.35, 1));
  canopyGeo.scale(1.0, 1.22, 1.0);
  canopyGeo.translate(0, 3.0, 0);
  const canopyMat = track(createFoliagePbrMaterial(uniforms, '#4c7538', '#ffe07d'));

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCoords.length);
  const canopies = new THREE.InstancedMesh(canopyGeo, canopyMat, treeCoords.length);
  trunks.castShadow = true;
  canopies.castShadow = true;
  canopies.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  treeCoords.forEach(([tx, tz], i) => {
    const s = 0.78 + rng() * 0.42;
    dummy.position.set(tx, -0.18, tz);
    dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    dummy.scale.set(s, s * (0.9 + rng() * 0.25), s);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);
    canopies.setMatrixAt(i, dummy.matrix);
    tint.setHSL(0.26 + (rng() - 0.5) * 0.06, 0.36 + rng() * 0.12, 0.3 + rng() * 0.1);
    canopies.setColorAt(i, tint);
  });
  trunks.instanceMatrix.needsUpdate = true;
  canopies.instanceMatrix.needsUpdate = true;
  if (canopies.instanceColor) canopies.instanceColor.needsUpdate = true;
  canopies.frustumCulled = false;
  group.add(trunks, canopies);

  // Exterior concrete planter boxes flanking the centered glass entrance facade
  const planterGeo = track(new THREE.BoxGeometry(2.6, 0.62, 0.9));
  const shrubGeo = track(new THREE.IcosahedronGeometry(0.46, 1));
  shrubGeo.scale(1.2, 0.75, 1.0);
  const shrubMat = track(createFoliagePbrMaterial(uniforms, '#3e6e42', '#9ee6a8'));

  [[-5.2, 12.6], [5.2, 12.6], [-11.4, 12.6], [11.4, 12.6]].forEach(([px, pz]) => {
    const box = new THREE.Mesh(planterGeo, sidewalkMat);
    box.position.set(px, 0.18, pz);
    box.castShadow = true;
    box.receiveShadow = true;
    southGroup.add(box);
    [-0.75, 0, 0.75].forEach((ox) => {
      const sh = new THREE.Mesh(shrubGeo, shrubMat);
      sh.position.set(px + ox, 0.66, pz);
      sh.castShadow = true;
      southGroup.add(sh);
    });
  });

  // 8. Subtle Ambient Campus Wayfinding Signage
  const addCampusSign = (x: number, z: number, title: string, sub: string, accent: string, rotY = 0) => {
    const sg = new THREE.Group();
    sg.position.set(x, -0.14, z);
    sg.rotation.y = rotY;
    const base = new THREE.Mesh(track(new THREE.BoxGeometry(2.8, 0.35, 0.42)), poleMat);
    base.position.y = 0.18;
    const tex = track(createSignTexture(title, sub, '#121826', accent, maxAnisotropy, 512, 140));
    const face = new THREE.Mesh(
      track(new THREE.BoxGeometry(2.6, 0.95, 0.14)),
      track(
        new THREE.MeshStandardMaterial({
          map: tex,
          roughness: 0.35,
          emissive: '#ffffff',
          emissiveMap: tex,
          emissiveIntensity: 0.25,
        })
      )
    );
    face.position.y = 0.85;
    face.castShadow = true;
    sg.add(base, face);
    targetParent(x, z).add(sg);
  };
  addCampusSign(-4.8, 14.3, 'SIKE TECH PARK', 'MAIN ENTRY · BUILDING A', '#38bdf8', 0);
  addCampusSign(5.6, 22.8, 'VISITOR PARKING', 'EAST & WEST LOTS', '#fbbf24', Math.PI);

  scene.add(group);

  const applyMood = (preset: 'golden' | 'dusk' | 'noon') => {
    const isDusk = preset === 'dusk';
    const isNoon = preset === 'noon';
    windowGlowMats.forEach((m) => {
      m.emissiveIntensity = isDusk ? 0.92 : isNoon ? 0.08 : 0.28;
    });
    lampBulbMats.forEach((m) => {
      m.color.set(isDusk ? '#ffd27a' : isNoon ? '#cbd5e1' : '#ffe8b8');
    });
    campusGroundMat.color.set(isDusk ? '#2d3b2e' : isNoon ? '#678055' : '#5f7350');
  };

  // Shift surrounding roads, parking, mid-rises, planters & lamps cleanly outward when modular bays expand
  const setCampusExpand = (dx: number, dz: number) => {
    mainApron.scale.set((40.5 + dx * 2) / 40.5, 1, (29.8 + dz * 2) / 29.8);
    entryWalk.position.z = 13.8 + dz;
    southGroup.position.z = dz;
    northGroup.position.z = -dz;
    westGroup.position.x = -dx;
    eastGroup.position.x = dx;

    // Also shift outer instanced trees smoothly outside the expanded footprint
    treeCoords.forEach(([tx, tz], i) => {
      const s = 0.78 + ((i * 37) % 100) / 100 * 0.42;
      const ox = tx < -17.5 ? -dx : tx > 17.5 ? dx : 0;
      const oz = tz > 12.2 ? dz : tz < -12.4 ? -dz : 0;
      dummy.position.set(tx + ox, -0.18, tz + oz);
      dummy.rotation.set(0, ((i * 73) % 360) * (Math.PI / 180), 0);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);
      canopies.setMatrixAt(i, dummy.matrix);
    });
    trunks.instanceMatrix.needsUpdate = true;
    canopies.instanceMatrix.needsUpdate = true;
    updateLampInstances(dx, dz);
  };

  const dispose = () => {
    group.parent?.remove(group);
    lampPolesInst.dispose();
    lampArmsInst.dispose();
    lampBulbsInst.dispose();
    localDisposables.forEach((d) => {
      try {
        d.dispose();
      } catch {
        // ignore
      }
    });
  };

  return { lampBulbMats, windowGlowMats, applyMood, setCampusExpand, dispose };
}
