export type CanonicalTaskState = 'pending' | 'active' | 'blocked' | 'completed';

export type AvailabilityState =
  | 'available'
  | 'working'
  | 'reviewing'
  | 'waiting'
  | 'paused'
  | 'blocked'
  | 'offline';

export type BlockReasonCode =
  | 'MISSING_DEPENDENCY'
  | 'RBAC_DENIED'
  | 'ZERO_BUDGET_GATE'
  | 'MISSING_INTEGRATION'
  | 'OWNER_APPROVAL_REQUIRED'
  | 'ACCEPTANCE_CRITERIA_UNMET'
  | 'MISSING_DELIVERABLE';

export interface StructuredBlockReason {
  code: BlockReasonCode;
  message: string;
  technicalDetail?: string;
}

export interface TaskDeliverable {
  kind: 'file_path' | 'pr_url' | 'commit_url' | 'db_record_id' | 'artifact_ref';
  reference: string;
  summary?: string;
}

export interface AcceptanceCriterion {
  criterion: string;
  passed: boolean;
}

export interface EmployeeTaskCounts {
  total: number;
  pending: number;
  active: number;
  blocked: number;
  completed: number;
}

export interface OperationsEmployeeSummary {
  identity: {
    id: string;
    employeeCode: string;
    name: string;
    role: string;
    department: string;
    responsibilities: string[];
    skills: string[];
    contract: {
      executionMode: 'planning-only';
      canAcceptCategories: string[];
      requiresOwnerApprovalFor: string[];
      externalDependencies: string[];
      defaultMaxConcurrentTasks: number;
      canPublishDirectly: false;
      canMutateExternalSystems: false;
      canModifyCredentials: false;
    };
  };
  availability: AvailabilityState;
  statusNote: string;
  automationEnabled: boolean;
  maxConcurrentTasks: number;
  taskCounts: EmployeeTaskCounts;
  missingDependencies: { dependency: string; configured: boolean; reason: string }[];
  updatedAt: string | null;
}

export interface OperationsReport {
  generatedAt: string;
  budgetPolicy: string;
  lockedRoleCount: number;
  persistenceProvider: string;
  persistenceDurable: boolean;
  overallTasks: EmployeeTaskCounts;
  pendingApprovals: number;
  availabilityCounts: Record<AvailabilityState, number>;
  byDepartment: Record<string, { employees: number; tasks: EmployeeTaskCounts }>;
  employees: OperationsEmployeeSummary[];
}

export class OperationsApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'OperationsApiError';
    this.status = status;
    this.code = code;
  }
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    credentials: 'include',
    ...init,
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'sike-client',
      ...(init?.headers ?? {}),
    },
  });

  const payload = (await response.json().catch(() => null)) as
    | { error?: { code?: string; message?: string } }
    | null;

  if (!response.ok) {
    throw new OperationsApiError(
      response.status,
      payload?.error?.code || 'REQUEST_FAILED',
      payload?.error?.message || `Operations request failed (${response.status}).`
    );
  }

  return payload as T;
}

export const operationsClient = {
  getReport(): Promise<OperationsReport> {
    return requestJson<OperationsReport>('/api/operations', { method: 'GET' });
  },

  getEmployeeDetail(employeeCode: string, limit = 30) {
    return requestJson<{
      employee: OperationsEmployeeSummary & {
        tasks: Record<string, unknown>[];
        activityHistory: Record<string, unknown>[];
      };
    }>(`/api/operations?code=${encodeURIComponent(employeeCode)}&limit=${limit}`, {
      method: 'GET',
    });
  },

  setAvailability(employeeCode: string, availability: AvailabilityState, note?: string) {
    return requestJson<{ employee: OperationsEmployeeSummary }>('/api/operations', {
      method: 'POST',
      body: JSON.stringify({ action: 'set-state', employeeCode, availability, note }),
    });
  },

  intakeTask(input: {
    employeeCode: string;
    title: string;
    description?: string;
    priority?: 'Low' | 'Medium' | 'High' | 'Critical';
    category?: string;
    dueDate?: string;
    estimatedCost?: number;
    requiresPaidService?: boolean;
    approvalRequired?: boolean;
  }) {
    return requestJson<{
      task: Record<string, unknown>;
      approvalEnforced: boolean;
      approvalRecord: Record<string, unknown> | null;
      blockReason: StructuredBlockReason | null;
    }>('/api/operations', {
      method: 'POST',
      body: JSON.stringify({ action: 'intake-task', ...input }),
    });
  },

  executeTask(employeeCode: string, taskId: string) {
    return requestJson<{
      executed: false;
      outcome: string;
      taskId: string;
      employeeId: string;
      taskStatus: CanonicalTaskState;
      blockReason?: StructuredBlockReason;
      missingDependencies: string[];
      disclosure: string;
    }>('/api/operations', {
      method: 'POST',
      body: JSON.stringify({ action: 'execute-task', employeeCode, taskId }),
    });
  },

  transitionTaskStatus(input: {
    employeeCode: string;
    taskId: string;
    status: CanonicalTaskState;
    reason?: string;
    blockReason?: StructuredBlockReason;
    deliverable?: TaskDeliverable;
    acceptanceCriteria?: AcceptanceCriterion[];
  }) {
    return requestJson<{
      task: Record<string, unknown>;
      transition: Record<string, unknown>;
    }>('/api/operations', {
      method: 'POST',
      body: JSON.stringify({ action: 'update-task-status', ...input }),
    });
  },
};
