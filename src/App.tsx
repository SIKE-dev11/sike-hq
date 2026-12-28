/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { lazy, Suspense, useEffect, useState } from 'react';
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
  Lock,
  LogOut,
  MailCheck,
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
import { AuthProvider, useAuth } from './state/AuthContext';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { SikeLogo } from './components/common/SikeLogo';
import { NavView } from './types/sike';
import { DashboardView } from './components/dashboard/DashboardView';
import { OfficeSceneSkeleton, ViewSkeleton } from './components/common/LazyPrimitives';
import {
  MobileHomeContent,
  MobileOfficeContent,
  MobileShell,
} from './components/mobile/MobileShell';

const AuthScreen = lazy(() =>
  import('./components/auth/AuthScreen').then((m) => ({ default: m.AuthScreen }))
);

// Code-split heavy 3D scene and secondary views so initial load stays fast
const SikeOffice = lazy(() =>
  import('./components/office/SikeOffice').then((m) => ({ default: m.SikeOffice }))
);
const EmployeeDirectory = lazy(() =>
  import('./components/employees/EmployeeDirectory').then((m) => ({ default: m.EmployeeDirectory }))
);
const EmployeeWorkspace = lazy(() =>
  import('./components/employees/EmployeeWorkspace').then((m) => ({ default: m.EmployeeWorkspace }))
);
const CentralBrainView = lazy(() =>
  import('./components/views/CentralBrainView').then((m) => ({ default: m.CentralBrainView }))
);
const TasksView = lazy(() =>
  import('./components/views/TasksView').then((m) => ({ default: m.TasksView }))
);
const ApprovalsView = lazy(() =>
  import('./components/views/ApprovalsView').then((m) => ({ default: m.ApprovalsView }))
);
const ActivityView = lazy(() =>
  import('./components/views/ActivityView').then((m) => ({ default: m.ActivityView }))
);
const ReportsView = lazy(() =>
  import('./components/views/ReportsView').then((m) => ({ default: m.ReportsView }))
);
const AnalyticsView = lazy(() =>
  import('./components/views/AnalyticsView').then((m) => ({ default: m.AnalyticsView }))
);
const CompetitorsView = lazy(() =>
  import('./components/views/SubViews').then((m) => ({ default: m.CompetitorsView }))
);
const TrainingView = lazy(() =>
  import('./components/views/SubViews').then((m) => ({ default: m.TrainingView }))
);
const SkillLibraryView = lazy(() =>
  import('./components/views/SubViews').then((m) => ({ default: m.SkillLibraryView }))
);
const ResearchHubView = lazy(() =>
  import('./components/views/SubViews').then((m) => ({ default: m.ResearchHubView }))
);
const CommunicationView = lazy(() =>
  import('./components/views/SubViews').then((m) => ({ default: m.CommunicationView }))
);
const AiToolsView = lazy(() =>
  import('./components/views/SubViews').then((m) => ({ default: m.AiToolsView }))
);
const SettingsView = lazy(() =>
  import('./components/views/SubViews').then((m) => ({ default: m.SettingsView }))
);

// On-demand modals & drawers — loaded and mounted only when opened
const EmployeeProfileDrawer = lazy(() =>
  import('./components/employees/EmployeeProfileDrawer').then((m) => ({
    default: m.EmployeeProfileDrawer,
  }))
);
const ServerInspectorModal = lazy(() =>
  import('./components/office/OfficeDetailsModal').then((m) => ({
    default: m.ServerInspectorModal,
  }))
);
const ManagePanelsModal = lazy(() =>
  import('./components/dashboard/ManagePanelsModal').then((m) => ({
    default: m.ManagePanelsModal,
  }))
);
const CommandBarModal = lazy(() =>
  import('./components/navigation/CommandBar').then((m) => ({
    default: m.CommandBarModal,
  }))
);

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
    managePanelsOpen,
    setCommandModalOpen,
    commandModalOpen,
    selectedEmployeeCode,
    selectedServerId,
    workspaceEmployeeCode,
    closeWorkspace,
    approvals,
    activities,
    employees,
    reducedMotion,
    toastMessage,
  } = useSike();

  const {
    user,
    postAuthTargetView,
    clearPostAuthTargetView,
    signOutUser,
    resendVerificationEmail,
    loadingAction,
  } = useAuth();
  const [notifOpen, setNotifOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);

  useEffect(() => {
    if (postAuthTargetView === 'dashboard') {
      setActiveView('dashboard');
      clearPostAuthTargetView();
    }
  }, [postAuthTargetView, setActiveView, clearPostAuthTargetView]);

  const pendingApprovals = approvals.filter((a) => a.status === 'Pending — demo').length;
  const userInitials = (user?.displayName || user?.email || 'OW')
    .split(/[\s@._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('') || 'OW';
  const providerLabel = user?.providerLabel || 'Account';
  const sessionExpiryTime = user?.sessionExpiresAt
    ? new Date(user.sessionExpiresAt).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      })
    : null;

  const renderDesktopView = () => {
    if (workspaceEmployeeCode) {
      return (
        <Suspense fallback={<ViewSkeleton label="Loading employee workspace…" />}>
          <EmployeeWorkspace />
        </Suspense>
      );
    }
    switch (activeView) {
      case 'dashboard':
        return <DashboardView />;
      case 'office':
        return (
          <Suspense
            fallback={<OfficeSceneSkeleton isFullScreenView immersiveMode={immersiveMode} />}
          >
            <SikeOffice isFullScreenView />
          </Suspense>
        );
      case 'brain':
        return (
          <Suspense fallback={<ViewSkeleton label="Loading Central Brain…" />}>
            <CentralBrainView />
          </Suspense>
        );
      case 'employees':
        return (
          <Suspense fallback={<ViewSkeleton label="Loading Employees…" />}>
            <EmployeeDirectory />
          </Suspense>
        );
      case 'tasks':
        return (
          <Suspense fallback={<ViewSkeleton label="Loading Tasks…" />}>
            <TasksView />
          </Suspense>
        );
      case 'approvals':
        return (
          <Suspense fallback={<ViewSkeleton label="Loading Approvals…" />}>
            <ApprovalsView />
          </Suspense>
        );
      case 'activity':
        return (
          <Suspense fallback={<ViewSkeleton label="Loading Activity…" />}>
            <ActivityView />
          </Suspense>
        );
      case 'reports':
        return (
          <Suspense fallback={<ViewSkeleton label="Loading Reports…" />}>
            <ReportsView />
          </Suspense>
        );
      case 'competitors':
        return (
          <Suspense fallback={<ViewSkeleton label="Loading Competitor Intel…" />}>
            <CompetitorsView />
          </Suspense>
        );
      case 'training':
        return (
          <Suspense fallback={<ViewSkeleton label="Loading Training Center…" />}>
            <TrainingView />
          </Suspense>
        );
      case 'skills':
        return (
          <Suspense fallback={<ViewSkeleton label="Loading Skill Library…" />}>
            <SkillLibraryView />
          </Suspense>
        );
      case 'research':
        return (
          <Suspense fallback={<ViewSkeleton label="Loading Research Hub…" />}>
            <ResearchHubView />
          </Suspense>
        );
      case 'communication':
        return (
          <Suspense fallback={<ViewSkeleton label="Loading Communication…" />}>
            <CommunicationView />
          </Suspense>
        );
      case 'tools':
        return (
          <Suspense fallback={<ViewSkeleton label="Loading AI & Tools…" />}>
            <AiToolsView />
          </Suspense>
        );
      case 'analytics':
        return (
          <Suspense fallback={<ViewSkeleton label="Loading Analytics…" />}>
            <AnalyticsView />
          </Suspense>
        );
      case 'settings':
        return (
          <Suspense fallback={<ViewSkeleton label="Loading Settings…" />}>
            <SettingsView />
          </Suspense>
        );
    }
  };

  const renderMobileView = () => {
    if (workspaceEmployeeCode) {
      return (
        <Suspense fallback={<ViewSkeleton label="Loading employee workspace…" />}>
          <EmployeeWorkspace />
        </Suspense>
      );
    }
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
    setAccountOpen(false);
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
                  <SikeLogo size={22} />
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

            {/* Honest ₹0 Prototype Policy Footer + Synced Active Session Badge */}
            {!sidebarCollapsed && (
              <div className="p-2.5 border-t border-white/[0.08] shrink-0">
                <div className="glass-card-static border rounded-lg px-2.5 py-2 flex flex-col gap-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-on-surface font-medium">Prototype Budget</span>
                    <span className="font-mono text-success tabular-nums">₹0.00</span>
                  </div>
                  <span className="text-[11px] text-on-surface-variant">
                    Frontend preview · No backend
                  </span>
                  {user && (
                    <div className="pt-1 mt-0.5 border-t border-white/[0.08] flex items-center justify-between gap-1.5 text-[10px]">
                      <span className="inline-flex items-center gap-1 text-emerald-300/90 font-medium truncate">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
                        Session active
                      </span>
                      <span className="font-mono text-on-surface-variant whitespace-nowrap tabular-nums">
                        {providerLabel}
                      </span>
                    </div>
                  )}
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
                  onClick={() => {
                    setNotifOpen((prev) => !prev);
                    setAccountOpen(false);
                  }}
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

              {/* Quick Sign Out / Lock Action */}
              <button
                type="button"
                disabled={loadingAction === 'signout'}
                onClick={() => void signOutUser()}
                title="Sign Out / Lock session"
                aria-label="Sign Out / Lock"
                className="h-8 px-2.5 rounded-lg border glass-card-static hover:border-error/45 hover:bg-error-container/35 text-xs text-on-surface-variant hover:text-on-error-container inline-flex items-center gap-1.5 whitespace-nowrap transition-colors disabled:opacity-60"
              >
                <Lock className="w-3.5 h-3.5" />
                <span className="hidden xl:inline">Lock</span>
              </button>

              {/* Authenticated Account Menu */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setAccountOpen((prev) => !prev);
                    setNotifOpen(false);
                  }}
                  aria-label="Account menu"
                  aria-expanded={accountOpen}
                  title={user?.displayName || user?.email || 'Account'}
                  className="w-8 h-8 rounded-lg border border-primary/40 bg-primary-container/80 text-on-primary-container flex items-center justify-center font-headline text-xs font-semibold shrink-0 shadow-sm hover:border-primary transition-colors overflow-hidden"
                >
                  {user?.photoURL ? (
                    <img
                      src={user.photoURL}
                      alt={user.displayName || 'Account avatar'}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    userInitials
                  )}
                </button>
                {accountOpen && (
                  <div
                    role="menu"
                    aria-label="Account menu"
                    className="absolute right-0 mt-2 w-64 rounded-xl border glass-popover p-3 z-40 flex flex-col gap-2.5"
                  >
                    <div className="pb-2 border-b border-white/[0.08] flex flex-col gap-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-on-surface truncate">
                          {user?.displayName || 'SIKE Member'}
                        </span>
                        <span className="px-1.5 py-0.5 rounded border glass-inset font-mono text-[10px] text-primary shrink-0">
                          {providerLabel}
                        </span>
                      </div>
                      <span className="text-[11px] text-on-surface-variant truncate">
                        {user?.email ||
                          (sessionExpiryTime
                            ? `Token active until ${sessionExpiryTime}`
                            : 'Signed in')}
                      </span>
                    </div>

                    {user &&
                      user.provider !== 'credentials' &&
                      user.provider !== 'build-config' &&
                      user.provider !== 'passcode' &&
                      !user.emailVerified && (
                      <button
                        type="button"
                        disabled={loadingAction === 'verify'}
                        onClick={() => void resendVerificationEmail()}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-secondary/40 bg-secondary-container/45 text-[11px] text-on-secondary-container inline-flex items-center gap-1.5 hover:bg-secondary-container/70 transition-colors disabled:opacity-60"
                      >
                        <MailCheck className="w-3.5 h-3.5 shrink-0" />
                        {loadingAction === 'verify' ? 'Sending email…' : 'Resend verification email'}
                      </button>
                    )}

                    <div className="flex flex-col gap-1">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => handleNavClick('settings')}
                        className="w-full px-2.5 py-1.5 rounded-lg text-xs text-on-surface hover:bg-white/[0.06] inline-flex items-center gap-2 text-left transition-colors"
                      >
                        <Settings className="w-3.5 h-3.5 text-on-surface-variant" />
                        Settings &amp; Session
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        disabled={loadingAction === 'signout'}
                        onClick={() => {
                          setAccountOpen(false);
                          void signOutUser();
                        }}
                        className="w-full px-2.5 py-1.5 rounded-lg text-xs text-on-error-container hover:bg-error-container/50 inline-flex items-center gap-2 text-left transition-colors disabled:opacity-60"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        {loadingAction === 'signout' ? 'Locking session…' : 'Sign Out / Lock'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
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

      {/* ====== GLOBAL OVERLAYS (lazy-loaded strictly on demand) ====== */}
      <Suspense fallback={null}>
        {selectedEmployeeCode && <EmployeeProfileDrawer />}
        {selectedServerId && <ServerInspectorModal />}
        {managePanelsOpen && <ManagePanelsModal />}
        {commandModalOpen && <CommandBarModal />}
      </Suspense>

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

const AuthLoadingFallback: React.FC = () => (
  <div
    className="min-h-screen w-full flex flex-col items-center justify-center gap-3"
    style={{ backgroundColor: '#0c120d' }}
  >
    <div className="w-9 h-9 rounded-full border-2 border-primary/25 border-t-primary animate-spin" />
    <span className="font-headline text-sm tracking-[0.22em] text-primary/90">SIKE</span>
  </div>
);

const AuthGate: React.FC = () => {
  const { user, authReady } = useAuth();

  if (!authReady) {
    return <AuthLoadingFallback />;
  }

  if (!user) {
    return (
      <Suspense fallback={<AuthLoadingFallback />}>
        <AuthScreen />
      </Suspense>
    );
  }

  return (
    <SikeProvider>
      <SikeAppShell />
    </SikeProvider>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <AuthGate />
      </AuthProvider>
    </ErrorBoundary>
  );
}
