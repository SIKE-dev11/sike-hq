/**
 * Canonical spatial zone metadata shared by:
 * 1. 3D frustum-aware lazy streaming & wireframe placeholders (zoneStreaming.ts)
 * 2. Distance-based LOD focus prioritisation (officeLodAndInstancing.ts)
 * 3. Lightweight 2D Layout Mode & Quick-Jump Directory (Office2DLayout.tsx)
 */

export type OfficeZoneId = 'shell' | 'brain' | 'creative' | 'openfloor' | 'serverwing' | 'urban';

export type StreamableZoneId = Exclude<OfficeZoneId, 'shell'>;

export interface ZoneBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

export interface OfficeZoneMeta {
  id: OfficeZoneId;
  label: string;
  shortLabel: string;
  department: string;
  subtitle: string;
  accentHex: string;
  bounds: ZoneBounds;
  center: [number, number, number];
  cameraPos: [number, number, number];
  cameraTarget: [number, number, number];
  employeeCodes: readonly string[];
  adjacentZones: readonly StreamableZoneId[];
  /** Indoor footprint rectangle matching 3D world XZ coords for 2D SVG map. */
  floorRect?: { x: number; z: number; w: number; d: number };
}

export const OFFICE_ZONES: readonly OfficeZoneMeta[] = [
  {
    id: 'brain',
    label: 'Central Brain Corner Hub',
    shortLabel: 'Brain Hub',
    department: 'Executive & Governance',
    subtitle: 'Coordination orb, gimbals & leadership desks',
    accentHex: '#a78bfa',
    bounds: { minX: -16.4, maxX: -6.1, minY: 0, maxY: 4.5, minZ: -11.6, maxZ: -3.6 },
    center: [-11.2, 1.5, -7.6],
    cameraPos: [-22, 11.5, 4.5],
    cameraTarget: [-11.2, 1.5, -7.8],
    employeeCodes: ['E01', 'E18'],
    adjacentZones: ['creative', 'openfloor', 'urban'],
    floorRect: { x: -16.2, z: -11.4, w: 10.0, d: 7.7 },
  },
  {
    id: 'creative',
    label: 'Creative & Intelligence Studio',
    shortLabel: 'Creative Studio',
    department: 'Intelligence & Creative',
    subtitle: 'Trends, hooks, scripts & SEO bays',
    accentHex: '#38bdf8',
    bounds: { minX: -5.6, maxX: 5.8, minY: 0, maxY: 4.2, minZ: -11.6, maxZ: -3.4 },
    center: [0.0, 1.2, -7.4],
    cameraPos: [0.5, 11.2, 5.2],
    cameraTarget: [0.0, 1.0, -7.4],
    employeeCodes: ['E02', 'E03', 'E04', 'E05', 'E06', 'E07'],
    adjacentZones: ['brain', 'serverwing', 'openfloor', 'urban'],
    floorRect: { x: -5.3, z: -11.0, w: 10.6, d: 7.2 },
  },
  {
    id: 'openfloor',
    label: 'Main Open Floor & Lobby',
    shortLabel: 'Open Floor',
    department: 'Publishing & Engineering',
    subtitle: 'Reception, lounge & core engineering pods',
    accentHex: '#34d399',
    bounds: { minX: -16.2, maxX: 6.4, minY: 0, maxY: 3.4, minZ: -2.8, maxZ: 10.6 },
    center: [-6.5, 1.0, 3.6],
    cameraPos: [-3.2, 13.5, 19.5],
    cameraTarget: [-6.5, 0.8, 3.2],
    employeeCodes: ['E11', 'E12', 'E13', 'E14', 'E15', 'E16', 'E17'],
    adjacentZones: ['brain', 'creative', 'serverwing', 'urban'],
    floorRect: { x: -15.4, z: -2.4, w: 11.8, d: 11.4 },
  },
  {
    id: 'serverwing',
    label: 'Server & Operations Wing',
    shortLabel: 'Server Wing',
    department: 'Production & Security',
    subtitle: '5 social racks (offline) & ops stations',
    accentHex: '#fbbf24',
    bounds: { minX: 7.2, maxX: 16.5, minY: 0, maxY: 4.8, minZ: -11.6, maxZ: 10.4 },
    center: [11.6, 1.4, -1.2],
    cameraPos: [24, 13.5, 11.5],
    cameraTarget: [11.6, 1.1, -1.2],
    employeeCodes: ['E08', 'E09', 'E10', 'E19', 'E20'],
    adjacentZones: ['creative', 'openfloor', 'urban'],
    floorRect: { x: 7.4, z: -11.0, w: 8.8, d: 20.8 },
  },
  {
    id: 'urban',
    label: 'Surrounding Urban Campus',
    shortLabel: 'Campus Exterior',
    department: 'Environment',
    subtitle: 'Roads, parking lots, mid-rises & streetlamps',
    accentHex: '#94a3b8',
    bounds: { minX: -52, maxX: 52, minY: -0.5, maxY: 26, minZ: -44, maxZ: 52 },
    center: [0, 2, 0],
    cameraPos: [4, 21, 36],
    cameraTarget: [0, 0.8, 1.5],
    employeeCodes: [],
    adjacentZones: ['openfloor', 'brain', 'creative', 'serverwing'],
  },
] as const;

export const STREAMABLE_ZONE_IDS: readonly StreamableZoneId[] = [
  'brain',
  'creative',
  'openfloor',
  'serverwing',
  'urban',
] as const;

export const ZONE_META_BY_ID: Readonly<Record<StreamableZoneId, OfficeZoneMeta>> = {
  brain: OFFICE_ZONES[0],
  creative: OFFICE_ZONES[1],
  openfloor: OFFICE_ZONES[2],
  serverwing: OFFICE_ZONES[3],
  urban: OFFICE_ZONES[4],
};

export const EMPLOYEE_ZONE_MAP: Readonly<Record<string, StreamableZoneId>> = (() => {
  const map: Record<string, StreamableZoneId> = {};
  for (const zone of OFFICE_ZONES) {
    for (const code of zone.employeeCodes) {
      map[code] = zone.id as StreamableZoneId;
    }
  }
  return map;
})();

/** Exact indoor 3D coordinates of all 20 employees (mirrored verbatim from buildCampus.ts). */
export const STUDIO_EMPLOYEE_COORDS: Readonly<
  Record<string, { x: number; y: number; z: number; rotY?: number }>
> = {
  E01: { x: -13.7, y: 0.0, z: -4.9 },
  E18: { x: -8.3, y: 0.0, z: -4.9 },
  E02: { x: -3.8, y: 0.0, z: -9.3 },
  E03: { x: 0.0, y: 0.0, z: -9.3 },
  E04: { x: 3.8, y: 0.0, z: -9.3 },
  E05: { x: -3.8, y: 0.0, z: -5.4 },
  E06: { x: 0.0, y: 0.0, z: -5.4 },
  E07: { x: 3.8, y: 0.0, z: -5.4 },
  E11: { x: -13.2, y: 0.0, z: -0.7 },
  E12: { x: -9.6, y: 0.0, z: -0.7 },
  E13: { x: -5.6, y: 0.0, z: -0.7 },
  E14: { x: -13.2, y: 0.0, z: 4.0 },
  E15: { x: -9.6, y: 0.0, z: 4.0 },
  E16: { x: -5.6, y: 0.0, z: 4.0 },
  E17: { x: -11.4, y: 0.0, z: 7.7 },
  E08: { x: 9.4, y: 0.0, z: -1.6 },
  E09: { x: 13.7, y: 0.0, z: -1.6 },
  E10: { x: 9.4, y: 0.0, z: 3.2 },
  E19: { x: 13.7, y: 0.0, z: 3.2 },
  E20: { x: 11.6, y: 0.0, z: 7.4 },
};

export type DispatchZone = 'brain' | 'server' | 'lounge' | 'desk';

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

