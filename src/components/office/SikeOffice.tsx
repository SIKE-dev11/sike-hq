import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  Brain,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  Layers,
  Maximize2,
  Minimize2,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Scan,
  Server,
  SlidersHorizontal,
  Sun,
  Tag,
  Wind,
  X,
} from 'lucide-react';
import { useSike } from '../../state/SikeContext';
import { EmployeeStatus } from '../../types/sike';
import { buildSikeCampus, CampusBuildResult } from './scene/buildCampus';
import { DispatchZone } from './scene/avatarLocomotion';
import { SceneShaderUniforms } from './scene/materialsAndShaders';
import { EmployeeRosterWidget } from './EmployeeRosterWidget';

interface SikeOfficeProps {
  compact?: boolean;
  isFullScreenView?: boolean;
  onOpenBrain?: () => void;
}

type LightingPreset = 'golden' | 'dusk' | 'noon';
type CameraPresetId = 'overview' | 'brain' | 'wing';

const CAMERA_PRESETS: Record<
  CameraPresetId,
  { pos: [number, number, number]; target: [number, number, number]; label: string }
> = {
  overview: { pos: [4, 21, 36], target: [0, 0.8, 1.5], label: 'Front Overview' },
  brain: { pos: [-22, 11.5, 4.5], target: [-11.2, 1.5, -7.8], label: 'Brain Corner' },
  wing: { pos: [24, 13.5, 11.5], target: [11.6, 1.1, -1.2], label: 'Server & Ops Wing' },
};

const LIGHTING_CONFIGS: Record<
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

export const SikeOffice: React.FC<SikeOfficeProps> = ({
  compact = false,
  isFullScreenView = false,
  onOpenBrain,
}) => {
  const {
    employees,
    socialServers,
    selectedEmployeeCode,
    selectEmployee,
    selectedServerId,
    setSelectedServerId,
    immersiveMode,
    toggleImmersiveMode,
    setManagePanelsOpen,
    setActiveView,
    reducedMotion,
  } = useSike();

  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const [lightingPreset, setLightingPreset] = useState<LightingPreset>('golden');
  const [windStrength, setWindStrength] = useState(0.85);
  const [showRays, setShowRays] = useState(true);
  const [showLabels, setShowLabels] = useState(true);
  const [expansionBays, setExpansionBays] = useState<0 | 1 | 2>(0);
  const [helpOpen, setHelpOpen] = useState(false);
  const [autoRotateEnabled, setAutoRotateEnabled] = useState(!reducedMotion);
  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>('overview');
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [rosterOpen, setRosterOpen] = useState(false);
  const [hiddenCodes, setHiddenCodes] = useState<Record<string, boolean>>({});
  const [statusOverrides, setStatusOverrides] = useState<Record<string, EmployeeStatus>>({});
  const [hoverLabel, setHoverLabel] = useState<string | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);

  const callbacksRef = useRef({
    selectEmployee,
    setSelectedServerId,
    onOpenBrain,
    setActiveView,
    setCameraPreset,
  });
  callbacksRef.current = {
    selectEmployee,
    setSelectedServerId,
    onOpenBrain,
    setActiveView,
    setCameraPreset,
  };

  const selectedStateRef = useRef({
    selectedEmployeeCode,
    selectedServerId,
    hiddenCodes,
  });
  selectedStateRef.current = { selectedEmployeeCode, selectedServerId, hiddenCodes };

  const autoRotateEnabledRef = useRef(autoRotateEnabled);
  autoRotateEnabledRef.current = autoRotateEnabled;

  const reducedMotionRef = useRef(reducedMotion);
  reducedMotionRef.current = reducedMotion;

  const expansionBaysRef = useRef<0 | 1 | 2>(expansionBays);
  expansionBaysRef.current = expansionBays;

  const controlsApiRef = useRef<{
    applyLighting: (p: LightingPreset) => void;
    setWind: (w: number) => void;
    setRays: (v: boolean) => void;
    setLabelsVisible: (v: boolean) => void;
    setExpansionBays: (bays: 0 | 1 | 2) => void;
    setAutoRotate: (v: boolean) => void;
    flyTo: (preset: CameraPresetId) => void;
    focusEmployee: (code: string) => void;
    focusServer: (id: string) => void;
    dispatchEmployee: (code: string, zone: DispatchZone) => void;
    zoom: (factor: number) => void;
  } | null>(null);

  useEffect(() => {
    controlsApiRef.current?.applyLighting(lightingPreset);
  }, [lightingPreset]);

  useEffect(() => {
    controlsApiRef.current?.setWind(windStrength);
  }, [windStrength]);

  useEffect(() => {
    controlsApiRef.current?.setRays(showRays);
  }, [showRays]);

  useEffect(() => {
    controlsApiRef.current?.setLabelsVisible(showLabels);
  }, [showLabels]);

  useEffect(() => {
    controlsApiRef.current?.setExpansionBays(expansionBays);
  }, [expansionBays]);

  useEffect(() => {
    controlsApiRef.current?.setAutoRotate(autoRotateEnabled);
  }, [autoRotateEnabled]);

  useEffect(() => {
    if (reducedMotion) {
      setAutoRotateEnabled(false);
    }
  }, [reducedMotion]);

  // Mount WebGL2 Three.js scene once
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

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
      setWebglError('WebGL is unavailable in this browser environment.');
      return;
    }

    const width = Math.max(1, mount.clientWidth);
    const height = Math.max(1, mount.clientHeight);
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = LIGHTING_CONFIGS.golden.exposure;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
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
    controls.autoRotate = autoRotateEnabledRef.current;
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
      windStrength: { value: windStrength },
      rayOpacity: { value: initialLight.rayOpacity },
    };

    const keySun = new THREE.DirectionalLight(initialLight.sunColor, initialLight.sunIntensity);
    keySun.position.set(...initialLight.sunPos);
    keySun.castShadow = !isSoftwareGl;
    keySun.shadow.mapSize.set(2048, 2048);
    keySun.shadow.camera.left = -36;
    keySun.shadow.camera.right = 36;
    keySun.shadow.camera.top = 34;
    keySun.shadow.camera.bottom = -34;
    keySun.shadow.camera.near = 6;
    keySun.shadow.camera.far = 110;
    keySun.shadow.bias = -0.0005;
    keySun.shadow.normalBias = 0.025;
    scene.add(keySun);

    const hemiLight = new THREE.HemisphereLight(
      initialLight.hemiSky,
      initialLight.hemiGround,
      initialLight.hemiIntensity
    );
    scene.add(hemiLight);

    const fillLight = new THREE.DirectionalLight(initialLight.fillColor, initialLight.fillIntensity);
    fillLight.position.set(-28, 18, -22);
    scene.add(fillLight);

    const campus: CampusBuildResult = buildSikeCampus(
      scene,
      uniforms,
      employees,
      socialServers,
      isSoftwareGl,
      maxAnisotropy
    );
    campus.applyUrbanMood('golden');

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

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

    controlsApiRef.current = {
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
      },
      setAutoRotate: (v) => {
        if (v) {
          lastInteractionTs = -IDLE_RESUME_MS - 1000;
          controls.autoRotate = !transitionActive && !isDragging;
        } else {
          controls.autoRotate = false;
        }
      },
      flyTo: (preset) => {
        const target = CAMERA_PRESETS[preset];
        _camGoalPos.set(...target.pos);
        _camGoalTarget.set(...target.target);
        transitionActive = true;
        controls.autoRotate = false;
        lastInteractionTs = performance.now();
      },
      focusEmployee: (code) => {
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
      },
      focusServer: (id) => {
        const p = campus.serverPositions.get(id);
        if (!p) return;
        _camGoalTarget.set(p[0], 1.2, p[2]);
        _camGoalPos.set(p[0] - 2.4, 4.6, p[2] + 6.8);
        transitionActive = true;
        controls.autoRotate = false;
        lastInteractionTs = performance.now();
      },
      dispatchEmployee: (code, zone) => {
        campus.locomotion.dispatchToZone(code, zone);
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

    if (expansionBaysRef.current !== 0) {
      campus.setExpansionBays(expansionBaysRef.current);
    }
    if (selectedStateRef.current.selectedEmployeeCode && !isSoftwareGl) {
      controlsApiRef.current.focusEmployee(selectedStateRef.current.selectedEmployeeCode);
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
      // Pause orbital auto-rotation immediately on pointer contact
      controls.autoRotate = false;
      lastInteractionTs = performance.now();
    };

    const onPointerCancel = () => {
      isDragging = false;
      lastInteractionTs = performance.now();
      renderer.domElement.style.cursor = 'grab';
    };

    const onPointerMove = (e: PointerEvent) => {
      // Skip raycasting while orbiting/panning to preserve smooth 60fps drag performance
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
        if (kind === 'employee' && id && selectedStateRef.current.hiddenCodes[id]) {
          setHoverLabel(null);
          renderer.domElement.style.cursor = 'grab';
          return;
        }
        setHoverLabel(label ?? null);
        renderer.domElement.style.cursor = 'pointer';
      } else {
        setHoverLabel(null);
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
        if (selectedStateRef.current.hiddenCodes[id]) return;
        callbacksRef.current.selectEmployee(id);
        controlsApiRef.current?.focusEmployee(id);
      } else if (kind === 'server' && id) {
        callbacksRef.current.setSelectedServerId(id);
        controlsApiRef.current?.focusServer(id);
      } else if (kind === 'brain') {
        callbacksRef.current.setCameraPreset('brain');
        controlsApiRef.current?.flyTo('brain');
      }
    };

    renderer.domElement.style.cursor = 'grab';
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointercancel', onPointerCancel);

    // Optional directional X/Y/Z keyboard panning (WASD/Arrows = XZ, Q/E = Y elevation, R = reset)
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
        controlsApiRef.current?.flyTo('overview');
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
      if (!mount) return;
      const w = Math.max(1, mount.clientWidth);
      const h = Math.max(1, mount.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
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
      clock.getDelta(); // Reset delta so paused duration doesn't cause a jump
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

    const tick = () => {
      if (disposed) return;
      if (!isPageVisible || !isCanvasInView) {
        loopPaused = true;
        return;
      }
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
      } = selectedStateRef.current;

      // Update dynamic walking, pathfinding, idle-to-active pose blending, visibility & highlight rings
      campus.locomotion.update(
        delta,
        elapsed,
        selEmp,
        hidden,
        camera.position.x,
        camera.position.z,
        reducedMotionRef.current
      );

      // Update blinking standby diagnostic LEDs & subtle airflow shimmer inside Server Room racks
      campus.updateServerAnimations(elapsed, reducedMotionRef.current);

      campus.serverHighlights.forEach((mesh, id) => {
        const mat = mesh.material as THREE.MeshBasicMaterial;
        mat.opacity = selSrv === id ? 0.9 : 0.0;
      });

      // Apply smooth directional X/Y/Z keyboard panning (zero per-frame heap allocation)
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
          lastInteractionTs = performance.now();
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
          lastInteractionTs = performance.now();
        }
      }

      controls.autoRotate =
        autoRotateEnabledRef.current &&
        !transitionActive &&
        !isDragging &&
        performance.now() - lastInteractionTs > IDLE_RESUME_MS;

      controls.update();
      renderer.render(scene, camera);

      scheduleNext();
    };

    scheduleNext();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      viewObserver?.disconnect();
      ro.disconnect();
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
      controlsApiRef.current = null;
    };
    // Mount once; state sync happens via refs and controlsApiRef
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleBrainClick = () => {
    if (onOpenBrain) onOpenBrain();
    else setActiveView('brain');
  };

  const handleCameraPreset = (preset: CameraPresetId) => {
    setCameraPreset(preset);
    controlsApiRef.current?.flyTo(preset);
  };

  const handleSelectAndFocus = (code: string) => {
    selectEmployee(code);
    setHiddenCodes((prev) => (prev[code] ? { ...prev, [code]: false } : prev));
    controlsApiRef.current?.focusEmployee(code);
  };

  const handleDropdownChange = (val: string) => {
    if (val === '__roster__') {
      setRosterOpen(true);
      return;
    }
    if (!val) {
      selectEmployee(null);
      return;
    }
    handleSelectAndFocus(val);
  };

  const activeServer = selectedServerId
    ? socialServers.find((s) => s.id === selectedServerId) ?? null
    : null;

  return (
    <div
      className={`relative w-full overflow-hidden rounded-xl border glass-webgl-frame flex flex-col bg-[#0c120d] ${
        immersiveMode
          ? 'h-[calc(100vh-56px)]'
          : isFullScreenView
          ? 'min-h-[560px] lg:h-[calc(100vh-132px)]'
          : compact
          ? 'h-[400px] sm:h-[460px]'
          : 'h-[480px] lg:h-[580px]'
      }`}
    >
      {/* Preserved SIKE Office Top Controls Toolbar */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 px-3 py-2 glass-webgl-bar border-b">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-xs font-medium text-on-surface whitespace-nowrap">
            SIKE AI Office · 3D Indoor Studio
          </span>
          <span className="text-xs text-on-surface-variant whitespace-nowrap hidden sm:inline">
            · 20 Employees · 5 Servers · Demo Mode
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <label
            className="sr-only"
            htmlFor={compact ? 'office3d-jump-compact' : 'office3d-jump-main'}
          >
            Select employee
          </label>
          <select
            id={compact ? 'office3d-jump-compact' : 'office3d-jump-main'}
            value={selectedEmployeeCode ?? ''}
            onChange={(e) => handleDropdownChange(e.target.value)}
            className="h-8 rounded border border-outline-variant bg-surface-container text-on-surface text-xs px-2 max-w-[180px] focus:border-primary"
          >
            <option value="">Select employee...</option>
            <option value="__roster__">Open Roster Manager (20)...</option>
            {employees.map((e) => (
              <option key={e.employeeCode} value={e.employeeCode}>
                {e.employeeCode} — {e.role}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleBrainClick}
            className="h-8 px-2.5 rounded border border-outline-variant bg-surface-container hover:bg-surface-container-high text-xs text-on-surface inline-flex items-center gap-1 whitespace-nowrap"
          >
            <Brain className="w-3.5 h-3.5 text-primary" />
            <span className="hidden md:inline">Central Brain</span>
          </button>

          <div className="inline-flex items-center rounded border border-outline-variant bg-surface-container overflow-hidden">
            <button
              type="button"
              onClick={() => controlsApiRef.current?.zoom(1.18)}
              aria-label="Zoom out"
              className="w-8 h-8 flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => controlsApiRef.current?.zoom(0.84)}
              aria-label="Zoom in"
              className="w-8 h-8 flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high border-l border-outline-variant"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => handleCameraPreset('overview')}
            aria-label="Fit office to screen"
            title="Fit studio to view"
            className="h-8 w-8 rounded border border-outline-variant bg-surface-container flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high"
          >
            <Scan className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => handleCameraPreset('overview')}
            aria-label="Reset camera view"
            title="Reset view"
            className="h-8 w-8 rounded border border-outline-variant bg-surface-container flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setRosterOpen((v) => !v)}
            aria-label="Toggle Employee Roster & Panels"
            title="Employee Roster & Panels"
            className={`h-8 px-2.5 rounded border inline-flex items-center gap-1 text-xs whitespace-nowrap transition-colors ${
              rosterOpen
                ? 'border-primary bg-primary text-on-primary font-medium'
                : 'border-outline-variant bg-surface-container text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Panels</span>
          </button>

          <button
            type="button"
            onClick={toggleImmersiveMode}
            className={`h-8 px-2.5 rounded border inline-flex items-center gap-1 text-xs whitespace-nowrap transition-colors ${
              immersiveMode
                ? 'border-primary bg-primary text-on-primary font-medium'
                : 'border-outline-variant bg-surface-container text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high'
            }`}
          >
            {immersiveMode ? (
              <Minimize2 className="w-3.5 h-3.5" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" />
            )}
            <span className="hidden sm:inline">
              {immersiveMode ? 'Exit Immersive' : 'Immersive'}
            </span>
          </button>
        </div>
      </div>

      {/* Isolated 3D WebGL Viewport */}
      <div className="relative flex-1 min-h-0 overflow-hidden">
        <div ref={canvasMountRef} className="w-full h-full select-none" />

        {webglError && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#0c120d] p-6 text-center text-xs text-on-surface-variant">
            {webglError}
          </div>
        )}

        {/* Lightweight hover chip (no backdrop-blur over WebGL) */}
        {hoverLabel && !activeServer && (
          <div className="pointer-events-none absolute top-3 left-3 px-2.5 py-1 rounded-md glass-webgl-hud border text-[11px] font-medium text-on-surface">
            {hoverLabel}
          </div>
        )}

        {/* Offline Server Rack Status Drawer (no backdrop-blur over WebGL) */}
        {activeServer && (
          <aside
            aria-label={`${activeServer.name} server status`}
            className="absolute top-3 left-3 w-64 max-w-[calc(100%-1.5rem)] rounded-lg border glass-webgl-hud p-3 flex flex-col gap-2 text-xs text-on-surface"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Server className="w-3.5 h-3.5 text-primary shrink-0" />
                <div className="min-w-0">
                  <div className="font-semibold text-[12px] text-on-surface truncate">
                    {activeServer.name}
                  </div>
                  <div className="font-mono text-[10px] text-on-surface-variant truncate">
                    {activeServer.rackLabel} · {activeServer.handlePlaceholder}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedServerId(null)}
                aria-label="Close server details"
                className="w-6 h-6 rounded flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="rounded border border-outline-variant/60 bg-surface-container/60 px-2 py-1.5 flex items-center justify-between gap-2 text-[11px]">
              <span className="text-on-surface-variant">Connection</span>
              <span className="font-mono text-secondary">{activeServer.connectionStatus}</span>
            </div>
            <div className="text-[11px] text-on-surface-variant">
              {activeServer.demoModeNote}
            </div>
            <div className="flex flex-wrap items-center justify-end gap-1.5 pt-0.5">
              <button
                type="button"
                onClick={() => controlsApiRef.current?.focusServer(activeServer.id)}
                className="px-2 py-1 rounded border border-outline-variant bg-surface-container hover:bg-surface-container-high text-[11px] text-on-surface"
              >
                Zoom Rack
              </button>
              <button
                type="button"
                onClick={() => handleCameraPreset('wing')}
                className="px-2 py-1 rounded border border-primary/50 bg-primary/15 hover:bg-primary/25 text-[11px] text-primary"
              >
                Server Wing
              </button>
              <button
                type="button"
                onClick={() => setActiveView('analytics')}
                className="px-2 py-1 rounded border border-sage-base/50 bg-sage-base/20 hover:bg-sage-base/30 text-[11px] text-on-primary-container"
              >
                Analytics
              </button>
            </div>
          </aside>
        )}

        {/* Interactive Employee Roster Management Widget (local demo state only) */}
        {rosterOpen && (
          <EmployeeRosterWidget
            employees={employees}
            selectedEmployeeCode={selectedEmployeeCode}
            hiddenCodes={hiddenCodes}
            statusOverrides={statusOverrides}
            onSelectAndFocus={handleSelectAndFocus}
            onDispatchEmployee={(code, zone) => {
              selectEmployee(code);
              setHiddenCodes((prev) => (prev[code] ? { ...prev, [code]: false } : prev));
              controlsApiRef.current?.dispatchEmployee(code, zone);
            }}
            onToggleVisibility={(code) =>
              setHiddenCodes((prev) => ({ ...prev, [code]: !prev[code] }))
            }
            onChangeStatus={(code, status) =>
              setStatusOverrides((prev) => ({ ...prev, [code]: status }))
            }
            onShowAll={() => setHiddenCodes({})}
            onResetRoster={() => {
              setHiddenCodes({});
              setStatusOverrides({});
            }}
            onOpenDashboardPanels={() => setManagePanelsOpen(true)}
            onClose={() => setRosterOpen(false)}
          />
        )}

        {/* Collapsible 3-Way Bird's-Eye Camera & Lighting Dock */}
        <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 flex flex-col items-center max-w-[94%]">
          <button
            type="button"
            onClick={() => setDockCollapsed((v) => !v)}
            className="pointer-events-auto px-2.5 py-1 rounded-t-md border border-b-0 glass-webgl-hud text-[10px] font-medium text-on-surface-variant hover:text-on-surface inline-flex items-center gap-1"
          >
            {dockCollapsed ? (
              <ChevronUp className="w-3 h-3" />
            ) : (
              <ChevronDown className="w-3 h-3" />
            )}
            {dockCollapsed ? 'Show Scene Controls' : 'Hide Controls'}
          </button>

          {!dockCollapsed && (
            <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2 px-3 py-2 rounded-lg border glass-webgl-hud text-[11px] text-on-surface">
              {/* 3-Way Bird's-Eye Camera System */}
              <div className="inline-flex items-center rounded border border-outline-variant overflow-hidden">
                {(Object.keys(CAMERA_PRESETS) as CameraPresetId[]).map((id) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => handleCameraPreset(id)}
                    className={`px-2 py-1 text-[11px] whitespace-nowrap transition-colors ${
                      cameraPreset === id
                        ? 'bg-primary text-on-primary font-medium'
                        : 'bg-surface-container text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    {CAMERA_PRESETS[id].label}
                  </button>
                ))}
              </div>

              {/* Continuous 360° Orbital Auto-Rotate Play/Pause Toggle */}
              <button
                type="button"
                onClick={() => setAutoRotateEnabled((v) => !v)}
                aria-pressed={autoRotateEnabled}
                aria-label={autoRotateEnabled ? 'Pause 360-degree auto-rotate' : 'Start 360-degree auto-rotate'}
                title={autoRotateEnabled ? 'Pause 360° Auto-Rotate' : 'Play 360° Auto-Rotate'}
                className={`px-2 py-1 rounded border text-[11px] inline-flex items-center gap-1 whitespace-nowrap transition-colors ${
                  autoRotateEnabled
                    ? 'border-primary/70 bg-primary/20 text-primary font-medium'
                    : 'border-outline-variant bg-surface-container text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {autoRotateEnabled ? (
                  <Pause className="w-3 h-3" />
                ) : (
                  <Play className="w-3 h-3" />
                )}
                <span>360°</span>
              </button>

              {/* Lighting Mood */}
              <div className="inline-flex items-center gap-1">
                <Sun className="w-3.5 h-3.5 text-secondary shrink-0" />
                <div className="inline-flex items-center rounded border border-outline-variant overflow-hidden">
                  {(Object.keys(LIGHTING_CONFIGS) as LightingPreset[]).map((id) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setLightingPreset(id)}
                      className={`px-2 py-1 text-[11px] whitespace-nowrap ${
                        lightingPreset === id
                          ? 'bg-secondary text-on-secondary font-semibold'
                          : 'bg-surface-container text-on-surface-variant hover:text-on-surface'
                      }`}
                    >
                      {LIGHTING_CONFIGS[id].label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Wind Speed */}
              <label className="inline-flex items-center gap-1.5 text-on-surface-variant whitespace-nowrap">
                <Wind className="w-3.5 h-3.5 text-primary shrink-0" />
                <span className="hidden sm:inline">Wind</span>
                <input
                  type="range"
                  min={0}
                  max={2}
                  step={0.05}
                  value={windStrength}
                  onChange={(e) => setWindStrength(Number(e.target.value))}
                  aria-label="Foliage and curtain wind strength"
                  className="w-16 accent-[#8ec499]"
                />
              </label>

              {/* Volumetric Light Shafts toggle */}
              <button
                type="button"
                onClick={() => setShowRays((v) => !v)}
                className={`px-2 py-1 rounded border text-[11px] whitespace-nowrap ${
                  showRays
                    ? 'border-secondary/60 bg-secondary/15 text-on-secondary-container'
                    : 'border-outline-variant bg-surface-container text-on-surface-variant'
                }`}
              >
                Volumetric Rays
              </button>

              {/* Floating Role Labels visibility toggle */}
              <button
                type="button"
                onClick={() => setShowLabels((v) => !v)}
                aria-pressed={showLabels}
                aria-label={showLabels ? 'Hide floating role labels' : 'Show floating role labels'}
                title={showLabels ? 'Hide floating role labels' : 'Show floating role labels'}
                className={`px-2 py-1 rounded border text-[11px] inline-flex items-center gap-1 whitespace-nowrap transition-colors ${
                  showLabels
                    ? 'border-primary/70 bg-primary/20 text-primary font-medium'
                    : 'border-outline-variant bg-surface-container text-on-surface-variant hover:text-on-surface'
                }`}
              >
                <Tag className="w-3 h-3" />
                <span>Labels</span>
              </button>

              {/* Live Modular Bay Expansion Preview */}
              <div
                className="inline-flex items-center gap-1"
                title="Preview modular studio expansion bays"
              >
                <Layers className="w-3.5 h-3.5 text-primary shrink-0" />
                <div className="inline-flex items-center rounded border border-outline-variant overflow-hidden">
                  {(
                    [
                      { value: 0, label: 'Base' },
                      { value: 1, label: '+1' },
                      { value: 2, label: '+2' },
                    ] as const
                  ).map((bay) => (
                    <button
                      key={bay.value}
                      type="button"
                      onClick={() => setExpansionBays(bay.value)}
                      className={`px-1.5 py-1 text-[11px] whitespace-nowrap transition-colors ${
                        expansionBays === bay.value
                          ? 'bg-primary text-on-primary font-semibold'
                          : 'bg-surface-container text-on-surface-variant hover:text-on-surface'
                      }`}
                    >
                      {bay.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Camera & Keyboard Controls Help */}
              <button
                type="button"
                onClick={() => setHelpOpen((v) => !v)}
                aria-expanded={helpOpen}
                aria-label="Camera and keyboard controls help"
                title="Camera & keyboard shortcuts"
                className={`w-6 h-6 rounded border inline-flex items-center justify-center transition-colors ${
                  helpOpen
                    ? 'border-primary/70 bg-primary/20 text-primary'
                    : 'border-outline-variant bg-surface-container text-on-surface-variant hover:text-on-surface'
                }`}
              >
                <HelpCircle className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {helpOpen && !dockCollapsed && (
            <div className="pointer-events-auto order-first mb-2 px-3 py-2 rounded-lg border glass-webgl-hud text-[11px] text-on-surface-variant grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-1 max-w-[92vw]">
              <span><strong className="text-on-surface font-medium">Drag</strong> · 360° orbit</span>
              <span><strong className="text-on-surface font-medium">Right-drag</strong> · Pan</span>
              <span><strong className="text-on-surface font-medium">Scroll</strong> · Zoom</span>
              <span><strong className="text-on-surface font-medium">WASD / Arrows</strong> · Move</span>
              <span><strong className="text-on-surface font-medium">Q / E</strong> · Height</span>
              <span><strong className="text-on-surface font-medium">R</strong> · Reset · Click rack/orb</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
