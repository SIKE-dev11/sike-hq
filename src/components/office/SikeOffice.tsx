import React, { useEffect, useRef, useState } from 'react';
import {
  Box,
  Brain,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  Layers,
  LayoutGrid,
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
import { EMPLOYEE_ZONE_MAP, StreamableZoneId } from './scene/zoneConfig';
import type {
  CameraPresetId,
  LightingPreset,
  Office3DControlsApi,
  PendingJumpTarget,
} from './scene/mountOffice3D';
import { EmployeeRosterWidget } from './EmployeeRosterWidget';
import { Office2DLayout } from './Office2DLayout';
import { ResolutionScaleControl } from './ResolutionScaleControl';
import { useAdaptiveLoader } from './scene/useAdaptiveLoader';

const VIEW_MODE_STORAGE_KEY = 'sike_office_view_mode_v3';
type OfficeViewMode = '3d' | '2d';

interface SikeOfficeProps {
  compact?: boolean;
  isFullScreenView?: boolean;
  onOpenBrain?: () => void;
}

const CAMERA_PRESETS: Record<CameraPresetId, { label: string }> = {
  overview: { label: 'Front Overview' },
  brain: { label: 'Brain Corner' },
  wing: { label: 'Server & Ops Wing' },
};

const LIGHTING_CONFIGS: Record<LightingPreset, { label: string }> = {
  golden: { label: 'Golden Hour' },
  dusk: { label: 'Twilight' },
  noon: { label: 'Crisp Day' },
};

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
  const {
    profile: hardwareProfile,
    resolutionScale,
    setResolutionScale,
    hydration,
    resetHydration,
    updateHydration,
  } = useAdaptiveLoader(employees.length);

  const [viewMode, setViewMode] = useState<OfficeViewMode>(() => {
    try {
      const saved = window.localStorage.getItem(VIEW_MODE_STORAGE_KEY);
      if (saved === '2d' || saved === '3d') return saved;
    } catch {
      // ignore storage errors
    }
    return '3d';
  });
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
  const [loading3D, setLoading3D] = useState(false);

  const pendingJumpRef = useRef<PendingJumpTarget | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(VIEW_MODE_STORAGE_KEY, viewMode);
    } catch {
      // ignore
    }
  }, [viewMode]);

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

  const controlsApiRef = useRef<Office3DControlsApi | null>(null);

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
    controlsApiRef.current?.setResolutionScale(resolutionScale);
  }, [resolutionScale]);

  useEffect(() => {
    if (reducedMotion) {
      setAutoRotateEnabled(false);
    }
  }, [reducedMotion]);

  // Dynamically import and mount the Three.js WebGL2 engine ONLY when in 3D View
  // (zero Three.js bundle download and zero WebGL context on initial 2D Floorplan paint)
  useEffect(() => {
    if (viewMode !== '3d') {
      setHoverLabel(null);
      setLoading3D(false);
      setWebglError(null);
      return;
    }
    const mount = canvasMountRef.current;
    if (!mount) return;

    let cancelled = false;
    let instance: { api: Office3DControlsApi; dispose: () => void } | null = null;
    setLoading3D(true);
    setWebglError(null);
    resetHydration();

    import('./scene/mountOffice3D')
      .then(({ mountOffice3D }) => {
        if (cancelled) return;
        instance = mountOffice3D({
          mount,
          employees,
          socialServers,
          hardwareProfile,
          initialResolutionScale: resolutionScale,
          initialWindStrength: windStrength,
          initialExpansionBays: expansionBaysRef.current,
          pendingJump: pendingJumpRef.current,
          getSelectedState: () => selectedStateRef.current,
          getAutoRotateEnabled: () => autoRotateEnabledRef.current,
          getReducedMotion: () => reducedMotionRef.current,
          onSelectEmployee: (code) => callbacksRef.current.selectEmployee(code),
          onSelectServer: (id) => callbacksRef.current.setSelectedServerId(id),
          onCameraPresetChange: (preset) => callbacksRef.current.setCameraPreset(preset),
          onHoverLabel: (label) => setHoverLabel(label),
          onWebglError: (msg) => setWebglError(msg),
          onTelemetry: () => {},
          onHydrationProgress: (loadedRoles, totalRoles, phase) => {
            if (!cancelled) updateHydration(loadedRoles, phase);
          },
          onPendingJumpConsumed: () => {
            pendingJumpRef.current = null;
          },
        });
        if (instance) {
          controlsApiRef.current = instance.api;
          instance.api.applyLighting(lightingPreset);
          instance.api.setRays(showRays);
          instance.api.setLabelsVisible(showLabels);
        }
        setLoading3D(false);
      })
      .catch(() => {
        if (!cancelled) {
          setLoading3D(false);
          setWebglError('Failed to load the 3D office engine. Try switching back to 2D View.');
        }
      });

    return () => {
      cancelled = true;
      instance?.dispose();
      controlsApiRef.current = null;
    };
    // Re-mount cleanly when toggling between 2D Layout Mode and 3D View
  }, [viewMode]);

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
    if (viewMode === '2d') {
      pendingJumpRef.current = {
        zoneId: EMPLOYEE_ZONE_MAP[code] ?? 'openfloor',
        employeeCode: code,
      };
      setViewMode('3d');
      return;
    }
    controlsApiRef.current?.focusEmployee(code);
  };

  const handleJumpToZoneFrom2D = (zoneId: StreamableZoneId) => {
    if (zoneId === 'brain') setCameraPreset('brain');
    else if (zoneId === 'serverwing') setCameraPreset('wing');
    else setCameraPreset('overview');
    pendingJumpRef.current = { zoneId };
    setViewMode('3d');
  };

  const handleJumpToServerFrom2D = (serverId: string) => {
    setSelectedServerId(serverId);
    setCameraPreset('wing');
    pendingJumpRef.current = { zoneId: 'serverwing', serverId };
    setViewMode('3d');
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
          {/* Instant 2D Layout Mode / 3D View Toggle */}
          <div
            className="inline-flex items-center rounded border border-outline-variant overflow-hidden"
            role="group"
            aria-label="Office view mode"
          >
            <button
              type="button"
              onClick={() => setViewMode('2d')}
              aria-pressed={viewMode === '2d'}
              title="Switch to fast 2D floorplan & quick-jump directory (pauses WebGL)"
              className={`h-8 px-2 text-xs inline-flex items-center gap-1 whitespace-nowrap transition-colors ${
                viewMode === '2d'
                  ? 'bg-primary text-on-primary font-medium'
                  : 'bg-surface-container text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">2D</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('3d')}
              aria-pressed={viewMode === '3d'}
              title="Switch to interactive 3D studio view"
              className={`h-8 px-2 text-xs inline-flex items-center gap-1 whitespace-nowrap border-l border-outline-variant transition-colors ${
                viewMode === '3d'
                  ? 'bg-primary text-on-primary font-medium'
                  : 'bg-surface-container text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high'
              }`}
            >
              <Box className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">3D</span>
            </button>
          </div>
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
              disabled={viewMode === '2d'}
              onClick={() => controlsApiRef.current?.zoom(1.18)}
              aria-label="Zoom out"
              className="w-8 h-8 flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high disabled:opacity-40 disabled:pointer-events-none"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled={viewMode === '2d'}
              onClick={() => controlsApiRef.current?.zoom(0.84)}
              aria-label="Zoom in"
              className="w-8 h-8 flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high border-l border-outline-variant disabled:opacity-40 disabled:pointer-events-none"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            disabled={viewMode === '2d'}
            onClick={() => handleCameraPreset('overview')}
            aria-label="Fit office to screen"
            title="Fit studio to view"
            className="h-8 w-8 rounded border border-outline-variant bg-surface-container flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high disabled:opacity-40 disabled:pointer-events-none"
          >
            <Scan className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            disabled={viewMode === '2d'}
            onClick={() => handleCameraPreset('overview')}
            aria-label="Reset camera view"
            title="Reset view"
            className="h-8 w-8 rounded border border-outline-variant bg-surface-container flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high disabled:opacity-40 disabled:pointer-events-none"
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

          <ResolutionScaleControl
            scale={resolutionScale}
            baseDpr={hardwareProfile.baseDpr}
            hardwareTier={hardwareProfile.tier}
            recommendedScale={hardwareProfile.recommendedScale}
            disabled={viewMode === '2d'}
            onChange={setResolutionScale}
          />
        </div>
      </div>

      {/* Viewport: Zero-WebGL 2D Quick-Jump Mode OR Isolated 3D WebGL Viewport */}
      <div className="relative flex-1 min-h-0 overflow-hidden">
        {viewMode === '2d' ? (
          <Office2DLayout
            employees={employees}
            socialServers={socialServers}
            selectedEmployeeCode={selectedEmployeeCode}
            selectedServerId={selectedServerId}
            statusOverrides={statusOverrides}
            onSelectEmployee={(code) => {
              selectEmployee(code);
              setHiddenCodes((prev) => (prev[code] ? { ...prev, [code]: false } : prev));
            }}
            onSelectServer={(serverId) => {
              setSelectedServerId(serverId);
            }}
            onJumpToZone={handleJumpToZoneFrom2D}
            onJumpToEmployee={(code, zoneId) => {
              selectEmployee(code);
              setHiddenCodes((prev) => (prev[code] ? { ...prev, [code]: false } : prev));
              pendingJumpRef.current = { zoneId, employeeCode: code };
              setViewMode('3d');
            }}
            onJumpToServer={handleJumpToServerFrom2D}
          />
        ) : (
          <div ref={canvasMountRef} className="w-full h-full select-none" />
        )}

        {viewMode === '3d' && loading3D && !webglError && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[#0c120d]/90 text-xs text-on-surface-variant">
            <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md border border-outline-variant bg-[#121c15]">
              <Box className="w-3.5 h-3.5 text-primary animate-pulse" />
              Loading 3D studio engine…
            </span>
          </div>
        )}

        {viewMode === '3d' && webglError && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#0c120d] p-6 text-center text-xs text-on-surface-variant">
            {webglError}
          </div>
        )}

        {/* Lightweight hover chip (no backdrop-blur over WebGL) */}
        {viewMode === '3d' && hoverLabel && !activeServer && (
          <div className="pointer-events-none absolute top-3 left-3 px-2.5 py-1 rounded-md glass-webgl-hud border text-[11px] font-medium text-on-surface">
            {hoverLabel}
          </div>
        )}

        {/* Subtle non-blocking staggered hydration indicator (camera remains fully interactive) */}
        {viewMode === '3d' && !loading3D && !webglError && hydration.phase !== 'ready' && (
          <div
            role="status"
            aria-live="polite"
            className="pointer-events-none absolute bottom-16 left-3 z-10 px-2.5 py-1.5 rounded-md border glass-webgl-hud text-[11px] font-mono text-on-surface inline-flex items-center gap-2"
          >
            <span className="w-2 h-2 rounded-full bg-primary animate-pulse shrink-0" />
            <span>{hydration.label}</span>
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

        {/* Collapsible 3-Way Bird's-Eye Camera & Lighting Dock (3D mode only) */}
        {viewMode === '3d' && (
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
        )}
      </div>
    </div>
  );
};
