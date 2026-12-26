import * as THREE from 'three';

/**
 * Deterministic PRNG (Mulberry32) so terrain, erosion, foliage, and textures
 * are consistent across mounts with zero external asset requests.
 */
export function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2(ix: number, iz: number): number {
  let n = Math.imul(ix, 374761393) + Math.imul(iz, 668265263);
  n = (n ^ (n >>> 13)) | 0;
  n = Math.imul(n, 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export function valueNoise2D(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

export function fbm2D(x: number, z: number, octaves = 5): number {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    value += amp * valueNoise2D(x * freq, z * freq);
    norm += amp;
    freq *= 2.04;
    amp *= 0.5;
  }
  return value / norm;
}

export interface ErodedTerrainData {
  geometry: THREE.BufferGeometry;
  size: number;
  segments: number;
  waterLevel: number;
  groundHeightAt: (x: number, z: number) => number;
}

/**
 * Generates an expansive surrounding valley heightfield with real particle-based
 * hydraulic erosion carving natural drainage gullies around the flattened campus plateau.
 */
export function buildErodedTerrain(size = 128, segments = 128): ErodedTerrainData {
  const grid = segments + 1;
  const heights = new Float32Array(grid * grid);
  const half = size * 0.5;
  const cell = size / segments;
  const waterLevel = -0.58;

  // Base terrain height with natural valley bowl framing the SIKE campus plateau
  for (let gz = 0; gz < grid; gz++) {
    const wz = gz * cell - half;
    for (let gx = 0; gx < grid; gx++) {
      const wx = gx * cell - half;
      const dist = Math.hypot(wx * 0.86, wz * 1.04);

      // Campus plateau stays flat near center; surrounding ridges rise organically
      const ridgeMask = smoothstep(18, 42, dist);
      const backMountain = smoothstep(-8, -56, wz) * 14.5;
      const farRing = smoothstep(32, 64, dist) * 10.5;

      // Reflecting pool basin carved in front of the campus entrance
      const basinMask =
        (1 - smoothstep(15, 22, Math.abs(wx))) *
        smoothstep(10.2, 12.2, wz) *
        (1 - smoothstep(19.5, 23.5, wz));

      const sideStreamL =
        Math.exp(-Math.pow((wx + 20.5) / 3.8, 2)) *
        smoothstep(-10, -2, wz) *
        (1 - smoothstep(19, 25, wz));
      const sideStreamR =
        Math.exp(-Math.pow((wx - 20.5) / 3.8, 2)) *
        smoothstep(-10, -2, wz) *
        (1 - smoothstep(19, 25, wz));

      const macro = (fbm2D(wx * 0.045 + 11.3, wz * 0.045 - 7.1, 5) - 0.35) * 9.5;
      const ridged = (1 - Math.abs(fbm2D(wx * 0.075 - 4.2, wz * 0.075 + 8.7, 4) * 2 - 1)) * 5.2;

      let h = -0.08 + ridgeMask * (macro + ridged * 0.72) + backMountain + farRing;
      // Carve water basin cleanly below water level
      h -= basinMask * 1.38;
      h -= (sideStreamL + sideStreamR) * 1.15;

      // Keep the architectural campus footprint smoothly seated
      const campusBox =
        (1 - smoothstep(14.5, 19.2, Math.abs(wx))) *
        (1 - smoothstep(10.6, 14.5, Math.abs(wz + 1.0)));
      h = h * (1 - campusBox * 0.96) + -0.08 * (campusBox * 0.96);

      heights[gz * grid + gx] = h;
    }
  }

  // Droplet-based hydraulic erosion pass (carves gullies & deposits valley sediment)
  const rng = createRng(20261226);
  const droplets = 4800;
  const inertia = 0.22;
  const sedimentCapacityFactor = 4.2;
  const minSedimentCapacity = 0.01;
  const erodeSpeed = 0.32;
  const depositSpeed = 0.28;
  const evaporateSpeed = 0.02;
  const gravity = 4.0;
  const maxSteps = 34;

  const sampleHeightAndGrad = (px: number, pz: number) => {
    const gx = Math.floor(px);
    const gz = Math.floor(pz);
    const fx = px - gx;
    const fz = pz - gz;
    const i00 = gz * grid + gx;
    const h00 = heights[i00];
    const h10 = heights[i00 + 1];
    const h01 = heights[i00 + grid];
    const h11 = heights[i00 + grid + 1];
    const gradX = (h10 - h00) * (1 - fz) + (h11 - h01) * fz;
    const gradZ = (h01 - h00) * (1 - fx) + (h11 - h10) * fx;
    const h = h00 * (1 - fx) * (1 - fz) + h10 * fx * (1 - fz) + h01 * (1 - fx) * fz + h11 * fx * fz;
    return { h, gradX, gradZ };
  };

  for (let d = 0; d < droplets; d++) {
    let px = 2 + rng() * (grid - 5);
    let pz = 2 + rng() * (grid - 5);
    let dirX = 0;
    let dirZ = 0;
    let speed = 1.0;
    let water = 1.0;
    let sediment = 0.0;

    for (let s = 0; s < maxSteps; s++) {
      const gx = Math.floor(px);
      const gz = Math.floor(pz);
      if (gx < 1 || gz < 1 || gx >= grid - 2 || gz >= grid - 2) break;

      const wx = px * cell - half;
      const wz = pz * cell - half;
      // Preserve flat building footprint from erosion carving
      if (Math.abs(wx) < 15.6 && wz > -13.2 && wz < 10.6) break;

      const fx = px - gx;
      const fz = pz - gz;
      const { h: oldH, gradX, gradZ } = sampleHeightAndGrad(px, pz);

      dirX = dirX * inertia - gradX * (1 - inertia);
      dirZ = dirZ * inertia - gradZ * (1 - inertia);
      const len = Math.hypot(dirX, dirZ);
      if (len < 1e-5) break;
      dirX /= len;
      dirZ /= len;

      const nx = px + dirX;
      const nz = pz + dirZ;
      if (nx < 1 || nz < 1 || nx >= grid - 2 || nz >= grid - 2) break;

      const { h: newH } = sampleHeightAndGrad(nx, nz);
      const deltaH = newH - oldH;
      const cap = Math.max(-deltaH * speed * water * sedimentCapacityFactor, minSedimentCapacity);
      const idx = gz * grid + gx;

      if (sediment > cap || deltaH > 0) {
        const deposit = deltaH > 0 ? Math.min(deltaH, sediment) : (sediment - cap) * depositSpeed;
        sediment -= deposit;
        heights[idx] += deposit * (1 - fx) * (1 - fz);
        heights[idx + 1] += deposit * fx * (1 - fz);
        heights[idx + grid] += deposit * (1 - fx) * fz;
        heights[idx + grid + 1] += deposit * fx * fz;
      } else {
        const erode = Math.min((cap - sediment) * erodeSpeed, -deltaH);
        const e00 = erode * (1 - fx) * (1 - fz);
        const e10 = erode * fx * (1 - fz);
        const e01 = erode * (1 - fx) * fz;
        const e11 = erode * fx * fz;
        heights[idx] -= e00;
        heights[idx + 1] -= e10;
        heights[idx + grid] -= e01;
        heights[idx + grid + 1] -= e11;
        sediment += erode;
      }

      speed = Math.sqrt(Math.max(0.05, speed * speed + deltaH * gravity));
      water *= 1 - evaporateSpeed;
      px = nx;
      pz = nz;
    }
  }

  // Bilinear height sampler for seating foliage, boulders, and props flush on ground
  const groundHeightAt = (x: number, z: number): number => {
    const px = Math.max(0, Math.min(grid - 1.001, (x + half) / cell));
    const pz = Math.max(0, Math.min(grid - 1.001, (z + half) / cell));
    const gx = Math.floor(px);
    const gz = Math.floor(pz);
    const fx = px - gx;
    const fz = pz - gz;
    const i00 = gz * grid + gx;
    return (
      heights[i00] * (1 - fx) * (1 - fz) +
      heights[i00 + 1] * fx * (1 - fz) +
      heights[i00 + grid] * (1 - fx) * fz +
      heights[i00 + grid + 1] * fx * fz
    );
  };

  // Build indexed terrain BufferGeometry with slope/elevation vertex colors
  const positions = new Float32Array(grid * grid * 3);
  const uvs = new Float32Array(grid * grid * 2);
  const colors = new Float32Array(grid * grid * 3);
  const indices: number[] = [];

  for (let gz = 0; gz < grid; gz++) {
    const wz = gz * cell - half;
    for (let gx = 0; gx < grid; gx++) {
      const wx = gx * cell - half;
      const idx = gz * grid + gx;
      positions[idx * 3] = wx;
      positions[idx * 3 + 1] = heights[idx];
      positions[idx * 3 + 2] = wz;
      uvs[idx * 2] = (gx / segments) * 14;
      uvs[idx * 2 + 1] = (gz / segments) * 14;
    }
  }

  for (let gz = 0; gz < segments; gz++) {
    for (let gx = 0; gx < segments; gx++) {
      const a = gz * grid + gx;
      const b = a + 1;
      const c = a + grid;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  // Compute physically inspired slope & height material tints (wet stone, mossy meadow, limestone cliff)
  const normals = geometry.attributes.normal as THREE.BufferAttribute;
  const colSand = new THREE.Color('#8f7e63');
  const colWet = new THREE.Color('#4a463c');
  const colGrass = new THREE.Color('#4f6b3c');
  const colDryGrass = new THREE.Color('#7b7345');
  const colCliff = new THREE.Color('#6a6258');
  const colHigh = new THREE.Color('#8f8474');
  const tempCol = new THREE.Color();

  for (let i = 0; i < grid * grid; i++) {
    const x = positions[i * 3];
    const y = positions[i * 3 + 1];
    const z = positions[i * 3 + 2];
    const ny = normals.getY(i);
    const slope = 1 - Math.max(0, Math.min(1, ny));
    const micro = (fbm2D(x * 0.25 + 3.1, z * 0.25 - 2.4, 3) - 0.5) * 0.14;

    if (y < waterLevel + 0.12) {
      tempCol.copy(colWet).lerp(colSand, smoothstep(waterLevel - 0.5, waterLevel + 0.12, y));
    } else {
      tempCol.copy(colGrass).lerp(colDryGrass, smoothstep(1.5, 9.0, y) * 0.65 + micro);
    }

    // Steep eroded gully walls reveal warm sandstone/limestone rock strata
    const rockFactor = smoothstep(0.18, 0.48, slope);
    tempCol.lerp(colCliff, rockFactor);
    tempCol.lerp(colHigh, smoothstep(8.5, 19.0, y) * 0.55);

    colors[i * 3] = Math.max(0, Math.min(1, tempCol.r + micro * 0.35));
    colors[i * 3 + 1] = Math.max(0, Math.min(1, tempCol.g + micro * 0.35));
    colors[i * 3 + 2] = Math.max(0, Math.min(1, tempCol.b + micro * 0.25));
  }

  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return { geometry, size, segments, waterLevel, groundHeightAt };
}

/**
 * Helper to generate a linear normal map from a grayscale height canvas using Sobel filtering.
 */
function buildNormalMapFromCanvas(heightCanvas: HTMLCanvasElement, strength = 2.0): THREE.CanvasTexture {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const hCtx = heightCanvas.getContext('2d')!;
  const src = hCtx.getImageData(0, 0, w, h).data;

  const outCanvas = document.createElement('canvas');
  outCanvas.width = w;
  outCanvas.height = h;
  const oCtx = outCanvas.getContext('2d')!;
  const dst = oCtx.createImageData(w, h);

  const sample = (x: number, y: number) => {
    const cx = (x + w) % w;
    const cy = (y + h) % h;
    return src[(cy * w + cx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx =
        (sample(x + 1, y - 1) + 2 * sample(x + 1, y) + sample(x + 1, y + 1) -
          (sample(x - 1, y - 1) + 2 * sample(x - 1, y) + sample(x - 1, y + 1))) *
        strength;
      const dy =
        (sample(x - 1, y + 1) + 2 * sample(x, y + 1) + sample(x + 1, y + 1) -
          (sample(x - 1, y - 1) + 2 * sample(x, y - 1) + sample(x + 1, y - 1))) *
        strength;
      const nz = 1.0;
      const invLen = 1 / Math.hypot(dx, dy, nz);
      const i = (y * w + x) * 4;
      dst.data[i] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      dst.data[i + 1] = Math.round((-dy * invLen * 0.5 + 0.5) * 255);
      dst.data[i + 2] = Math.round((nz * invLen * 0.5 + 0.5) * 255);
      dst.data[i + 3] = 255;
    }
  }
  oCtx.putImageData(dst, 0, 0);
  const tex = new THREE.CanvasTexture(outCanvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export interface PbrTextureSet {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
}

function finalizeSet(
  albedoCanvas: HTMLCanvasElement,
  roughCanvas: HTMLCanvasElement,
  heightCanvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  maxAnisotropy: number,
  normalStrength = 2.0
): PbrTextureSet {
  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(repeatX, repeatY);
  map.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(repeatX, repeatY);
  roughnessMap.anisotropy = maxAnisotropy;

  const normalMap = buildNormalMapFromCanvas(heightCanvas, normalStrength);
  normalMap.repeat.set(repeatX, repeatY);
  normalMap.anisotropy = maxAnisotropy;

  return { map, roughnessMap, normalMap };
}

/** Architectural travertine/concrete tiles with mortar seams, wear, and micro-scratches. */
export function createStoneTileTextures(maxAnisotropy: number, repeatX = 4, repeatY = 4): PbrTextureSet {
  const size = 256;
  const rng = createRng(101);
  const aC = document.createElement('canvas');
  const rC = document.createElement('canvas');
  const hC = document.createElement('canvas');
  aC.width = rC.width = hC.width = size;
  aC.height = rC.height = hC.height = size;
  const a = aC.getContext('2d')!;
  const r = rC.getContext('2d')!;
  const h = hC.getContext('2d')!;

  a.fillStyle = '#c9bfaf';
  a.fillRect(0, 0, size, size);
  r.fillStyle = '#9c9c9c';
  r.fillRect(0, 0, size, size);
  h.fillStyle = '#cccccc';
  h.fillRect(0, 0, size, size);

  const tiles = 4;
  const ts = size / tiles;
  for (let ty = 0; ty < tiles; ty++) {
    for (let tx = 0; tx < tiles; tx++) {
      const shade = 192 + Math.floor((rng() - 0.5) * 24);
      a.fillStyle = `rgb(${shade}, ${shade - 8}, ${shade - 22})`;
      a.fillRect(tx * ts + 2, ty * ts + 2, ts - 4, ts - 4);
      const rg = 115 + Math.floor(rng() * 58);
      r.fillStyle = `rgb(${rg},${rg},${rg})`;
      r.fillRect(tx * ts + 2, ty * ts + 2, ts - 4, ts - 4);
      h.fillStyle = `rgb(${195 + Math.floor(rng() * 28)},200,200)`;
      h.fillRect(tx * ts + 2, ty * ts + 2, ts - 4, ts - 4);
    }
  }

  // Fine mineral pitting, grime speckles, and subtle hairline scratches
  for (let i = 0; i < 900; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const rad = 0.6 + rng() * 2.2;
    const dark = rng() > 0.5;
    a.fillStyle = dark ? 'rgba(92,82,70,0.09)' : 'rgba(245,238,225,0.08)';
    a.fillRect(x, y, rad, rad);
    r.fillStyle = dark ? 'rgba(235,235,235,0.16)' : 'rgba(60,60,60,0.12)';
    r.fillRect(x, y, rad, rad);
    h.fillStyle = dark ? 'rgba(110,110,110,0.15)' : 'rgba(235,235,235,0.12)';
    h.fillRect(x, y, rad, rad);
  }
  for (let i = 0; i < 24; i++) {
    a.strokeStyle = 'rgba(72,64,54,0.14)';
    a.lineWidth = 0.7;
    a.beginPath();
    const x = rng() * size;
    const y = rng() * size;
    a.moveTo(x, y);
    a.lineTo(x + (rng() - 0.5) * 44, y + (rng() - 0.5) * 44);
    a.stroke();
  }

  // Recessed grout lines
  a.strokeStyle = 'rgba(78,70,62,0.72)';
  a.lineWidth = 3;
  r.strokeStyle = '#ececec';
  r.lineWidth = 3;
  h.strokeStyle = '#383838';
  h.lineWidth = 3;
  for (let i = 0; i <= tiles; i++) {
    const p = i * ts;
    a.beginPath(); a.moveTo(p, 0); a.lineTo(p, size); a.stroke();
    a.beginPath(); a.moveTo(0, p); a.lineTo(size, p); a.stroke();
    r.beginPath(); r.moveTo(p, 0); r.lineTo(p, size); r.stroke();
    r.beginPath(); r.moveTo(0, p); r.lineTo(size, p); r.stroke();
    h.beginPath(); h.moveTo(p, 0); h.lineTo(p, size); h.stroke();
    h.beginPath(); h.moveTo(0, p); h.lineTo(size, p); h.stroke();
  }

  return finalizeSet(aC, rC, hC, repeatX, repeatY, maxAnisotropy, 2.2);
}

/** Warm walnut timber deck planks with grain, knots, and seam imperfections. */
export function createTimberDeckTextures(maxAnisotropy: number, repeatX = 3, repeatY = 3): PbrTextureSet {
  const size = 256;
  const rng = createRng(202);
  const aC = document.createElement('canvas');
  const rC = document.createElement('canvas');
  const hC = document.createElement('canvas');
  aC.width = rC.width = hC.width = size;
  aC.height = rC.height = hC.height = size;
  const a = aC.getContext('2d')!;
  const r = rC.getContext('2d')!;
  const h = hC.getContext('2d')!;

  const planks = 6;
  const ph = size / planks;
  for (let p = 0; p < planks; p++) {
    const baseR = 118 + Math.floor((rng() - 0.5) * 26);
    const baseG = 78 + Math.floor((rng() - 0.5) * 18);
    const baseB = 46 + Math.floor((rng() - 0.5) * 12);
    a.fillStyle = `rgb(${baseR},${baseG},${baseB})`;
    a.fillRect(0, p * ph, size, ph);
    const rg = 100 + Math.floor(rng() * 55);
    r.fillStyle = `rgb(${rg},${rg},${rg})`;
    r.fillRect(0, p * ph, size, ph);
    h.fillStyle = `rgb(${180 + Math.floor(rng() * 30)},180,180)`;
    h.fillRect(0, p * ph, size, ph);

    for (let g = 0; g < 18; g++) {
      const yy = p * ph + rng() * ph;
      a.strokeStyle = `rgba(48,28,14,${0.08 + rng() * 0.14})`;
      a.lineWidth = 0.8 + rng() * 1.2;
      a.beginPath();
      a.moveTo(0, yy);
      a.bezierCurveTo(size * 0.3, yy + (rng() - 0.5) * 5, size * 0.7, yy + (rng() - 0.5) * 5, size, yy);
      a.stroke();
      h.strokeStyle = 'rgba(130,130,130,0.22)';
      h.beginPath();
      h.moveTo(0, yy);
      h.lineTo(size, yy);
      h.stroke();
    }

    // Plank seam
    a.fillStyle = '#2d1c10';
    a.fillRect(0, p * ph, size, 2);
    r.fillStyle = '#f0f0f0';
    r.fillRect(0, p * ph, size, 2);
    h.fillStyle = '#2c2c2c';
    h.fillRect(0, p * ph, size, 2);
  }
  return finalizeSet(aC, rC, hC, repeatX, repeatY, maxAnisotropy, 1.9);
}

/** Brushed dark anodized bronze metal with fine directional scratches & edge wear. */
export function createBrushedMetalTextures(maxAnisotropy: number): PbrTextureSet {
  const size = 256;
  const rng = createRng(303);
  const aC = document.createElement('canvas');
  const rC = document.createElement('canvas');
  const hC = document.createElement('canvas');
  aC.width = rC.width = hC.width = size;
  aC.height = rC.height = hC.height = size;
  const a = aC.getContext('2d')!;
  const r = rC.getContext('2d')!;
  const h = hC.getContext('2d')!;

  a.fillStyle = '#4a3f37';
  a.fillRect(0, 0, size, size);
  r.fillStyle = '#5c5c5c';
  r.fillRect(0, 0, size, size);
  h.fillStyle = '#808080';
  h.fillRect(0, 0, size, size);

  for (let i = 0; i < 420; i++) {
    const y = rng() * size;
    const len = 30 + rng() * 140;
    const x = rng() * size;
    a.strokeStyle = rng() > 0.5 ? 'rgba(130,112,92,0.16)' : 'rgba(28,22,18,0.16)';
    a.lineWidth = 0.7;
    a.beginPath(); a.moveTo(x, y); a.lineTo(x + len, y); a.stroke();
    r.strokeStyle = rng() > 0.5 ? 'rgba(145,145,145,0.22)' : 'rgba(40,40,40,0.2)';
    r.beginPath(); r.moveTo(x, y); r.lineTo(x + len, y); r.stroke();
    h.strokeStyle = rng() > 0.5 ? 'rgba(170,170,170,0.18)' : 'rgba(80,80,80,0.18)';
    h.beginPath(); h.moveTo(x, y); h.lineTo(x + len, y); h.stroke();
  }
  return finalizeSet(aC, rC, hC, 2, 2, maxAnisotropy, 1.3);
}

/** Terrain micro-detail roughness + normal map for grazing sunlit cliffs & grass. */
export function createTerrainDetailTextures(maxAnisotropy: number): Omit<PbrTextureSet, 'map'> {
  const size = 256;
  const rng = createRng(404);
  const rC = document.createElement('canvas');
  const hC = document.createElement('canvas');
  rC.width = hC.width = size;
  rC.height = hC.height = size;
  const r = rC.getContext('2d')!;
  const h = hC.getContext('2d')!;
  r.fillStyle = '#d2d2d2';
  r.fillRect(0, 0, size, size);
  h.fillStyle = '#808080';
  h.fillRect(0, 0, size, size);

  for (let i = 0; i < 1600; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const s = 1 + rng() * 3.5;
    const g = 80 + Math.floor(rng() * 145);
    h.fillStyle = `rgba(${g},${g},${g},0.35)`;
    h.fillRect(x, y, s, s);
    const rv = 155 + Math.floor(rng() * 90);
    r.fillStyle = `rgba(${rv},${rv},${rv},0.28)`;
    r.fillRect(x, y, s, s);
  }
  const roughnessMap = new THREE.CanvasTexture(rC);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(16, 16);
  roughnessMap.anisotropy = maxAnisotropy;

  const normalMap = buildNormalMapFromCanvas(hC, 1.6);
  normalMap.repeat.set(16, 16);
  normalMap.anisotropy = maxAnisotropy;
  return { roughnessMap, normalMap };
}

/** Crisp signage texture for room headers, employee code badges, and monument plaques. */
export function createSignTexture(
  title: string,
  subtitle: string | null,
  bgHex: string,
  accentHex: string,
  maxAnisotropy: number,
  width = 512,
  height = 128
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, width - 12, height - 12);

  ctx.fillStyle = '#fff9f0';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = subtitle ? `700 ${Math.round(height * 0.32)}px Archivo, sans-serif` : `700 ${Math.round(height * 0.42)}px Archivo, sans-serif`;
  ctx.fillText(title, width / 2, subtitle ? height * 0.39 : height * 0.52);

  if (subtitle) {
    ctx.fillStyle = accentHex;
    ctx.font = `600 ${Math.round(height * 0.19)}px "Spline Sans Mono", monospace`;
    ctx.fillText(subtitle, width / 2, height * 0.72);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * High-contrast illuminated brushed-metal / frosted-glass architectural 3D signage
 * texture (1024×256) designed for crisp legibility across all 360° & bird's-eye views.
 */
export function createArchitecturalSignTexture(
  title: string,
  subtitle: string,
  accentHex: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const w = 1024;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  // Deep smoked frosted-glass backing gradient
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#0f172a');
  grad.addColorStop(0.5, '#0b1220');
  grad.addColorStop(1, '#090f1b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle top frosted glass specular sheen band
  const sheen = ctx.createLinearGradient(0, 0, 0, h * 0.42);
  sheen.addColorStop(0, 'rgba(255,255,255,0.12)');
  sheen.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, w, h * 0.42);

  // Inner accent border + subtle corner framing brackets
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, w - 20, h - 20);

  ctx.fillStyle = accentHex;
  // Top & bottom luminous micro-bars
  ctx.fillRect(54, 18, w - 108, 6);
  ctx.fillRect(54, h - 24, w - 108, 6);

  // Subtle side accent glyphs
  ctx.fillRect(36, h * 0.34, 10, h * 0.32);
  ctx.fillRect(w - 46, h * 0.34, 10, h * 0.32);

  // Massive crisp uppercase primary title with subtle glow halo
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = accentHex;
  ctx.shadowBlur = 18;
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 106px Archivo, system-ui, sans-serif';
  ctx.fillText(title, w / 2, h * 0.44);

  // Clean high-contrast subtitle strip
  ctx.shadowBlur = 0;
  ctx.fillStyle = accentHex;
  ctx.font = '700 30px "Spline Sans Mono", monospace';
  ctx.fillText(subtitle, w / 2, h * 0.8);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/** Crisp server rack faceplate texture showing platform name and honest Not connected status. */
export function createServerFaceTexture(
  name: string,
  rackLabel: string,
  accentHex: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#111622';
  ctx.fillRect(0, 0, 256, 512);
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 240, 496);

  // Header band
  ctx.fillStyle = accentHex;
  ctx.fillRect(24, 28, 208, 12);
  ctx.fillStyle = '#f8fafc';
  ctx.textAlign = 'center';
  ctx.font = '700 34px Archivo, sans-serif';
  ctx.fillText(name, 128, 92);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 19px "Spline Sans Mono", monospace';
  ctx.fillText(rackLabel, 128, 124);

  // Vent louvers
  for (let i = 0; i < 8; i++) {
    const y = 160 + i * 32;
    ctx.fillStyle = '#1e273a';
    ctx.fillRect(26, y, 204, 18);
    ctx.fillStyle = i % 3 === 0 ? accentHex : '#475569';
    ctx.fillRect(36, y + 6, 16, 6);
    ctx.fillStyle = '#334155';
    ctx.fillRect(62, y + 6, 156, 6);
  }

  // Honest offline/demo footer
  ctx.fillStyle = '#1a2335';
  ctx.fillRect(26, 430, 204, 52);
  ctx.fillStyle = '#fbbf24';
  ctx.font = '600 17px "Spline Sans Mono", monospace';
  ctx.fillText('NOT CONNECTED', 128, 452);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '500 15px "Spline Sans Mono", monospace';
  ctx.fillText('DEMO RACK', 128, 472);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * High-contrast dark architectural walkway deck texture with faint micro-grid,
 * directional chevron lane hints, and subtle worn surface grain.
 */
export function createPathwayDeckTexture(maxAnisotropy: number, repeatX = 4, repeatY = 1): THREE.CanvasTexture {
  const w = 256;
  const h = 128;
  const rng = createRng(707);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#151c29';
  ctx.fillRect(0, 0, w, h);

  // Subtle tile wear & stone speckle imperfections
  for (let i = 0; i < 420; i++) {
    const x = rng() * w;
    const y = rng() * h;
    const s = 1 + rng() * 2.5;
    ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.16)';
    ctx.fillRect(x, y, s, s);
  }

  // Faint technical deck seam lines
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, w - 2, h - 2);
  ctx.beginPath();
  ctx.moveTo(w / 2, 0);
  ctx.lineTo(w / 2, h);
  ctx.stroke();

  // Soft dashed center guide strip
  ctx.fillStyle = 'rgba(125, 211, 252, 0.42)';
  for (let x = 18; x < w - 12; x += 64) {
    ctx.fillRect(x, h / 2 - 4, 34, 8);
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
 * Crisp illuminated pedestrian zebra crosswalk texture with glowing curb end-bars.
 */
export function createCrosswalkTexture(accentHex: string, maxAnisotropy: number): THREE.CanvasTexture {
  const w = 256;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#121826';
  ctx.fillRect(0, 0, w, h);

  // Subtle glowing side curb borders
  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 0, w, 12);
  ctx.fillRect(0, h - 12, w, 12);

  // Crisp pedestrian zebra stripes
  const stripes = 6;
  const pad = 26;
  const avail = h - pad * 2;
  const stride = avail / stripes;
  for (let i = 0; i < stripes; i++) {
    const sy = pad + i * stride + 5;
    ctx.fillStyle = '#e2f2ff';
    ctx.fillRect(20, sy, w - 40, stride * 0.56);
    // Faint neon rim highlight on each stripe
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 2;
    ctx.strokeRect(20, sy, w - 40, stride * 0.56);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function shortenRoleLabel(role: string): string {
  const map: Record<string, string> = {
    'Audience Insights Specialist': 'Audience Insights',
    'Metadata & SEO Specialist': 'Metadata & SEO',
    'GitHub Repository Engineer': 'GitHub Engineer',
    'Free AI Discovery & Resource Manager': 'AI Resource Mgr',
    'Error Detection & Auto-Fix Engineer': 'Error & Auto-Fix',
    'Central Brain & Knowledge Manager': 'Brain & Knowledge',
    'Software QA & Testing Engineer': 'Software QA Eng',
    'Security & Privacy Officer': 'Security & Privacy',
    'Video Quality Checker': 'Video QA Checker',
  };
  return map[role] ?? role;
}

function getStatusColorHex(status: string): string {
  const lower = status.toLowerCase();
  if (lower.includes('working')) return '#34d399';
  if (lower.includes('review')) return '#60a5fa';
  if (lower.includes('available')) return '#22d3ee';
  if (lower.includes('wait')) return '#fbbf24';
  if (lower.includes('pause')) return '#f472b6';
  return '#94a3b8';
}

function shortenTask(task: string): string {
  const cleaned = task.trim();
  if (cleaned.length <= 26) return cleaned;
  return cleaned.slice(0, 24).trimEnd() + '…';
}

/**
 * High-DPI floating role & task nameplate texture rendered cleanly directly above
 * each employee character in 3D space.
 */
export function createRoleLabelTexture(
  code: string,
  role: string,
  task: string,
  status: string,
  accentHex: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const w = 512;
  const h = 184;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  ctx.clearRect(0, 0, w, h);

  // Rounded dark glass card background (solid rgba, crisp edge)
  const r = 22;
  const pad = 8;
  ctx.beginPath();
  ctx.roundRect(pad, pad, w - pad * 2, h - pad * 2 - 12, r);
  ctx.fillStyle = 'rgba(10, 15, 28, 0.94)';
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = accentHex;
  ctx.stroke();

  // Top subtle accent glow bar
  ctx.fillStyle = accentHex;
  ctx.fillRect(pad + 26, pad, w - (pad + 26) * 2, 7);

  // Small bottom pointer caret anchoring directly above the character's head
  ctx.beginPath();
  ctx.moveTo(w / 2 - 16, h - pad - 12);
  ctx.lineTo(w / 2 + 16, h - pad - 12);
  ctx.lineTo(w / 2, h - 2);
  ctx.closePath();
  ctx.fillStyle = accentHex;
  ctx.fill();

  // Employee code pill on the left
  const badgeW = 92;
  const badgeH = 44;
  const badgeX = 28;
  const badgeY = 30;
  ctx.beginPath();
  ctx.roundRect(badgeX, badgeY, badgeW, badgeH, 10);
  ctx.fillStyle = accentHex;
  ctx.fill();
  ctx.fillStyle = '#090d16';
  ctx.font = '800 28px "Spline Sans Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(code, badgeX + badgeW / 2, badgeY + badgeH / 2 + 1);

  // Status indicator dot on far right
  const statusColor = getStatusColorHex(status);
  ctx.beginPath();
  ctx.arc(w - 44, 52, 11, 0, Math.PI * 2);
  ctx.fillStyle = statusColor;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#0f172a';
  ctx.stroke();

  // Role title
  const roleShort = shortenRoleLabel(role);
  ctx.fillStyle = '#f8fafc';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = roleShort.length > 18 ? '700 29px Archivo, sans-serif' : '700 33px Archivo, sans-serif';
  ctx.fillText(roleShort, badgeX + badgeW + 16, 53);

  // Subtle horizontal divider
  ctx.fillStyle = 'rgba(148, 163, 184, 0.28)';
  ctx.fillRect(28, 92, w - 56, 2);

  // Primary task line
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 24px "Spline Sans Mono", monospace';
  ctx.fillText(`TASK: ${shortenTask(task)}`, 28, 127);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/** Soft radial Gaussian contact-shadow texture for zero-cost grounding under desks, chairs, racks, and lounge furniture. */
export function createContactShadowTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, size * 0.08, half, half, half);
  grad.addColorStop(0, 'rgba(15, 23, 42, 0.56)');
  grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.24)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

