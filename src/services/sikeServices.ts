import { INITIAL_EMPLOYEES } from '../data/employees';
import { SOCIAL_SERVER_STATIONS } from '../data/socialServers';
import {
  INITIAL_ACTIVITIES,
  INITIAL_APPROVALS,
  INITIAL_COMPETITORS,
  INITIAL_MESSAGES,
  INITIAL_RESEARCH_ITEMS,
  INITIAL_SKILLS,
  INITIAL_SUB_AGENTS,
  INITIAL_TASKS,
  INITIAL_TRAINING_MODULES,
} from '../data/demoData';
import {
  DemoActivity,
  DemoApproval,
  DemoMessage,
  DemoTask,
  Employee,
  OfficeCameraState,
  SocialServerStation,
} from '../types/sike';

/**
 * Integration-ready frontend service boundaries.
 * Currently backed strictly by in-memory / local demonstration data.
 * No external APIs, databases, Firebase, or AI providers are connected.
 */

export const employeeService = {
  list: (): Employee[] => INITIAL_EMPLOYEES,
  getByCode: (code: string): Employee | undefined =>
    INITIAL_EMPLOYEES.find((e) => e.employeeCode === code),
};

export const taskService = {
  listInitial: (): DemoTask[] => INITIAL_TASKS,
  createLocalTask: (
    partial: Pick<DemoTask, 'title' | 'description' | 'assigneeCode' | 'priority' | 'category' | 'dueDate'> & {
      approvalRequired?: boolean;
    }
  ): DemoTask => ({
    id: `TSK-${Math.floor(200 + Math.random() * 799)}`,
    title: partial.title.trim(),
    description: partial.description.trim() || 'Demonstration task created locally.',
    assigneeCode: partial.assigneeCode,
    priority: partial.priority,
    status: 'Pending',
    category: partial.category || 'Coordination',
    createdDate: new Date().toISOString().slice(0, 10),
    dueDate: partial.dueDate || '2026-12-31',
    dependencies: [],
    notes: 'Local frontend demonstration item only.',
    approvalRequired: Boolean(partial.approvalRequired),
  }),
};

export const activityService = {
  listInitial: (): DemoActivity[] => INITIAL_ACTIVITIES,
  createLocalEntry: (
    employeeCode: string,
    summary: string,
    detail: string,
    type: DemoActivity['type'] = 'coordination'
  ): DemoActivity => ({
    id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    employeeCode,
    summary,
    detail,
    timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    dateGroup: 'Today (Demo)',
    type,
    status: 'Demo',
  }),
};

export const approvalService = {
  listInitial: (): DemoApproval[] => INITIAL_APPROVALS,
};

export const commandService = {
  simulateCommand: (commandText: string): { reply: string; suggestedTaskTitle?: string } => {
    const trimmed = commandText.trim();
    const lower = trimmed.toLowerCase();
    if (lower.includes('blocked')) {
      return {
        reply:
          'Simulated summary: 1 task is currently marked Blocked — demo (TSK-111: Confirm destination readiness for staging, intentionally waiting because external publishing is disabled).',
      };
    }
    if (lower.includes('summarize') || lower.includes('activity') || lower.includes('status')) {
      return {
        reply:
          'Simulated summary: 20 roles active in the office map, 5 social server stations marked Not connected, and demonstration tasks are tracked locally. No external AI model or backend ran.',
      };
    }
    if (lower.includes('trend') || lower.includes('topic')) {
      return {
        reply:
          'Simulated acknowledgement: Logged a local demonstration note for E02 Trend Scout. No external search or AI execution was triggered.',
        suggestedTaskTitle: trimmed,
      };
    }
    if (lower.includes('weekly') || lower.includes('plan') || lower.includes('workflow') || lower.includes('video')) {
      return {
        reply:
          'Simulated acknowledgement: Prepared a local planning note only. You can add this as a demonstration task below — no real AI employee execution occurred.',
        suggestedTaskTitle: trimmed,
      };
    }
    return {
      reply: `Simulated acknowledgement for "${trimmed}". This command updated local demonstration state only and did not execute AI or external actions.`,
      suggestedTaskTitle: trimmed.length >= 6 ? trimmed : undefined,
    };
  },
  listInitialMessages: (): DemoMessage[] => INITIAL_MESSAGES,
};

export const resourceService = {
  getSocialServers: (): SocialServerStation[] => SOCIAL_SERVER_STATIONS,
  getDemoStorageMetrics: () => ({
    budgetTarget: '₹0.00',
    actualSpend: '₹0.00',
    externalStorageStatus: 'Not connected',
    sampleLocalQuotaLabel: 'Sample UI allocation only',
    sampleUsedPercent: 62,
    sampleTaskBufferPercent: 40,
    ramUsedGb: 3.2,
    ramTotalGb: 8,
    ramPercent: 40,
  }),
  getDemoTelemetry: () => ({
    cpuPercent: 42,
    ramUsedGb: 3.2,
    ramTotalGb: 8,
    ramPercent: 40,
    storagePercent: 62,
    statusLabel: 'Sample — demo',
  }),
  getCompetitors: () => INITIAL_COMPETITORS,
  getSkills: () => INITIAL_SKILLS,
  getTraining: () => INITIAL_TRAINING_MODULES,
  getResearch: () => INITIAL_RESEARCH_ITEMS,
  getSubAgents: () => INITIAL_SUB_AGENTS,
};

export const officeStateService = {
  defaultCamera: (): OfficeCameraState => ({ scale: 1, x: 0, y: 0 }),
};
