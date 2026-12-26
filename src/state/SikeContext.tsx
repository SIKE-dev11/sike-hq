import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  DEFAULT_PANELS,
  INITIAL_COMPETITORS,
  MINIMAL_PANEL_IDS,
} from '../data/demoData';
import {
  activityService,
  approvalService,
  commandService,
  employeeService,
  officeStateService,
  resourceService,
  taskService,
} from '../services/sikeServices';
import {
  DashboardPanelId,
  DemoActivity,
  DemoApproval,
  DemoCompetitor,
  DemoMessage,
  DemoSubAgent,
  DemoTask,
  Employee,
  LayoutPreset,
  NavView,
  OfficeCameraState,
  PanelConfig,
  SocialServerStation,
} from '../types/sike';

const STORAGE_KEY = 'sike_frontend_prefs_v1';

interface SavedPrefs {
  panels?: PanelConfig[];
  preset?: LayoutPreset;
  reducedMotion?: boolean;
  sidebarCollapsed?: boolean;
  compactDensity?: boolean;
  demoPaused?: boolean;
}

function loadPrefs(): SavedPrefs {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as SavedPrefs;
  } catch {
    return {};
  }
}

interface SikeContextValue {
  // Navigation & UI
  activeView: NavView;
  setActiveView: (view: NavView) => void;
  sidebarCollapsed: boolean;
  setSidebarCollapsed: (v: boolean) => void;
  immersiveMode: boolean;
  toggleImmersiveMode: () => void;
  exitImmersiveMode: () => void;
  managePanelsOpen: boolean;
  setManagePanelsOpen: (open: boolean) => void;
  commandModalOpen: boolean;
  setCommandModalOpen: (open: boolean) => void;
  reducedMotion: boolean;
  setReducedMotion: (v: boolean) => void;
  compactDensity: boolean;
  setCompactDensity: (v: boolean) => void;
  globalSearch: string;
  setGlobalSearch: (s: string) => void;
  demoPaused: boolean;
  toggleDemoPaused: () => void;
  toastMessage: string | null;
  notify: (msg: string) => void;

  // Office camera & selections
  camera: OfficeCameraState;
  setCamera: React.Dispatch<React.SetStateAction<OfficeCameraState>>;
  resetCamera: () => void;
  selectedEmployeeCode: string | null;
  selectEmployee: (code: string | null) => void;
  workspaceEmployeeCode: string | null;
  openWorkspace: (code: string) => void;
  closeWorkspace: () => void;
  selectedServerId: string | null;
  setSelectedServerId: (id: string | null) => void;

  // Core data (20 employees, 5 social servers, local demo entities)
  employees: Employee[];
  socialServers: SocialServerStation[];
  tasks: DemoTask[];
  addTask: (
    task: Pick<DemoTask, 'title' | 'description' | 'assigneeCode' | 'priority' | 'category' | 'dueDate'> & {
      approvalRequired?: boolean;
    }
  ) => DemoTask;
  updateTaskStatus: (taskId: string, status: DemoTask['status']) => void;
  updateTask: (taskId: string, patch: Partial<DemoTask>) => void;
  activities: DemoActivity[];
  approvals: DemoApproval[];
  updateApprovalStatus: (approvalId: string, status: DemoApproval['status']) => void;
  subAgents: DemoSubAgent[];
  updateSubAgentStatus: (id: string, status: DemoSubAgent['status']) => void;
  removeSubAgent: (id: string) => void;
  competitors: DemoCompetitor[];
  updateCompetitorStatus: (id: string, status: DemoCompetitor['reviewStatus']) => void;
  messages: DemoMessage[];
  sendMessage: (threadId: string, text: string, createTaskIfSuggested?: boolean) => void;

  // Modular panel window manager
  panels: PanelConfig[];
  preset: LayoutPreset;
  previousPresetBeforeImmersive: LayoutPreset;
  applyPreset: (preset: LayoutPreset) => void;
  togglePanelVisibility: (id: DashboardPanelId) => void;
  togglePanelMinimized: (id: DashboardPanelId) => void;
  togglePanelWidth: (id: DashboardPanelId) => void;
  movePanel: (id: DashboardPanelId, direction: 'up' | 'down') => void;
  reorderPanels: (sourceId: DashboardPanelId, targetId: DashboardPanelId) => void;
  maximizedPanelId: DashboardPanelId | null;
  setMaximizedPanelId: (id: DashboardPanelId | null) => void;
  resetPanels: () => void;

  // Reset all demo data
  resetDemoState: () => void;
}

const SikeContext = createContext<SikeContextValue | null>(null);

export const SikeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const initialPrefs = useMemo(() => loadPrefs(), []);

  const [activeView, setActiveView] = useState<NavView>('dashboard');
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(
    initialPrefs.sidebarCollapsed ?? false
  );
  const [immersiveMode, setImmersiveMode] = useState(false);
  const [previousPresetBeforeImmersive, setPreviousPresetBeforeImmersive] = useState<LayoutPreset>(
    initialPrefs.preset && initialPrefs.preset !== 'immersive' ? initialPrefs.preset : 'full'
  );
  const [managePanelsOpen, setManagePanelsOpen] = useState(false);
  const [commandModalOpen, setCommandModalOpen] = useState(false);
  const [reducedMotion, setReducedMotion] = useState<boolean>(initialPrefs.reducedMotion ?? false);
  const [compactDensity, setCompactDensity] = useState<boolean>(
    initialPrefs.compactDensity ?? false
  );
  const [globalSearch, setGlobalSearch] = useState('');
  const [demoPaused, setDemoPaused] = useState<boolean>(initialPrefs.demoPaused ?? false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [camera, setCamera] = useState<OfficeCameraState>(() => officeStateService.defaultCamera());
  const [selectedEmployeeCode, setSelectedEmployeeCode] = useState<string | null>(null);
  const [workspaceEmployeeCode, setWorkspaceEmployeeCode] = useState<string | null>(null);
  const [selectedServerId, setSelectedServerId] = useState<string | null>(null);

  const employees = useMemo(() => employeeService.list(), []);
  const socialServers = useMemo(() => resourceService.getSocialServers(), []);

  const [tasks, setTasks] = useState<DemoTask[]>(() => taskService.listInitial());
  const [activities, setActivities] = useState<DemoActivity[]>(() => activityService.listInitial());
  const [approvals, setApprovals] = useState<DemoApproval[]>(() => approvalService.listInitial());
  const [subAgents, setSubAgents] = useState<DemoSubAgent[]>(() => resourceService.getSubAgents());
  const [competitors, setCompetitors] = useState<DemoCompetitor[]>(() => INITIAL_COMPETITORS);
  const [messages, setMessages] = useState<DemoMessage[]>(() => commandService.listInitialMessages());

  const [panels, setPanels] = useState<PanelConfig[]>(() => {
    if (Array.isArray(initialPrefs.panels) && initialPrefs.panels.length === DEFAULT_PANELS.length) {
      const hasReports = initialPrefs.panels.some((p) => p.id === 'reports');
      const hasSubAgents = initialPrefs.panels.some((p) => p.id === 'subagents');
      if (hasReports && hasSubAgents) {
        return initialPrefs.panels;
      }
    }
    return DEFAULT_PANELS;
  });
  const [preset, setPreset] = useState<LayoutPreset>(initialPrefs.preset ?? 'full');
  const [maximizedPanelId, setMaximizedPanelId] = useState<DashboardPanelId | null>(null);

  const notify = (msg: string) => {
    setToastMessage(msg);
  };

  useEffect(() => {
    if (!toastMessage) return;
    const t = window.setTimeout(() => setToastMessage(null), 2600);
    return () => window.clearTimeout(t);
  }, [toastMessage]);

  useEffect(() => {
    try {
      const payload: SavedPrefs = {
        panels,
        preset,
        reducedMotion,
        sidebarCollapsed,
        compactDensity,
        demoPaused,
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, [panels, preset, reducedMotion, sidebarCollapsed, compactDensity, demoPaused]);

  // Escape closes modals/drawers gracefully
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandModalOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        if (commandModalOpen) setCommandModalOpen(false);
        else if (managePanelsOpen) setManagePanelsOpen(false);
        else if (maximizedPanelId) setMaximizedPanelId(null);
        else if (selectedServerId) setSelectedServerId(null);
        else if (selectedEmployeeCode) setSelectedEmployeeCode(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [commandModalOpen, managePanelsOpen, maximizedPanelId, selectedServerId, selectedEmployeeCode]);

  const toggleDemoPaused = () => {
    setDemoPaused((prev) => {
      const next = !prev;
      setActivities((acts) => [
        activityService.createLocalEntry(
          'E01',
          next ? 'Owner paused demonstration mode' : 'Owner resumed demonstration mode',
          'Local frontend preview state updated. No backend jobs were affected.',
          'system'
        ),
        ...acts,
      ]);
      notify(next ? 'Demo activity paused (frontend only)' : 'Demo activity resumed');
      return next;
    });
  };

  const resetCamera = () => setCamera(officeStateService.defaultCamera());

  const selectEmployee = (code: string | null) => {
    setSelectedEmployeeCode(code);
    if (code) setSelectedServerId(null);
  };

  const openWorkspace = (code: string) => {
    setSelectedEmployeeCode(null);
    setSelectedServerId(null);
    setWorkspaceEmployeeCode(code);
  };

  const closeWorkspace = () => {
    setWorkspaceEmployeeCode(null);
  };

  const addTask: SikeContextValue['addTask'] = (partial) => {
    const created = taskService.createLocalTask(partial);
    setTasks((prev) => [created, ...prev]);
    setActivities((prev) => [
      activityService.createLocalEntry(
        created.assigneeCode,
        `Created demo task: ${created.title}`,
        `Assigned to ${created.assigneeCode} · Priority: ${created.priority} (local demo only).`,
        'task'
      ),
      ...prev,
    ]);
    notify(`Demo task ${created.id} created`);
    return created;
  };

  const updateTaskStatus = (taskId: string, status: DemoTask['status']) => {
    setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, status } : t)));
    notify(`Updated ${taskId} to ${status}`);
  };

  const updateTask = (taskId: string, patch: Partial<DemoTask>) => {
    setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, ...patch } : t)));
    notify(`Saved changes to ${taskId}`);
  };

  const updateApprovalStatus = (approvalId: string, status: DemoApproval['status']) => {
    setApprovals((prev) => prev.map((a) => (a.id === approvalId ? { ...a, status } : a)));
    const target = approvals.find((a) => a.id === approvalId);
    setActivities((prev) => [
      activityService.createLocalEntry(
        target?.requestingEmployeeCode ?? 'E01',
        `${approvalId} marked ${status}`,
        'Demonstration approval decision recorded locally. No external action executed.',
        'review'
      ),
      ...prev,
    ]);
    notify(`${approvalId} set to ${status}`);
  };

  const updateSubAgentStatus = (id: string, status: DemoSubAgent['status']) => {
    setSubAgents((prev) =>
      prev.map((s) => (s.id === id ? { ...s, status, progress: status === 'Working — demo' && s.progress === 0 ? 15 : s.progress } : s))
    );
    notify(`Sub-agent ${id} updated to ${status}`);
  };

  const removeSubAgent = (id: string) => {
    setSubAgents((prev) => prev.filter((s) => s.id !== id));
    notify(`Sub-agent ${id} removed from demo list`);
  };

  const updateCompetitorStatus = (id: string, reviewStatus: DemoCompetitor['reviewStatus']) => {
    setCompetitors((prev) => prev.map((c) => (c.id === id ? { ...c, reviewStatus } : c)));
    notify(`Competitor status updated to ${reviewStatus}`);
  };

  const sendMessage = (threadId: string, text: string, createTaskIfSuggested = false) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    const ts = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const ownerMsg: DemoMessage = {
      id: `msg-${Date.now()}-o`,
      threadId,
      sender: 'Owner',
      text: trimmed,
      timestamp: ts,
    };

    if (threadId === 'brain') {
      const sim = commandService.simulateCommand(trimmed);
      const replyMsg: DemoMessage = {
        id: `msg-${Date.now()}-s`,
        threadId,
        sender: 'System (Demo)',
        text: sim.reply,
        timestamp: ts,
      };
      setMessages((prev) => [...prev, ownerMsg, replyMsg]);
      setActivities((prev) => [
        activityService.createLocalEntry(
          'E18',
          'Simulated Central Brain command logged',
          `"${trimmed}" (frontend-only preview — no AI call executed).`,
          'coordination'
        ),
        ...prev,
      ]);
      if (createTaskIfSuggested && sim.suggestedTaskTitle) {
        addTask({
          title: sim.suggestedTaskTitle,
          description: 'Created from Central Brain simulated command.',
          assigneeCode: 'E01',
          priority: 'Medium',
          category: 'Coordination',
          dueDate: '2026-12-30',
        });
      }
    } else {
      const emp = employeeService.getByCode(threadId);
      const replyMsg: DemoMessage = {
        id: `msg-${Date.now()}-r`,
        threadId,
        sender: emp ? `${emp.employeeCode} ${emp.role}` : threadId,
        text: `Demo acknowledgement received: "${trimmed}". This conversation is simulated locally and does not trigger an AI model.`,
        timestamp: ts,
      };
      setMessages((prev) => [...prev, ownerMsg, replyMsg]);
      setActivities((prev) => [
        activityService.createLocalEntry(
          threadId,
          `Owner sent demo message to ${threadId}`,
          `"${trimmed}" (simulated locally).`,
          'communication'
        ),
        ...prev,
      ]);
    }
  };

  const applyPreset = (nextPreset: LayoutPreset) => {
    setPreset(nextPreset);
    setMaximizedPanelId(null);
    if (nextPreset === 'immersive') {
      setImmersiveMode(true);
      setActiveView('office');
      notify('Immersive Office enabled — panels hidden');
      return;
    }
    setImmersiveMode(false);
    if (nextPreset === 'full') {
      setPanels(DEFAULT_PANELS);
      notify('Applied Full Dashboard preset');
    } else if (nextPreset === 'minimal') {
      setPanels((prev) =>
        prev.map((p) => ({
          ...p,
          visible: MINIMAL_PANEL_IDS.includes(p.id),
          minimized: false,
        }))
      );
      notify('Applied Minimal Dashboard preset');
    }
  };

  const toggleImmersiveMode = () => {
    setImmersiveMode((prev) => {
      if (!prev) {
        setPreviousPresetBeforeImmersive(preset === 'immersive' ? 'full' : preset);
        setPreset('immersive');
        setActiveView('office');
        notify('Clean Office / Immersive Mode active');
        return true;
      } else {
        setPreset(previousPresetBeforeImmersive);
        notify('Standard layout restored');
        return false;
      }
    });
  };

  const exitImmersiveMode = () => {
    if (!immersiveMode) return;
    setImmersiveMode(false);
    setPreset(previousPresetBeforeImmersive);
    notify('Standard layout restored');
  };

  const togglePanelVisibility = (id: DashboardPanelId) => {
    setPreset('custom');
    setPanels((prev) => prev.map((p) => (p.id === id ? { ...p, visible: !p.visible } : p)));
    if (maximizedPanelId === id) setMaximizedPanelId(null);
  };

  const togglePanelMinimized = (id: DashboardPanelId) => {
    setPreset('custom');
    setPanels((prev) => prev.map((p) => (p.id === id ? { ...p, minimized: !p.minimized } : p)));
  };

  const togglePanelWidth = (id: DashboardPanelId) => {
    setPreset('custom');
    setPanels((prev) => prev.map((p) => (p.id === id ? { ...p, wide: !p.wide } : p)));
  };

  const movePanel = (id: DashboardPanelId, direction: 'up' | 'down') => {
    setPreset('custom');
    setPanels((prev) => {
      const sorted = [...prev].sort((a, b) => a.order - b.order);
      const idx = sorted.findIndex((p) => p.id === id);
      if (idx === -1) return prev;
      const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (targetIdx < 0 || targetIdx >= sorted.length) return prev;
      const temp = sorted[idx];
      sorted[idx] = sorted[targetIdx];
      sorted[targetIdx] = temp;
      return sorted.map((p, i) => ({ ...p, order: i }));
    });
  };

  const reorderPanels = (sourceId: DashboardPanelId, targetId: DashboardPanelId) => {
    if (sourceId === targetId) return;
    setPreset('custom');
    setPanels((prev) => {
      const sorted = [...prev].sort((a, b) => a.order - b.order);
      const fromIdx = sorted.findIndex((p) => p.id === sourceId);
      const toIdx = sorted.findIndex((p) => p.id === targetId);
      if (fromIdx === -1 || toIdx === -1) return prev;
      const [moved] = sorted.splice(fromIdx, 1);
      sorted.splice(toIdx, 0, moved);
      return sorted.map((p, i) => ({ ...p, order: i }));
    });
  };

  const resetPanels = () => {
    setPanels(DEFAULT_PANELS);
    setPreset('full');
    setMaximizedPanelId(null);
    setImmersiveMode(false);
    notify('Panel layout reset to default');
  };

  const resetDemoState = () => {
    setTasks(taskService.listInitial());
    setActivities(activityService.listInitial());
    setApprovals(approvalService.listInitial());
    setSubAgents(resourceService.getSubAgents());
    setCompetitors(INITIAL_COMPETITORS);
    setMessages(commandService.listInitialMessages());
    setPanels(DEFAULT_PANELS);
    setPreset('full');
    setCamera(officeStateService.defaultCamera());
    setDemoPaused(false);
    setImmersiveMode(false);
    setMaximizedPanelId(null);
    setSelectedEmployeeCode(null);
    setWorkspaceEmployeeCode(null);
    setSelectedServerId(null);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
    notify('All demonstration data and layout preferences reset');
  };

  const value: SikeContextValue = {
    activeView,
    setActiveView,
    sidebarCollapsed,
    setSidebarCollapsed,
    immersiveMode,
    toggleImmersiveMode,
    exitImmersiveMode,
    managePanelsOpen,
    setManagePanelsOpen,
    commandModalOpen,
    setCommandModalOpen,
    reducedMotion,
    setReducedMotion,
    compactDensity,
    setCompactDensity,
    globalSearch,
    setGlobalSearch,
    demoPaused,
    toggleDemoPaused,
    toastMessage,
    notify,
    camera,
    setCamera,
    resetCamera,
    selectedEmployeeCode,
    selectEmployee,
    workspaceEmployeeCode,
    openWorkspace,
    closeWorkspace,
    selectedServerId,
    setSelectedServerId,
    employees,
    socialServers,
    tasks,
    addTask,
    updateTaskStatus,
    updateTask,
    activities,
    approvals,
    updateApprovalStatus,
    subAgents,
    updateSubAgentStatus,
    removeSubAgent,
    competitors,
    updateCompetitorStatus,
    messages,
    sendMessage,
    panels,
    preset,
    previousPresetBeforeImmersive,
    applyPreset,
    togglePanelVisibility,
    togglePanelMinimized,
    togglePanelWidth,
    movePanel,
    reorderPanels,
    maximizedPanelId,
    setMaximizedPanelId,
    resetPanels,
    resetDemoState,
  };

  return <SikeContext.Provider value={value}>{children}</SikeContext.Provider>;
};

export function useSike() {
  const ctx = useContext(SikeContext);
  if (!ctx) throw new Error('useSike must be used inside SikeProvider');
  return ctx;
}
