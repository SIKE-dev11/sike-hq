import * as THREE from 'three';

export type AvatarFsmState =
  | 'IDLE_DESK'
  | 'STAND_UP'
  | 'WALKING'
  | 'CONSULTING'
  | 'RETURN_DESK';

export type DispatchZone = 'brain' | 'server' | 'lounge' | 'desk';

export interface AvatarRig {
  /** Movable root positioned at floor level (y = 0) carrying body, pin, label, and selection ring. */
  avatarRoot: THREE.Group;
  /** Seated/standing articulated character root inside avatarRoot. */
  fig: THREE.Group;
  torsoPivot: THREE.Group;
  headPivot: THREE.Group;
  hipLeft: THREE.Group;
  hipRight: THREE.Group;
  kneeLeft: THREE.Group;
  kneeRight: THREE.Group;
  shoulderLeft: THREE.Group;
  shoulderRight: THREE.Group;
  elbowLeft: THREE.Group;
  elbowRight: THREE.Group;
  highlightRing: THREE.Mesh;
  labelPin: THREE.Mesh;
  labelSprite: THREE.Sprite;
  /** Optional fine close-up sub-parts hidden at LOD Level 1/2 to save draw calls. */
  lodCloseParts?: THREE.Object3D[];
  /** Optional lightweight silhouette proxy shown exclusively at LOD Level 2 (>48m). */
  lodProxy?: THREE.Mesh;
  /** Cached active LOD tier to avoid redundant visibility toggles. */
  lodTier?: 0 | 1 | 2;
}

export interface AvatarAgent {
  code: string;
  rig: AvatarRig;
  deskWorldX: number;
  deskWorldZ: number;
  deskRotY: number;
  /** World spot where the avatar stands just outside chair/desk before/after walking. */
  stepOutX: number;
  stepOutZ: number;
  deskAccessNodeId: string;
  /** Live floor XZ coordinates. */
  x: number;
  z: number;
  yaw: number;
  vx: number;
  vz: number;
  speed: number;
  state: AvatarFsmState;
  stateTimer: number;
  sitBlend: number; // 1 = seated at desk, 0 = standing/walking
  gaitPhase: number;
  phaseOffset: number;
  idleStyle: number; // 0 = typing, 1 = monitor scan, 2 = tablet glance
  waypoints: [number, number][];
  waypointIdx: number;
  returningHome: boolean;
  lookTargetX: number;
  lookTargetZ: number;
  hasLookTarget: boolean;
  walkSpeed: number;
  errandCooldown: number;
}

interface NavNode {
  id: string;
  x: number;
  z: number;
  neighbors: string[];
}

interface ErrandTarget {
  nodeId: string;
  lookX: number;
  lookZ: number;
  minStay: number;
  maxStay: number;
}

// ====== OBSTACLE-AWARE STUDIO WAYPOINT GRAPH ======
// All edges run cleanly along polished terrazzo aisles & through actual glass partition doorways.
const RAW_NODES: NavNode[] = [
  // Central Entrance Spine (x = 0)
  { id: 'entry_doors', x: 0, z: 10.2, neighbors: ['c_front'] },
  { id: 'c_front', x: 0, z: 9.75, neighbors: ['entry_doors', 'c_south', 'w_rec', 'e_front_mid', 'lounge_w'] },
  { id: 'c_south', x: 0, z: 1.5, neighbors: ['c_front', 'c_mid', 'w_left_south', 'e_wing_south_gate', 'lounge_n'] },
  { id: 'c_mid', x: 0, z: -3.2, neighbors: ['c_south', 'w_left_mid', 'e_wing_mid_gate', 'ci_east', 'ci_west'] },

  // Meeting / Lounge Table Huddle Zone (round table centered at x = 3.8, z = 5.8)
  { id: 'lounge_w', x: 2.05, z: 5.8, neighbors: ['c_front', 'lounge_n', 'lounge_s'] },
  { id: 'lounge_n', x: 3.8, z: 4.0, neighbors: ['c_south', 'lounge_w', 'e_wing_south_gate'] },
  { id: 'lounge_s', x: 3.8, z: 7.6, neighbors: ['e_front_mid', 'lounge_w'] },

  // Front Glass Facade Apron (z = 9.75)
  { id: 'w_rec', x: -5.4, z: 9.75, neighbors: ['c_front', 'w_left_front'] },
  { id: 'w_left_front', x: -7.65, z: 9.75, neighbors: ['w_rec', 'w_far_front', 'w_left_south'] },
  { id: 'w_far_front', x: -14.8, z: 9.75, neighbors: ['w_left_front', 'w_west_south'] },
  { id: 'e_front_mid', x: 4.5, z: 9.75, neighbors: ['c_front', 'e_wing_front_gap', 'lounge_s'] },
  // Note: wing partition wall sits at x = 7.35 from z = 2.9 to z = 9.5, so south passage goes at z = 9.95
  { id: 'e_wing_front_gap', x: 7.35, z: 10.1, neighbors: ['e_front_mid', 'wing_front'] },
  { id: 'wing_front', x: 11.6, z: 9.75, neighbors: ['e_wing_front_gap', 'wing_ops_south'] },

  // Left Open-Floor Aisles (x = -7.65, -15.2)
  { id: 'w_left_south', x: -7.65, z: 1.5, neighbors: ['c_south', 'w_left_front', 'w_left_mid', 'w_mid_south', 'w_west_south'] },
  { id: 'w_left_mid', x: -7.65, z: -3.2, neighbors: ['c_mid', 'w_left_south', 'w_brain_gate'] },
  { id: 'w_mid_south', x: -11.4, z: 1.5, neighbors: ['w_left_south', 'w_west_south'] },
  { id: 'w_west_south', x: -15.1, z: 1.5, neighbors: ['w_mid_south', 'w_far_front', 'w_west_mid'] },
  { id: 'w_west_mid', x: -15.1, z: -3.2, neighbors: ['w_west_south', 'w_brain_gate'] },

  // Back-Left Corner Central Brain Hub (doorway centered at x = -11.2, z = -3.7)
  { id: 'w_brain_gate', x: -11.2, z: -3.2, neighbors: ['w_left_mid', 'w_west_mid', 'brain_south'] },
  { id: 'brain_south', x: -11.2, z: -5.0, neighbors: ['w_brain_gate', 'brain_west', 'brain_east'] },
  { id: 'brain_west', x: -13.9, z: -6.9, neighbors: ['brain_south'] },
  { id: 'brain_east', x: -8.3, z: -6.9, neighbors: ['brain_south'] },

  // Creative & Intelligence Studio Rear Aisle (z = -7.3)
  { id: 'ci_west', x: -5.2, z: -3.2, neighbors: ['c_mid', 'ci_aisle_w'] },
  { id: 'ci_east', x: 5.5, z: -3.2, neighbors: ['c_mid', 'ci_aisle_e', 'e_wing_mid_gate'] },
  { id: 'ci_aisle_w', x: -5.2, z: -7.3, neighbors: ['ci_west', 'ci_aisle_c'] },
  { id: 'ci_aisle_c', x: 0.0, z: -7.3, neighbors: ['ci_aisle_w', 'ci_aisle_e'] },
  { id: 'ci_aisle_e', x: 5.5, z: -7.3, neighbors: ['ci_east', 'ci_aisle_c'] },

  // Dedicated Right Wing Gateways (openings at x = 7.35, z = 1.5 and z = -3.2)
  { id: 'e_wing_south_gate', x: 7.35, z: 1.5, neighbors: ['c_south', 'wing_south'] },
  { id: 'e_wing_mid_gate', x: 7.35, z: -3.2, neighbors: ['c_mid', 'ci_east', 'wing_mid'] },

  // Server & Operations Right Wing Spine (x = 11.6)
  { id: 'wing_ops_south', x: 11.6, z: 5.4, neighbors: ['wing_front', 'wing_south'] },
  { id: 'wing_south', x: 11.6, z: 1.5, neighbors: ['e_wing_south_gate', 'wing_ops_south', 'wing_mid'] },
  { id: 'wing_mid', x: 11.6, z: -3.2, neighbors: ['e_wing_mid_gate', 'wing_south', 'wing_racks_c'] },

  // Social Media Server Rack Apron (z = -6.9, right in front of 5 racks at z = -9.1)
  { id: 'wing_racks_c', x: 11.6, z: -6.9, neighbors: ['wing_mid', 'rack_ig', 'rack_fb'] },
  { id: 'rack_yt', x: 8.4, z: -6.9, neighbors: ['rack_ig'] },
  { id: 'rack_ig', x: 10.0, z: -6.9, neighbors: ['rack_yt', 'wing_racks_c'] },
  { id: 'rack_fb', x: 13.2, z: -6.9, neighbors: ['wing_racks_c', 'rack_x'] },
  { id: 'rack_x', x: 14.8, z: -6.9, neighbors: ['rack_fb'] },
];

const NAV_NODE_MAP = new Map<string, NavNode>();
RAW_NODES.forEach((n) => NAV_NODE_MAP.set(n.id, n));

/** Nearest clean corridor node + gentle step-out offset per employee desk. */
export const DESK_NAVIGATION_META: Record<
  string,
  { stepOut: [number, number]; nodeId: string }
> = {
  E01: { stepOut: [-13.7, -6.1], nodeId: 'brain_west' },
  E18: { stepOut: [-8.3, -6.1], nodeId: 'brain_east' },
  E02: { stepOut: [-5.2, -9.1], nodeId: 'ci_aisle_w' },
  E03: { stepOut: [0.0, -7.8], nodeId: 'ci_aisle_c' },
  E04: { stepOut: [5.4, -9.1], nodeId: 'ci_aisle_e' },
  E05: { stepOut: [-3.8, -6.9], nodeId: 'ci_aisle_w' },
  E06: { stepOut: [0.0, -6.9], nodeId: 'ci_aisle_c' },
  E07: { stepOut: [3.8, -6.9], nodeId: 'ci_aisle_e' },
  E11: { stepOut: [-13.2, -2.5], nodeId: 'w_west_mid' },
  E12: { stepOut: [-9.6, -2.5], nodeId: 'w_left_mid' },
  E13: { stepOut: [-5.6, -2.5], nodeId: 'w_left_mid' },
  E14: { stepOut: [-13.2, 2.2], nodeId: 'w_west_south' },
  E15: { stepOut: [-9.6, 2.2], nodeId: 'w_mid_south' },
  E16: { stepOut: [-5.6, 2.2], nodeId: 'w_left_south' },
  E17: { stepOut: [-11.4, 9.2], nodeId: 'w_left_front' },
  E08: { stepOut: [11.0, -2.4], nodeId: 'wing_mid' },
  E09: { stepOut: [12.3, -2.4], nodeId: 'wing_mid' },
  E10: { stepOut: [11.0, 2.2], nodeId: 'wing_south' },
  E19: { stepOut: [12.3, 2.2], nodeId: 'wing_south' },
  E20: { stepOut: [11.6, 6.0], nodeId: 'wing_ops_south' },
};

const ERRAND_TARGETS: ErrandTarget[] = [
  { nodeId: 'brain_south', lookX: -11.2, lookZ: -7.8, minStay: 4.5, maxStay: 8.5 },
  { nodeId: 'brain_west', lookX: -11.2, lookZ: -7.8, minStay: 4.0, maxStay: 7.5 },
  { nodeId: 'brain_east', lookX: -11.2, lookZ: -7.8, minStay: 4.0, maxStay: 7.5 },
  { nodeId: 'rack_yt', lookX: 8.4, lookZ: -9.1, minStay: 4.5, maxStay: 8.0 },
  { nodeId: 'rack_ig', lookX: 10.0, lookZ: -9.1, minStay: 4.0, maxStay: 7.5 },
  { nodeId: 'wing_racks_c', lookX: 11.6, lookZ: -9.1, minStay: 4.5, maxStay: 8.0 },
  { nodeId: 'rack_fb', lookX: 13.2, lookZ: -9.1, minStay: 4.0, maxStay: 7.5 },
  { nodeId: 'rack_x', lookX: 14.8, lookZ: -9.1, minStay: 4.0, maxStay: 7.5 },
  { nodeId: 'entry_doors', lookX: 0, lookZ: 13.5, minStay: 3.5, maxStay: 6.5 },
  { nodeId: 'w_rec', lookX: -5.4, lookZ: 8.2, minStay: 3.8, maxStay: 6.8 },
  { nodeId: 'e_front_mid', lookX: 4.5, lookZ: 13.5, minStay: 3.5, maxStay: 6.0 },
  { nodeId: 'ci_aisle_c', lookX: 0, lookZ: -9.3, minStay: 4.0, maxStay: 7.2 },
  { nodeId: 'c_south', lookX: -5.4, lookZ: 8.2, minStay: 3.0, maxStay: 5.5 },
  { nodeId: 'wing_ops_south', lookX: 13.7, lookZ: 3.2, minStay: 3.5, maxStay: 6.2 },
  { nodeId: 'lounge_n', lookX: 3.8, lookZ: 5.8, minStay: 6.5, maxStay: 10.5 },
  { nodeId: 'lounge_s', lookX: 3.8, lookZ: 5.8, minStay: 6.5, maxStay: 10.5 },
  { nodeId: 'lounge_w', lookX: 3.8, lookZ: 5.8, minStay: 6.5, maxStay: 10.5 },
];

// ====== A* SHORTEST-PATH FINDER (REUSABLE BUFFERS, ZERO HOT-LOOP ALLOC) ======
const _openSet: string[] = [];
const _gScore = new Map<string, number>();
const _fScore = new Map<string, number>();
const _cameFrom = new Map<string, string>();
const _closedSet = new Set<string>();

function heuristic(a: NavNode, b: NavNode): number {
  return Math.hypot(b.x - a.x, b.z - a.z);
}

/**
 * Computes an obstacle-aware waypoint path from startNodeId to goalNodeId using A*,
 * then adds gentle quadratic corner rounding at turns for natural movement.
 */
export function computeSmoothedPath(
  startNodeId: string,
  goalNodeId: string,
  extraStart?: [number, number],
  extraEnd?: [number, number]
): [number, number][] {
  const startNode = NAV_NODE_MAP.get(startNodeId);
  const goalNode = NAV_NODE_MAP.get(goalNodeId);
  const rawPts: [number, number][] = [];

  if (extraStart) rawPts.push([extraStart[0], extraStart[1]]);

  if (!startNode || !goalNode || startNodeId === goalNodeId) {
    if (startNode) rawPts.push([startNode.x, startNode.z]);
  } else {
    _openSet.length = 0;
    _gScore.clear();
    _fScore.clear();
    _cameFrom.clear();
    _closedSet.clear();

    _openSet.push(startNodeId);
    _gScore.set(startNodeId, 0);
    _fScore.set(startNodeId, heuristic(startNode, goalNode));

    let found = false;
    while (_openSet.length > 0) {
      let bestIdx = 0;
      let bestF = _fScore.get(_openSet[0]) ?? Infinity;
      for (let i = 1; i < _openSet.length; i++) {
        const f = _fScore.get(_openSet[i]) ?? Infinity;
        if (f < bestF) {
          bestF = f;
          bestIdx = i;
        }
      }
      const currentId = _openSet[bestIdx];
      if (currentId === goalNodeId) {
        found = true;
        break;
      }
      _openSet.splice(bestIdx, 1);
      _closedSet.add(currentId);

      const curNode = NAV_NODE_MAP.get(currentId);
      if (!curNode) continue;
      const curG = _gScore.get(currentId) ?? Infinity;

      for (let i = 0; i < curNode.neighbors.length; i++) {
        const nid = curNode.neighbors[i];
        if (_closedSet.has(nid)) continue;
        const nNode = NAV_NODE_MAP.get(nid);
        if (!nNode) continue;
        const tentativeG = curG + heuristic(curNode, nNode);
        if (tentativeG < (_gScore.get(nid) ?? Infinity)) {
          _cameFrom.set(nid, currentId);
          _gScore.set(nid, tentativeG);
          _fScore.set(nid, tentativeG + heuristic(nNode, goalNode));
          if (!_openSet.includes(nid)) {
            _openSet.push(nid);
          }
        }
      }
    }

    if (found) {
      const chain: string[] = [];
      let cur: string | undefined = goalNodeId;
      while (cur) {
        chain.push(cur);
        cur = _cameFrom.get(cur);
      }
      chain.reverse();
      for (let i = 0; i < chain.length; i++) {
        const n = NAV_NODE_MAP.get(chain[i]);
        if (n) rawPts.push([n.x, n.z]);
      }
    } else {
      rawPts.push([startNode.x, startNode.z], [goalNode.x, goalNode.z]);
    }
  }

  if (extraEnd) rawPts.push([extraEnd[0], extraEnd[1]]);
  if (rawPts.length <= 2) return rawPts;

  // Lightweight quadratic corner smoothing (inserts bevel curve points around interior turns)
  const smoothed: [number, number][] = [rawPts[0]];
  for (let i = 1; i < rawPts.length - 1; i++) {
    const prev = rawPts[i - 1];
    const curr = rawPts[i];
    const next = rawPts[i + 1];

    const d1x = curr[0] - prev[0];
    const d1z = curr[1] - prev[1];
    const l1 = Math.hypot(d1x, d1z);
    const d2x = next[0] - curr[0];
    const d2z = next[1] - curr[1];
    const l2 = Math.hypot(d2x, d2z);

    if (l1 < 0.25 || l2 < 0.25) {
      smoothed.push(curr);
      continue;
    }

    const r = Math.min(0.62, l1 * 0.35, l2 * 0.35);
    const pStartX = curr[0] - (d1x / l1) * r;
    const pStartZ = curr[1] - (d1z / l1) * r;
    const pEndX = curr[0] + (d2x / l2) * r;
    const pEndZ = curr[1] + (d2z / l2) * r;

    // 2 intermediate Bezier steps give smooth rounded corners without bloating waypoint array
    smoothed.push([pStartX, pStartZ]);
    smoothed.push([
      0.25 * pStartX + 0.5 * curr[0] + 0.25 * pEndX,
      0.25 * pStartZ + 0.5 * curr[1] + 0.25 * pEndZ,
    ]);
    smoothed.push([pEndX, pEndZ]);
  }
  smoothed.push(rawPts[rawPts.length - 1]);
  return smoothed;
}

// ====== ZERO-ALLOCATION LOCOMOTION & PROCEDURAL ANIMATION CONTROLLER ======
function dampAngle(current: number, target: number, lambda: number, dt: number): number {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * (1 - Math.exp(-lambda * dt));
}

function damp(current: number, target: number, lambda: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

// Pre-allocated scratch objects outside the render loop (zero per-frame GC allocations)
const _frustum = new THREE.Frustum();
const _projScreenMatrix = new THREE.Matrix4();
const _avatarSphere = new THREE.Sphere(new THREE.Vector3(), 1.65);
const _yAxis = new THREE.Vector3(0, 1, 0);
const _targetQuat = new THREE.Quaternion();
const _cullStats = { visibleAvatars: 0, culledAvatars: 0 };

// Pre-allocated scalar/state helpers for 60fps loop
export class AvatarLocomotionSystem {
  public readonly agents: AvatarAgent[] = [];
  private readonly agentMap = new Map<string, AvatarAgent>();
  private readonly interpX: Float32Array;
  private readonly interpZ: Float32Array;
  private readonly interpYaw: Float32Array;
  private readonly interpBob: Float32Array;
  private dispatchTimer = 1.6;
  private rngSeed = 1337;

  constructor(agents: AvatarAgent[]) {
    this.agents = agents;
    const count = agents.length;
    this.interpX = new Float32Array(count);
    this.interpZ = new Float32Array(count);
    this.interpYaw = new Float32Array(count);
    this.interpBob = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const a = agents[i];
      this.agentMap.set(a.code, a);
      this.interpX[i] = a.x;
      this.interpZ[i] = a.z;
      this.interpYaw[i] = a.yaw;
      this.interpBob[i] = 0;
    }
  }

  private rand(): number {
    this.rngSeed = (this.rngSeed * 16807) % 2147483647;
    return (this.rngSeed - 1) / 2147483646;
  }

  public getAgent(code: string): AvatarAgent | undefined {
    return this.agentMap.get(code);
  }

  public getLivePosition(code: string, out: THREE.Vector3): boolean {
    const a = this.agentMap.get(code);
    if (!a) return false;
    out.set(a.x, 0, a.z);
    return true;
  }

  public setLabelsVisible(visible: boolean): void {
    for (let i = 0; i < this.agents.length; i++) {
      const rig = this.agents[i].rig;
      rig.labelPin.visible = visible;
      rig.labelSprite.visible = visible;
    }
  }

  private pickErrandFor(agent: AvatarAgent): ErrandTarget {
    // Avoid picking the exact node the employee already sits beside
    for (let attempt = 0; attempt < 6; attempt++) {
      const idx = Math.floor(this.rand() * ERRAND_TARGETS.length);
      const t = ERRAND_TARGETS[idx];
      if (t.nodeId !== agent.deskAccessNodeId) return t;
    }
    return ERRAND_TARGETS[0];
  }

  private findNearestNodeId(x: number, z: number): string {
    let bestId = 'c_south';
    let bestDist = Infinity;
    for (let i = 0; i < RAW_NODES.length; i++) {
      const n = RAW_NODES[i];
      const d = Math.hypot(n.x - x, n.z - z);
      if (d < bestDist) {
        bestDist = d;
        bestId = n.id;
      }
    }
    return bestId;
  }

  public dispatchToZone(code: string, zone: DispatchZone): void {
    const agent = this.agentMap.get(code);
    if (!agent) return;

    if (zone === 'desk') {
      if (agent.state === 'IDLE_DESK') return;
      this.sendHome(agent);
      return;
    }

    let pool: ErrandTarget[];
    if (zone === 'brain') {
      pool = ERRAND_TARGETS.filter((t) => t.nodeId.startsWith('brain_'));
    } else if (zone === 'server') {
      pool = ERRAND_TARGETS.filter(
        (t) => t.nodeId.startsWith('rack_') || t.nodeId === 'wing_racks_c'
      );
    } else {
      pool = ERRAND_TARGETS.filter((t) => t.nodeId.startsWith('lounge_'));
    }
    if (pool.length === 0) return;

    const target = pool[Math.floor(this.rand() * pool.length)];
    const startNodeId =
      agent.state === 'IDLE_DESK'
        ? agent.deskAccessNodeId
        : this.findNearestNodeId(agent.x, agent.z);
    const extraStart: [number, number] | undefined =
      agent.state === 'IDLE_DESK' ? [agent.stepOutX, agent.stepOutZ] : undefined;

    agent.waypoints = computeSmoothedPath(startNodeId, target.nodeId, extraStart);
    agent.waypointIdx = 0;
    agent.returningHome = false;
    agent.lookTargetX = target.lookX;
    agent.lookTargetZ = target.lookZ;
    agent.hasLookTarget = true;
    agent.errandCooldown = 10.0 + this.rand() * 5.0;

    if (agent.state === 'IDLE_DESK') {
      agent.state = 'STAND_UP';
      agent.stateTimer = 0.5;
    } else {
      agent.state = 'WALKING';
    }
  }

  public dispatchErrand(code: string): void {
    const agent = this.agentMap.get(code);
    if (!agent || agent.state !== 'IDLE_DESK') return;
    const target = this.pickErrandFor(agent);
    const goalNode = NAV_NODE_MAP.get(target.nodeId);
    if (!goalNode) return;

    agent.waypoints = computeSmoothedPath(
      agent.deskAccessNodeId,
      target.nodeId,
      [agent.stepOutX, agent.stepOutZ]
    );
    agent.waypointIdx = 0;
    agent.returningHome = false;
    agent.lookTargetX = target.lookX;
    agent.lookTargetZ = target.lookZ;
    agent.hasLookTarget = true;
    agent.state = 'STAND_UP';
    agent.stateTimer = 0.55;
    agent.errandCooldown = target.minStay + this.rand() * (target.maxStay - target.minStay);
  }

  private sendHome(agent: AvatarAgent): void {
    const bestId = this.findNearestNodeId(agent.x, agent.z);

    agent.waypoints = computeSmoothedPath(
      bestId,
      agent.deskAccessNodeId,
      undefined,
      [agent.stepOutX, agent.stepOutZ]
    );
    agent.waypointIdx = 0;
    agent.returningHome = true;
    agent.hasLookTarget = false;
    agent.state = 'WALKING';
  }

  public update(
    dt: number,
    elapsed: number,
    selectedCode: string | null,
    hiddenCodes: Record<string, boolean>,
    camX: number,
    camZ: number,
    reducedMotion: boolean,
    camera?: THREE.Camera
  ): { visibleAvatars: number; culledAvatars: number } {
    const safeDt = Math.min(0.05, Math.max(0, dt));
    const count = this.agents.length;
    let visibleAvatars = 0;
    let culledAvatars = 0;

    // Build active frustum once per frame using pre-allocated Matrix4 & Frustum
    const hasFrustum = Boolean(camera);
    if (camera) {
      _projScreenMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      _frustum.setFromProjectionMatrix(_projScreenMatrix);
    }

    // 1. Staggered background demo errand dispatcher (keeps 2–4 employees actively moving)
    if (!reducedMotion) {
      this.dispatchTimer -= safeDt;
      if (this.dispatchTimer <= 0) {
        this.dispatchTimer = 2.4 + this.rand() * 2.2;
        let activeCount = 0;
        for (let i = 0; i < count; i++) {
          if (this.agents[i].state !== 'IDLE_DESK') activeCount++;
        }
        const maxActive = 3 + (this.rand() > 0.55 ? 1 : 0);
        if (activeCount < maxActive) {
          // Pick a random idle visible unselected employee
          const offset = Math.floor(this.rand() * count);
          for (let k = 0; k < count; k++) {
            const candidate = this.agents[(offset + k) % count];
            if (
              candidate.rig.avatarRoot.userData.hydrated !== false &&
              candidate.state === 'IDLE_DESK' &&
              candidate.code !== selectedCode &&
              !hiddenCodes[candidate.code]
            ) {
              this.dispatchErrand(candidate.code);
              break;
            }
          }
        }
      }
    }

    // 2. Per-agent FSM update + flat-buffer interpolation + THREE.Frustum culling
    for (let i = 0; i < count; i++) {
      const a = this.agents[i];
      if (a.rig.avatarRoot.userData.hydrated === false) {
        a.rig.avatarRoot.visible = false;
        culledAvatars += 1;
        continue;
      }

      const isHidden = !!hiddenCodes[a.code];
      const isSelected = a.code === selectedCode && !isHidden;

      a.rig.avatarRoot.visible = !isHidden;
      const hlMat = a.rig.highlightRing.material as THREE.MeshBasicMaterial;
      hlMat.opacity = isSelected ? 0.92 : 0.0;

      if (isHidden) {
        culledAvatars += 1;
        continue;
      }

      // Seat world anchor
      const seatX = a.deskWorldX - Math.sin(a.deskRotY) * 0.4;
      const seatZ = a.deskWorldZ - Math.cos(a.deskRotY) * 0.4;

      if (reducedMotion) {
        // Gentle static pose honoring Reduced Motion
        a.x = seatX;
        a.z = seatZ;
        a.rig.avatarRoot.position.set(seatX, 0, seatZ);
        a.rig.avatarRoot.rotation.y = a.deskRotY;
        a.rig.fig.position.set(0, 0.52, 0);
        a.rig.torsoPivot.rotation.set(0, 0, 0);
        a.rig.headPivot.rotation.set(0, 0, 0);
        a.rig.hipLeft.rotation.set(-Math.PI * 0.46, 0, 0);
        a.rig.hipRight.rotation.set(-Math.PI * 0.46, 0, 0);
        a.rig.kneeLeft.rotation.set(Math.PI * 0.46, 0, 0);
        a.rig.kneeRight.rotation.set(Math.PI * 0.46, 0, 0);
        a.rig.shoulderLeft.rotation.set(-0.62, 0, 0);
        a.rig.shoulderRight.rotation.set(-0.62, 0, 0);
        a.rig.elbowLeft.rotation.set(-0.78, 0, 0);
        a.rig.elbowRight.rotation.set(-0.78, 0, 0);
        continue;
      }

      if (a.state === 'IDLE_DESK') {
        a.x = seatX;
        a.z = seatZ;
        a.vx = 0;
        a.vz = 0;
        a.speed = damp(a.speed, 0, 10, dt);
        a.sitBlend = damp(a.sitBlend, 1, 7, dt);
        a.yaw = dampAngle(a.yaw, a.deskRotY, 6, dt);
      } else if (a.state === 'STAND_UP') {
        a.stateTimer -= dt;
        a.sitBlend = damp(a.sitBlend, 0, 7.5, dt);
        a.x = damp(a.x, a.stepOutX, 4.5, dt);
        a.z = damp(a.z, a.stepOutZ, 4.5, dt);
        const faceYaw = Math.atan2(a.stepOutX - seatX, a.stepOutZ - seatZ);
        a.yaw = dampAngle(a.yaw, faceYaw, 6, dt);
        a.speed = damp(a.speed, 0.35, 6, dt);
        if (a.stateTimer <= 0) {
          a.state = 'WALKING';
        }
      } else if (a.state === 'WALKING') {
        if (isSelected) {
          // Pause briefly & acknowledge user camera selection while inspecting!
          a.speed = damp(a.speed, 0, 10, dt);
          a.sitBlend = damp(a.sitBlend, 0, 8, dt);
          const camYaw = Math.atan2(camX - a.x, camZ - a.z);
          a.yaw = dampAngle(a.yaw, camYaw, 4.5, dt);
        } else {
          a.sitBlend = damp(a.sitBlend, 0, 8, dt);
          const wp = a.waypoints[a.waypointIdx];
          if (!wp) {
            if (a.returningHome) {
              a.state = 'RETURN_DESK';
              a.stateTimer = 0.55;
            } else {
              a.state = 'CONSULTING';
              a.stateTimer = a.errandCooldown > 0 ? a.errandCooldown : 5.0;
            }
          } else {
            const dx = wp[0] - a.x;
            const dz = wp[1] - a.z;
            const dist = Math.hypot(dx, dz);

            if (dist < 0.24) {
              a.waypointIdx++;
            } else {
              const invD = 1 / dist;
              let dirX = dx * invD;
              let dirZ = dz * invD;

              // Lightweight avatar-to-avatar separation force so employees never overlap
              let sepX = 0;
              let sepZ = 0;
              for (let j = 0; j < count; j++) {
                if (i === j || hiddenCodes[this.agents[j].code]) continue;
                const other = this.agents[j];
                if (other.state === 'IDLE_DESK') continue;
                const ox = a.x - other.x;
                const oz = a.z - other.z;
                const od = Math.hypot(ox, oz);
                if (od > 0.001 && od < 1.05) {
                  const push = (1.05 - od) * 1.45;
                  sepX += (ox / od) * push;
                  sepZ += (oz / od) * push;
                }
              }

              dirX += sepX * 0.45;
              dirZ += sepZ * 0.45;
              const dLen = Math.hypot(dirX, dirZ) || 1;
              dirX /= dLen;
              dirZ /= dLen;

              const targetVx = dirX * a.walkSpeed;
              const targetVz = dirZ * a.walkSpeed;
              a.vx = damp(a.vx, targetVx, 7.5, dt);
              a.vz = damp(a.vz, targetVz, 7.5, dt);
              a.x += a.vx * dt;
              a.z += a.vz * dt;
              a.speed = Math.hypot(a.vx, a.vz);

              if (a.speed > 0.08) {
                const targetYaw = Math.atan2(a.vx, a.vz);
                a.yaw = dampAngle(a.yaw, targetYaw, 8.5, dt);
              }
            }
          }
        }
      } else if (a.state === 'CONSULTING') {
        a.speed = damp(a.speed, 0, 9, dt);
        a.sitBlend = damp(a.sitBlend, 0, 8, dt);
        if (isSelected) {
          const camYaw = Math.atan2(camX - a.x, camZ - a.z);
          a.yaw = dampAngle(a.yaw, camYaw, 4.5, dt);
        } else {
          if (a.hasLookTarget) {
            const lookYaw = Math.atan2(a.lookTargetX - a.x, a.lookTargetZ - a.z);
            a.yaw = dampAngle(a.yaw, lookYaw, 5, dt);
          }
          a.stateTimer -= dt;
          if (a.stateTimer <= 0) {
            this.sendHome(a);
          }
        }
      } else if (a.state === 'RETURN_DESK') {
        a.stateTimer -= dt;
        a.sitBlend = damp(a.sitBlend, 1, 7.0, dt);
        a.x = damp(a.x, seatX, 5.5, dt);
        a.z = damp(a.z, seatZ, 5.5, dt);
        a.yaw = dampAngle(a.yaw, a.deskRotY, 6.5, dt);
        a.speed = damp(a.speed, 0, 8, dt);
        if (a.stateTimer <= 0) {
          a.state = 'IDLE_DESK';
          a.x = seatX;
          a.z = seatZ;
        }
      }

      // 3. Smooth frame-rate-independent transform interpolation via typed buffers
      const interpAlpha = 1 - Math.exp(-14 * safeDt);
      this.interpX[i] += (a.x - this.interpX[i]) * interpAlpha;
      this.interpZ[i] += (a.z - this.interpZ[i]) * interpAlpha;
      this.interpYaw[i] = dampAngle(this.interpYaw[i], a.yaw, 12, safeDt);

      const rig = a.rig;
      rig.avatarRoot.position.set(this.interpX[i], 0, this.interpZ[i]);
      _targetQuat.setFromAxisAngle(_yAxis, this.interpYaw[i]);
      rig.avatarRoot.quaternion.slerp(_targetQuat, interpAlpha);

      // 4. Manual THREE.Frustum bounding-sphere check: skip skeletal/idle/badge work off-screen
      if (hasFrustum && !isSelected) {
        _avatarSphere.center.set(this.interpX[i], 1.05, this.interpZ[i]);
        if (!_frustum.intersectsSphere(_avatarSphere)) {
          culledAvatars += 1;
          continue;
        }
      }
      visibleAvatars += 1;

      const sit = a.sitBlend;
      const stand = 1 - sit;
      const walkFactor = Math.min(1, a.speed / Math.max(0.2, a.walkSpeed));

      if (walkFactor > 0.04) {
        a.gaitPhase += safeDt * (4.8 + a.speed * 3.1);
      }

      const sinG = Math.sin(a.gaitPhase);
      const cosG = Math.cos(a.gaitPhase);
      const targetBob =
        Math.abs(sinG) * 0.055 * walkFactor +
        Math.sin(elapsed * 1.9 + a.phaseOffset) * 0.012;
      this.interpBob[i] += (targetBob - this.interpBob[i]) * interpAlpha;

      // Exact grounded standing hip height (0.885m) <-> seated chair height (0.52m)
      rig.fig.position.set(0, 0.885 * stand + 0.52 * sit + this.interpBob[i], 0);

      // Torso lean into walk + subtle breathing pitch/sway
      const leanX = 0.11 * walkFactor + 0.03 * sit * Math.sin(elapsed * 1.2 + a.phaseOffset);
      const twistY = 0.08 * sinG * walkFactor;
      rig.torsoPivot.rotation.set(leanX, twistY, 0.025 * cosG * walkFactor);

      // Head micro-animation (typing glance, consulting nod, or looking toward selected camera)
      let headYaw = 0;
      let headPitch = 0;
      if (isSelected) {
        const camYaw = Math.atan2(camX - a.x, camZ - a.z);
        let rel = camYaw - a.yaw;
        while (rel > Math.PI) rel -= Math.PI * 2;
        while (rel < -Math.PI) rel += Math.PI * 2;
        headYaw = Math.max(-0.65, Math.min(0.65, rel * 0.7));
        headPitch = -0.06;
      } else if (a.state === 'IDLE_DESK') {
        if (a.idleStyle === 1) {
          // Consulting dual monitors side-to-side
          headYaw = Math.sin(elapsed * 0.75 + a.phaseOffset) * 0.24;
          headPitch = 0.06;
        } else if (a.idleStyle === 2) {
          // Occasional tablet glance to the right
          const g = Math.sin(elapsed * 0.45 + a.phaseOffset);
          headYaw = g > 0.35 ? -0.34 : 0.05 * Math.sin(elapsed + a.phaseOffset);
          headPitch = g > 0.35 ? 0.22 : 0.05;
        } else {
          // Focused typing nod
          headYaw = Math.sin(elapsed * 0.6 + a.phaseOffset) * 0.1;
          headPitch = 0.08 + Math.sin(elapsed * 1.8 + a.phaseOffset) * 0.03;
        }
      } else if (a.state === 'CONSULTING') {
        headYaw = Math.sin(elapsed * 0.9 + a.phaseOffset) * 0.18;
        headPitch = Math.sin(elapsed * 1.5 + a.phaseOffset) * 0.06 - 0.04;
      } else {
        headYaw = 0.05 * sinG * walkFactor;
        headPitch = -0.03 * walkFactor;
      }
      rig.headPivot.rotation.set(headPitch, headYaw, 0);

      // Legs: blend smoothly between seated chair posture and alternating walk stride
      const stride = 0.62 * walkFactor;
      const sitHip = -Math.PI * 0.46;
      const sitKnee = Math.PI * 0.46;
      const leftHipWalk = sinG * stride;
      const rightHipWalk = -sinG * stride;
      const leftKneeWalk = Math.max(0, -cosG) * 0.65 * walkFactor;
      const rightKneeWalk = Math.max(0, cosG) * 0.65 * walkFactor;

      rig.hipLeft.rotation.x = sitHip * sit + leftHipWalk * stand;
      rig.hipRight.rotation.x = sitHip * sit + rightHipWalk * stand;
      rig.kneeLeft.rotation.x = sitKnee * sit + leftKneeWalk * stand;
      rig.kneeRight.rotation.x = sitKnee * sit + rightKneeWalk * stand;

      // Arms: blend smoothly between typing/tablet desk work, consulting gestures, and walk swing
      const typingL = Math.sin(elapsed * 7.8 + a.phaseOffset) * 0.08;
      const typingR = Math.sin(elapsed * 7.8 + a.phaseOffset + 1.9) * 0.08;

      let standShL = -sinG * 0.52 * walkFactor;
      let standShR = sinG * 0.52 * walkFactor;
      let standElL = -0.26 * walkFactor - 0.12;
      let standElR = -0.26 * walkFactor - 0.12;

      if (a.state === 'CONSULTING' && !isSelected) {
        standShR = -0.58 + Math.sin(elapsed * 2.2 + a.phaseOffset) * 0.12;
        standElR = -0.78 + Math.cos(elapsed * 2.6 + a.phaseOffset) * 0.14;
        standShL = -0.25;
        standElL = -0.45;
      }

      const deskShL = -0.64 + typingL;
      const deskShR = -0.64 + typingR;
      const deskElL = -0.82 - typingL * 0.8;
      const deskElR = -0.82 - typingR * 0.8;

      rig.shoulderLeft.rotation.set(deskShL * sit + standShL * stand, 0, -0.06);
      rig.shoulderRight.rotation.set(deskShR * sit + standShR * stand, 0, 0.06);
      rig.elbowLeft.rotation.set(deskElL * sit + standElL * stand, 0, 0);
      rig.elbowRight.rotation.set(deskElR * sit + standElR * stand, 0, 0);
    }

    _cullStats.visibleAvatars = visibleAvatars;
    _cullStats.culledAvatars = culledAvatars;
    return _cullStats;
  }
}
