import React, { lazy, Suspense, useState } from 'react';
import {
  Building2,
  CheckSquare,
  Home,
  Menu,
  Send,
  Users,
  PauseCircle,
  PlayCircle,
  Bell,
} from 'lucide-react';
import { useSike } from '../../state/SikeContext';
import { NavView } from '../../types/sike';
import { OfficeSceneSkeleton } from '../common/LazyPrimitives';
import { EmployeeAvatar, StatusLabel } from '../common/UI';

const LazySikeOffice = lazy(() =>
  import('../office/SikeOffice').then((m) => ({ default: m.SikeOffice }))
);

interface MobileShellProps {
  renderView: () => React.ReactNode;
}

type MobileSectionTab = 'approvals' | 'employees' | 'subagents' | 'storage' | 'health';

export const MobileHomeContent: React.FC = () => {
  const {
    employees,
    tasks,
    approvals,
    updateApprovalStatus,
    activities,
    subAgents,
    updateSubAgentStatus,
    removeSubAgent,
    selectEmployee,
    setActiveView,
    sendMessage,
    demoPaused,
    toggleDemoPaused,
  } = useSike();

  const [sectionTab, setSectionTab] = useState<MobileSectionTab>('approvals');
  const [command, setCommand] = useState('');

  const pendingApprovals = approvals.filter((a) => a.status === 'Pending — demo');
  const pendingTasks = tasks.filter((t) => t.status === 'Pending' || t.status === 'In Progress — demo').length;
  const completedTasks = tasks.filter((t) => t.status === 'Completed — demo').length;

  const submitCmd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!command.trim()) return;
    sendMessage('brain', command);
    setCommand('');
    setActiveView('brain');
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Header row */}
      <div className="flex items-start justify-between gap-2">
        <div>
          <h1 className="font-headline text-[22px] font-semibold text-on-surface leading-tight">
            Owner Control
          </h1>
          <p className="text-xs text-on-surface-variant mt-0.5">
            Sample Data · ₹0 Prototype Budget
          </p>
        </div>
        <button
          type="button"
          onClick={toggleDemoPaused}
          className={`h-10 px-3 rounded-md text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap ${
            demoPaused
              ? 'bg-primary text-on-primary'
              : 'bg-secondary-container text-on-secondary-container border border-secondary/50'
          }`}
        >
          {demoPaused ? <PlayCircle className="w-4 h-4" /> : <PauseCircle className="w-4 h-4" />}
          {demoPaused ? 'Resume' : 'Pause Demo'}
        </button>
      </div>

      {/* 2x2 KPI Grid matching Mobile Reference */}
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => setActiveView('employees')}
          className="glass-panel glass-card border rounded-xl p-3.5 text-left flex flex-col justify-between gap-1 min-h-[72px]"
        >
          <span className="text-xs text-on-surface-variant">Employees</span>
          <div className="flex items-baseline justify-between">
            <span className="font-headline text-xl text-on-surface tabular-nums">{employees.length}</span>
            <span className="font-mono text-[11px] text-on-surface-variant">E01–E20</span>
          </div>
        </button>
        <button
          type="button"
          onClick={() => setActiveView('approvals')}
          className="glass-accent-rose glass-card border rounded-xl p-3.5 text-left flex flex-col justify-between gap-1 min-h-[72px]"
        >
          <span className="text-xs text-on-surface">Approvals</span>
          <div className="flex items-baseline justify-between">
            <span className="font-headline text-xl text-secondary tabular-nums">{pendingApprovals.length}</span>
            <span className="font-mono text-[11px] text-secondary">Demo req.</span>
          </div>
        </button>
        <button
          type="button"
          onClick={() => setActiveView('tasks')}
          className="glass-panel glass-card border rounded-xl p-3.5 text-left flex flex-col justify-between gap-1 min-h-[72px]"
        >
          <span className="text-xs text-on-surface-variant">Open Tasks</span>
          <div className="flex items-baseline justify-between">
            <span className="font-headline text-xl text-primary tabular-nums">{pendingTasks}</span>
            <span className="font-mono text-[11px] text-on-surface-variant">{completedTasks} done</span>
          </div>
        </button>
        <div className="glass-panel glass-card border rounded-xl p-3.5 flex flex-col justify-between gap-1 min-h-[72px]">
          <span className="text-xs text-on-surface-variant">Budget / Mode</span>
          <div className="flex items-baseline justify-between">
            <span className="font-headline text-xl text-success tabular-nums">₹0</span>
            <span className="font-mono text-[11px] text-on-surface-variant">Demo</span>
          </div>
        </div>
      </div>

      {/* Quick Command Composer */}
      <form
        onSubmit={submitCmd}
        className="glass-panel border rounded-xl p-3.5 flex flex-col gap-2"
      >
        <label htmlFor="mob-cmd" className="text-xs font-medium text-on-surface">
          Quick Command (Simulated)
        </label>
        <div className="flex gap-2">
          <input
            id="mob-cmd"
            type="text"
            value={command}
            onChange={(e) => setCommand(e.target.value)}
            placeholder="Ask SIKE to organize a task..."
            className="flex-1 h-11 px-3 rounded-lg border glass-inset text-sm text-on-surface placeholder-on-surface-variant"
          />
          <button
            type="submit"
            aria-label="Send simulated command"
            className="h-11 w-11 rounded-lg glass-btn-primary text-on-primary flex items-center justify-center shrink-0"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
        <p className="text-[11px] text-on-surface-variant">
          Simulated frontend preview only — no AI model or backend executes.
        </p>
      </form>

      {/* Compact Section Tabs matching Compact Mobile Reference */}
      <section className="glass-panel border rounded-xl overflow-hidden">
        <div
          role="tablist"
          aria-label="Mobile dashboard sections"
          className="flex items-center gap-1 overflow-x-auto border-b glass-header px-2"
        >
          {(
            [
              { id: 'approvals', label: `Approvals (${pendingApprovals.length})` },
              { id: 'employees', label: 'Employees (20)' },
              { id: 'subagents', label: 'Sub-Agents' },
              { id: 'storage', label: 'Storage' },
              { id: 'health', label: 'Health' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={sectionTab === t.id}
              onClick={() => setSectionTab(t.id)}
              className={`min-h-[44px] px-3 text-xs font-medium border-b-2 whitespace-nowrap ${
                sectionTab === t.id
                  ? 'border-primary text-on-surface'
                  : 'border-transparent text-on-surface-variant'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="p-3.5">
          {sectionTab === 'approvals' && (
            <div className="flex flex-col gap-3">
              {pendingApprovals.length === 0 ? (
                <p className="text-xs text-on-surface-variant py-4 text-center">
                  No pending demonstration approvals.
                </p>
              ) : (
                pendingApprovals.map((apr) => (
                  <div
                    key={apr.id}
                    className="p-3 rounded-md bg-surface-container-low border border-outline-variant flex flex-col gap-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-semibold text-on-surface">{apr.title}</span>
                      <span className="font-mono text-[11px] text-on-surface-variant shrink-0">
                        {apr.requestingEmployeeCode}
                      </span>
                    </div>
                    <p className="text-[11px] text-on-surface-variant">{apr.description}</p>
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => updateApprovalStatus(apr.id, 'Approved — demo')}
                        className="h-10 rounded bg-primary text-on-primary text-xs font-medium"
                      >
                        Approve demo
                      </button>
                      <button
                        type="button"
                        onClick={() => updateApprovalStatus(apr.id, 'Rejected — demo')}
                        className="h-10 rounded border border-outline-variant bg-surface-container-high text-on-surface text-xs"
                      >
                        Reject demo
                      </button>
                    </div>
                  </div>
                ))
              )}

              <div className="pt-2 border-t border-outline-variant flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-on-surface">Recent Activity (Demo)</span>
                  <button
                    type="button"
                    onClick={() => setActiveView('activity')}
                    className="text-primary font-medium"
                  >
                    View all
                  </button>
                </div>
                {activities.slice(0, 3).map((a) => (
                  <div key={a.id} className="flex items-start justify-between gap-2 text-xs py-1">
                    <span className="text-on-surface truncate">
                      <span className="font-mono text-primary mr-1">{a.employeeCode}</span>
                      {a.summary}
                    </span>
                    <span className="font-mono text-[11px] text-on-surface-variant shrink-0">
                      {a.timestamp}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {sectionTab === 'employees' && (
            <div className="flex flex-col gap-2 max-h-[380px] overflow-y-auto">
              {employees.map((e) => (
                <button
                  key={e.employeeCode}
                  type="button"
                  onClick={() => selectEmployee(e.employeeCode)}
                  className="w-full min-h-[48px] p-2.5 rounded-md bg-surface-container-low border border-outline-variant flex items-center justify-between gap-2 text-left"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <EmployeeAvatar avatar={e.avatar} size="sm" />
                    <div className="min-w-0">
                      <span className="text-xs font-medium text-on-surface block truncate">
                        {e.employeeCode} · {e.role}
                      </span>
                      <span className="text-[11px] text-on-surface-variant">{e.department}</span>
                    </div>
                  </div>
                  <StatusLabel status={e.status} />
                </button>
              ))}
            </div>
          )}

          {sectionTab === 'subagents' && (
            <div className="flex flex-col gap-2.5">
              <p className="text-[11px] text-on-surface-variant">
                Optional sub-agents (max 3 per employee). Demonstration only.
              </p>
              {subAgents.map((s) => (
                <div
                  key={s.id}
                  className="p-2.5 rounded-md bg-surface-container-low border border-outline-variant flex flex-col gap-1.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-on-surface">{s.name} ({s.parentCode})</span>
                    <StatusLabel status={s.status} />
                  </div>
                  <p className="text-[11px] text-on-surface-variant">{s.task} · {s.estimatedCost}</p>
                  <div className="flex gap-2 pt-1">
                    {s.status === 'Awaiting approval — demo' && (
                      <button
                        type="button"
                        onClick={() => updateSubAgentStatus(s.id, 'Working — demo')}
                        className="h-9 px-3 rounded bg-primary text-on-primary text-[11px] font-medium"
                      >
                        Approve demo
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => removeSubAgent(s.id)}
                      className="h-9 px-3 rounded border border-outline-variant text-[11px] text-error"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {sectionTab === 'storage' && (
            <div className="flex flex-col gap-2.5 text-xs">
              <div className="p-3 rounded bg-surface-container-low border border-outline-variant flex justify-between">
                <span className="text-on-surface-variant">External Storage</span>
                <span className="font-mono text-on-surface">Not connected</span>
              </div>
              <div className="p-3 rounded bg-surface-container-low border border-outline-variant flex justify-between">
                <span className="text-on-surface-variant">Budget Target</span>
                <span className="font-mono text-success">₹0.00</span>
              </div>
              <div className="p-3 rounded bg-surface-container-low border border-outline-variant">
                <div className="flex justify-between mb-1">
                  <span className="text-on-surface-variant">Sample local allocation</span>
                  <span className="font-mono tabular-nums">34% (demo)</span>
                </div>
                <div className="w-full h-2 rounded-full bg-surface-container-highest overflow-hidden">
                  <div className="h-full bg-primary" style={{ width: '34%' }} />
                </div>
              </div>
            </div>
          )}

          {sectionTab === 'health' && (
            <div className="flex flex-col gap-2 text-xs">
              {[
                { k: 'Preview Mode', v: 'Demo mode' },
                { k: 'Database', v: 'Not connected' },
                { k: 'Authentication', v: 'Not connected' },
                { k: 'AI Providers', v: 'Not connected' },
                { k: 'Social Platforms (5)', v: 'Not connected' },
              ].map((r) => (
                <div key={r.k} className="p-2.5 rounded bg-surface-container-low border border-outline-variant flex justify-between">
                  <span className="text-on-surface-variant">{r.k}</span>
                  <span className="font-mono text-on-surface">{r.v}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};

export const MobileOfficeContent: React.FC = () => {
  const { employees, selectEmployee } = useSike();
  return (
    <div className="flex flex-col gap-4">
      <Suspense fallback={<OfficeSceneSkeleton compact />}>
        <LazySikeOffice compact />
      </Suspense>
      <section className="bg-surface-container border border-outline-variant rounded-md p-3 flex flex-col gap-2.5">
        <div className="flex items-center justify-between">
          <h2 className="font-headline text-sm font-semibold text-on-surface">
            Tap Employee ({employees.length})
          </h2>
          <span className="text-[11px] text-on-surface-variant">Accessible list</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {employees.map((e) => (
            <button
              key={e.employeeCode}
              type="button"
              onClick={() => selectEmployee(e.employeeCode)}
              className="min-h-[44px] px-3 py-2 rounded bg-surface-container-low border border-outline-variant flex items-center justify-between gap-2 text-left text-xs"
            >
              <span className="truncate">
                <span className="font-mono text-primary mr-1.5">{e.employeeCode}</span>
                <span className="text-on-surface">{e.role}</span>
              </span>
              <span className="text-[11px] text-on-surface-variant shrink-0">Open</span>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
};

export const MobileShell: React.FC<MobileShellProps> = ({ renderView }) => {
  const { activeView, setActiveView, approvals, setManagePanelsOpen } = useSike();
  const [menuOpen, setMenuOpen] = useState(false);

  const pendingCount = approvals.filter((a) => a.status === 'Pending — demo').length;

  const menuLinks: { id: NavView; label: string }[] = [
    { id: 'brain', label: 'Central Brain' },
    { id: 'approvals', label: `Approvals (${pendingCount} pending)` },
    { id: 'activity', label: 'Activity Timeline' },
    { id: 'reports', label: 'Reports' },
    { id: 'competitors', label: 'Competitor Intel' },
    { id: 'training', label: 'Training Center' },
    { id: 'skills', label: 'Skill Library' },
    { id: 'research', label: 'Research Hub' },
    { id: 'communication', label: 'Communication' },
    { id: 'tools', label: 'AI & Tools Manager' },
    { id: 'analytics', label: 'Analytics' },
    { id: 'settings', label: 'Settings' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-transparent text-on-surface md:hidden">
      {/* Compact Sticky Mobile Top Bar (48px — stays well below 15% cap with bottom nav) */}
      <header className="h-12 sticky top-0 z-20 glass-shell border-b px-3.5 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setActiveView('dashboard')}
          className="flex items-center gap-2 whitespace-nowrap"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <rect x="2" y="2" width="20" height="20" rx="5" fill="#0c120d" stroke="#8ec499" strokeWidth="1.75" />
            <path d="M8 15.5L11.2 8.5L13.6 13L16 8.5" stroke="#edf3ee" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="16.5" cy="15.5" r="1.5" fill="#5e8b69" />
          </svg>
          <span className="font-headline text-sm font-semibold text-on-surface">SIKE</span>
          <span className="text-[11px] font-mono text-on-surface-variant">DEMO</span>
        </button>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setActiveView('approvals')}
            aria-label={`Approvals (${pendingCount} pending)`}
            className="relative w-10 h-10 rounded flex items-center justify-center text-on-surface-variant"
          >
            <Bell className="w-4 h-4" />
            {pendingCount > 0 && (
              <span className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-secondary text-on-secondary font-mono text-[10px] flex items-center justify-center tabular-nums">
                {pendingCount}
              </span>
            )}
          </button>
          <div className="w-8 h-8 rounded bg-primary-container text-on-primary-container flex items-center justify-center font-headline text-xs font-semibold">
            OW
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 p-3.5 pb-20 overflow-x-hidden">
        {renderView()}
      </main>

      {/* More Menu Drawer */}
      {menuOpen && (
        <div
          className="fixed inset-0 z-40 bg-jet-black/75 flex items-end"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile menu"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMenuOpen(false);
          }}
        >
          <div className="w-full max-h-[80vh] bg-surface-container border-t border-outline-variant rounded-t-xl p-4 flex flex-col gap-3 overflow-y-auto safe-pb">
            <div className="flex items-center justify-between pb-2 border-b border-outline-variant">
              <span className="font-headline text-sm font-semibold text-on-surface">More Views</span>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                className="px-3 py-1.5 rounded bg-surface-container-high text-xs text-on-surface"
              >
                Close
              </button>
            </div>
            <div className="grid grid-cols-1 gap-1.5">
              {menuLinks.map((lnk) => (
                <button
                  key={lnk.id}
                  type="button"
                  onClick={() => {
                    setActiveView(lnk.id);
                    setMenuOpen(false);
                  }}
                  className={`min-h-[44px] px-3.5 rounded-md text-left text-sm flex items-center justify-between ${
                    activeView === lnk.id
                      ? 'bg-surface-container-high text-on-surface border border-primary/50'
                      : 'bg-surface-container-low text-on-surface-variant'
                  }`}
                >
                  {lnk.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  setManagePanelsOpen(true);
                }}
                className="min-h-[44px] px-3.5 rounded-md text-left text-sm bg-surface-container-low text-primary font-medium"
              >
                Manage Dashboard Panels
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Fixed Bottom Navigation (Home, Office, Employees, Tasks, Menu — >=44px touch targets) */}
      <nav
        aria-label="Mobile primary navigation"
        className="fixed bottom-0 left-0 right-0 z-30 h-14 glass-shell border-t grid grid-cols-5 safe-pb"
      >
        {(
          [
            { id: 'dashboard', label: 'Home', icon: Home },
            { id: 'office', label: 'Office', icon: Building2 },
            { id: 'employees', label: 'Employees', icon: Users },
            { id: 'tasks', label: 'Tasks', icon: CheckSquare },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setMenuOpen(false);
                setActiveView(item.id);
              }}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
                isActive ? 'text-primary' : 'text-on-surface-variant'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setMenuOpen((prev) => !prev)}
          className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
            menuOpen ? 'text-primary' : 'text-on-surface-variant'
          }`}
        >
          <Menu className="w-4 h-4" />
          <span>Menu</span>
        </button>
      </nav>
    </div>
  );
};
