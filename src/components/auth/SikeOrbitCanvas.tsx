import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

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
 * 3D glowing orbital gyroscope animation with centered SIKE wordmark,
 * crafted in dark olive (#0c120d) and sage green (#5e8b69, #8ec499).
 */
export const SikeOrbitCanvas: React.FC<SikeOrbitCanvasProps> = ({
  compact = false,
  label = 'SIKE',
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
      // If WebGL is unavailable, CSS halo + crisp SIKE typography still renders gracefully
      return;
    }

    const width = Math.max(1, mount.clientWidth);
    const height = Math.max(1, mount.clientHeight);
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 60);
    camera.position.set(0, 0.4, compact ? 7.2 : 6.4);

    // Subtle olive-sage lighting rig
    const ambient = new THREE.AmbientLight('#5e8b69', 0.85);
    scene.add(ambient);
    const keyLight = new THREE.PointLight('#cfead4', 14, 24);
    keyLight.position.set(3.5, 4.0, 5.0);
    scene.add(keyLight);
    const rimLight = new THREE.PointLight('#5e8b69', 10, 20);
    rimLight.position.set(-4.0, -2.5, -3.0);
    scene.add(rimLight);

    const root = new THREE.Group();
    scene.add(root);

    const disposables: { dispose: () => void }[] = [];

    // Procedural additive halo glow behind the central orb
    const coreGlowTex = createGlowTexture('rgba(142, 196, 153, 0.72)', 'rgba(94, 139, 105, 0.24)');
    const coreGlowMat = new THREE.SpriteMaterial({
      map: coreGlowTex,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const coreGlow = new THREE.Sprite(coreGlowMat);
    coreGlow.scale.set(4.9, 4.9, 1);
    root.add(coreGlow);
    disposables.push(coreGlowTex, coreGlowMat);

    // Breathing translucent core sphere
    const coreGeo = new THREE.IcosahedronGeometry(1.06, 2);
    const coreMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#1a2b1d'),
      emissive: new THREE.Color('#2c4f33'),
      emissiveIntensity: 0.7,
      roughness: 0.25,
      metalness: 0.35,
      transparent: true,
      opacity: 0.62,
    });
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    root.add(coreMesh);
    disposables.push(coreGeo, coreMat);

    // Delicate inner sage wireframe lattice
    const wireGeo = new THREE.IcosahedronGeometry(1.13, 1);
    const wireMat = new THREE.MeshBasicMaterial({
      color: '#8ec499',
      wireframe: true,
      transparent: true,
      opacity: 0.22,
    });
    const wireMesh = new THREE.Mesh(wireGeo, wireMat);
    root.add(wireMesh);
    disposables.push(wireGeo, wireMat);

    // Helper for glowing orbital rings + traveling photon nodes
    const nodeGlowTex = createGlowTexture('rgba(232, 246, 234, 0.95)', 'rgba(142, 196, 153, 0.42)');
    disposables.push(nodeGlowTex);

    const orbitConfigs = [
      { radius: 1.85, tube: 0.022, color: '#8ec499', tiltX: 1.18, tiltY: 0.22, speed: 0.52, nodes: 2 },
      { radius: 2.28, tube: 0.017, color: '#5e8b69', tiltX: 0.85, tiltY: -0.78, speed: -0.36, nodes: 2 },
      { radius: 2.66, tube: 0.012, color: '#cfead4', tiltX: 1.44, tiltY: 1.12, speed: 0.24, nodes: 1 },
    ];

    const ringGroups: { grp: THREE.Group; speed: number; baseTiltX: number; baseTiltY: number }[] = [];

    orbitConfigs.forEach((cfg) => {
      const grp = new THREE.Group();
      grp.rotation.x = cfg.tiltX;
      grp.rotation.y = cfg.tiltY;

      const torusGeo = new THREE.TorusGeometry(cfg.radius, cfg.tube, 14, 128);
      const torusMat = new THREE.MeshBasicMaterial({
        color: cfg.color,
        transparent: true,
        opacity: cfg.color === '#cfead4' ? 0.45 : 0.78,
      });
      const ringMesh = new THREE.Mesh(torusGeo, torusMat);
      grp.add(ringMesh);
      disposables.push(torusGeo, torusMat);

      // Soft outer halo ribbon
      const haloGeo = new THREE.TorusGeometry(cfg.radius, cfg.tube * 3.4, 8, 96);
      const haloMat = new THREE.MeshBasicMaterial({
        color: '#8ec499',
        transparent: true,
        opacity: 0.08,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      grp.add(new THREE.Mesh(haloGeo, haloMat));
      disposables.push(haloGeo, haloMat);

      // Traveling luminous photon nodes
      const nodeGeo = new THREE.SphereGeometry(0.068, 12, 12);
      const nodeMat = new THREE.MeshBasicMaterial({ color: '#e8f6ea' });
      const spriteMat = new THREE.SpriteMaterial({
        map: nodeGlowTex,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      disposables.push(nodeGeo, nodeMat, spriteMat);

      for (let i = 0; i < cfg.nodes; i++) {
        const angle = (i / cfg.nodes) * Math.PI * 2;
        const px = Math.cos(angle) * cfg.radius;
        const py = Math.sin(angle) * cfg.radius;
        const bead = new THREE.Mesh(nodeGeo, nodeMat);
        bead.position.set(px, py, 0);
        grp.add(bead);

        const glow = new THREE.Sprite(spriteMat);
        glow.position.set(px, py, 0);
        glow.scale.set(0.55, 0.55, 1);
        grp.add(glow);
      }

      root.add(grp);
      ringGroups.push({ grp, speed: cfg.speed, baseTiltX: cfg.tiltX, baseTiltY: cfg.tiltY });
    });

    // Ambient floating sage dust field
    const dustCount = compact ? 70 : 120;
    const dustPos = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      const r = 2.6 + Math.random() * 3.4;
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
      size: 0.045,
      transparent: true,
      opacity: 0.55,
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
      targetRotY = nx * 0.28;
      targetRotX = ny * 0.18;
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
        coreMesh.rotation.y = elapsed * 0.18;
        coreMesh.rotation.x = Math.sin(elapsed * 0.35) * 0.15;
        wireMesh.rotation.y = -elapsed * 0.14;
        wireMesh.rotation.z = elapsed * 0.09;
        const pulse = 1 + Math.sin(elapsed * 1.4) * 0.035;
        coreMesh.scale.setScalar(pulse);
        coreGlow.scale.setScalar(4.8 + Math.sin(elapsed * 1.4) * 0.35);

        ringGroups.forEach((rg, idx) => {
          rg.grp.rotation.z = elapsed * rg.speed;
          rg.grp.rotation.x = rg.baseTiltX + Math.sin(elapsed * 0.28 + idx) * 0.08;
        });

        dust.rotation.y = elapsed * 0.04;
        dust.rotation.x = Math.sin(elapsed * 0.12) * 0.05;
      }

      root.rotation.x += (targetRotX - root.rotation.x) * Math.min(1, delta * 3.2);
      root.rotation.y += (targetRotY - root.rotation.y) * Math.min(1, delta * 3.2);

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
      className={`relative w-full flex items-center justify-center overflow-hidden ${
        compact ? 'h-48 sm:h-56' : 'h-[360px] lg:h-[480px]'
      }`}
    >
      {/* Subtle CSS ambient radial glow underneath WebGL for instant paint & fallback */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute w-56 h-56 lg:w-72 lg:h-72 rounded-full opacity-55"
        style={{
          background:
            'radial-gradient(circle, rgba(142,196,153,0.34) 0%, rgba(94,139,105,0.14) 44%, rgba(12,18,13,0) 74%)',
        }}
      />

      {/* Live 3D Orbital Gyroscope */}
      <div ref={mountRef} className="w-full h-full" />

      {/* Centered luminous SIKE wordmark */}
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <span
          className={`font-headline font-bold text-[#edf3ee] tracking-[0.28em] pl-[0.28em] select-none ${
            compact ? 'text-2xl sm:text-3xl' : 'text-4xl lg:text-5xl'
          }`}
          style={{
            textShadow:
              '0 0 22px rgba(142, 196, 153, 0.72), 0 0 48px rgba(94, 139, 105, 0.45)',
          }}
        >
          {label}
        </span>
      </div>
    </div>
  );
};
