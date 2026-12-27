import React, { useMemo, useState } from 'react';
import { Search, FolderKanban, Crosshair } from 'lucide-react';
import { useSike } from '../../state/SikeContext';
import { EmployeeDepartment, EmployeeStatus } from '../../types/sike';
import { DemoNoticeBanner, EmployeeAvatar, EmptyState, StatusLabel } from '../common/UI';
import { useProgressiveCount } from '../common/LazyPrimitives';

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

const STATUSES: ('All' | EmployeeStatus)[] = [
  'All',
  'Working — demo',
  'Available',
  'Reviewing — demo',
  'Waiting — demo',
  'Idle',
  'Paused — demo',
];

export const EmployeeDirectory: React.FC = () => {
  const { employees, tasks, selectEmployee, openWorkspace, setActiveView, globalSearch } = useSike();
  const [query, setQuery] = useState('');
  const [dept, setDept] = useState<'All' | EmployeeDepartment>('All');
  const [status, setStatus] = useState<'All' | EmployeeStatus>('All');
  const [onlyWithTasks, setOnlyWithTasks] = useState(false);

  const effectiveQuery = (query || globalSearch).trim().toLowerCase();

  const filtered = useMemo(() => {
    return employees.filter((e) => {
      const assignedCount = tasks.filter((t) => t.assigneeCode === e.employeeCode).length;
      if (dept !== 'All' && e.department !== dept) return false;
      if (status !== 'All' && e.status !== status) return false;
      if (onlyWithTasks && assignedCount === 0) return false;
      if (!effectiveQuery) return true;
      return (
        e.employeeCode.toLowerCase().includes(effectiveQuery) ||
        e.role.toLowerCase().includes(effectiveQuery) ||
        e.department.toLowerCase().includes(effectiveQuery) ||
        e.description.toLowerCase().includes(effectiveQuery)
      );
    });
  }, [employees, tasks, dept, status, onlyWithTasks, effectiveQuery]);

  const { visibleCount, sentinelRef } = useProgressiveCount(filtered.length, 12, 8);
  const visibleEmployees = useMemo(() => filtered.slice(0, visibleCount), [filtered, visibleCount]);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-headline text-[22px] font-semibold text-on-surface">
            Employees
          </h1>
          <p className="text-xs text-on-surface-variant mt-0.5 tabular-nums">
            Showing {filtered.length} of {employees.length} permanent AI employee roles (E01–E20)
          </p>
        </div>
        <DemoNoticeBanner text="Demonstration roster and mock task counts only." />
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2.5 glass-panel border rounded-xl p-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by employee code (E01) or role..."
            className="w-full h-9 pl-9 pr-3 rounded-lg border glass-inset text-sm text-on-surface placeholder-on-surface-variant focus:border-primary"
          />
        </div>
        <select
          aria-label="Filter by department"
          value={dept}
          onChange={(e) => setDept(e.target.value as 'All' | EmployeeDepartment)}
          className="h-9 px-3 rounded-lg border glass-inset text-xs text-on-surface"
        >
          {DEPARTMENTS.map((d) => (
            <option key={d} value={d}>
              {d === 'All' ? 'All departments' : d}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter by status"
          value={status}
          onChange={(e) => setStatus(e.target.value as 'All' | EmployeeStatus)}
          className="h-9 px-3 rounded-lg border glass-inset text-xs text-on-surface"
        >
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {s === 'All' ? 'All statuses' : s}
            </option>
          ))}
        </select>
        <label className="inline-flex items-center gap-2 px-2 text-xs text-on-surface-variant cursor-pointer whitespace-nowrap">
          <input
            type="checkbox"
            checked={onlyWithTasks}
            onChange={(e) => setOnlyWithTasks(e.target.checked)}
            className="rounded border-outline-variant bg-surface-container-low text-primary"
          />
          With tasks
        </label>
      </div>

      {/* Responsive Grid */}
      {filtered.length === 0 ? (
        <EmptyState
          title="No employees match your filters"
          description="Try clearing your search query or switching department/status filters."
          action={
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setDept('All');
                setStatus('All');
                setOnlyWithTasks(false);
              }}
              className="px-4 py-2 rounded-md bg-primary text-on-primary text-xs font-medium"
            >
              Reset filters
            </button>
          }
        />
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 items-stretch">
            {visibleEmployees.map((emp) => {
              const empTasks = tasks.filter((t) => t.assigneeCode === emp.employeeCode);
              const firstTask = empTasks[0];
              return (
                <article
                  key={emp.employeeCode}
                  className="glass-panel glass-card border rounded-xl p-4 flex flex-col justify-between gap-3"
                >
                  <div className="flex flex-col gap-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <EmployeeAvatar avatar={emp.avatar} code={emp.employeeCode} />
                        <div className="min-w-0">
                          <span className="font-mono text-[11px] text-primary block">
                            {emp.employeeCode} · {emp.department}
                          </span>
                          <h2 className="font-headline text-sm font-semibold text-on-surface truncate">
                            {emp.role}
                          </h2>
                        </div>
                      </div>
                    </div>

                    <div>
                      <StatusLabel status={emp.status} />
                    </div>

                    <p className="text-xs text-on-surface-variant line-clamp-2">
                      {firstTask ? `Task: ${firstTask.title}` : emp.description}
                    </p>
                  </div>

                  <div className="pt-2.5 border-t border-white/[0.08] flex items-center justify-between gap-2">
                    <span className="text-[11px] font-mono text-on-surface-variant tabular-nums">
                      {empTasks.length} demo {empTasks.length === 1 ? 'task' : 'tasks'}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          selectEmployee(emp.employeeCode);
                          setActiveView('office');
                        }}
                        aria-label={`Focus ${emp.employeeCode} in 3D Office`}
                        title="Focus in 3D"
                        className="h-8 px-2 rounded-lg border glass-inset hover:border-primary/50 text-on-surface-variant hover:text-primary inline-flex items-center justify-center transition-colors"
                      >
                        <Crosshair className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openWorkspace(emp.employeeCode)}
                        aria-label={`Open ${emp.employeeCode} workspace`}
                        title="Open Workspace"
                        className="h-8 px-2 rounded-lg border glass-inset hover:border-primary/50 text-on-surface-variant hover:text-on-surface inline-flex items-center justify-center transition-colors"
                      >
                        <FolderKanban className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => selectEmployee(emp.employeeCode)}
                        className="h-8 px-3 rounded-lg glass-card-static border hover:border-primary text-xs font-medium text-on-surface whitespace-nowrap transition-colors"
                      >
                        View profile
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
          {visibleCount < filtered.length && (
            <div ref={sentinelRef} aria-hidden="true" className="h-4 w-full" />
          )}
        </>
      )}
    </div>
  );
};
