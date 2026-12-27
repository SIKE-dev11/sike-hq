/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  Activity,
  BarChart3,
  Bell,
  BookOpen,
  Brain,
  Building2,
  CheckSquare,
  FileBarChart2,
  FlaskConical,
  GraduationCap,
  LayoutDashboard,
  Maximize2,
  MessageSquare,
  Minimize2,
  PanelLeftClose,
  PanelLeftOpen,
  Radar,
  Search,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Users,
  Wrench,
} from 'lucide-react';
import { SikeProvider, useSike } from './state/SikeContext';
import { NavView } from './types/sike';
import { SikeOffice } from './components/office/SikeOffice';
import { ServerInspectorModal } from './components/office/OfficeDetailsModal';
import { DashboardView } from './components/dashboard/DashboardView';
import { ManagePanelsModal } from './components/dashboard/ManagePanelsModal';
import { EmployeeDirectory } from './components/employees/EmployeeDirectory';
import { EmployeeProfileDrawer } from './components/employees/EmployeeProfileDrawer';
import { EmployeeWorkspace } from './components/employees/EmployeeWorkspace';
import { CentralBrainView } from './components/views/CentralBrainView';
import { TasksView } from './components/views/TasksView';
import { ApprovalsView } from './components/views/ApprovalsView';
import { ActivityView } from './components/views/ActivityView';
import { ReportsView } from './components/views/ReportsView';
import { AnalyticsView } from './components/views/AnalyticsView';
import {
  AiToolsView,
  CommunicationView,
  CompetitorsView,
  ResearchHubView,
  SettingsView,
  SkillLibraryView,
  TrainingView,
} from './components/views/SubViews';
import { CommandBarModal } from './components/navigation/CommandBar';
import {
  MobileHomeContent,
  MobileOfficeContent,
  MobileShell,
} from './components/mobile/MobileShell';

const PRIMARY_NAV: { id: NavView; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'office', label: 'AI Office', icon: Building2 },
  { id: 'brain', label: 'Central Brain', icon: Brain },
  { id: 'employees', label: 'Employees', icon: Users },
  { id: 'tasks', label: 'Tasks', icon: CheckSquare },
  { id: 'approvals', label: 'Approvals', icon: ShieldCheck },
  { id: 'activity', label: 'Activity', icon: Activity },
  { id: 'reports', label: 'Reports', icon: FileBarChart2 },
];

const SECONDARY_NAV: { id: NavView; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'competitors', label: 'Competitor Intel', icon: Radar },
  { id: 'training', label: 'Training Center', icon: GraduationCap },
  { id: 'skills', label: 'Skill Library', icon: BookOpen },
  { id: 'research', label: 'Research Hub', icon: FlaskConical },
  { id: 'communication', label: 'Communication', icon: MessageSquare },
  { id: 'tools', label: 'AI & Tools', icon: Wrench },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'settings', label: 'Settings', icon: Settings },
];

const VIEW_TITLES: Record<NavView, string> = {
  dashboard: 'Dashboard',
  office: 'AI Office',
  brain: 'Central Brain',
  employees: 'Employees',
  tasks: 'Tasks',
  approvals: 'Approvals',
  activity: 'Activity',
  reports: 'Reports',
  competitors: 'Competitor Intel',
  training: 'Training Center',
  skills: 'Skill Library',
  research: 'Research Hub',
  communication: 'Communication',
  tools: 'AI & Tools Manager',
  analytics: 'Analytics',
  settings: 'Settings',
};

const SikeAppShell: React.FC = () => {
  const {
    activeView,
    setActiveView,
    sidebarCollapsed,
    setSidebarCollapsed,
    immersiveMode,
    toggleImmersiveMode,
    setManagePanelsOpen,
    setCommandModalOpen,
    workspaceEmployeeCode,
    closeWorkspace,
    approvals,
    activities,
    employees,
    reducedMotion,
    toastMessage,
  } = useSike();

  const [notifOpen, setNotifOpen] = useState(false);

  const pendingApprovals = approvals.filter((a) => a.status === 'Pending — demo').length;

  const renderDesktopView = () => {
    if (workspaceEmployeeCode) return <EmployeeWorkspace />;
    switch (activeView) {
      case 'dashboard':
        return <DashboardView />;
      case 'office':
        return <SikeOffice isFullScreenView />;
      case 'brain':
        return <CentralBrainView />;
      case 'employees':
        return <EmployeeDirectory />;
      case 'tasks':
        return <TasksView />;
      case 'approvals':
        return <ApprovalsView />;
      case 'activity':
        return <ActivityView />;
      case 'reports':
        return <ReportsView />;
      case 'competitors':
        return <CompetitorsView />;
      case 'training':
        return <TrainingView />;
      case 'skills':
        return <SkillLibraryView />;
      case 'research':
        return <ResearchHubView />;
      case 'communication':
        return <CommunicationView />;
      case 'tools':
        return <AiToolsView />;
      case 'analytics':
        return <AnalyticsView />;
      case 'settings':
        return <SettingsView />;
    }
  };

  const renderMobileView = () => {
    if (workspaceEmployeeCode) return <EmployeeWorkspace />;
    switch (activeView) {
      case 'dashboard':
        return <MobileHomeContent />;
      case 'office':
        return <MobileOfficeContent />;
      default:
        return renderDesktopView();
    }
  };

  const handleNavClick = (id: NavView) => {
    if (workspaceEmployeeCode) closeWorkspace();
    if (immersiveMode && id !== 'office') {
      toggleImmersiveMode();
    }
    setActiveView(id);
    setNotifOpen(false);
  };

  return (
    <div className={reducedMotion ? 'reduced-motion' : ''}>
      {/* ====== DESKTOP / TABLET APPLICATION SHELL (md+) ====== */}
      <div className="hidden md:flex min-h-screen bg-transparent text-on-surface">
        {/* Collapsible Left Sidebar (hidden in Immersive Mode) */}
        {!immersiveMode && (
          <aside
            className={`${
              sidebarCollapsed ? 'w-14' : 'w-56'
            } shrink-0 min-h-screen glass-shell border-r flex flex-col justify-between transition-all duration-150 sticky top-0 h-screen z-20`}
          >
            <div className="flex flex-col min-h-0 flex-1">
              {/* Brand Header */}
              <div className="h-12 px-3 border-b border-white/[0.08] glass-header flex items-center justify-between gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleNavClick('dashboard')}
                  className="flex items-center gap-2 min-w-0"
                  title="SIKE Dashboard"
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="shrink-0">
                    <rect x="2" y="2" width="20" height="20" rx="5" fill="#0c120d" stroke="#8ec499" strokeWidth="1.75" />
                    <path d="M8 15.5L11.2 8.5L13.6 13L16 8.5" stroke="#edf3ee" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
                    <circle cx="16.5" cy="15.5" r="1.5" fill="#5e8b69" />
                  </svg>
                  {!sidebarCollapsed && (
                    <span className="font-headline text-sm font-semibold text-on-surface tracking-tight whitespace-nowrap">
                      SIKE
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
                  aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                  className="w-7 h-7 rounded-md flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-white/[0.07] shrink-0 transition-colors"
                >
                  {sidebarCollapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
                </button>
              </div>

              {/* Navigation Links */}
              <nav aria-label="Primary navigation" className="flex-1 overflow-y-auto p-1.5 flex flex-col gap-0.5">
                {PRIMARY_NAV.map((item) => {
                  const Icon = item.icon;
                  const active = activeView === item.id && !workspaceEmployeeCode;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleNavClick(item.id)}
                      title={sidebarCollapsed ? item.label : undefined}
                      className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-left text-xs font-medium transition-all whitespace-nowrap border ${
                        active
                          ? 'glass-nav-active text-on-surface'
                          : 'text-on-surface-variant hover:text-on-surface hover:bg-white/[0.05] border-transparent'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-primary' : ''}`} />
                        {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                      </span>
                      {!sidebarCollapsed && item.id === 'employees' && (
                        <span className="font-mono text-[11px] text-on-surface-variant tabular-nums">
                          {employees.length}
                        </span>
                      )}
                      {!sidebarCollapsed && item.id === 'approvals' && pendingApprovals > 0 && (
                        <span className="px-1.5 py-0.5 rounded-md bg-secondary-container/90 border border-secondary/35 text-on-secondary-container font-mono text-[10px] tabular-nums">
                          {pendingApprovals}
                        </span>
                      )}
                    </button>
                  );
                })}

                <div className="my-1.5 border-t border-white/[0.08]" />

                {SECONDARY_NAV.map((item) => {
                  const Icon = item.icon;
                  const active = activeView === item.id && !workspaceEmployeeCode;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleNavClick(item.id)}
                      title={sidebarCollapsed ? item.label : undefined}
                      className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left text-xs font-medium transition-all whitespace-nowrap border ${
                        active
                          ? 'glass-nav-active text-on-surface'
                          : 'text-on-surface-variant hover:text-on-surface hover:bg-white/[0.05] border-transparent'
                      }`}
                    >
                      <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-primary' : ''}`} />
                      {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                    </button>
                  );
                })}
              </nav>
            </div>

            {/* Honest ₹0 Prototype Policy Footer */}
            {!sidebarCollapsed && (
              <div className="p-2.5 border-t border-white/[0.08] shrink-0">
                <div className="glass-card-static border rounded-lg px-2.5 py-2 flex flex-col gap-0.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-on-surface font-medium">Prototype Budget</span>
                    <span className="font-mono text-success tabular-nums">₹0.00</span>
                  </div>
                  <span className="text-[11px] text-on-surface-variant">
                    Frontend preview · No backend
                  </span>
                </div>
              </div>
            )}
          </aside>
        )}

        {/* Main Workspace Column */}
        <div className="flex-1 min-w-0 flex flex-col">
          {/* Compact Top Navigation Bar */}
          <header className="h-12 sticky top-0 z-20 glass-shell border-b px-4 flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              {immersiveMode && (
                <span className="font-headline text-sm font-semibold text-on-surface whitespace-nowrap">
                  SIKE
                </span>
              )}
              <span className="text-xs font-medium text-on-surface truncate">
                {workspaceEmployeeCode ? `Workspace · ${workspaceEmployeeCode}` : VIEW_TITLES[activeView]}
              </span>
              <span className="hidden lg:inline text-[11px] font-mono text-on-surface-variant border glass-inset px-2 py-0.5 rounded-md whitespace-nowrap">
                DEMO MODE — Frontend preview
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {/* Command / Search Trigger */}
              <button
                type="button"
                onClick={() => setCommandModalOpen(true)}
                className="h-8 px-2.5 rounded-lg border glass-card-static hover:border-primary/40 text-xs text-on-surface-variant hover:text-on-surface flex items-center gap-2 whitespace-nowrap transition-colors"
              >
                <Search className="w-3.5 h-3.5" />
                <span className="hidden lg:inline">Search or command...</span>
                <kbd className="font-mono text-[10px] glass-inset px-1 rounded border">
                  ⌘K
                </kbd>
              </button>

              <button
                type="button"
                onClick={() => setManagePanelsOpen(true)}
                className="h-8 px-2.5 rounded-lg border glass-card-static hover:border-primary/40 text-xs text-on-surface inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-primary" />
                <span className="hidden xl:inline">Manage Panels</span>
              </button>

              <button
                type="button"
                onClick={toggleImmersiveMode}
                className={`h-8 px-2.5 rounded-lg border text-xs inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                  immersiveMode
                    ? 'border-primary glass-btn-primary text-on-primary font-medium'
                    : 'glass-card-static text-on-surface hover:border-primary/40'
                }`}
              >
                {immersiveMode ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                <span className="hidden xl:inline">{immersiveMode ? 'Exit Immersive' : 'Clean Office'}</span>
              </button>

              {/* Notifications Popover */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setNotifOpen((prev) => !prev)}
                  aria-label="Demonstration notifications"
                  className="relative w-8 h-8 rounded-lg border glass-card-static hover:border-primary/40 flex items-center justify-center text-on-surface-variant hover:text-on-surface transition-colors"
                >
                  <Bell className="w-4 h-4" />
                  {pendingApprovals > 0 && (
                    <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-secondary text-on-secondary font-mono text-[10px] flex items-center justify-center tabular-nums shadow-sm">
                      {pendingApprovals}
                    </span>
                  )}
                </button>
                {notifOpen && (
                  <div
                    role="region"
                    aria-label="Demo notifications"
                    className="absolute right-0 mt-2 w-80 rounded-xl border glass-popover p-3 z-40 flex flex-col gap-2"
                  >
                    <div className="flex items-center justify-between pb-1.5 border-b border-white/[0.08]">
                      <span className="text-xs font-semibold text-on-surface">Demo Notifications</span>
                      <button
                        type="button"
                        onClick={() => setNotifOpen(false)}
                        className="text-[11px] text-primary hover:underline"
                      >
                        Close
                      </button>
                    </div>
                    {activities.slice(0, 4).map((a) => (
                      <div key={a.id} className="text-xs py-1 border-b border-white/[0.07] last:border-b-0">
                        <p className="text-on-surface font-medium">{a.summary}</p>
                        <p className="text-[11px] text-on-surface-variant font-mono">{a.employeeCode} · {a.timestamp}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Owner Menu Placeholder (no auth) */}
              <button
                type="button"
                onClick={() => handleNavClick('settings')}
                title="Preferences (no authentication connected)"
                className="w-8 h-8 rounded-lg border border-primary/40 bg-primary-container/80 text-on-primary-container flex items-center justify-center font-headline text-xs font-semibold shrink-0 shadow-sm hover:border-primary transition-colors"
              >
                OW
              </button>
            </div>
          </header>

          {/* Main Content Area */}
          <main className={`flex-1 min-w-0 ${immersiveMode ? 'p-2' : 'p-4 lg:p-6'} overflow-x-hidden`}>
            {renderDesktopView()}
          </main>
        </div>
      </div>

      {/* ====== MOBILE OWNER CONTROL CENTRE (<md) ====== */}
      <MobileShell renderView={renderMobileView} />

      {/* ====== GLOBAL OVERLAYS ====== */}
      <EmployeeProfileDrawer />
      <ServerInspectorModal />
      <ManagePanelsModal />
      <CommandBarModal />

      {/* Subtle inline feedback toast (never alert()) */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-16 md:bottom-5 right-4 z-50 px-3.5 py-2 rounded-lg border border-primary/50 glass-popover text-xs text-on-surface"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
};

export default function App() {
  return (
    <SikeProvider>
      <SikeAppShell />
    </SikeProvider>
  );
}
