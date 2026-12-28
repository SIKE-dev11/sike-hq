import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

const SK_MONOGRAM_SRC = '/assets/aistudio/Gemini_Generated_Image_5527670aae4bd742_7947a268.png';

interface SikeOrbitCanvasProps {
  compact?: boolean;
  label?: string;
}

function createGlowTexture(inner: string, mid: string): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    grad.addColorStop(0, inner);
    grad.addColorStop(0.35, mid);
    grad.addColorStop(1, 'rgba(12, 18, 13, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Enlarged 3D faceted green wireframe sphere with glowing orbiting rings and the
 * sharp metallic SK monogram core cropped seamlessly from the reference artwork.
 */
export const SikeOrbitCanvas: React.FC<SikeOrbitCanvasProps> = ({
  compact = false,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      return;
    }

    const width = Math.max(1, mount.clientWidth);
    const height = Math.max(1, mount.clientHeight);
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 60);
    camera.position.set(0, 0.18, compact ? 8.6 : 8.1);

    // Emerald & sage lighting rig
    const ambient = new THREE.AmbientLight('#5e8b69', 0.9);
    scene.add(ambient);
    const keyLight = new THREE.PointLight('#d8f5e2', 18, 28);
    keyLight.position.set(4.0, 4.5, 5.5);
    scene.add(keyLight);
    const rimLight = new THREE.PointLight('#34d399', 12, 24);
    rimLight.position.set(-4.5, -3.0, -3.5);
    scene.add(rimLight);

    const root = new THREE.Group();
    scene.add(root);

    const disposables: { dispose: () => void }[] = [];

    // Large soft additive emerald-sage halo behind the faceted globe
    const coreGlowTex = createGlowTexture('rgba(142, 196, 153, 0.56)', 'rgba(52, 168, 118, 0.18)');
    const coreGlowMat = new THREE.SpriteMaterial({
      map: coreGlowTex,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const coreGlow = new THREE.Sprite(coreGlowMat);
    coreGlow.scale.set(6.8, 6.8, 1);
    root.add(coreGlow);
    disposables.push(coreGlowTex, coreGlowMat);

    // Translucent dark-emerald faceted core body (gives depth behind wireframe)
    const coreGeo = new THREE.IcosahedronGeometry(1.78, 1);
    const coreMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#0d1a12'),
      emissive: new THREE.Color('#1d442c'),
      emissiveIntensity: 0.42,
      roughness: 0.3,
      metalness: 0.38,
      flatShading: true,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    root.add(coreMesh);
    disposables.push(coreGeo, coreMat);

    // Primary enlarged faceted green wireframe sphere
    const outerWireGeo = new THREE.IcosahedronGeometry(2.02, 2);
    const outerWireEdges = new THREE.EdgesGeometry(outerWireGeo);
    const outerWireMat = new THREE.LineBasicMaterial({
      color: '#6ee7b7',
      transparent: true,
      opacity: 0.34,
    });
    const outerWireMesh = new THREE.LineSegments(outerWireEdges, outerWireMat);
    root.add(outerWireMesh);
    disposables.push(outerWireGeo, outerWireEdges, outerWireMat);

    // Secondary crisp sage geodesic lattice rotated asymmetrically
    const innerWireGeo = new THREE.IcosahedronGeometry(1.88, 1);
    const innerWireMat = new THREE.MeshBasicMaterial({
      color: '#8ec499',
      wireframe: true,
      transparent: true,
      opacity: 0.24,
    });
    const innerWireMesh = new THREE.Mesh(innerWireGeo, innerWireMat);
    root.add(innerWireMesh);
    disposables.push(innerWireGeo, innerWireMat);

    // Vertex nodes along the faceted sphere intersections
    const vertexPositions = outerWireGeo.attributes.position.array as Float32Array;
    const nodeGeo = new THREE.BufferGeometry();
    nodeGeo.setAttribute('position', new THREE.BufferAttribute(vertexPositions.slice(), 3));
    const nodePtsMat = new THREE.PointsMaterial({
      color: '#a7f3d0',
      size: compact ? 0.055 : 0.068,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const vertexNodes = new THREE.Points(nodeGeo, nodePtsMat);
    root.add(vertexNodes);
    disposables.push(nodeGeo, nodePtsMat);

    // Glowing orbital rings + traveling photon nodes encircling the enlarged globe
    const nodeGlowTex = createGlowTexture('rgba(232, 250, 238, 0.96)', 'rgba(110, 231, 183, 0.44)');
    disposables.push(nodeGlowTex);

    const orbitConfigs = [
      { radius: 2.38, tube: 0.022, color: '#6ee7b7', tiltX: 1.15, tiltY: 0.34, speed: 0.46, nodes: 2 },
      { radius: 2.74, tube: 0.017, color: '#8ec499', tiltX: 0.88, tiltY: -0.72, speed: -0.32, nodes: 2 },
      { radius: 3.06, tube: 0.012, color: '#d8f3df', tiltX: 1.42, tiltY: 1.05, speed: 0.22, nodes: 2 },
    ];

    const ringGroups: { grp: THREE.Group; speed: number; baseTiltX: number }[] = [];

    orbitConfigs.forEach((cfg) => {
      const grp = new THREE.Group();
      grp.rotation.x = cfg.tiltX;
      grp.rotation.y = cfg.tiltY;

      const torusGeo = new THREE.TorusGeometry(cfg.radius, cfg.tube, 14, 144);
      const torusMat = new THREE.MeshBasicMaterial({
        color: cfg.color,
        transparent: true,
        opacity: cfg.color === '#d8f3df' ? 0.42 : 0.72,
      });
      grp.add(new THREE.Mesh(torusGeo, torusMat));
      disposables.push(torusGeo, torusMat);

      const haloGeo = new THREE.TorusGeometry(cfg.radius, cfg.tube * 3.8, 8, 108);
      const haloMat = new THREE.MeshBasicMaterial({
        color: '#6ee7b7',
        transparent: true,
        opacity: 0.075,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      grp.add(new THREE.Mesh(haloGeo, haloMat));
      disposables.push(haloGeo, haloMat);

      const beadGeo = new THREE.SphereGeometry(0.068, 12, 12);
      const beadMat = new THREE.MeshBasicMaterial({ color: '#ecfdf5' });
      const spriteMat = new THREE.SpriteMaterial({
        map: nodeGlowTex,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      disposables.push(beadGeo, beadMat, spriteMat);

      for (let i = 0; i < cfg.nodes; i++) {
        const angle = (i / cfg.nodes) * Math.PI * 2;
        const px = Math.cos(angle) * cfg.radius;
        const py = Math.sin(angle) * cfg.radius;
        const bead = new THREE.Mesh(beadGeo, beadMat);
        bead.position.set(px, py, 0);
        grp.add(bead);

        const glow = new THREE.Sprite(spriteMat);
        glow.position.set(px, py, 0);
        glow.scale.set(0.62, 0.62, 1);
        grp.add(glow);
      }

      root.add(grp);
      ringGroups.push({ grp, speed: cfg.speed, baseTiltX: cfg.tiltX });
    });

    // Subtle drifting emerald/sage ambient dust particles
    const dustCount = compact ? 75 : 135;
    const dustPos = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      const r = 3.1 + Math.random() * 3.6;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      dustPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      dustPos[i * 3 + 1] = r * Math.cos(phi) * 0.85;
      dustPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    const dustMat = new THREE.PointsMaterial({
      color: '#8ec499',
      size: 0.048,
      transparent: true,
      opacity: 0.5,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const dust = new THREE.Points(dustGeo, dustMat);
    scene.add(dust);
    disposables.push(dustGeo, dustMat);

    // Subtle pointer parallax
    let targetRotX = 0;
    let targetRotY = 0;
    const onPointerMove = (e: PointerEvent) => {
      const nx = (e.clientX / window.innerWidth) * 2 - 1;
      const ny = (e.clientY / window.innerHeight) * 2 - 1;
      targetRotY = nx * 0.22;
      targetRotX = ny * 0.14;
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    const ro = new ResizeObserver(() => {
      if (!mount) return;
      const w = Math.max(1, mount.clientWidth);
      const h = Math.max(1, mount.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(mount);

    let disposed = false;
    let frameId = 0;
    let paused = false;
    const clock = new THREE.Clock();

    const renderFrame = () => {
      if (disposed || paused) return;
      const elapsed = clock.elapsedTime;
      const delta = Math.min(0.05, clock.getDelta());

      if (!prefersReduced) {
        coreMesh.rotation.y = elapsed * 0.14;
        coreMesh.rotation.x = Math.sin(elapsed * 0.28) * 0.12;
        outerWireMesh.rotation.y = elapsed * 0.11;
        outerWireMesh.rotation.x = Math.sin(elapsed * 0.24) * 0.09;
        vertexNodes.rotation.copy(outerWireMesh.rotation);
        innerWireMesh.rotation.y = -elapsed * 0.13;
        innerWireMesh.rotation.z = elapsed * 0.08;

        const pulse = 1 + Math.sin(elapsed * 1.25) * 0.025;
        coreMesh.scale.setScalar(pulse);
        coreGlow.scale.setScalar(6.7 + Math.sin(elapsed * 1.25) * 0.35);

        ringGroups.forEach((rg, idx) => {
          rg.grp.rotation.z = elapsed * rg.speed;
          rg.grp.rotation.x = rg.baseTiltX + Math.sin(elapsed * 0.24 + idx) * 0.06;
        });

        dust.rotation.y = elapsed * 0.035;
        dust.rotation.x = Math.sin(elapsed * 0.1) * 0.04;
      }

      root.rotation.x += (targetRotX - root.rotation.x) * Math.min(1, delta * 3.0);
      root.rotation.y += (targetRotY - root.rotation.y) * Math.min(1, delta * 3.0);

      renderer.render(scene, camera);
      frameId = requestAnimationFrame(renderFrame);
    };

    const onVisibility = () => {
      if (document.hidden) {
        paused = true;
        cancelAnimationFrame(frameId);
      } else if (!disposed) {
        paused = false;
        clock.getDelta();
        frameId = requestAnimationFrame(renderFrame);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    frameId = requestAnimationFrame(renderFrame);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pointermove', onPointerMove);
      ro.disconnect();
      disposables.forEach((d) => {
        try {
          d.dispose();
        } catch {
          // ignore
        }
      });
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, [compact]);

  return (
    <div
      className={`relative w-full flex items-center justify-center overflow-visible ${
        compact ? 'h-[260px] sm:h-[320px]' : 'h-[420px] lg:h-[520px] xl:h-[580px]'
      }`}
    >
      {/* Ambient emerald-sage halo underneath WebGL */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute w-72 h-72 lg:w-[440px] lg:h-[440px] rounded-full opacity-60"
        style={{
          background:
            'radial-gradient(circle, rgba(110,231,183,0.28) 0%, rgba(94,139,105,0.14) 44%, rgba(12,18,13,0) 74%)',
        }}
      />

      {/* Live Enlarged 3D Faceted Wireframe Sphere & Orbiting Rings */}
      <div ref={mountRef} className="w-full h-full" />

      {/* Centered metallic silver/white SK monogram core from reference artwork */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 flex items-center justify-center"
      >
        <div
          className={`relative rounded-full overflow-hidden ${
            compact ? 'w-28 h-28 sm:w-36 sm:h-36' : 'w-44 h-44 lg:w-56 lg:h-56 xl:w-64 xl:h-64'
          }`}
          style={{
            WebkitMaskImage:
              'radial-gradient(circle at center, #000 50%, rgba(0,0,0,0.68) 64%, transparent 78%)',
            maskImage:
              'radial-gradient(circle at center, #000 50%, rgba(0,0,0,0.68) 64%, transparent 78%)',
            mixBlendMode: 'screen',
          }}
        >
          <img
            src={SK_MONOGRAM_SRC}
            alt="SIKE SK monogram"
            draggable={false}
            decoding="async"
            className="absolute max-w-none select-none pointer-events-none"
            style={{
              width: '290%',
              height: '290%',
              left: '50%',
              top: '50%',
              transform: 'translate(-50%, -42%)',
              filter: 'brightness(1.36) contrast(1.24) saturate(0.72) drop-shadow(0 0 18px rgba(142,196,153,0.5))',
            }}
          />
        </div>
      </div>
    </div>
  );
};
