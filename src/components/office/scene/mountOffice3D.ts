import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Employee, SocialServerStation } from '../../../types/sike';
import { DispatchZone } from './avatarLocomotion';
import { buildSikeCampus, CampusBuildResult } from './buildCampus';
import { SceneShaderUniforms } from './materialsAndShaders';
import {
  EMPLOYEE_ZONE_MAP,
  StreamableZoneId,
  ZONE_META_BY_ID,
} from './zoneConfig';
import { HardwareProfile, HydrationPhase } from './useAdaptiveLoader';

export type LightingPreset = 'golden' | 'dusk' | 'noon';
export type CameraPresetId = 'overview' | 'brain' | 'wing';

export interface PerfTelemetry {
  fps: number;
  drawCalls: number;
  triangles: number;
  geometries: number;
  textures: number;
  loadedZones: number;
  totalZones: number;
  lod0: number;
  lod1: number;
  lod2: number;
  visibleAvatars: number;
  culledAvatars: number;
  effectiveDpr: number;
  shadowFrozen: boolean;
  shadowRes: number;
}

export interface Office3DControlsApi {
  applyLighting: (p: LightingPreset) => void;
  setWind: (w: number) => void;
  setRays: (v: boolean) => void;
  setLabelsVisible: (v: boolean) => void;
  setExpansionBays: (bays: 0 | 1 | 2) => void;
  setAutoRotate: (v: boolean) => void;
  setResolutionScale: (scale: number) => void;
  flyTo: (preset: CameraPresetId) => void;
  focusZone: (zoneId: StreamableZoneId) => void;
  focusEmployee: (code: string) => void;
  focusServer: (id: string) => void;
  dispatchEmployee: (code: string, zone: DispatchZone) => void;
  trimDistantZones: () => void;
  zoom: (factor: number) => void;
}

export interface PendingJumpTarget {
  zoneId: StreamableZoneId;
  employeeCode?: string;
  serverId?: string;
}

export interface MountOffice3DOptions {
  mount: HTMLDivElement;
  employees: Employee[];
  socialServers: SocialServerStation[];
  hardwareProfile: HardwareProfile;
  initialResolutionScale: number;
  initialWindStrength: number;
  initialExpansionBays: 0 | 1 | 2;
  pendingJump: PendingJumpTarget | null;
  getSelectedState: () => {
    selectedEmployeeCode: string | null;
    selectedServerId: string | null;
    hiddenCodes: Record<string, boolean>;
  };
  getAutoRotateEnabled: () => boolean;
  getReducedMotion: () => boolean;
  onSelectEmployee: (code: string) => void;
  onSelectServer: (id: string) => void;
  onCameraPresetChange: (preset: CameraPresetId) => void;
  onHoverLabel: (label: string | null) => void;
  onWebglError: (msg: string | null) => void;
  onTelemetry: (data: PerfTelemetry) => void;
  onHydrationProgress: (loadedRoles: number, totalRoles: number, phase: HydrationPhase) => void;
  onPendingJumpConsumed: () => void;
}

export const CAMERA_PRESETS: Record<
  CameraPresetId,
  { pos: [number, number, number]; target: [number, number, number]; label: string }
> = {
  overview: { pos: [4, 21, 36], target: [0, 0.8, 1.5], label: 'Front Overview' },
  brain: { pos: [-22, 11.5, 4.5], target: [-11.2, 1.5, -7.8], label: 'Brain Corner' },
  wing: { pos: [24, 13.5, 11.5], target: [11.6, 1.1, -1.2], label: 'Server & Ops Wing' },
};

export const LIGHTING_CONFIGS: Record<
  LightingPreset,
  {
    label: string;
    sunPos: [number, number, number];
    sunColor: string;
    sunIntensity: number;
    skyTop: string;
    skyHorizon: string;
    hemiSky: string;
    hemiGround: string;
    hemiIntensity: number;
    fillColor: string;
    fillIntensity: number;
    fogColor: string;
    fogDensity: number;
    exposure: number;
    rayOpacity: number;
  }
> = {
  golden: {
    label: 'Golden Hour',
    sunPos: [38, 22, 24],
    sunColor: '#ffca80',
    sunIntensity: 2.8,
    skyTop: '#2f4e80',
    skyHorizon: '#f2b179',
    hemiSky: '#c7dcf5',
    hemiGround: '#594b3d',
    hemiIntensity: 1.15,
    fillColor: '#98bce8',
    fillIntensity: 0.72,
    fogColor: '#e2b690',
    fogDensity: 0.0065,
    exposure: 1.08,
    rayOpacity: 0.09,
  },
  dusk: {
    label: 'Twilight',
    sunPos: [-32, 13, 18],
    sunColor: '#ff966b',
    sunIntensity: 1.55,
    skyTop: '#162040',
    skyHorizon: '#705270',
    hemiSky: '#6376b0',
    hemiGround: '#242330',
    hemiIntensity: 0.92,
    fillColor: '#6d8fd1',
    fillIntensity: 0.65,
    fogColor: '#3d3954',
    fogDensity: 0.0085,
    exposure: 1.06,
    rayOpacity: 0.06,
  },
  noon: {
    label: 'Crisp Day',
    sunPos: [20, 40, 26],
    sunColor: '#fff8ec',
    sunIntensity: 2.65,
    skyTop: '#3e7ec4',
    skyHorizon: '#d6e6f5',
    hemiSky: '#dceafc',
    hemiGround: '#6f7378',
    hemiIntensity: 1.25,
    fillColor: '#b0d0f5',
    fillIntensity: 0.75,
    fogColor: '#cbdceb',
    fogDensity: 0.0052,
    exposure: 1.02,
    rayOpacity: 0.045,
  },
};

const _camGoalPos = new THREE.Vector3();
const _camGoalTarget = new THREE.Vector3();
const _pointer = new THREE.Vector2();
const _raycaster = new THREE.Raycaster();
const _livePos = new THREE.Vector3();
const _panForward = new THREE.Vector3();
const _panRight = new THREE.Vector3();
const _panDelta = new THREE.Vector3();
const _upAxis = new THREE.Vector3(0, 1, 0);

/**
 * Lazy-loaded WebGL2 Three.js engine for SIKE AI Office.
 * Isolated in its own dynamic chunk so initial 2D Floorplan first-paint incurs
 * zero Three.js bundle download and zero WebGL context initialization.
 */
export function mountOffice3D(opts: MountOffice3DOptions): {
  api: Office3DControlsApi;
  dispose: () => void;
} | null {
  const { mount, employees, socialServers } = opts;

  const isSoftwareGl = (() => {
    const testCanvas = document.createElement('canvas');
    const gl = testCanvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  })();

  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
  } catch {
    opts.onWebglError('WebGL is unavailable in this browser environment.');
    return null;
  }

  const width = Math.max(1, mount.clientWidth);
  const height = Math.max(1, mount.clientHeight);
  const baseDpr = opts.hardwareProfile.baseDpr;
  let activeResScale = opts.initialResolutionScale;
  let activeEffectiveDpr = isSoftwareGl ? 1 : Math.max(0.5, activeResScale * baseDpr);
  renderer.setPixelRatio(activeEffectiveDpr);
  renderer.setSize(width, height, false);
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.style.display = 'block';
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = LIGHTING_CONFIGS.golden.exposure;
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  // Freeze static shadow maps by default; only refresh on scene/light/zone/walk updates
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = !isSoftwareGl;
  mount.appendChild(renderer.domElement);

  const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy() || 1);

  const scene = new THREE.Scene();
  const initialLight = LIGHTING_CONFIGS.golden;
  scene.background = new THREE.Color(initialLight.fogColor);
  scene.fog = new THREE.FogExp2(initialLight.fogColor, initialLight.fogDensity);

  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  const envTex = pmremGenerator.fromScene(roomEnv, 0.04).texture;
  roomEnv.dispose();
  scene.environment = envTex;
  pmremGenerator.dispose();

  const camera = new THREE.PerspectiveCamera(42, width / height, 0.3, 380);
  camera.position.set(...CAMERA_PRESETS.overview.pos);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(...CAMERA_PRESETS.overview.target);
  controls.enableDamping = !isSoftwareGl;
  controls.dampingFactor = 0.065;
  controls.enableRotate = true;
  controls.enableZoom = true;
  controls.enablePan = true;
  controls.screenSpacePanning = true;
  controls.minAzimuthAngle = -Infinity;
  controls.maxAzimuthAngle = Infinity;
  controls.minPolarAngle = 0.06;
  controls.maxPolarAngle = Math.PI * 0.485;
  controls.minDistance = 2.8;
  controls.maxDistance = 120;
  controls.mouseButtons = {
    LEFT: THREE.MOUSE.ROTATE,
    MIDDLE: THREE.MOUSE.DOLLY,
    RIGHT: THREE.MOUSE.PAN,
  };
  controls.touches = {
    ONE: THREE.TOUCH.ROTATE,
    TWO: THREE.TOUCH.DOLLY_PAN,
  };
  controls.autoRotate = opts.getAutoRotateEnabled();
  controls.autoRotateSpeed = 0.72;
  controls.update();
  renderer.domElement.style.pointerEvents = 'auto';
  renderer.domElement.style.touchAction = 'none';

  const uniforms: SceneShaderUniforms = {
    time: { value: 0 },
    sunDir: { value: new THREE.Vector3(...initialLight.sunPos).normalize() },
    sunColor: { value: new THREE.Color(initialLight.sunColor) },
    skyTopColor: { value: new THREE.Color(initialLight.skyTop) },
    skyHorizonColor: { value: new THREE.Color(initialLight.skyHorizon) },
    windStrength: { value: opts.initialWindStrength },
    rayOpacity: { value: initialLight.rayOpacity },
  };

  const keySun = new THREE.DirectionalLight(initialLight.sunColor, initialLight.sunIntensity);
  keySun.position.set(...initialLight.sunPos);
  keySun.castShadow = !isSoftwareGl;
  // Start at 1024px for fast overview boot; upgrades to 2048px when focusing closely on a room
  let activeShadowRes = isSoftwareGl ? 0 : 1024;
  keySun.shadow.mapSize.set(1024, 1024);
  keySun.shadow.camera.left = -36;
  keySun.shadow.camera.right = 36;
  keySun.shadow.camera.top = 34;
  keySun.shadow.camera.bottom = -34;
  keySun.shadow.camera.near = 6;
  keySun.shadow.camera.far = 110;
  keySun.shadow.bias = -0.0005;
  keySun.shadow.normalBias = 0.025;
  scene.add(keySun);

  const requestShadowRefresh = () => {
    if (!isSoftwareGl) renderer.shadowMap.needsUpdate = true;
  };

  const updateShadowResolution = (distToTarget: number) => {
    if (isSoftwareGl) return;
    const desired = distToTarget < 21 ? 2048 : 1024;
    if (desired === activeShadowRes) return;
    activeShadowRes = desired;
    keySun.shadow.mapSize.set(desired, desired);
    if (keySun.shadow.map) {
      keySun.shadow.map.dispose();
      keySun.shadow.map = null;
    }
    requestShadowRefresh();
  };

  const hemiLight = new THREE.HemisphereLight(
    initialLight.hemiSky,
    initialLight.hemiGround,
    initialLight.hemiIntensity
  );
  scene.add(hemiLight);

  const fillLight = new THREE.DirectionalLight(initialLight.fillColor, initialLight.fillIntensity);
  fillLight.position.set(-28, 18, -22);
  scene.add(fillLight);

  // Resolve initial focal zone (from 2D Quick-Jump, selected employee/server, or default overview)
  const pendingJump = opts.pendingJump;
  const initialSelected = opts.getSelectedState();
  const initialFocusZone: StreamableZoneId =
    pendingJump?.zoneId ??
    (initialSelected.selectedServerId
      ? 'serverwing'
      : initialSelected.selectedEmployeeCode
      ? EMPLOYEE_ZONE_MAP[initialSelected.selectedEmployeeCode] ?? 'openfloor'
      : 'openfloor');

  if (pendingJump && pendingJump.zoneId !== 'urban') {
    const meta = ZONE_META_BY_ID[pendingJump.zoneId];
    camera.position.set(...meta.cameraPos);
    controls.target.set(...meta.cameraTarget);
    controls.update();
  }

  const campus: CampusBuildResult = buildSikeCampus(
    scene,
    uniforms,
    employees,
    socialServers,
    isSoftwareGl,
    maxAnisotropy,
    {
      initialFocusZone,
      hardwareProfile: opts.hardwareProfile,
      onZoneMounted: () => {
        requestShadowRefresh();
      },
      onHydrationProgress: (loadedRoles, totalRoles, phase) => {
        opts.onHydrationProgress(loadedRoles, totalRoles, phase);
      },
    }
  );
  campus.applyUrbanMood('golden');
  requestShadowRefresh();

  let transitionActive = false;
  let isDragging = false;
  const IDLE_RESUME_MS = 4500;
  let lastInteractionTs = -IDLE_RESUME_MS - 1000;
  _camGoalPos.set(...CAMERA_PRESETS.overview.pos);
  _camGoalTarget.set(...CAMERA_PRESETS.overview.target);

  const onControlStart = () => {
    transitionActive = false;
    isDragging = true;
    controls.autoRotate = false;
    lastInteractionTs = performance.now();
  };
  const onControlEnd = () => {
    isDragging = false;
    lastInteractionTs = performance.now();
  };
  controls.addEventListener('start', onControlStart);
  controls.addEventListener('end', onControlEnd);

  let activeRayOpacity = initialLight.rayOpacity;
  let raysEnabled = true;

  const api: Office3DControlsApi = {
    applyLighting: (p) => {
      const cfg = LIGHTING_CONFIGS[p];
      keySun.position.set(...cfg.sunPos);
      keySun.color.set(cfg.sunColor);
      keySun.intensity = cfg.sunIntensity;
      hemiLight.color.set(cfg.hemiSky);
      hemiLight.groundColor.set(cfg.hemiGround);
      hemiLight.intensity = cfg.hemiIntensity;
      fillLight.color.set(cfg.fillColor);
      fillLight.intensity = cfg.fillIntensity;
      uniforms.sunDir.value.set(...cfg.sunPos).normalize();
      uniforms.sunColor.value.set(cfg.sunColor);
      uniforms.skyTopColor.value.set(cfg.skyTop);
      uniforms.skyHorizonColor.value.set(cfg.skyHorizon);
      activeRayOpacity = cfg.rayOpacity;
      uniforms.rayOpacity.value = raysEnabled ? activeRayOpacity : 0;
      if (scene.background instanceof THREE.Color) scene.background.set(cfg.fogColor);
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.set(cfg.fogColor);
        scene.fog.density = cfg.fogDensity;
      }
      renderer.toneMappingExposure = cfg.exposure;
      campus.applyUrbanMood(p);
      requestShadowRefresh();
    },
    setWind: (w) => {
      uniforms.windStrength.value = w;
    },
    setRays: (v) => {
      raysEnabled = v;
      uniforms.rayOpacity.value = v ? activeRayOpacity : 0;
      campus.volumetricGroup.visible = v;
    },
    setLabelsVisible: (v) => {
      campus.locomotion.setLabelsVisible(v);
    },
    setExpansionBays: (bays) => {
      campus.setExpansionBays(bays);
      requestShadowRefresh();
    },
    setAutoRotate: (v) => {
      if (v) {
        lastInteractionTs = -IDLE_RESUME_MS - 1000;
        controls.autoRotate = !transitionActive && !isDragging;
      } else {
        controls.autoRotate = false;
      }
    },
    setResolutionScale: (scale) => {
      activeResScale = Math.max(0.5, Math.min(1.0, scale));
      activeEffectiveDpr = isSoftwareGl ? 1 : Math.max(0.5, activeResScale * baseDpr);
      renderer.setPixelRatio(activeEffectiveDpr);
      const w = Math.max(1, mount.clientWidth);
      const h = Math.max(1, mount.clientHeight);
      renderer.setSize(w, h, false);
    },
    flyTo: (preset) => {
      const target = CAMERA_PRESETS[preset];
      _camGoalPos.set(...target.pos);
      _camGoalTarget.set(...target.target);
      if (preset === 'brain') campus.zoneManager.setFocusZone('brain');
      else if (preset === 'wing') campus.zoneManager.setFocusZone('serverwing');
      else campus.zoneManager.setFocusZone('openfloor');
      transitionActive = true;
      controls.autoRotate = false;
      lastInteractionTs = performance.now();
      requestShadowRefresh();
    },
    focusZone: (zoneId) => {
      const meta = ZONE_META_BY_ID[zoneId];
      campus.zoneManager.setFocusZone(zoneId);
      _camGoalPos.set(...meta.cameraPos);
      _camGoalTarget.set(...meta.cameraTarget);
      transitionActive = true;
      controls.autoRotate = false;
      lastInteractionTs = performance.now();
      requestShadowRefresh();
    },
    focusEmployee: (code) => {
      const zId = EMPLOYEE_ZONE_MAP[code];
      if (zId) campus.zoneManager.setFocusZone(zId);
      if (campus.locomotion.getLivePosition(code, _livePos)) {
        _camGoalTarget.set(_livePos.x, 1.2, _livePos.z);
        _camGoalPos.set(
          _livePos.x + (_livePos.x > 4 ? -4.5 : 4.5),
          5.8,
          _livePos.z + 7.2
        );
      } else {
        const p = campus.employeePositions.get(code);
        if (!p) return;
        _camGoalTarget.set(p[0], p[1] + 1.2, p[2]);
        _camGoalPos.set(p[0] + (p[0] > 4 ? -4.5 : 4.5), p[1] + 5.8, p[2] + 7.2);
      }
      transitionActive = true;
      controls.autoRotate = false;
      lastInteractionTs = performance.now();
      requestShadowRefresh();
    },
    focusServer: (id) => {
      campus.zoneManager.setFocusZone('serverwing');
      const p = campus.serverPositions.get(id);
      if (!p) return;
      _camGoalTarget.set(p[0], 1.2, p[2]);
      _camGoalPos.set(p[0] - 2.4, 4.6, p[2] + 6.8);
      transitionActive = true;
      controls.autoRotate = false;
      lastInteractionTs = performance.now();
      requestShadowRefresh();
    },
    dispatchEmployee: (code, zone) => {
      campus.locomotion.dispatchToZone(code, zone);
      requestShadowRefresh();
    },
    trimDistantZones: () => {
      campus.evictDistantZones(camera);
      requestShadowRefresh();
    },
    zoom: (factor) => {
      transitionActive = false;
      controls.autoRotate = false;
      lastInteractionTs = performance.now();
      const offset = camera.position.clone().sub(controls.target);
      const dist = Math.max(
        controls.minDistance,
        Math.min(controls.maxDistance, offset.length() * factor)
      );
      offset.setLength(dist);
      camera.position.copy(controls.target).add(offset);
      controls.update();
    },
  };

  if (opts.initialExpansionBays !== 0) {
    campus.setExpansionBays(opts.initialExpansionBays);
    requestShadowRefresh();
  }
  if (pendingJump) {
    opts.onPendingJumpConsumed();
    if (pendingJump.employeeCode) {
      api.focusEmployee(pendingJump.employeeCode);
    } else if (pendingJump.serverId) {
      api.focusServer(pendingJump.serverId);
    } else if (pendingJump.zoneId !== 'urban') {
      api.focusZone(pendingJump.zoneId);
    }
  } else if (initialSelected.selectedEmployeeCode && !isSoftwareGl) {
    api.focusEmployee(initialSelected.selectedEmployeeCode);
  }

  let downX = 0;
  let downY = 0;
  let lastMoveTs = 0;

  const updatePointer = (e: PointerEvent) => {
    const rect = renderer.domElement.getBoundingClientRect();
    _pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    _pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  };

  const onPointerDown = (e: PointerEvent) => {
    downX = e.clientX;
    downY = e.clientY;
    controls.autoRotate = false;
    lastInteractionTs = performance.now();
  };

  const onPointerCancel = () => {
    isDragging = false;
    lastInteractionTs = performance.now();
    renderer.domElement.style.cursor = 'grab';
  };

  const onPointerMove = (e: PointerEvent) => {
    if (isDragging) return;
    const now = performance.now();
    if (now - lastMoveTs < 45) return;
    lastMoveTs = now;
    updatePointer(e);
    _raycaster.setFromCamera(_pointer, camera);
    const hits = _raycaster.intersectObjects(campus.interactiveTargets, false);
    if (hits.length > 0) {
      const obj = hits[0].object;
      const { kind, id, label } = obj.userData as {
        kind?: string;
        id?: string;
        label?: string;
      };
      if (kind === 'employee' && id && opts.getSelectedState().hiddenCodes[id]) {
        opts.onHoverLabel(null);
        renderer.domElement.style.cursor = 'grab';
        return;
      }
      opts.onHoverLabel(label ?? null);
      renderer.domElement.style.cursor = 'pointer';
    } else {
      opts.onHoverLabel(null);
      renderer.domElement.style.cursor = 'grab';
    }
  };

  const onPointerUp = (e: PointerEvent) => {
    if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return;
    updatePointer(e);
    _raycaster.setFromCamera(_pointer, camera);
    const hits = _raycaster.intersectObjects(campus.interactiveTargets, false);
    if (hits.length === 0) return;
    const { kind, id } = hits[0].object.userData as { kind?: string; id?: string };
    if (kind === 'employee' && id) {
      if (opts.getSelectedState().hiddenCodes[id]) return;
      opts.onSelectEmployee(id);
      api.focusEmployee(id);
    } else if (kind === 'server' && id) {
      opts.onSelectServer(id);
      api.focusServer(id);
    } else if (kind === 'brain') {
      opts.onCameraPresetChange('brain');
      api.flyTo('brain');
    }
  };

  renderer.domElement.style.cursor = 'grab';
  renderer.domElement.addEventListener('pointerdown', onPointerDown);
  renderer.domElement.addEventListener('pointermove', onPointerMove);
  renderer.domElement.addEventListener('pointerup', onPointerUp);
  renderer.domElement.addEventListener('pointercancel', onPointerCancel);

  const keysDown = new Set<string>();
  const isTypingTarget = (target: EventTarget | null) => {
    if (!(target instanceof HTMLElement)) return false;
    const tag = target.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (isTypingTarget(e.target)) return;
    const k = e.key.toLowerCase();
    if (k === 'r') {
      api.flyTo('overview');
      return;
    }
    if (
      k === 'w' || k === 'a' || k === 's' || k === 'd' ||
      k === 'q' || k === 'e' ||
      k === 'arrowup' || k === 'arrowdown' || k === 'arrowleft' || k === 'arrowright'
    ) {
      keysDown.add(k);
      transitionActive = false;
      controls.autoRotate = false;
      lastInteractionTs = performance.now();
    }
  };
  const onKeyUp = (e: KeyboardEvent) => {
    keysDown.delete(e.key.toLowerCase());
  };
  const onWindowBlur = () => keysDown.clear();
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onWindowBlur);

  const ro = new ResizeObserver(() => {
    const w = Math.max(1, mount.clientWidth);
    const h = Math.max(1, mount.clientHeight);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  });
  ro.observe(mount);

  let frameId = 0;
  let disposed = false;
  let isPageVisible = !document.hidden;
  let isCanvasInView = true;
  let loopPaused = false;
  const clock = new THREE.Clock();

  function scheduleNext() {
    if (disposed) return;
    if (!isPageVisible || !isCanvasInView) {
      loopPaused = true;
      return;
    }
    loopPaused = false;
    if (isSoftwareGl) afterDraw(tick);
    else frameId = requestAnimationFrame(tick);
  }

  function resumeLoopIfNeeded() {
    if (disposed || !loopPaused || !isPageVisible || !isCanvasInView) return;
    loopPaused = false;
    clock.getDelta();
    if (isSoftwareGl) afterDraw(tick);
    else frameId = requestAnimationFrame(tick);
  }

  const onVisibilityChange = () => {
    isPageVisible = !document.hidden;
    if (isPageVisible) {
      resumeLoopIfNeeded();
    } else {
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      loopPaused = true;
    }
  };
  document.addEventListener('visibilitychange', onVisibilityChange);

  const viewObserver =
    typeof IntersectionObserver !== 'undefined'
      ? new IntersectionObserver(
          (entries) => {
            const visibleNow = entries.some((entry) => entry.isIntersecting);
            isCanvasInView = visibleNow;
            if (visibleNow) {
              resumeLoopIfNeeded();
            } else {
              cancelAnimationFrame(frameId);
              clearTimeout(frameId);
              loopPaused = true;
            }
          },
          { threshold: 0.02 }
        )
      : null;
  viewObserver?.observe(mount);

  function afterDraw(cb: () => void) {
    const gl = renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (disposed || !isPageVisible || !isCanvasInView) {
        if (sync) gl.deleteSync(sync);
        if (!disposed) loopPaused = true;
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        frameId = window.setTimeout(cb, 80);
      }
    };
    frameId = window.setTimeout(poll, 5);
  }

  let lastLodUpdateTs = 0;
  let lastShadowWalkRefreshTs = 0;
  let lastTelemetryTs = 0;
  let rollingFps = 60;
  const fpsWindow = new Float32Array(12);
  let fpsWindowIdx = 0;
  let fpsWindowFilled = 0;
  let lastFrameEndTs = performance.now();

  const onContextLost = (e: Event) => {
    e.preventDefault();
    campus.evictDistantZones(camera);
    opts.onWebglError('WebGL context lost. Switch to 2D Layout Mode or reload to recover.');
  };
  renderer.domElement.addEventListener('webglcontextlost', onContextLost);

  const tick = () => {
    if (disposed) return;
    if (!isPageVisible || !isCanvasInView) {
      loopPaused = true;
      return;
    }
    const nowMs = performance.now();
    const delta = Math.min(0.05, clock.getDelta());
    const elapsed = clock.elapsedTime;
    uniforms.time.value = elapsed;

    campus.brainOrbGroup.position.y = 2.0 + Math.sin(elapsed * 1.4) * 0.1;
    campus.brainRings[0].rotation.y = elapsed * 0.55;
    campus.brainRings[0].rotation.x = Math.sin(elapsed * 0.35) * 0.25;
    campus.brainRings[1].rotation.z = -elapsed * 0.4;

    campus.dustPoints.rotation.y = elapsed * 0.018;

    const {
      selectedEmployeeCode: selEmp,
      selectedServerId: selSrv,
      hiddenCodes: hidden,
    } = opts.getSelectedState();
    const reducedMotion = opts.getReducedMotion();

    const cullStats = campus.locomotion.update(
      delta,
      elapsed,
      selEmp,
      hidden,
      camera.position.x,
      camera.position.z,
      reducedMotion,
      camera
    );

    campus.updateServerAnimations(elapsed, reducedMotion);

    campus.serverHighlights.forEach((mesh, id) => {
      const mat = mesh.material as THREE.MeshBasicMaterial;
      mat.opacity = selSrv === id ? 0.9 : 0.0;
    });

    if (nowMs - lastLodUpdateTs >= 100) {
      const lodDt = Math.min(0.25, (nowMs - lastLodUpdateTs) / 1000);
      lastLodUpdateTs = nowMs;
      campus.updateLodAndStreaming(camera, lodDt, nowMs);
      updateShadowResolution(camera.position.distanceTo(controls.target));

      const perfMem = (performance as Performance & {
        memory?: { usedJSHeapSize: number; jsHeapSizeLimit: number };
      }).memory;
      if (perfMem && perfMem.jsHeapSizeLimit > 0 && perfMem.usedJSHeapSize / perfMem.jsHeapSizeLimit > 0.85) {
        campus.evictDistantZones(camera);
      }
    }

    if (!isSoftwareGl && !reducedMotion && nowMs - lastShadowWalkRefreshTs >= 600) {
      lastShadowWalkRefreshTs = nowMs;
      renderer.shadowMap.needsUpdate = true;
    }

    if (keysDown.size > 0) {
      const panSpeed = 16 * delta;
      _panDelta.set(0, 0, 0);
      camera.getWorldDirection(_panForward);
      _panForward.y = 0;
      if (_panForward.lengthSq() > 1e-6) _panForward.normalize();
      _panRight.crossVectors(_panForward, _upAxis).normalize();

      if (keysDown.has('w') || keysDown.has('arrowup')) _panDelta.addScaledVector(_panForward, panSpeed);
      if (keysDown.has('s') || keysDown.has('arrowdown')) _panDelta.addScaledVector(_panForward, -panSpeed);
      if (keysDown.has('d') || keysDown.has('arrowright')) _panDelta.addScaledVector(_panRight, panSpeed);
      if (keysDown.has('a') || keysDown.has('arrowleft')) _panDelta.addScaledVector(_panRight, -panSpeed);
      if (keysDown.has('e')) _panDelta.y += panSpeed * 0.75;
      if (keysDown.has('q')) _panDelta.y -= panSpeed * 0.75;

      if (_panDelta.lengthSq() > 0) {
        camera.position.add(_panDelta);
        controls.target.add(_panDelta);
        controls.target.x = THREE.MathUtils.clamp(controls.target.x, -38, 38);
        controls.target.z = THREE.MathUtils.clamp(controls.target.z, -34, 34);
        controls.target.y = THREE.MathUtils.clamp(controls.target.y, 0.2, 18);
        camera.position.y = Math.max(0.8, camera.position.y);
        lastInteractionTs = nowMs;
      }
    }

    if (transitionActive) {
      camera.position.x = THREE.MathUtils.damp(camera.position.x, _camGoalPos.x, 5.2, delta);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, _camGoalPos.y, 5.2, delta);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, _camGoalPos.z, 5.2, delta);
      controls.target.x = THREE.MathUtils.damp(controls.target.x, _camGoalTarget.x, 5.2, delta);
      controls.target.y = THREE.MathUtils.damp(controls.target.y, _camGoalTarget.y, 5.2, delta);
      controls.target.z = THREE.MathUtils.damp(controls.target.z, _camGoalTarget.z, 5.2, delta);
      if (
        camera.position.distanceTo(_camGoalPos) < 0.08 &&
        controls.target.distanceTo(_camGoalTarget) < 0.05
      ) {
        transitionActive = false;
        lastInteractionTs = nowMs;
      }
    }

    controls.autoRotate =
      opts.getAutoRotateEnabled() &&
      !transitionActive &&
      !isDragging &&
      nowMs - lastInteractionTs > IDLE_RESUME_MS;

    controls.update();
    renderer.render(scene, camera);

    // Throttled rolling-average FPS readout (zero-overhead typed ring buffer, ~350ms UI update)
    const frameMs = Math.max(1, nowMs - lastFrameEndTs);
    lastFrameEndTs = nowMs;
    fpsWindow[fpsWindowIdx] = Math.min(240, 1000 / frameMs);
    fpsWindowIdx = (fpsWindowIdx + 1) % fpsWindow.length;
    if (fpsWindowFilled < fpsWindow.length) fpsWindowFilled += 1;
    if (nowMs - lastTelemetryTs >= 350) {
      lastTelemetryTs = nowMs;
      let sum = 0;
      for (let k = 0; k < fpsWindowFilled; k++) sum += fpsWindow[k];
      rollingFps = Math.round(sum / Math.max(1, fpsWindowFilled));
      const snap = campus.getStreamingSnapshot();
      const lod = campus.getLodCounts();
      opts.onTelemetry({
        fps: rollingFps,
        drawCalls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
        geometries: renderer.info.memory.geometries,
        textures: renderer.info.memory.textures,
        loadedZones: snap.loaded.length,
        totalZones: snap.total,
        lod0: lod.lod0,
        lod1: lod.lod1,
        lod2: lod.lod2,
        visibleAvatars: cullStats.visibleAvatars,
        culledAvatars: cullStats.culledAvatars,
        effectiveDpr: activeEffectiveDpr,
        shadowFrozen: !renderer.shadowMap.autoUpdate,
        shadowRes: activeShadowRes,
      });
    }

    scheduleNext();
  };

  scheduleNext();

  return {
    api,
    dispose: () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      viewObserver?.disconnect();
      ro.disconnect();
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      controls.removeEventListener('start', onControlStart);
      controls.removeEventListener('end', onControlEnd);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointercancel', onPointerCancel);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onWindowBlur);
      controls.dispose();
      campus.dispose();
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
    },
  };
}
