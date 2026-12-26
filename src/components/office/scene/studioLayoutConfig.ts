/**
 * Parameterized modular floor-plan configuration for the SIKE AI Office 3D Indoor Studio.
 * Scaling `extraBaysX` / `extraBaysZ` shifts perimeter glass walls, flush-floor LED rails,
 * architectural columns, navigation boundary coordinates, and outdoor campus clearances together.
 */
export interface StudioLayoutConfig {
  baseEmployeeCapacity: number;
  serverRackCount: number;
  extraBaysX: number;
  extraBaysZ: number;
  baySpanX: number;
  baySpanZ: number;
  baseWidth: number;
  baseDepth: number;
  baseCenterZ: number;
  doorOpeningW: number;
  wallHeight: number;
  meetingRoomScale: number;
  brainHubCenter: [number, number];
  serverWingDividerX: number;
  serverRackStartX: number;
  serverRackSpacing: number;
  serverRackZ: number;
}

export const DEFAULT_STUDIO_LAYOUT: StudioLayoutConfig = {
  baseEmployeeCapacity: 20,
  serverRackCount: 5,
  extraBaysX: 0,
  extraBaysZ: 0,
  baySpanX: 6.0,
  baySpanZ: 5.5,
  baseWidth: 33.4,
  baseDepth: 23.8,
  baseCenterZ: -0.3,
  doorOpeningW: 4.2,
  wallHeight: 4.6,
  meetingRoomScale: 1.0,
  brainHubCenter: [-11.2, -7.8],
  serverWingDividerX: 7.35,
  serverRackStartX: 8.4,
  serverRackSpacing: 1.6,
  serverRackZ: -9.1,
};

export interface StudioDimensions {
  studioW: number;
  studioD: number;
  studioCenterZ: number;
  facadeZ: number;
  backZ: number;
  sideWallX: number;
  wallH: number;
  doorOpeningW: number;
  campusExpandX: number;
  campusExpandZ: number;
  ledPerimeterHalfW: number;
  ledPerimeterFrontZ: number;
  ledPerimeterBackZ: number;
  columnCoords: [number, number][];
}

export function computeStudioDimensions(cfg: StudioLayoutConfig = DEFAULT_STUDIO_LAYOUT): StudioDimensions {
  const campusExpandX = cfg.extraBaysX * cfg.baySpanX * 0.5;
  const campusExpandZ = cfg.extraBaysZ * cfg.baySpanZ * 0.5;
  const studioW = cfg.baseWidth + cfg.extraBaysX * cfg.baySpanX;
  const studioD = cfg.baseDepth + cfg.extraBaysZ * cfg.baySpanZ;
  const studioCenterZ = cfg.baseCenterZ;
  const facadeZ = studioCenterZ + studioD / 2 - 0.15;
  const backZ = studioCenterZ - studioD / 2 + 0.25;
  const sideWallX = studioW / 2 - 0.05;

  // Matte architectural structural columns placed flush at perimeter bay junctions
  // (clear of all double doors, glass partition openings, and walking corridors)
  const columnCoords: [number, number][] = [
    [-sideWallX + 0.42, facadeZ - 0.35],
    [sideWallX - 0.42, facadeZ - 0.35],
    [-sideWallX + 0.42, backZ + 0.42],
    [sideWallX - 0.42, backZ + 0.42],
    [-6.15, backZ + 0.42],
    [cfg.serverWingDividerX, backZ + 0.42],
    [-6.15, facadeZ - 0.35],
    [cfg.serverWingDividerX, facadeZ - 0.35],
  ];

  return {
    studioW,
    studioD,
    studioCenterZ,
    facadeZ,
    backZ,
    sideWallX,
    wallH: cfg.wallHeight,
    doorOpeningW: cfg.doorOpeningW,
    campusExpandX,
    campusExpandZ,
    ledPerimeterHalfW: sideWallX - 0.6,
    ledPerimeterFrontZ: facadeZ - 0.33,
    ledPerimeterBackZ: backZ + 0.4,
    columnCoords,
  };
}

/**
 * Scales outer corridor boundary coordinates when modular floor bays are expanded,
 * preserving clearances around glass walls, desks, and server racks.
 */
export function expandWaypointsForStudio<T extends { x: number; z: number }>(
  nodes: T[],
  cfg: StudioLayoutConfig = DEFAULT_STUDIO_LAYOUT
): T[] {
  if (cfg.extraBaysX === 0 && cfg.extraBaysZ === 0) return nodes;
  const scaleX = (cfg.baseWidth + cfg.extraBaysX * cfg.baySpanX) / cfg.baseWidth;
  const scaleZ = (cfg.baseDepth + cfg.extraBaysZ * cfg.baySpanZ) / cfg.baseDepth;
  return nodes.map((n) => ({
    ...n,
    x: n.x * scaleX,
    z: n.z * scaleZ,
  }));
}
