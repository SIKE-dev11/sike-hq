import React, { lazy, Suspense, useState } from 'react';
import {
  Brain,
  CheckCircle2,
  PauseCircle,
  PlayCircle,
  Plus,
  SlidersHorizontal,
  Users,
  FileBarChart2,
  ShieldCheck,
} from 'lucide-react';
import { useSike } from '../../state/SikeContext';
import { resourceService } from '../../services/sikeServices';
import { DeferredViewportBlock, OfficeSceneSkeleton } from '../common/LazyPrimitives';
import { EmployeeAvatar, StatusLabel } from '../common/UI';
import { DashboardPanelId } from '../../types/sike';
import { SubAgentControlContent } from './SubAgentControlCard';

const LazySikeOffice = lazy(() =>
  import('../office/SikeOffice').then((m) => ({ default: m.SikeOffice }))
);

export const DashboardPanelContent: React.FC<{ panelId: DashboardPanelId }> = ({ panelId }) => {
  const {
    employees,
    tasks,
    activities,
    approvals,
    updateApprovalStatus,
    competitors,
    updateCompetitorStatus,
    messages,
    sendMessage,
    selectEmployee,
    setActiveView,
    setManagePanelsOpen,
    demoPaused,
    toggleDemoPaused,
    addTask,
    compactDensity,
  } = useSike();

  const [quickTaskTitle, setQuickTaskTitle] = useState('');
  const [compFilter, setCompFilter] = useState<'All' | 'YouTube' | 'Instagram' | 'TikTok' | 'Facebook' | 'X'>('All');
  const [empView, setEmpView] = useState<'grid' | 'table'>('grid');
  const [quickMsg, setQuickMsg] = useState('');

  const pad = compactDensity ? 'p-3' : 'p-4';

  const pendingApprovals = approvals.filter((a) => a.status === 'Pending — demo');
  const activeDemoTasks = tasks.filter((t) => t.status === 'In Progress — demo').length;
  const pendingDemoTasks = tasks.filter((t) => t.status === 'Pending').length;
  const completedDemoTasks = tasks.filter((t) => t.status === 'Completed — demo').length;
  const blockedDemoTasks = tasks.filter((t) => t.status === 'Blocked — demo').length;

  switch (panelId) {
    case 'overview':
      return (
        <div className={`${pad} flex flex-col gap-3`}>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-on-surface-variant">
            <span>All metrics below are demonstration values. No live backend is connected.</span>
            <span className="font-mono text-on-surface">
              {demoPaused ? 'Demo status: Paused' : 'Demo status: Active preview'}
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 gap-2 items-stretch">
            <div className="glass-card border rounded-lg p-2.5 flex flex-col justify-between gap-0.5">
              <span className="text-[11px] text-on-surface-variant">Employees</span>
              <span className="font-headline text-xl text-on-surface tabular-nums">{employees.length}</span>
              <span className="font-mono text-[11px] text-on-surface-variant">E01–E20</span>
            </div>
            <div className="glass-card border rounded-lg p-2.5 flex flex-col justify-between gap-0.5">
              <span className="text-[11px] text-on-surface-variant">In Progress</span>
              <span className="font-headline text-xl text-primary tabular-nums">{activeDemoTasks}</span>
              <span className="font-mono text-[11px] text-on-surface-variant">Demo</span>
            </div>
            <div className="glass-card border rounded-lg p-2.5 flex flex-col justify-between gap-0.5">
              <span className="text-[11px] text-on-surface-variant">Pending Tasks</span>
              <span className="font-headline text-xl text-on-surface tabular-nums">{pendingDemoTasks}</span>
              <span className="font-mono text-[11px] text-on-surface-variant">Demo</span>
            </div>
            <div className="glass-card border rounded-lg p-2.5 flex flex-col justify-between gap-0.5">
              <span className="text-[11px] text-on-surface-variant">Completed</span>
              <span className="font-headline text-xl text-success tabular-nums">{completedDemoTasks}</span>
              <span className="font-mono text-[11px] text-on-surface-variant">Demo</span>
            </div>
            <div className="glass-card border rounded-lg p-2.5 flex flex-col justify-between gap-0.5">
              <span className="text-[11px] text-on-surface-variant">Blocked</span>
              <span className="font-headline text-xl text-error tabular-nums">{blockedDemoTasks}</span>
              <span className="font-mono text-[11px] text-on-surface-variant">Demo</span>
            </div>
            <div className="glass-card glass-accent-rose border rounded-lg p-2.5 flex flex-col justify-between gap-0.5">
              <span className="text-[11px] text-on-surface">Approvals</span>
              <span className="font-headline text-xl text-secondary tabular-nums">{pendingApprovals.length}</span>
              <span className="font-mono text-[11px] text-secondary">Demo queue</span>
            </div>
            <div className="glass-card border rounded-lg p-2.5 flex flex-col justify-between gap-0.5">
              <span className="text-[11px] text-on-surface-variant">Servers</span>
              <span className="font-headline text-xl text-on-surface tabular-nums">5</span>
              <span className="font-mono text-[11px] text-on-surface-variant">Not connected</span>
            </div>
            <div className="glass-card border rounded-lg p-2.5 flex flex-col justify-between gap-0.5">
              <span className="text-[11px] text-on-surface-variant">Budget Target</span>
              <span className="font-headline text-xl text-success tabular-nums">₹0</span>
              <span className="font-mono text-[11px] text-on-surface-variant">Frontend only</span>
            </div>
          </div>
        </div>
      );

    case 'office-preview':
      return (
        <div className="p-2">
          <DeferredViewportBlock fallback={<OfficeSceneSkeleton compact />}>
            <Suspense fallback={<OfficeSceneSkeleton compact />}>
              <LazySikeOffice compact />
            </Suspense>
          </DeferredViewportBlock>
        </div>
      );

    case 'approvals':
      return (
        <div className={`${pad} flex flex-col gap-2.5`}>
          <div className="flex items-center justify-between text-xs text-on-surface-variant">
            <span>Demonstration approvals only — no external action executes.</span>
            <button
              type="button"
              onClick={() => setActiveView('approvals')}
              className="text-primary hover:underline font-medium whitespace-nowrap"
            >
              Open queue ({approvals.length})
            </button>
          </div>
          {pendingApprovals.length === 0 ? (
            <p className="text-xs text-on-surface-variant py-6 text-center border border-dashed border-outline-variant rounded">
              All demonstration approvals have been reviewed.
            </p>
          ) : (
            <div className="flex flex-col gap-2">
              {pendingApprovals.slice(0, 3).map((apr) => (
                <div
                  key={apr.id}
                  className="p-3 rounded-lg glass-card border flex flex-col gap-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-on-surface truncate">{apr.title}</p>
                      <p className="text-[11px] text-on-surface-variant">
                        {apr.requestingEmployeeCode} · {apr.type} · {apr.version}
                      </p>
                    </div>
                    <span className="font-mono text-[11px] text-on-surface-variant shrink-0">{apr.date}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => updateApprovalStatus(apr.id, 'Approved — demo')}
                      className="px-3 py-1 rounded-md glass-btn-primary text-on-primary text-xs font-medium hover:brightness-110 transition"
                    >
                      Approve demo
                    </button>
                    <button
                      type="button"
                      onClick={() => updateApprovalStatus(apr.id, 'Rejected — demo')}
                      className="px-3 py-1 rounded-md border glass-card-static text-on-surface text-xs hover:border-error/60 transition-colors"
                    >
                      Reject demo
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      );

    case 'activity':
      return (
        <div className={`${pad} flex flex-col gap-2`}>
          <div className="flex items-center justify-between text-xs text-on-surface-variant">
            <span>Simulated activity stream (Sample)</span>
            <button
              type="button"
              onClick={() => setActiveView('activity')}
              className="text-primary hover:underline font-medium"
            >
              View timeline
            </button>
          </div>
          <ul className="divide-y divide-outline-variant">
            {activities.slice(0, 6).map((act) => (
              <li key={act.id} className="py-2 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-on-surface">
                    <span className="font-mono text-primary mr-1.5">{act.employeeCode}</span>
                    {act.summary}
                  </p>
                  <p className="text-[11px] text-on-surface-variant truncate">{act.detail}</p>
                </div>
                <span className="font-mono text-[11px] text-on-surface-variant shrink-0 tabular-nums">
                  {act.timestamp}
                </span>
              </li>
            ))}
          </ul>
        </div>
      );

    case 'employees':
      return (
        <div className={`${pad} flex flex-col gap-3`}>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-on-surface-variant">
            <span>20 permanent employees (E01–E20). Click any member to open profile.</span>
            <div className="flex items-center gap-2">
              <div className="inline-flex rounded border border-outline-variant bg-surface-container-low p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setEmpView('grid')}
                  className={`px-2 py-0.5 rounded ${
                    empView === 'grid' ? 'bg-surface-container-high text-on-surface font-medium' : 'text-on-surface-variant'
                  }`}
                >
                  Grid
                </button>
                <button
                  type="button"
                  onClick={() => setEmpView('table')}
                  className={`px-2 py-0.5 rounded ${
                    empView === 'table' ? 'bg-surface-container-high text-on-surface font-medium' : 'text-on-surface-variant'
                  }`}
                >
                  Table
                </button>
              </div>
              <button
                type="button"
                onClick={() => setActiveView('employees')}
                className="text-primary hover:underline font-medium"
              >
                Open directory
              </button>
            </div>
          </div>
          {empView === 'grid' ? (
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-2.5">
              {employees.map((emp) => (
                <button
                  key={emp.employeeCode}
                  type="button"
                  onClick={() => selectEmployee(emp.employeeCode)}
                  className="p-2.5 rounded-lg glass-card border flex items-center gap-2.5 text-left min-w-0"
                >
                  <EmployeeAvatar avatar={emp.avatar} size="sm" />
                  <div className="min-w-0">
                    <span className="font-mono text-[11px] text-primary block leading-tight">
                      {emp.employeeCode}
                    </span>
                    <span className="text-[11px] font-medium text-on-surface block truncate">
                      {emp.role}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <div className="overflow-x-auto border glass-inset rounded-lg">
              <table className="w-full text-left border-collapse">
                <thead className="glass-header border-b text-[11px] font-medium text-on-surface-variant">
                  <tr>
                    <th className="px-3 py-2">Code</th>
                    <th className="px-3 py-2">Role</th>
                    <th className="px-3 py-2 hidden sm:table-cell">Department</th>
                    <th className="px-3 py-2">Demo Status</th>
                    <th className="px-3 py-2 hidden md:table-cell text-right">Tasks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant text-xs">
                  {employees.map((emp) => {
                    const count = tasks.filter((t) => t.assigneeCode === emp.employeeCode).length;
                    return (
                      <tr
                        key={emp.employeeCode}
                        onClick={() => selectEmployee(emp.employeeCode)}
                        className="cursor-pointer hover:bg-surface-container-high transition-colors"
                      >
                        <td className="px-3 py-2 font-mono text-primary whitespace-nowrap">
                          {emp.employeeCode}
                        </td>
                        <td className="px-3 py-2">
                          <div className="flex items-center gap-2">
                            <EmployeeAvatar avatar={emp.avatar} size="sm" />
                            <span className="font-medium text-on-surface">{emp.role}</span>
                          </div>
                        </td>
                        <td className="px-3 py-2 text-on-surface-variant hidden sm:table-cell">
                          {emp.department}
                        </td>
                        <td className="px-3 py-2">
                          <StatusLabel status={emp.status} />
                        </td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums text-on-surface-variant hidden md:table-cell">
                          {count}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      );

    case 'storage': {
      const m = resourceService.getDemoStorageMetrics();
      return (
        <div className={`${pad} flex flex-col gap-3`}>
          <div className="grid grid-cols-3 gap-2.5">
            <div className="p-2.5 rounded-lg glass-card-static border">
              <span className="text-[11px] text-on-surface-variant block">Budget Target</span>
              <span className="font-mono text-sm text-success tabular-nums">{m.budgetTarget}</span>
            </div>
            <div className="p-2.5 rounded-lg glass-card-static border">
              <span className="text-[11px] text-on-surface-variant block">External Storage</span>
              <span className="font-mono text-xs text-on-surface-variant">{m.externalStorageStatus}</span>
            </div>
            <div className="p-2.5 rounded-lg glass-card-static border">
              <span className="text-[11px] text-on-surface-variant block">Actual Spend</span>
              <span className="font-mono text-sm text-success tabular-nums">{m.actualSpend}</span>
            </div>
          </div>

          <div className="flex flex-col gap-2.5 text-xs">
            <div>
              <div className="flex justify-between mb-1">
                <span className="text-on-surface-variant">Storage (sample)</span>
                <span className="font-mono tabular-nums text-on-surface">{m.sampleUsedPercent}% (demo)</span>
              </div>
              <div className="w-full h-2 rounded-full glass-progress overflow-hidden">
                <div className="h-full bg-primary rounded-full" style={{ width: `${m.sampleUsedPercent}%` }} />
              </div>
            </div>
            <div>
              <div className="flex justify-between mb-1">
                <span className="text-on-surface-variant">RAM (sample)</span>
                <span className="font-mono tabular-nums text-on-surface">
                  {m.ramUsedGb} GB / {m.ramTotalGb} GB (demo)
                </span>
              </div>
              <div className="w-full h-2 rounded-full glass-progress overflow-hidden">
                <div className="h-full bg-violet-accent rounded-full" style={{ width: `${m.ramPercent}%` }} />
              </div>
            </div>
          </div>
          <p className="text-[11px] text-on-surface-variant">
            No cloud storage or server RAM monitor is connected. Bars reflect illustrative frontend placeholders only.
          </p>
        </div>
      );
    }

    case 'health': {
      const t = resourceService.getDemoTelemetry();
      return (
        <div className={`${pad} flex flex-col gap-3 text-xs`}>
          {/* Sample CPU, RAM, and Storage telemetry bars */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="p-2.5 rounded-lg glass-card-static border flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] text-on-surface-variant">CPU</span>
                <span className="font-mono text-xs text-primary tabular-nums">{t.cpuPercent}%</span>
              </div>
              <div className="w-full h-1.5 rounded-full glass-progress overflow-hidden">
                <div className="h-full bg-primary rounded-full" style={{ width: `${t.cpuPercent}%` }} />
              </div>
              <span className="text-[10px] font-mono text-on-surface-variant">Demo sample</span>
            </div>

            <div className="p-2.5 rounded-lg glass-card-static border flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] text-on-surface-variant">RAM</span>
                <span className="font-mono text-xs text-violet-accent tabular-nums">
                  {t.ramUsedGb} GB
                </span>
              </div>
              <div className="w-full h-1.5 rounded-full glass-progress overflow-hidden">
                <div className="h-full bg-violet-accent rounded-full" style={{ width: `${t.ramPercent}%` }} />
              </div>
              <span className="text-[10px] font-mono text-on-surface-variant">
                of {t.ramTotalGb} GB · demo
              </span>
            </div>

            <div className="p-2.5 rounded-lg glass-card-static border flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] text-on-surface-variant">Storage</span>
                <span className="font-mono text-xs text-success tabular-nums">
                  {t.storagePercent}%
                </span>
              </div>
              <div className="w-full h-1.5 rounded-full glass-progress overflow-hidden">
                <div className="h-full bg-success rounded-full" style={{ width: `${t.storagePercent}%` }} />
              </div>
              <span className="text-[10px] font-mono text-on-surface-variant">Demo sample</span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {[
              { label: 'Frontend preview', value: 'Demo mode', tone: 'text-primary' },
              { label: 'Database connection', value: 'Not connected', tone: 'text-on-surface-variant' },
              { label: 'Authentication', value: 'Not connected', tone: 'text-on-surface-variant' },
              { label: 'Social platforms (5)', value: 'Not connected', tone: 'text-on-surface-variant' },
            ].map((row) => (
              <div
                key={row.label}
                className="p-2.5 rounded-lg glass-inset border flex items-center justify-between gap-2"
              >
                <span className="text-on-surface-variant">{row.label}</span>
                <span className={`font-mono text-[11px] whitespace-nowrap ${row.tone}`}>{row.value}</span>
              </div>
            ))}
          </div>
        </div>
      );
    }

    case 'competitors': {
      const list = competitors.filter((c) => compFilter === 'All' || c.platform === compFilter);
      return (
        <div className={`${pad} flex flex-col gap-3`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-on-surface-variant">
              Dashboard feature only (not a physical office room). Sample entries — no live scraping.
            </span>
            <div className="flex flex-wrap items-center gap-1">
              {(['All', 'YouTube', 'Instagram', 'TikTok', 'Facebook', 'X'] as const).map((plat) => (
                <button
                  key={plat}
                  type="button"
                  onClick={() => setCompFilter(plat)}
                  className={`px-2.5 py-1 rounded text-[11px] font-medium border transition-colors ${
                    compFilter === plat
                      ? 'bg-primary text-on-primary border-primary'
                      : 'bg-surface-container-low text-on-surface-variant border-outline-variant hover:text-on-surface'
                  }`}
                >
                  {plat}
                </button>
              ))}
            </div>
          </div>
          <div className="overflow-x-auto border glass-inset rounded-lg">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="glass-header border-b text-[11px] text-on-surface-variant">
                <tr>
                  <th className="px-3 py-2">Candidate</th>
                  <th className="px-3 py-2">Platform</th>
                  <th className="px-3 py-2">Category</th>
                  <th className="px-3 py-2">Sample Metric</th>
                  <th className="px-3 py-2">Review Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {list.map((c) => (
                  <tr key={c.id} className="hover:bg-surface-container-high">
                    <td className="px-3 py-2">
                      <div className="font-medium text-on-surface">{c.name}</div>
                      <div className="font-mono text-[11px] text-on-surface-variant">{c.handle}</div>
                    </td>
                    <td className="px-3 py-2 text-on-surface">{c.platform}</td>
                    <td className="px-3 py-2 text-on-surface-variant">{c.category}</td>
                    <td className="px-3 py-2 font-mono text-on-surface-variant tabular-nums">{c.sampleFollowers}</td>
                    <td className="px-3 py-2">
                      <select
                        aria-label={`Review status for ${c.name}`}
                        value={c.reviewStatus}
                        onChange={(e) =>
                          updateCompetitorStatus(c.id, e.target.value as typeof c.reviewStatus)
                        }
                        className="h-7 px-2 rounded border border-outline-variant bg-surface-container-low text-[11px] text-on-surface"
                      >
                        <option value="Candidate — demo">Candidate — demo</option>
                        <option value="In Review — demo">In Review — demo</option>
                        <option value="Watchlist — demo">Watchlist — demo</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      );
    }

    case 'reports': {
      const barData = [
        { label: 'Research & Intel', val: 20, max: 120 },
        { label: 'Creative & Scripts', val: 15, max: 120 },
        { label: 'Production & QA', val: 10, max: 120 },
        { label: 'Publishing Prep', val: 5, max: 120 },
        { label: 'Engineering & Security', val: 15, max: 120 },
      ];
      return (
        <div className={`${pad} flex flex-col gap-3 text-xs`}>
          <div className="flex flex-wrap items-center justify-between gap-2 text-on-surface-variant">
            <span>Weekly sample operational summary — demonstration figures only</span>
            <button
              type="button"
              onClick={() => setActiveView('reports')}
              className="text-primary hover:underline font-medium"
            >
              Open full reports
            </button>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="p-3 rounded-lg glass-card-static border">
              <span className="text-[11px] text-on-surface-variant block">Total Employees</span>
              <span className="font-headline text-lg text-on-surface tabular-nums">{employees.length}</span>
            </div>
            <div className="p-3 rounded-lg glass-card-static border">
              <span className="text-[11px] text-on-surface-variant block">Demo Tasks</span>
              <span className="font-headline text-lg text-primary tabular-nums">{tasks.length}</span>
            </div>
            <div className="p-3 rounded-lg glass-card-static border">
              <span className="text-[11px] text-on-surface-variant block">Approvals</span>
              <span className="font-headline text-lg text-secondary tabular-nums">{approvals.length}</span>
            </div>
            <div className="p-3 rounded-lg glass-card-static border">
              <span className="text-[11px] text-on-surface-variant block">Budget Spend</span>
              <span className="font-headline text-lg text-success tabular-nums">₹0.00</span>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-2.5">
            {barData.map((row) => (
              <div
                key={row.label}
                className="p-2.5 rounded-lg glass-inset border flex flex-col gap-1.5"
              >
                <div className="flex justify-between gap-1 text-[11px]">
                  <span className="text-on-surface truncate">{row.label}</span>
                  <span className="font-mono text-on-surface-variant tabular-nums shrink-0">{row.val}</span>
                </div>
                <div className="w-full h-1.5 rounded-full glass-progress overflow-hidden">
                  <div
                    className="h-full bg-primary rounded-full"
                    style={{ width: `${Math.min(100, Math.round((row.val / row.max) * 100) * 3)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      );
    }

    case 'subagents':
      return <SubAgentControlContent />;

    case 'quick-actions':
      return (
        <div className={`${pad} flex flex-col gap-3`}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!quickTaskTitle.trim()) return;
              addTask({
                title: quickTaskTitle,
                description: 'Created from Dashboard Quick Actions (local demo).',
                assigneeCode: 'E01',
                priority: 'Medium',
                category: 'Coordination',
                dueDate: '2026-12-30',
              });
              setQuickTaskTitle('');
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={quickTaskTitle}
              onChange={(e) => setQuickTaskTitle(e.target.value)}
              placeholder="Quick demo task title..."
              className="flex-1 h-9 px-3 rounded border border-outline-variant bg-surface-container-low text-xs text-on-surface"
            />
            <button
              type="submit"
              className="h-9 px-3 rounded bg-primary text-on-primary text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" /> Add
            </button>
          </form>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            <button
              type="button"
              onClick={() => setActiveView('brain')}
              className="h-10 px-3 rounded-lg border glass-card text-xs text-on-surface inline-flex items-center gap-2 justify-center"
            >
              <Brain className="w-3.5 h-3.5 text-primary" /> Central Brain
            </button>
            <button
              type="button"
              onClick={() => setActiveView('employees')}
              className="h-10 px-3 rounded-lg border glass-card text-xs text-on-surface inline-flex items-center gap-2 justify-center"
            >
              <Users className="w-3.5 h-3.5 text-primary" /> Employees
            </button>
            <button
              type="button"
              onClick={() => setActiveView('approvals')}
              className="h-10 px-3 rounded-lg border glass-card text-xs text-on-surface inline-flex items-center gap-2 justify-center"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-secondary" /> Approvals
            </button>
            <button
              type="button"
              onClick={() => setActiveView('reports')}
              className="h-10 px-3 rounded-lg border glass-card text-xs text-on-surface inline-flex items-center gap-2 justify-center"
            >
              <FileBarChart2 className="w-3.5 h-3.5 text-primary" /> Reports
            </button>
            <button
              type="button"
              onClick={() => setManagePanelsOpen(true)}
              className="h-10 px-3 rounded-lg border glass-card text-xs text-on-surface inline-flex items-center gap-2 justify-center"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-on-surface-variant" /> Panels
            </button>
            <button
              type="button"
              onClick={toggleDemoPaused}
              className={`h-10 px-3 rounded-lg border text-xs inline-flex items-center gap-2 justify-center transition ${
                demoPaused
                  ? 'border-primary glass-btn-primary text-on-primary font-medium'
                  : 'glass-accent-rose text-on-surface hover:brightness-110'
              }`}
            >
              {demoPaused ? <PlayCircle className="w-3.5 h-3.5" /> : <PauseCircle className="w-3.5 h-3.5 text-secondary" />}
              {demoPaused ? 'Resume Demo' : 'Pause Demo'}
            </button>
          </div>
        </div>
      );

    case 'ai-tools':
      return (
        <div className={`${pad} flex flex-col gap-2 text-xs`}>
          {[
            { name: 'AI Model Providers', note: 'No API keys configured', status: 'Not connected' },
            { name: 'Employee Tool Access', note: 'Planned future mapping', status: 'Demo mode' },
            { name: 'Budget Protection Guard', note: 'Strict ₹0 prototype limit', status: 'Policy set' },
          ].map((item) => (
            <div
              key={item.name}
              className="p-2.5 rounded-lg glass-card-static border flex items-center justify-between gap-2"
            >
              <div>
                <p className="font-medium text-on-surface">{item.name}</p>
                <p className="text-[11px] text-on-surface-variant">{item.note}</p>
              </div>
              <span className="px-2 py-0.5 rounded-md border glass-inset text-[11px] text-on-surface-variant">
                {item.status}
              </span>
            </div>
          ))}
          <button
            type="button"
            onClick={() => setActiveView('tools')}
            className="self-start text-xs text-primary hover:underline font-medium mt-1"
          >
            Open AI &amp; Tools Manager
          </button>
        </div>
      );

    case 'training': {
      const modules = resourceService.getTraining();
      return (
        <div className={`${pad} flex flex-col gap-2.5 text-xs`}>
          {modules.map((m) => (
            <div key={m.id} className="p-2.5 rounded-lg glass-card-static border flex flex-col gap-1.5">
              <div className="flex justify-between gap-2">
                <span className="font-medium text-on-surface">{m.title}</span>
                <span className="font-mono tabular-nums text-on-surface-variant">{m.progress}%</span>
              </div>
              <div className="w-full h-1.5 rounded-full glass-progress overflow-hidden">
                <div className="h-full bg-primary rounded-full" style={{ width: `${m.progress}%` }} />
              </div>
            </div>
          ))}
        </div>
      );
    }

    case 'skills': {
      const skills = resourceService.getSkills();
      return (
        <div className={`${pad} grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs`}>
          {skills.slice(0, 6).map((s) => (
            <div key={s.id} className="p-2.5 rounded-lg glass-card border">
              <p className="font-medium text-on-surface">{s.name}</p>
              <p className="text-[11px] text-on-surface-variant">{s.category} · {s.assignedTo.join(', ')}</p>
            </div>
          ))}
        </div>
      );
    }

    case 'research': {
      const items = resourceService.getResearch();
      return (
        <div className={`${pad} flex flex-col gap-2.5 text-xs`}>
          {items.map((r) => (
            <div key={r.id} className="p-2.5 rounded-lg glass-card border">
              <p className="font-medium text-on-surface">{r.title}</p>
              <p className="text-[11px] text-on-surface-variant">{r.stage} · {r.ownerCode} · {r.updatedAt}</p>
            </div>
          ))}
        </div>
      );
    }

    case 'communication':
      return (
        <div className={`${pad} flex flex-col gap-2.5 text-xs`}>
          <div className="max-h-40 overflow-y-auto flex flex-col gap-1.5">
            {messages.slice(-3).map((m) => (
              <div key={m.id} className="p-2.5 rounded-lg glass-card-static border">
                <span className="font-medium text-on-surface mr-1.5">{m.sender}:</span>
                <span className="text-on-surface-variant">{m.text}</span>
              </div>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!quickMsg.trim()) return;
              sendMessage('brain', quickMsg);
              setQuickMsg('');
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={quickMsg}
              onChange={(e) => setQuickMsg(e.target.value)}
              placeholder="Ask SIKE to organize a task (demo)..."
              className="flex-1 h-9 px-3 rounded-lg border glass-inset text-xs text-on-surface focus:border-primary"
            />
            <button
              type="submit"
              className="h-9 px-3 rounded-lg glass-btn-primary text-on-primary text-xs font-medium inline-flex items-center gap-1 hover:brightness-110 transition"
            >
              <CheckCircle2 className="w-3.5 h-3.5" /> Send
            </button>
          </form>
        </div>
      );
  }
};
