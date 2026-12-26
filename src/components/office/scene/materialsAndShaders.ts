import * as THREE from 'three';

export interface SceneShaderUniforms {
  time: { value: number };
  sunDir: { value: THREE.Vector3 };
  sunColor: { value: THREE.Color };
  skyTopColor: { value: THREE.Color };
  skyHorizonColor: { value: THREE.Color };
  windStrength: { value: number };
  rayOpacity: { value: number };
}

/**
 * Physically-inspired Golden Hour sky dome with Rayleigh gradient, Mie solar glow,
 * soft solar disc, and aerial horizon blending matching scene.fog.
 */
export function createSkyDomeMaterial(u: SceneShaderUniforms): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uSunDir: u.sunDir,
      uSunColor: u.sunColor,
      uTopColor: u.skyTopColor,
      uHorizonColor: u.skyHorizonColor,
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(wp.xyz);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uTopColor;
      uniform vec3 uHorizonColor;
      varying vec3 vWorldDir;
      void main() {
        vec3 d = normalize(vWorldDir);
        float h = clamp(d.y * 0.5 + 0.5, 0.0, 1.0);
        float elev = clamp(d.y, 0.0, 1.0);
        // Smooth atmospheric gradient from golden horizon to indigo zenith
        vec3 sky = mix(uHorizonColor, uTopColor, pow(elev, 0.52));
        // Mie scattering warm halo around the low golden-hour sun
        float sunCos = max(dot(d, normalize(uSunDir)), 0.0);
        float halo = pow(sunCos, 6.0) * 0.55 + pow(sunCos, 42.0) * 0.65;
        float disc = smoothstep(0.9965, 0.9992, sunCos) * 2.4;
        sky += uSunColor * (halo + disc);
        // Subtle lower bounce blend under horizon
        sky = mix(uHorizonColor * 0.85, sky, smoothstep(0.45, 0.54, h));
        gl_FragColor = vec4(sky, 1.0);
      }
    `,
  });
}

/**
 * Water surface shader with animated harmonic waves, Fresnel sky/sun reflections,
 * depth absorption, and subtle crisp shimmering highlights.
 */
export function createWaterSurfaceMaterial(u: SceneShaderUniforms): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: u.time,
      uSunDir: u.sunDir,
      uSunColor: u.sunColor,
      uHorizonColor: u.skyHorizonColor,
      uDeepColor: { value: new THREE.Color('#0c2f3b') },
      uShallowColor: { value: new THREE.Color('#1f6b75') },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vWorldPos;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 pos = position;
        vec4 wp = modelMatrix * vec4(pos, 1.0);
        float wave = sin(wp.x * 0.65 + uTime * 1.45) * 0.032
                   + cos(wp.z * 0.9 - uTime * 1.15) * 0.024
                   + sin((wp.x + wp.z) * 1.2 + uTime * 2.1) * 0.012;
        pos.y += wave;
        wp = modelMatrix * vec4(pos, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uDeepColor;
      uniform vec3 uShallowColor;
      varying vec3 vWorldPos;
      varying vec2 vUv;

      float waveHeight(vec2 p, float t) {
        return sin(p.x * 1.3 + t * 1.7) * 0.5
             + cos(p.y * 1.7 - t * 1.35) * 0.45
             + sin((p.x - p.y) * 2.6 + t * 2.2) * 0.25;
      }

      void main() {
        float eps = 0.14;
        float hL = waveHeight(vWorldPos.xz - vec2(eps, 0.0), uTime);
        float hR = waveHeight(vWorldPos.xz + vec2(eps, 0.0), uTime);
        float hD = waveHeight(vWorldPos.xz - vec2(0.0, eps), uTime);
        float hU = waveHeight(vWorldPos.xz + vec2(0.0, eps), uTime);
        vec3 N = normalize(vec3((hL - hR) * 0.42, 1.0, (hD - hU) * 0.42));
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);

        // Schlick Fresnel reflection (grazing angle turns mirror-like golden sky)
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.6);
        vec3 reflColor = mix(uHorizonColor, uSunColor, pow(max(dot(reflect(-V, N), L), 0.0), 4.0) * 0.55);

        // Animated interference caustics shimmer inside shallow water
        float c1 = sin(vWorldPos.x * 2.1 + uTime * 1.6 + sin(vWorldPos.z * 1.8 - uTime));
        float c2 = cos(vWorldPos.z * 2.4 - uTime * 1.3 + cos(vWorldPos.x * 1.6 + uTime * 0.8));
        float caustic = pow(clamp((c1 + c2) * 0.25 + 0.5, 0.0, 1.0), 6.0);

        vec3 waterCol = mix(uDeepColor, uShallowColor, 0.42 + caustic * 0.48);
        vec3 H = normalize(L + V);
        float spec = pow(max(dot(N, H), 0.0), 96.0) * 2.4;

        vec3 finalCol = mix(waterCol, reflColor, clamp(0.18 + fresnel * 0.78, 0.0, 0.96));
        finalCol += uSunColor * (spec + caustic * 0.16);
        float alpha = clamp(0.56 + fresnel * 0.36, 0.55, 0.92);
        gl_FragColor = vec4(finalCol, alpha);
      }
    `,
  });
}

/**
 * Animated underwater caustic light net projected directly onto the submerged stone pool bed.
 */
export function createCausticsBedMaterial(u: SceneShaderUniforms): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
    uniforms: {
      uTime: u.time,
      uSunColor: u.sunColor,
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunColor;
      varying vec3 vWorldPos;

      float causticPattern(vec2 p, float t) {
        vec2 i = p;
        float c = 0.0;
        float inten = 0.055;
        for (int n = 0; n < 3; n++) {
          float phase = t * (0.62 - float(n) * 0.12);
          i = p + vec2(cos(phase - i.x) + sin(phase + i.y), sin(phase - i.y) + cos(phase + i.x));
          float sx = sin(i.x + phase);
          float cy = cos(i.y + phase);
          sx = (sx >= 0.0 ? max(sx, 0.002) : min(sx, -0.002));
          cy = (cy >= 0.0 ? max(cy, 0.002) : min(cy, -0.002));
          c += 1.0 / max(0.08, length(vec2(p.x * inten / sx, p.y * inten / cy)));
        }
        return clamp(c * 0.09, 0.0, 1.0);
      }

      void main() {
        float c = causticPattern(vWorldPos.xz * 0.38, uTime);
        float cLine = pow(c, 2.2) * 0.65;
        vec3 col = mix(vec3(0.42, 0.92, 0.96), uSunColor, 0.45) * cLine;
        gl_FragColor = vec4(col, cLine * 0.85);
      }
    `,
  });
}

/**
 * Volumetric sunbeam / god-ray cone shader with smooth radial edge fade and drifting haze shimmer.
 */
export function createVolumetricRayMaterial(u: SceneShaderUniforms): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: u.time,
      uColor: u.sunColor,
      uOpacity: u.rayOpacity,
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vViewDirW;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vViewDirW = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vViewDirW;
      void main() {
        float edge = pow(abs(dot(normalize(vNormalW), normalize(vViewDirW))), 1.75);
        float vertical = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.12, vUv.y);
        float shimmer = 0.86 + 0.14 * sin(vUv.x * 16.0 + uTime * 0.45 + vUv.y * 8.0);
        float alpha = edge * vertical * shimmer * uOpacity;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  });
}

/**
 * Extends PBR MeshStandardMaterial with real-time vertex wind sway AND backlit
 * subsurface scattering translucency so sunlight glows warmly through foliage canopies.
 */
export function createFoliagePbrMaterial(
  u: SceneShaderUniforms,
  baseColor: string,
  sssColor: string
): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    color: baseColor,
    roughness: 0.68,
    metalness: 0.0,
    envMapIntensity: 0.7,
  });
  const sssCol = new THREE.Color(sssColor);

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = u.time;
    shader.uniforms.uWindStrength = u.windStrength;
    shader.uniforms.uSunDir = u.sunDir;
    shader.uniforms.uSunColor = u.sunColor;
    shader.uniforms.uSssColor = { value: sssCol };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        /* glsl */ `
        #include <common>
        uniform float uTime;
        uniform float uWindStrength;
        varying vec3 vFoliageWorldPos;
        `
      )
      .replace(
        '#include <begin_vertex>',
        /* glsl */ `
        #include <begin_vertex>
        vec4 instWorld = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          instWorld = instanceMatrix * instWorld;
        #endif
        vec4 wp = modelMatrix * instWorld;
        float heightWeight = clamp((position.y + 0.35) * 0.85, 0.0, 1.8);
        float swayX = sin(uTime * 1.45 + wp.x * 0.55 + wp.z * 0.35) * 0.16 * uWindStrength * heightWeight;
        float swayZ = cos(uTime * 1.15 + wp.z * 0.48 - wp.x * 0.25) * 0.11 * uWindStrength * heightWeight;
        float flutter = sin(uTime * 4.2 + wp.x * 3.1 + wp.y * 2.4) * 0.025 * uWindStrength;
        transformed.x += swayX + flutter;
        transformed.z += swayZ;
        vec4 swayedPos = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          swayedPos = instanceMatrix * swayedPos;
        #endif
        vFoliageWorldPos = (modelMatrix * swayedPos).xyz;
        `
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `
        #include <common>
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform vec3 uSssColor;
        varying vec3 vFoliageWorldPos;
        `
      )
      .replace(
        '#include <dithering_fragment>',
        /* glsl */ `
        vec3 viewD = normalize(cameraPosition - vFoliageWorldPos);
        vec3 sunD = normalize(uSunDir);
        vec3 sunView = normalize((viewMatrix * vec4(sunD, 0.0)).xyz);
        // Subsurface scattering wrap/backlighting glow when sun shines through leaves
        float backLight = pow(clamp(dot(viewD, -sunD), 0.0, 1.0), 2.8);
        float wrap = clamp((dot(normalize(vNormal), sunView) + 0.65) * 0.5, 0.0, 1.0);
        vec3 sss = uSssColor * uSunColor * (backLight * 0.72 + wrap * 0.14);
        gl_FragColor.rgb += sss;
        #include <dithering_fragment>
        `
      );
  };
  return mat;
}

/**
 * Fresnel holographic shell shader for the central SIKE Brain core orb.
 */
export function createBrainFresnelMaterial(u: SceneShaderUniforms): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: u.time,
      uColorA: { value: new THREE.Color('#38bdf8') },
      uColorB: { value: new THREE.Color('#fbbf24') },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormalW;
      varying vec3 vViewDirW;
      varying vec3 vLocalPos;
      void main() {
        vLocalPos = position;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vViewDirW = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      varying vec3 vNormalW;
      varying vec3 vViewDirW;
      varying vec3 vLocalPos;
      void main() {
        float fresnel = pow(1.0 - max(dot(normalize(vNormalW), normalize(vViewDirW)), 0.0), 2.3);
        float bands = 0.65 + 0.35 * sin(vLocalPos.y * 12.0 - uTime * 3.0);
        vec3 col = mix(uColorA, uColorB, 0.25 + 0.35 * sin(uTime * 0.8 + vLocalPos.x * 2.0));
        gl_FragColor = vec4(col * (0.65 + fresnel * 1.4), clamp(fresnel * bands * 0.92 + 0.14, 0.0, 1.0));
      }
    `,
  });
}

/**
 * Architectural marble/stone subsurface-like warm wrap scattering tweak for translucent
 * courtyard canopies and alabaster bollards catching golden hour sunlight.
 */
export function applySubsurfaceWrap(mat: THREE.MeshStandardMaterial, sssTint: string, u: SceneShaderUniforms) {
  const col = new THREE.Color(sssTint);
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uSunDir = u.sunDir;
    shader.uniforms.uSunColor = u.sunColor;
    shader.uniforms.uWrapColor = { value: col };
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `
        #include <common>
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform vec3 uWrapColor;
        `
      )
      .replace(
        '#include <dithering_fragment>',
        /* glsl */ `
        vec3 sunView = normalize((viewMatrix * vec4(normalize(uSunDir), 0.0)).xyz);
        float sssW = pow(clamp((dot(normalize(vNormal), sunView) + 0.5) * 0.5, 0.0, 1.0), 2.0);
        gl_FragColor.rgb += uWrapColor * uSunColor * sssW * 0.11;
        #include <dithering_fragment>
        `
      );
  };
}

/**
 * Animated neon pathway strip shader creating crisp luminous edge rails and smooth
 * traveling light pulses guiding movement between modules.
 */
export function createNeonFlowMaterial(
  u: SceneShaderUniforms,
  colorHex: string,
  pulseSpeed = 1.6,
  pulseFreq = 6.0,
  baseIntensity = 0.85
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: u.time,
      uColor: { value: new THREE.Color(colorHex) },
      uSpeed: { value: pulseSpeed },
      uFreq: { value: pulseFreq },
      uBase: { value: baseIntensity },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uSpeed;
      uniform float uFreq;
      uniform float uBase;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        float edgeGlow = 0.65 + 0.35 * (1.0 - abs(vUv.y - 0.5) * 2.0);
        float wave = 0.5 + 0.5 * sin(vUv.x * uFreq - uTime * uSpeed);
        float pulse = pow(wave, 3.0);
        float brightness = uBase + pulse * 0.95;
        vec3 col = mix(uColor, vec3(1.0), pulse * 0.32) * brightness * edgeGlow;
        gl_FragColor = vec4(col, clamp(0.68 + pulse * 0.32, 0.0, 1.0));
      }
    `,
  });
}

/**
 * Soft atmospheric backlit frosted window shader so tall indoor clerestory/side windows
 * respond realistically to Golden Hour, Twilight, and Crisp Day moods with zero exterior terrain.
 */
export function createWindowGlowMaterial(u: SceneShaderUniforms): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTopColor: u.skyTopColor,
      uHorizonColor: u.skyHorizonColor,
      uSunColor: u.sunColor,
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uTopColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uSunColor;
      varying vec2 vUv;
      void main() {
        vec3 base = mix(uHorizonColor, uTopColor, smoothstep(0.05, 0.95, vUv.y));
        float sunGlow = exp(-pow((vUv.x - 0.65) * 2.2, 2.0) - pow((vUv.y - 0.38) * 2.4, 2.0));
        vec3 col = base * 1.08 + uSunColor * sunGlow * 0.62;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

/**
 * Modern translucent sheer indoor curtain shader with gentle HVAC breeze wave animation
 * and warm backlit subsurface scattering glow.
 */
export function createSheerCurtainMaterial(u: SceneShaderUniforms): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    uniforms: {
      uTime: u.time,
      uWindStrength: u.windStrength,
      uSunColor: u.sunColor,
      uHorizonColor: u.skyHorizonColor,
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uWindStrength;
      varying vec2 vUv;
      varying float vRipple;
      void main() {
        vUv = uv;
        vec3 pos = position;
        float freeHang = 1.0 - uv.y;
        float ripple = sin(pos.x * 5.2 + uTime * 1.8) * 0.045
                     + cos(pos.y * 2.4 - uTime * 1.3 + pos.x * 2.0) * 0.035;
        pos.z += ripple * freeHang * (0.35 + uWindStrength * 0.85);
        pos.x += sin(uTime * 1.1 + pos.y * 1.8) * 0.015 * freeHang * uWindStrength;
        vRipple = ripple;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunColor;
      uniform vec3 uHorizonColor;
      varying vec2 vUv;
      varying float vRipple;
      void main() {
        float pleat = 0.78 + 0.22 * sin(vUv.x * 38.0);
        vec3 fabric = mix(vec3(0.92, 0.90, 0.86), uSunColor, 0.34);
        // Subsurface glow where soft window light transmits through thin folds
        vec3 sss = uHorizonColor * (0.18 + max(0.0, vRipple * 4.5));
        gl_FragColor = vec4((fabric + sss) * pleat, 0.56);
      }
    `,
  });
}


