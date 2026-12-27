import React, { useMemo, useState } from 'react';
import {
  Crosshair,
  Eye,
  EyeOff,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Users,
  X,
} from 'lucide-react';
import { Employee, EmployeeDepartment, EmployeeStatus } from '../../types/sike';
import { EMPLOYEE_MODULE_LABELS } from './scene/buildCampus';
import { DispatchZone } from './scene/avatarLocomotion';

interface EmployeeRosterWidgetProps {
  employees: Employee[];
  selectedEmployeeCode: string | null;
  hiddenCodes: Record<string, boolean>;
  statusOverrides: Record<string, EmployeeStatus>;
  onSelectAndFocus: (code: string) => void;
  onDispatchEmployee?: (code: string, zone: DispatchZone) => void;
  onToggleVisibility: (code: string) => void;
  onChangeStatus: (code: string, status: EmployeeStatus) => void;
  onShowAll: () => void;
  onResetRoster: () => void;
  onOpenDashboardPanels: () => void;
  onClose: () => void;
}

const DEPARTMENTS: ('All' | EmployeeDepartment)[] = [
  'All',
  'Executive',
  'Intelligence',
  'Creative',
  'Production',
  'Publishing',
  'Engineering',
  'Governance',
];

const STATUS_OPTIONS: EmployeeStatus[] = [
  'Available',
  'Working — demo',
  'Reviewing — demo',
  'Waiting — demo',
  'Idle',
  'Paused — demo',
];

function statusDotColor(status: EmployeeStatus): string {
  const s = status.toLowerCase();
  if (s.includes('working')) return 'bg-[#8ec499]';
  if (s.includes('review')) return 'bg-[#b8d8be]';
  if (s.includes('available')) return 'bg-[#5e8b69]';
  if (s.includes('wait')) return 'bg-[#d4a96a]';
  if (s.includes('pause')) return 'bg-[#d87a6f]';
  return 'bg-[#6f8072]';
}

export const EmployeeRosterWidget: React.FC<EmployeeRosterWidgetProps> = ({
  employees,
  selectedEmployeeCode,
  hiddenCodes,
  statusOverrides,
  onSelectAndFocus,
  onDispatchEmployee,
  onToggleVisibility,
  onChangeStatus,
  onShowAll,
  onResetRoster,
  onOpenDashboardPanels,
  onClose,
}) => {
  const [query, setQuery] = useState('');
  const [deptFilter, setDeptFilter] = useState<'All' | EmployeeDepartment>('All');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return employees.filter((emp) => {
      if (deptFilter !== 'All' && emp.department !== deptFilter) return false;
      if (!q) return true;
      const moduleLabel = EMPLOYEE_MODULE_LABELS[emp.employeeCode] ?? '';
      return (
        emp.employeeCode.toLowerCase().includes(q) ||
        emp.role.toLowerCase().includes(q) ||
        emp.department.toLowerCase().includes(q) ||
        moduleLabel.toLowerCase().includes(q)
      );
    });
  }, [employees, query, deptFilter]);

  const hiddenCount = useMemo(
    () => Object.values(hiddenCodes).filter(Boolean).length,
    [hiddenCodes]
  );

  return (
    <div className="absolute top-3 right-3 bottom-16 z-20 w-[290px] sm:w-[320px] max-w-[calc(100%-24px)] flex flex-col rounded-xl border glass-webgl-hud overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 px-3 py-2 border-b glass-webgl-bar">
        <div className="flex items-center gap-1.5 min-w-0">
          <Users className="w-3.5 h-3.5 text-primary shrink-0" />
          <span className="text-xs font-semibold text-on-surface truncate">
            Employee Roster ({employees.length})
          </span>
          {hiddenCount > 0 && (
            <span className="text-[10px] text-amber-300 font-mono">
              {hiddenCount} hidden
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close employee roster"
          className="p-1 rounded text-on-surface-variant hover:text-on-surface hover:bg-surface-container"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Filters */}
      <div className="p-2.5 space-y-2 border-b border-outline-variant bg-[#0e121b]">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-on-surface-variant absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search role, code, or wing..."
            aria-label="Search demo employees"
            className="w-full h-7 pl-7 pr-2 rounded border border-outline-variant bg-surface-container text-[11px] text-on-surface placeholder:text-on-surface-variant/70 focus:outline-none focus:border-primary"
          />
        </div>
        <div className="flex items-center gap-1.5">
          <select
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value as 'All' | EmployeeDepartment)}
            aria-label="Filter by department"
            className="flex-1 h-7 rounded border border-outline-variant bg-surface-container text-[11px] text-on-surface px-1.5 focus:border-primary"
          >
            {DEPARTMENTS.map((dept) => (
              <option key={dept} value={dept}>
                {dept === 'All' ? 'All departments' : dept}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={onShowAll}
            title="Show all hidden stations"
            className="h-7 px-2 rounded border border-outline-variant bg-surface-container hover:bg-surface-container-high text-[10px] text-on-surface-variant hover:text-on-surface whitespace-nowrap"
          >
            Show All
          </button>
        </div>
      </div>

      {/* Roster List */}
      <div className="flex-1 overflow-y-auto divide-y divide-outline-variant/60">
        {filtered.length === 0 && (
          <div className="p-4 text-center text-[11px] text-on-surface-variant">
            No matching employees.
          </div>
        )}
        {filtered.map((emp) => {
          const isSelected = selectedEmployeeCode === emp.employeeCode;
          const isHidden = !!hiddenCodes[emp.employeeCode];
          const liveStatus = statusOverrides[emp.employeeCode] ?? emp.status;
          const moduleLabel = EMPLOYEE_MODULE_LABELS[emp.employeeCode] ?? emp.department;

          return (
            <div
              key={emp.employeeCode}
              className={`px-2.5 py-2 transition-colors ${
                isSelected ? 'bg-primary/12' : 'hover:bg-surface-container/60'
              } ${isHidden ? 'opacity-60' : ''}`}
            >
              <div className="flex items-start justify-between gap-2">
                <button
                  type="button"
                  onClick={() => onSelectAndFocus(emp.employeeCode)}
                  className="flex-1 text-left min-w-0"
                >
                  <div className="flex items-center gap-1.5">
                    <span
                      className="text-[10px] font-mono font-semibold px-1 py-0.5 rounded bg-surface-container border border-outline-variant text-on-surface shrink-0"
                      style={{ borderLeftColor: emp.avatar.accent, borderLeftWidth: 3 }}
                    >
                      {emp.employeeCode}
                    </span>
                    <span className="text-[11px] font-medium text-on-surface truncate">
                      {emp.role}
                    </span>
                  </div>
                  <div className="mt-0.5 flex items-center gap-1.5 text-[10px] text-on-surface-variant truncate">
                    <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${statusDotColor(liveStatus)}`} />
                    <span className="truncate">{moduleLabel}</span>
                  </div>
                </button>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => onSelectAndFocus(emp.employeeCode)}
                    title={`Focus camera on ${emp.employeeCode}`}
                    aria-label={`Focus camera on ${emp.employeeCode}`}
                    className="w-6 h-6 rounded border border-outline-variant bg-surface-container hover:bg-surface-container-high flex items-center justify-center text-on-surface-variant hover:text-primary"
                  >
                    <Crosshair className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleVisibility(emp.employeeCode)}
                    title={isHidden ? `Show ${emp.employeeCode}` : `Hide ${emp.employeeCode}`}
                    aria-label={isHidden ? `Show ${emp.employeeCode}` : `Hide ${emp.employeeCode}`}
                    className={`w-6 h-6 rounded border flex items-center justify-center ${
                      isHidden
                        ? 'border-secondary/60 bg-secondary/15 text-secondary'
                        : 'border-outline-variant bg-surface-container hover:bg-surface-container-high text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    {isHidden ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                  </button>
                </div>
              </div>

              {/* Local demo status switcher */}
              <div className="mt-1.5 flex items-center gap-1.5">
                <select
                  value={liveStatus}
                  onChange={(e) => onChangeStatus(emp.employeeCode, e.target.value as EmployeeStatus)}
                  aria-label={`Local demo status for ${emp.employeeCode}`}
                  className="flex-1 h-6 rounded border border-outline-variant/80 bg-[#111913] text-[10px] text-on-surface px-1.5 focus:border-primary"
                >
                  {STATUS_OPTIONS.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              {/* On-Demand Avatar Dispatch Controls (local demo animation only) */}
              {isSelected && onDispatchEmployee && (
                <div className="mt-1.5 flex flex-wrap items-center gap-1">
                  <span className="text-[9.5px] text-on-surface-variant mr-0.5">Send:</span>
                  {(
                    [
                      { id: 'brain', label: 'SIKE BRAIN' },
                      { id: 'server', label: 'SERVER ROOM' },
                      { id: 'lounge', label: 'Lounge' },
                      { id: 'desk', label: 'Desk' },
                    ] as const
                  ).map((dest) => (
                    <button
                      key={dest.id}
                      type="button"
                      onClick={() => onDispatchEmployee(emp.employeeCode, dest.id)}
                      className="px-1.5 py-0.5 rounded border border-outline-variant/80 bg-surface-container hover:border-primary/70 hover:text-primary text-[9.5px] font-medium text-on-surface-variant transition-colors"
                    >
                      {dest.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Footer */}
      <div className="px-2.5 py-2 border-t glass-webgl-bar space-y-1.5">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenDashboardPanels}
            className="flex-1 h-7 px-2 rounded border border-outline-variant bg-surface-container hover:bg-surface-container-high text-[10px] text-on-surface inline-flex items-center justify-center gap-1"
          >
            <SlidersHorizontal className="w-3 h-3 text-primary" />
            Dashboard Panels
          </button>
          <button
            type="button"
            onClick={onResetRoster}
            className="h-7 px-2 rounded border border-outline-variant bg-surface-container hover:bg-surface-container-high text-[10px] text-on-surface-variant hover:text-on-surface inline-flex items-center gap-1"
            title="Reset local roster overrides"
          >
            <RotateCcw className="w-3 h-3" />
            Reset
          </button>
        </div>
        <p className="text-[9.5px] text-on-surface-variant/80 text-center">
          Local demo state only · No backend persistence
        </p>
      </div>
    </div>
  );
};
