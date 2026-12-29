import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Brain,
  Cpu,
  LayoutGrid,
  Server,
  Users,
} from 'lucide-react';
import { Employee, EmployeeStatus, SocialServerStation } from '../../types/sike';
import {
  EMPLOYEE_ZONE_MAP,
  OFFICE_ZONES,
  StreamableZoneId,
  STUDIO_EMPLOYEE_COORDS,
} from './scene/zoneConfig';

interface Office2DLayoutProps {
  employees: Employee[];
  socialServers: SocialServerStation[];
  selectedEmployeeCode: string | null;
  selectedServerId: string | null;
  statusOverrides: Record<string, EmployeeStatus>;
  onSelectEmployee?: (employeeCode: string) => void;
  onSelectServer?: (serverId: string) => void;
  onJumpToZone: (zoneId: StreamableZoneId) => void;
  onJumpToEmployee: (employeeCode: string, zoneId: StreamableZoneId) => void;
  onJumpToServer: (serverId: string) => void;
}

const WORLD_MIN_X = -17.4;
const WORLD_MAX_X = 17.4;
const WORLD_MIN_Z = -12.6;
const WORLD_MAX_Z = 12.6;
const SVG_W = 860;
const SVG_H = 620;

function wx(x: number): number {
  return ((x - WORLD_MIN_X) / (WORLD_MAX_X - WORLD_MIN_X)) * SVG_W;
}

function wz(z: number): number {
  return ((z - WORLD_MIN_Z) / (WORLD_MAX_Z - WORLD_MIN_Z)) * SVG_H;
}

function ww(w: number): number {
  return (w / (WORLD_MAX_X - WORLD_MIN_X)) * SVG_W;
}

function wd(d: number): number {
  return (d / (WORLD_MAX_Z - WORLD_MIN_Z)) * SVG_H;
}

function getStatusColor(status: string): string {
  const s = status.toLowerCase();
  if (s.includes('working')) return '#34d399';
  if (s.includes('review')) return '#60a5fa';
  if (s.includes('available')) return '#22d3ee';
  if (s.includes('wait')) return '#fbbf24';
  if (s.includes('pause')) return '#f472b6';
  return '#94a3b8';
}

const INDOOR_ZONES = OFFICE_ZONES.filter((z) => Boolean(z.floorRect));

/**
 * Lightweight zero-WebGL 2D floorplan and quick-jump directory.
 * Mirrors the exact 3D studio coordinates so toggling to 3D View is seamless
 * and focuses directly on the chosen zone while deferred rooms stream in.
 */
export const Office2DLayout: React.FC<Office2DLayoutProps> = ({
  employees,
  socialServers,
  selectedEmployeeCode,
  selectedServerId,
  statusOverrides,
  onSelectEmployee,
  onSelectServer,
  onJumpToZone,
  onJumpToEmployee,
  onJumpToServer,
}) => {
  const [zoneFilter, setZoneFilter] = useState<'all' | StreamableZoneId>('all');
  const [hoverInfo, setHoverInfo] = useState<string | null>(null);

  const filteredEmployees = useMemo(() => {
    if (zoneFilter === 'all') return employees;
    return employees.filter((e) => EMPLOYEE_ZONE_MAP[e.employeeCode] === zoneFilter);
  }, [employees, zoneFilter]);

  const zoneCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const emp of employees) {
      const z = EMPLOYEE_ZONE_MAP[emp.employeeCode] ?? 'openfloor';
      counts[z] = (counts[z] ?? 0) + 1;
    }
    return counts;
  }, [employees]);

  const effectiveStatus = (emp: Employee) =>
    statusOverrides[emp.employeeCode] ?? emp.status;

  const selectedEmployee = useMemo(
    () => (selectedEmployeeCode ? employees.find((e) => e.employeeCode === selectedEmployeeCode) ?? null : null),
    [employees, selectedEmployeeCode]
  );

  const selectedServer = useMemo(
    () => (selectedServerId ? socialServers.find((s) => s.id === selectedServerId) ?? null : null),
    [socialServers, selectedServerId]
  );

  const handleEmployeeClick = (emp: Employee) => {
    const zoneId = EMPLOYEE_ZONE_MAP[emp.employeeCode] ?? 'openfloor';
    if (onSelectEmployee) onSelectEmployee(emp.employeeCode);
    else onJumpToEmployee(emp.employeeCode, zoneId);
  };

  const handleServerClick = (srv: SocialServerStation) => {
    if (onSelectServer) onSelectServer(srv.id);
    else onJumpToServer(srv.id);
  };

  return (
    <div className="w-full h-full min-h-0 flex flex-col lg:flex-row bg-[#0c120d] text-on-surface overflow-hidden">
      {/* Interactive SVG Architectural Floorplan */}
      <div className="flex-1 min-w-0 min-h-0 p-3 sm:p-4 flex flex-col gap-2 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <LayoutGrid className="w-3.5 h-3.5 text-primary" />
            <span className="font-medium text-on-surface">2D Floorplan · Instant View</span>
            <span className="text-on-surface-variant hidden sm:inline">
              (WebGL paused — zero 3D GPU load)
            </span>
          </div>
          {hoverInfo ? (
            <span className="font-mono text-[11px] text-primary truncate max-w-[300px]">
              {hoverInfo}
            </span>
          ) : (
            <span className="text-[11px] text-on-surface-variant">
              Click to inspect in 2D · Double-click or hit 3D to jump
            </span>
          )}
        </div>

        <div className="flex-1 min-h-[240px] rounded-lg border border-outline-variant/70 bg-[#101812] p-2 flex items-center justify-center overflow-hidden">
          <svg
            viewBox={`0 0 ${SVG_W} ${SVG_H}`}
            className="w-full h-full max-h-full select-none"
            role="img"
            aria-label="SIKE AI Office 2D architectural floorplan"
          >
            {/* Outer studio shell */}
            <rect
              x={wx(-16.7)}
              y={wz(-12.0)}
              width={ww(33.4)}
              height={wd(23.8)}
              rx={10}
              fill="#141e17"
              stroke="#334638"
              strokeWidth={2.5}
            />

            {/* Main horizontal corridors */}
            <line
              x1={wx(-15.2)}
              y1={wz(-3.2)}
              x2={wx(15.2)}
              y2={wz(-3.2)}
              stroke="#243a31"
              strokeWidth={18}
              strokeLinecap="round"
            />
            <line
              x1={wx(0)}
              y1={wz(11.2)}
              x2={wx(0)}
              y2={wz(-3.4)}
              stroke="#243a31"
              strokeWidth={22}
              strokeLinecap="round"
            />
            <line
              x1={wx(-15.2)}
              y1={wz(1.5)}
              x2={wx(15.2)}
              y2={wz(1.5)}
              stroke="#22352c"
              strokeWidth={14}
              strokeLinecap="round"
            />

            {/* Interactive Zone footprints */}
            {INDOOR_ZONES.map((zone) => {
              const r = zone.floorRect!;
              const isSelected = zoneFilter === zone.id;
              return (
                <g
                  key={zone.id}
                  onClick={() =>
                    setZoneFilter((prev) =>
                      prev === zone.id ? 'all' : (zone.id as StreamableZoneId)
                    )
                  }
                  onDoubleClick={() => onJumpToZone(zone.id as StreamableZoneId)}
                  onMouseEnter={() =>
                    setHoverInfo(
                      `${zone.label} · ${zoneCounts[zone.id] ?? 0} agents (double-click to open 3D)`
                    )
                  }
                  onMouseLeave={() => setHoverInfo(null)}
                  className="cursor-pointer group"
                >
                  <rect
                    x={wx(r.x)}
                    y={wz(r.z)}
                    width={ww(r.w)}
                    height={wd(r.d)}
                    rx={8}
                    fill={zone.accentHex}
                    fillOpacity={isSelected ? 0.16 : 0.08}
                    stroke={zone.accentHex}
                    strokeOpacity={isSelected ? 0.9 : 0.45}
                    strokeWidth={isSelected ? 2.4 : 1.4}
                    strokeDasharray={zone.id === 'serverwing' ? '6 4' : undefined}
                  />
                  <text
                    x={wx(r.x) + 10}
                    y={wz(r.z) + 20}
                    fill={zone.accentHex}
                    fontSize="12"
                    fontWeight="600"
                    fontFamily="ui-sans-serif, system-ui, sans-serif"
                  >
                    {zone.shortLabel} ({zoneCounts[zone.id] ?? 0})
                  </text>
                </g>
              );
            })}

            {/* Central Brain dais marker */}
            <g
              onClick={() => onJumpToZone('brain')}
              onMouseEnter={() => setHoverInfo('Central SIKE Brain — Click to jump into 3D')}
              onMouseLeave={() => setHoverInfo(null)}
              className="cursor-pointer"
            >
              <circle
                cx={wx(-11.2)}
                cy={wz(-7.8)}
                r={26}
                fill="#a78bfa"
                fillOpacity={0.18}
                stroke="#a78bfa"
                strokeWidth={2}
              />
              <circle cx={wx(-11.2)} cy={wz(-7.8)} r={10} fill="#38bdf8" />
              <text
                x={wx(-11.2)}
                y={wz(-7.8) + 40}
                textAnchor="middle"
                fill="#cbd5e1"
                fontSize="10"
                fontFamily="ui-monospace, monospace"
              >
                SIKE BRAIN
              </text>
            </g>

            {/* Lobby Reception Desk */}
            <rect
              x={wx(-7.6)}
              y={wz(7.7)}
              width={ww(4.4)}
              height={wd(1.0)}
              rx={3}
              fill="#3d4940"
              stroke="#8ec499"
              strokeOpacity={0.6}
            />
            <text
              x={wx(-5.4)}
              y={wz(8.35)}
              textAnchor="middle"
              fill="#dbe6dd"
              fontSize="9"
              fontFamily="ui-monospace, monospace"
            >
              RECEPTION
            </text>

            {/* Executive Lounge Table */}
            <circle
              cx={wx(3.8)}
              cy={wz(5.8)}
              r={ww(1.25)}
              fill="#28352c"
              stroke="#6b8a74"
              strokeWidth={1.2}
            />
            <text
              x={wx(3.8)}
              y={wz(5.8) + 3}
              textAnchor="middle"
              fill="#b7c7bc"
              fontSize="8.5"
              fontFamily="ui-monospace, monospace"
            >
              LOUNGE
            </text>

            {/* Double Glass Main Entrance Doors */}
            <rect
              x={wx(-2.1)}
              y={wz(11.4)}
              width={ww(4.2)}
              height={10}
              rx={2}
              fill="#38bdf8"
              fillOpacity={0.45}
            />
            <text
              x={wx(0)}
              y={wz(11.25)}
              textAnchor="middle"
              fill="#94d8f8"
              fontSize="9.5"
              fontWeight="600"
              fontFamily="ui-monospace, monospace"
            >
              MAIN ENTRANCE
            </text>

            {/* 5 Approved Social Media Server Racks (offline) */}
            {socialServers.map((srv, idx) => {
              const rx = 8.4 + idx * 1.6;
              const rz = -9.1;
              const active = selectedServerId === srv.id;
              return (
                <g
                  key={srv.id}
                  onClick={() => handleServerClick(srv)}
                  onDoubleClick={() => onJumpToServer(srv.id)}
                  onMouseEnter={() =>
                    setHoverInfo(`${srv.name} Rack · Offline (double-click for 3D)`)
                  }
                  onMouseLeave={() => setHoverInfo(null)}
                  className="cursor-pointer"
                >
                  <rect
                    x={wx(rx) - 13}
                    y={wz(rz) - 16}
                    width={26}
                    height={32}
                    rx={3}
                    fill="#1b2620"
                    stroke={active ? '#fde68a' : srv.accentHex}
                    strokeWidth={active ? 2.5 : 1.4}
                  />
                  <text
                    x={wx(rx)}
                    y={wz(rz) + 3}
                    textAnchor="middle"
                    fill="#e2e8f0"
                    fontSize="8"
                    fontWeight="600"
                    fontFamily="ui-monospace, monospace"
                  >
                    {srv.name.slice(0, 2).toUpperCase()}
                  </text>
                </g>
              );
            })}

            {/* 20 Clickable Employee Workstation Pins */}
            {employees.map((emp) => {
              const coord = STUDIO_EMPLOYEE_COORDS[emp.employeeCode] ?? { x: 0, z: 4 };
              const cx = wx(coord.x);
              const cy = wz(coord.z);
              const isSelected = selectedEmployeeCode === emp.employeeCode;
              const statusHex = getStatusColor(effectiveStatus(emp));
              const zoneId = EMPLOYEE_ZONE_MAP[emp.employeeCode] ?? 'openfloor';
              const dimmed = zoneFilter !== 'all' && zoneFilter !== zoneId;

              return (
                <g
                  key={emp.employeeCode}
                  onClick={() => handleEmployeeClick(emp)}
                  onDoubleClick={() => onJumpToEmployee(emp.employeeCode, zoneId)}
                  onMouseEnter={() =>
                    setHoverInfo(
                      `${emp.employeeCode} · ${emp.role} (${effectiveStatus(emp)})`
                    )
                  }
                  onMouseLeave={() => setHoverInfo(null)}
                  className="cursor-pointer"
                  opacity={dimmed ? 0.25 : 1}
                >
                  {/* Desk rectangle */}
                  <rect
                    x={cx - 18}
                    y={cy - 9}
                    width={36}
                    height={18}
                    rx={4}
                    fill="#1f2d23"
                    stroke={isSelected ? '#ffffff' : statusHex}
                    strokeWidth={isSelected ? 2.2 : 1.2}
                  />
                  <circle cx={cx - 11} cy={cy} r={3.2} fill={statusHex} />
                  <text
                    x={cx + 3}
                    y={cy + 3.5}
                    textAnchor="middle"
                    fill="#eef4ef"
                    fontSize="9"
                    fontWeight="600"
                    fontFamily="ui-monospace, monospace"
                  >
                    {emp.employeeCode}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Inline 2D Inspector Card (appears when a role or server rack is selected) */}
        {(selectedEmployee || selectedServer) && (
          <div className="rounded-md border border-primary/40 bg-[#121c15] px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            {selectedEmployee ? (
              <>
                <div className="min-w-0 flex items-center gap-2.5">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: getStatusColor(effectiveStatus(selectedEmployee)) }}
                  />
                  <div className="min-w-0">
                    <div className="font-medium text-on-surface truncate">
                      <span className="font-mono text-primary mr-1.5">
                        {selectedEmployee.employeeCode}
                      </span>
                      {selectedEmployee.role}
                    </div>
                    <div className="text-[11px] text-on-surface-variant truncate">
                      {selectedEmployee.department} · {effectiveStatus(selectedEmployee)} ·{' '}
                      {INDOOR_ZONES.find(
                        (z) => z.id === (EMPLOYEE_ZONE_MAP[selectedEmployee.employeeCode] ?? 'openfloor')
                      )?.label ?? 'Main Operations Floor'}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onJumpToEmployee(
                      selectedEmployee.employeeCode,
                      EMPLOYEE_ZONE_MAP[selectedEmployee.employeeCode] ?? 'openfloor'
                    )
                  }
                  className="px-2.5 py-1 rounded bg-primary text-on-primary text-[11px] font-medium inline-flex items-center gap-1 whitespace-nowrap shrink-0 hover:opacity-90"
                >
                  Jump to 3D <ArrowRight className="w-3 h-3" />
                </button>
              </>
            ) : selectedServer ? (
              <>
                <div className="min-w-0 flex items-center gap-2.5">
                  <span
                    className="w-2.5 h-2.5 rounded-sm shrink-0"
                    style={{ backgroundColor: selectedServer.accentHex }}
                  />
                  <div className="min-w-0">
                    <div className="font-medium text-on-surface truncate">
                      {selectedServer.name} Social Server Rack
                    </div>
                    <div className="text-[11px] text-on-surface-variant truncate">
                      Offline · Read-only preview · Server Wing
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onJumpToServer(selectedServer.id)}
                  className="px-2.5 py-1 rounded bg-primary text-on-primary text-[11px] font-medium inline-flex items-center gap-1 whitespace-nowrap shrink-0 hover:opacity-90"
                >
                  Jump to 3D <ArrowRight className="w-3 h-3" />
                </button>
              </>
            ) : null}
          </div>
        )}

        {/* Status legend */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] text-on-surface-variant">
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-[#34d399]" /> Working
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-[#60a5fa]" /> Reviewing
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-[#22d3ee]" /> Available
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-[#fbbf24]" /> Waiting
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-[#f472b6]" /> Paused
          </span>
          <span className="ml-auto inline-flex items-center gap-1 text-on-surface-variant">
            <Server className="w-3 h-3 text-secondary" /> 5 Racks Offline
          </span>
        </div>
      </div>

      {/* Quick-Jump Zone & Agent Directory */}
      <aside className="w-full lg:w-80 border-t lg:border-t-0 lg:border-l border-outline-variant/70 bg-[#0f1711] flex flex-col min-h-0 max-h-[260px] lg:max-h-none">
        <div className="px-3 py-2.5 border-b border-outline-variant/60 flex flex-col gap-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-on-surface inline-flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-primary" />
              Quick-Jump Directory
            </span>
            <button
              type="button"
              onClick={() => onJumpToZone('urban')}
              className="text-[10px] text-primary hover:underline inline-flex items-center gap-0.5"
            >
              Overview 3D <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            {INDOOR_ZONES.map((zone) => {
              const Icon =
                zone.id === 'brain'
                  ? Brain
                  : zone.id === 'serverwing'
                  ? Server
                  : zone.id === 'creative'
                  ? Cpu
                  : LayoutGrid;
              const isActive = zoneFilter === zone.id;
              return (
                <button
                  key={zone.id}
                  type="button"
                  onClick={() =>
                    setZoneFilter((prev) =>
                      prev === zone.id ? 'all' : (zone.id as StreamableZoneId)
                    )
                  }
                  onDoubleClick={() => onJumpToZone(zone.id as StreamableZoneId)}
                  className={`px-2 py-1.5 rounded border text-left text-[11px] flex items-center justify-between gap-1 transition-colors ${
                    isActive
                      ? 'border-primary bg-primary/15 text-on-surface'
                      : 'border-outline-variant/70 bg-surface-container/60 text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high'
                  }`}
                >
                  <span className="inline-flex items-center gap-1 truncate">
                    <Icon className="w-3 h-3 shrink-0" style={{ color: zone.accentHex }} />
                    <span className="truncate">{zone.shortLabel}</span>
                  </span>
                  <span className="font-mono text-[10px] opacity-80">
                    {zoneCounts[zone.id] ?? 0}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-2 flex flex-col gap-1">
          {filteredEmployees.map((emp) => {
            const zoneId = EMPLOYEE_ZONE_MAP[emp.employeeCode] ?? 'openfloor';
            const isSelected = selectedEmployeeCode === emp.employeeCode;
            const status = effectiveStatus(emp);
            const dotHex = getStatusColor(status);
            return (
              <div
                key={emp.employeeCode}
                className={`w-full px-2 py-1.5 rounded-md border flex items-center justify-between gap-2 transition-colors ${
                  isSelected
                    ? 'border-primary bg-primary/15 text-on-surface'
                    : 'border-transparent hover:border-outline-variant/70 bg-surface-container/40 hover:bg-surface-container text-on-surface'
                }`}
              >
                <button
                  type="button"
                  onClick={() => handleEmployeeClick(emp)}
                  className="min-w-0 flex-1 flex items-center gap-2 text-left"
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: dotHex }}
                  />
                  <div className="min-w-0">
                    <div className="text-[11px] font-medium truncate">
                      <span className="font-mono text-primary mr-1">{emp.employeeCode}</span>
                      {emp.role}
                    </div>
                    <div className="text-[10px] text-on-surface-variant truncate">
                      {emp.department} · {status}
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => onJumpToEmployee(emp.employeeCode, zoneId)}
                  title={`Jump to ${emp.employeeCode} in 3D`}
                  className="px-1.5 py-0.5 rounded border border-outline-variant/70 text-[10px] text-on-surface-variant hover:border-primary hover:text-primary shrink-0 inline-flex items-center gap-0.5"
                >
                  3D <ArrowRight className="w-2.5 h-2.5" />
                </button>
              </div>
            );
          })}
        </div>
      </aside>
    </div>
  );
};
