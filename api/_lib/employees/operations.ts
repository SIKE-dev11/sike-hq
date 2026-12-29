import crypto from 'crypto';
import { getDatabaseAdapter, type DbRecord } from '../db/index.ts';
import { ApiError } from '../errors.ts';
import { recordActivity } from '../logger.ts';
import {
  assertLockedEmployee,
  checkDependencyStatus,
  listLockedEmployees,
  type EmployeeDepartment,
  type ExternalDependencyId,
  type LockedEmployeeDefinition,
} from './registry.ts';
import {
  assertValidTaskTransition,
  CANONICAL_TASK_STATES,
  evaluateZeroBudgetGate,
  normalizeCanonicalState,
  validateAcceptanceCriteria,
  validateDeliverable,
  type AcceptanceCriterion,
  type CanonicalTaskState,
  type StructuredBlockReason,
  type TaskDeliverable,
  type TaskTransitionLog,
} from './stateMachine.ts';

export const AVAILABILITY_STATES = [
  'available',
  'working',
  'reviewing',
  'waiting',
  'paused',
  'blocked',
  'offline',
] as const;

export type AvailabilityState = (typeof AVAILABILITY_STATES)[number];

export const OPERATION_TASK_STATUSES = CANONICAL_TASK_STATES;
export type OperationTaskStatus = CanonicalTaskState;

const SENSITIVE_TASK_KEYWORDS =
  /\b(publish|post live|upload live|delete|drop|merge|deploy|rotate|credential|secret|token|billing|paid|public reply|external api|oauth)\b/i;

export interface EmployeeTaskCounts {
  total: number;
  pending: number;
  active: number;
  blocked: number;
  completed: number;
}

export interface EmployeeOperationalSnapshot {
  identity: LockedEmployeeDefinition;
  availability: AvailabilityState;
  statusNote: string;
  automationEnabled: boolean;
  maxConcurrentTasks: number;
  taskCounts: EmployeeTaskCounts;
  missingDependencies: {
    dependency: ExternalDependencyId;
    configured: boolean;
    reason: string;
  }[];
  updatedAt: string | null;
}

export interface ExecutionHookResult {
  executed: false;
  outcome:
    | 'blocked_zero_budget_gate'
    | 'blocked_rbac_denied'
    | 'blocked_owner_approval_required'
    | 'blocked_employee_paused_or_offline'
    | 'blocked_missing_dependencies'
    | 'ready_for_phase2_runner';
  taskId: string;
  employeeId: string;
  taskStatus: CanonicalTaskState;
  blockReason?: StructuredBlockReason;
  missingDependencies: ExternalDependencyId[];
  disclosure: string;
}

function emptyCounts(): EmployeeTaskCounts {
  return { total: 0, pending: 0, active: 0, blocked: 0, completed: 0 };
}

function tallyTasks(tasks: DbRecord[]): EmployeeTaskCounts {
  const counts = emptyCounts();
  for (const task of tasks) {
    counts.total += 1;
    const state = normalizeCanonicalState(task.status);
    counts[state] += 1;
  }
  return counts;
}

function mapStoredAvailability(record: DbRecord | null): AvailabilityState {
  const raw = record?.availability;
  if (typeof raw === 'string' && (AVAILABILITY_STATES as readonly string[]).includes(raw)) {
    return raw as AvailabilityState;
  }
  const label = typeof record?.statusLabel === 'string' ? record.statusLabel.toLowerCase() : '';
  if (label === 'active') return 'working';
  if (label === 'paused') return 'paused';
  if (label === 'awaiting review') return 'waiting';
  if (label === 'offline') return 'offline';
  return 'available';
}

function buildSnapshot(
  identity: LockedEmployeeDefinition,
  config: DbRecord | null,
  employeeTasks: DbRecord[]
): EmployeeOperationalSnapshot {
  const maxConcurrentTasks =
    typeof config?.maxConcurrentTasks === 'number' && Number.isInteger(config.maxConcurrentTasks)
      ? config.maxConcurrentTasks
      : identity.contract.defaultMaxConcurrentTasks;

  const missingDependencies = identity.contract.externalDependencies
    .map((dep) => checkDependencyStatus(dep))
    .filter((item) => !item.configured);

  return {
    identity,
    availability: mapStoredAvailability(config),
    statusNote: typeof config?.statusNote === 'string' ? config.statusNote : '',
    automationEnabled: config?.automationEnabled === true,
    maxConcurrentTasks,
    taskCounts: tallyTasks(employeeTasks),
    missingDependencies,
    updatedAt: config?.updatedAt ?? null,
  };
}

function isCategoryAllowedByBlueprint(identity: LockedEmployeeDefinition, category: string): boolean {
  const normalized = category.trim().toLowerCase();
  if (!normalized) return true;
  return identity.contract.canAcceptCategories.some((c) => c.toLowerCase() === normalized);
}

async function logTransition(entry: TaskTransitionLog): Promise<void> {
  const db = getDatabaseAdapter();
  const id = `act_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
  await db.put('activities', id, {
    taskId: entry.taskId,
    employeeCode: entry.employeeId,
    employeeId: entry.employeeId,
    fromState: entry.fromState,
    toState: entry.toState,
    action: `${entry.taskId}: ${entry.fromState} -> ${entry.toState}`,
    detail: entry.reason,
    reason: entry.reason,
    ...(entry.blockReason ? { blockReason: entry.blockReason } : {}),
    ...(entry.deliverable ? { deliverable: entry.deliverable } : {}),
    type: entry.toState === 'blocked' ? 'security' : 'task',
    actor: entry.actor,
    timestamp: entry.timestamp,
  });
}

export async function getEmployeeOperationalSnapshot(
  code: string
): Promise<EmployeeOperationalSnapshot> {
  const identity = assertLockedEmployee(code);
  const db = getDatabaseAdapter();
  const [config, tasks] = await Promise.all([
    db.get('employees', identity.employeeCode),
    db.list('tasks', { where: { assigneeCode: identity.employeeCode }, limit: 500 }),
  ]);
  return buildSnapshot(identity, config, tasks);
}

export async function setEmployeeAvailability(input: {
  employeeCode: string;
  availability: AvailabilityState;
  note?: string;
  actor: string;
}): Promise<EmployeeOperationalSnapshot> {
  const identity = assertLockedEmployee(input.employeeCode);
  const db = getDatabaseAdapter();
  const patch: Record<string, unknown> = {
    employeeCode: identity.employeeCode,
    availability: input.availability,
    statusNote: input.note ?? '',
  };

  const existing = await db.get('employees', identity.employeeCode);
  if (existing) {
    await db.patch('employees', identity.employeeCode, patch);
  } else {
    await db.put('employees', identity.employeeCode, {
      ...patch,
      automationEnabled: false,
      maxConcurrentTasks: identity.contract.defaultMaxConcurrentTasks,
    });
  }

  await recordActivity({
    employeeCode: identity.employeeCode,
    action: `${identity.employeeCode} state changed to ${input.availability}`,
    detail: input.note || `Updated by ${input.actor}.`,
    type: 'coordination',
    actor: input.actor,
  });

  return getEmployeeOperationalSnapshot(identity.employeeCode);
}

export async function intakeEmployeeTask(input: {
  employeeCode: string;
  title: string;
  description?: string;
  priority?: 'Low' | 'Medium' | 'High' | 'Critical';
  category?: string;
  dueDate?: string;
  estimatedCost?: unknown;
  requiresPaidService?: unknown;
  approvalRequired?: boolean;
  actor: string;
}): Promise<{
  task: DbRecord;
  approvalEnforced: boolean;
  approvalRecord: DbRecord | null;
  blockReason: StructuredBlockReason | null;
}> {
  const identity = assertLockedEmployee(input.employeeCode);
  const db = getDatabaseAdapter();
  const snapshot = await getEmployeeOperationalSnapshot(identity.employeeCode);

  if (snapshot.availability === 'offline') {
    throw new ApiError(
      409,
      'CONFLICT',
      `${identity.employeeCode} is currently offline and cannot accept new tasks.`
    );
  }

  const activeOrPending = snapshot.taskCounts.active + snapshot.taskCounts.pending;
  if (activeOrPending >= snapshot.maxConcurrentTasks) {
    throw new ApiError(
      409,
      'CONFLICT',
      `${identity.employeeCode} is at max concurrent task capacity (${snapshot.maxConcurrentTasks}).`
    );
  }

  const category = input.category?.trim() || 'General';
  const combinedText = `${input.title} ${input.description ?? ''} ${category}`;

  // 1. Strict ₹0 budget hard cap check
  const budgetBlock = evaluateZeroBudgetGate({
    estimatedCost: input.estimatedCost,
    requiresPaidService: input.requiresPaidService,
    text: combinedText,
  });

  // 2. Strict RBAC check against locked employee blueprint
  const rbacBlock: StructuredBlockReason | null = !isCategoryAllowedByBlueprint(identity, category)
    ? {
        code: 'RBAC_DENIED',
        message: `${identity.employeeCode} (${identity.role}) is not permitted to handle category "${category}".`,
        technicalDetail: `Allowed categories: ${identity.contract.canAcceptCategories.join(', ')}.`,
      }
    : null;

  // 3. Owner approval enforcement for sensitive operations
  const isSensitive = SENSITIVE_TASK_KEYWORDS.test(combinedText);
  const approvalEnforced = Boolean(input.approvalRequired || isSensitive);

  const initialBlock: StructuredBlockReason | null =
    budgetBlock ??
    rbacBlock ??
    (approvalEnforced
      ? {
          code: 'OWNER_APPROVAL_REQUIRED',
          message: 'Task requires explicit owner approval before transitioning to active execution.',
          technicalDetail: `Triggered for ${identity.employeeCode} (${identity.role}).`,
        }
      : null);

  const initialState: CanonicalTaskState = initialBlock ? 'blocked' : 'pending';
  const taskId = `task_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
  let approvalRecord: DbRecord | null = null;

  if (approvalEnforced) {
    const approvalId = `apr_${taskId}`;
    approvalRecord = await db.put('approvals', approvalId, {
      title: `Approval required: ${input.title.slice(0, 120)}`,
      summary: `Mandatory owner approval gate for ${identity.employeeCode} (${identity.role}).`,
      requestingEmployeeCode: identity.employeeCode,
      taskId,
      status: 'Pending',
      createdBy: input.actor,
    });
  }

  const task = await db.put('tasks', taskId, {
    title: input.title,
    description: input.description ?? '',
    assigneeCode: identity.employeeCode,
    priority: input.priority ?? 'Medium',
    status: initialState,
    category,
    dueDate: input.dueDate ?? '',
    estimatedCost: typeof input.estimatedCost === 'number' ? input.estimatedCost : 0,
    requiresPaidService: input.requiresPaidService === true,
    approvalRequired: approvalEnforced,
    approvalId: approvalRecord?.id ?? null,
    blockReason: initialBlock,
    executionMode: 'planning-only',
    createdBy: input.actor,
  });

  await logTransition({
    taskId,
    employeeId: identity.employeeCode,
    fromState: 'pending',
    toState: initialState,
    actor: input.actor,
    timestamp: new Date().toISOString(),
    reason: initialBlock ? initialBlock.message : `Task queued for ${identity.employeeCode} (${category}).`,
    ...(initialBlock ? { blockReason: initialBlock } : {}),
  });

  return {
    task,
    approvalEnforced,
    approvalRecord,
    blockReason: initialBlock,
  };
}

/**
 * Honest execution hook: enforces ₹0 budget cap, RBAC blueprint permissions,
 * owner approval gate, and reports real missing API/model dependencies without faking outputs.
 */
export async function executeEmployeeTaskHook(input: {
  employeeCode: string;
  taskId: string;
  actor: string;
}): Promise<ExecutionHookResult> {
  const identity = assertLockedEmployee(input.employeeCode);
  const db = getDatabaseAdapter();
  const task = await db.get('tasks', input.taskId);
  if (!task) throw new ApiError(404, 'NOT_FOUND', 'Task not found.');
  if (task.assigneeCode !== identity.employeeCode) {
    throw new ApiError(
      403,
      'FORBIDDEN',
      `Task ${input.taskId} is assigned to ${String(task.assigneeCode)}, not ${identity.employeeCode}.`
    );
  }

  const fromState = normalizeCanonicalState(task.status);
  const snapshot = await getEmployeeOperationalSnapshot(identity.employeeCode);

  if (snapshot.availability === 'paused' || snapshot.availability === 'offline') {
    const blockReason: StructuredBlockReason = {
      code: 'MISSING_INTEGRATION',
      message: `Execution refused because ${identity.employeeCode} is currently ${snapshot.availability}.`,
    };
    await logTransition({
      taskId: input.taskId,
      employeeId: identity.employeeCode,
      fromState,
      toState: 'blocked',
      actor: input.actor,
      timestamp: new Date().toISOString(),
      reason: blockReason.message,
      blockReason,
    });
    return {
      executed: false,
      outcome: 'blocked_employee_paused_or_offline',
      taskId: input.taskId,
      employeeId: identity.employeeCode,
      taskStatus: 'blocked',
      blockReason,
      missingDependencies: [],
      disclosure: blockReason.message,
    };
  }

  // 1. ₹0 budget hard cap
  const budgetBlock = evaluateZeroBudgetGate({
    estimatedCost: task.estimatedCost,
    requiresPaidService: task.requiresPaidService,
    text: `${String(task.title ?? '')} ${String(task.description ?? '')} ${String(task.category ?? '')}`,
  });
  if (budgetBlock) {
    await db.patch('tasks', input.taskId, { status: 'blocked', blockReason: budgetBlock });
    await logTransition({
      taskId: input.taskId,
      employeeId: identity.employeeCode,
      fromState,
      toState: 'blocked',
      actor: input.actor,
      timestamp: new Date().toISOString(),
      reason: budgetBlock.message,
      blockReason: budgetBlock,
    });
    return {
      executed: false,
      outcome: 'blocked_zero_budget_gate',
      taskId: input.taskId,
      employeeId: identity.employeeCode,
      taskStatus: 'blocked',
      blockReason: budgetBlock,
      missingDependencies: [],
      disclosure: budgetBlock.message,
    };
  }

  // 2. RBAC blueprint enforcement
  const category = typeof task.category === 'string' ? task.category : 'General';
  if (!isCategoryAllowedByBlueprint(identity, category)) {
    const rbacBlock: StructuredBlockReason = {
      code: 'RBAC_DENIED',
      message: `${identity.employeeCode} (${identity.role}) is denied execution for category "${category}".`,
      technicalDetail: `Allowed categories: ${identity.contract.canAcceptCategories.join(', ')}.`,
    };
    await db.patch('tasks', input.taskId, { status: 'blocked', blockReason: rbacBlock });
    await logTransition({
      taskId: input.taskId,
      employeeId: identity.employeeCode,
      fromState,
      toState: 'blocked',
      actor: input.actor,
      timestamp: new Date().toISOString(),
      reason: rbacBlock.message,
      blockReason: rbacBlock,
    });
    return {
      executed: false,
      outcome: 'blocked_rbac_denied',
      taskId: input.taskId,
      employeeId: identity.employeeCode,
      taskStatus: 'blocked',
      blockReason: rbacBlock,
      missingDependencies: [],
      disclosure: rbacBlock.message,
    };
  }

  // 3. Mandatory owner approval gate
  if (task.approvalRequired === true) {
    const approvalId = typeof task.approvalId === 'string' ? task.approvalId : `apr_${input.taskId}`;
    const approval = await db.get('approvals', approvalId);
    if (!approval || approval.status !== 'Approved') {
      const approvalBlock: StructuredBlockReason = {
        code: 'OWNER_APPROVAL_REQUIRED',
        message: 'Mandatory owner approval is required before executing this task.',
        technicalDetail: `Approval record "${approvalId}" is not Approved.`,
      };
      await db.patch('tasks', input.taskId, { status: 'blocked', blockReason: approvalBlock });
      await logTransition({
        taskId: input.taskId,
        employeeId: identity.employeeCode,
        fromState,
        toState: 'blocked',
        actor: input.actor,
        timestamp: new Date().toISOString(),
        reason: approvalBlock.message,
        blockReason: approvalBlock,
      });
      return {
        executed: false,
        outcome: 'blocked_owner_approval_required',
        taskId: input.taskId,
        employeeId: identity.employeeCode,
        taskStatus: 'blocked',
        blockReason: approvalBlock,
        missingDependencies: [],
        disclosure: approvalBlock.message,
      };
    }
  }

  // 4. Honest missing external dependency check
  const missingDeps = snapshot.missingDependencies.map((d) => d.dependency);
  if (missingDeps.length > 0) {
    const depBlock: StructuredBlockReason = {
      code: 'MISSING_DEPENDENCY',
      message: 'No AI model or external API execution occurred. Required dependencies are unavailable.',
      technicalDetail: `Missing: ${missingDeps.join(', ')}.`,
    };
    await db.patch('tasks', input.taskId, { status: 'blocked', blockReason: depBlock });
    await logTransition({
      taskId: input.taskId,
      employeeId: identity.employeeCode,
      fromState,
      toState: 'blocked',
      actor: input.actor,
      timestamp: new Date().toISOString(),
      reason: `${depBlock.message} (${missingDeps.join(', ')})`,
      blockReason: depBlock,
    });
    return {
      executed: false,
      outcome: 'blocked_missing_dependencies',
      taskId: input.taskId,
      employeeId: identity.employeeCode,
      taskStatus: 'blocked',
      blockReason: depBlock,
      missingDependencies: missingDeps,
      disclosure: depBlock.message,
    };
  }

  await logTransition({
    taskId: input.taskId,
    employeeId: identity.employeeCode,
    fromState,
    toState: fromState,
    actor: input.actor,
    timestamp: new Date().toISOString(),
    reason: 'Approval, RBAC, ₹0 budget, and dependency checks passed; Phase 2 runner not yet attached.',
  });

  return {
    executed: false,
    outcome: 'ready_for_phase2_runner',
    taskId: input.taskId,
    employeeId: identity.employeeCode,
    taskStatus: fromState,
    missingDependencies: [],
    disclosure:
      'All checks passed. Live autonomous AI execution is intentionally deferred until Phase 2 runner.',
  };
}

export async function transitionEmployeeTaskStatus(input: {
  employeeCode: string;
  taskId: string;
  toState: CanonicalTaskState;
  reason?: string;
  blockReason?: StructuredBlockReason;
  deliverable?: unknown;
  acceptanceCriteria?: unknown;
  actor: string;
}): Promise<{ task: DbRecord; transition: TaskTransitionLog }> {
  const identity = assertLockedEmployee(input.employeeCode);
  const db = getDatabaseAdapter();
  const task = await db.get('tasks', input.taskId);
  if (!task) throw new ApiError(404, 'NOT_FOUND', 'Task not found.');
  if (task.assigneeCode !== identity.employeeCode) {
    throw new ApiError(
      403,
      'FORBIDDEN',
      `Task ${input.taskId} belongs to ${String(task.assigneeCode)}, not ${identity.employeeCode}.`
    );
  }

  const fromState = normalizeCanonicalState(task.status);
  assertValidTaskTransition(fromState, input.toState);

  const patch: Record<string, unknown> = {};
  let verifiedDeliverable: TaskDeliverable | undefined;
  let verifiedCriteria: AcceptanceCriterion[] | undefined;
  let appliedBlockReason: StructuredBlockReason | undefined;

  if (input.toState === 'active') {
    const budgetBlock = evaluateZeroBudgetGate({
      estimatedCost: task.estimatedCost,
      requiresPaidService: task.requiresPaidService,
      text: `${String(task.title ?? '')} ${String(task.description ?? '')} ${String(task.category ?? '')}`,
    });
    if (budgetBlock) {
      throw new ApiError(403, 'FORBIDDEN', budgetBlock.message);
    }
    const category = typeof task.category === 'string' ? task.category : 'General';
    if (!isCategoryAllowedByBlueprint(identity, category)) {
      throw new ApiError(
        403,
        'FORBIDDEN',
        `${identity.employeeCode} (${identity.role}) is not allowed to activate category "${category}".`
      );
    }
    if (task.approvalRequired === true) {
      const approvalId = typeof task.approvalId === 'string' ? task.approvalId : `apr_${input.taskId}`;
      const approval = await db.get('approvals', approvalId);
      if (!approval || approval.status !== 'Approved') {
        throw new ApiError(
          403,
          'FORBIDDEN',
          'Cannot activate task until explicit owner approval is Approved.'
        );
      }
    }
    patch.blockReason = null;
  }

  if (input.toState === 'blocked') {
    appliedBlockReason = input.blockReason ?? {
      code: 'MISSING_DEPENDENCY',
      message: input.reason || 'Task blocked.',
    };
    patch.blockReason = appliedBlockReason;
  }

  if (input.toState === 'completed') {
    const criteriaCheck = validateAcceptanceCriteria(input.acceptanceCriteria);
    if (criteriaCheck.blockReason) {
      throw new ApiError(400, 'VALIDATION_ERROR', criteriaCheck.blockReason.message);
    }
    const delivCheck = validateDeliverable(input.deliverable);
    if (delivCheck.blockReason) {
      throw new ApiError(400, 'VALIDATION_ERROR', delivCheck.blockReason.message);
    }
    verifiedCriteria = criteriaCheck.criteria;
    verifiedDeliverable = delivCheck.deliverable;
    patch.acceptanceCriteria = verifiedCriteria;
    patch.deliverable = verifiedDeliverable;
    patch.blockReason = null;
    patch.completedAt = new Date().toISOString();
  }

  if (input.toState === 'pending') {
    patch.blockReason = null;
  }

  patch.status = input.toState;
  const updated = await db.patch('tasks', input.taskId, patch);
  if (!updated) throw new ApiError(404, 'NOT_FOUND', 'Task not found.');

  const transition: TaskTransitionLog = {
    taskId: input.taskId,
    employeeId: identity.employeeCode,
    fromState,
    toState: input.toState,
    actor: input.actor,
    timestamp: new Date().toISOString(),
    reason:
      input.reason ||
      appliedBlockReason?.message ||
      (verifiedDeliverable
        ? `Completed with verifiable deliverable (${verifiedDeliverable.kind}: ${verifiedDeliverable.reference}).`
        : `Transitioned from ${fromState} to ${input.toState}.`),
    ...(appliedBlockReason ? { blockReason: appliedBlockReason } : {}),
    ...(verifiedDeliverable ? { deliverable: verifiedDeliverable } : {}),
  };

  await logTransition(transition);
  return { task: updated, transition };
}

export async function buildOperationsReport() {
  const db = getDatabaseAdapter();
  const [configs, allTasks, pendingApprovals] = await Promise.all([
    db.list('employees', { limit: 100 }),
    db.list('tasks', { limit: 1000 }),
    db.list('approvals', { where: { status: 'Pending' }, limit: 500 }),
  ]);

  const configByCode = new Map(configs.map((c) => [c.id, c]));
  const tasksByCode = new Map<string, DbRecord[]>();
  for (const task of allTasks) {
    const code = typeof task.assigneeCode === 'string' ? task.assigneeCode : 'E01';
    const arr = tasksByCode.get(code) ?? [];
    arr.push(task);
    tasksByCode.set(code, arr);
  }

  const employees = listLockedEmployees().map((identity) =>
    buildSnapshot(
      identity,
      configByCode.get(identity.employeeCode) ?? null,
      tasksByCode.get(identity.employeeCode) ?? []
    )
  );

  const byDepartment = {} as Record<EmployeeDepartment, { employees: number; tasks: EmployeeTaskCounts }>;
  const availabilityCounts = {} as Record<AvailabilityState, number>;
  for (const state of AVAILABILITY_STATES) availabilityCounts[state] = 0;

  for (const emp of employees) {
    availabilityCounts[emp.availability] += 1;
    const dept = emp.identity.department;
    if (!byDepartment[dept]) {
      byDepartment[dept] = { employees: 0, tasks: emptyCounts() };
    }
    byDepartment[dept].employees += 1;
    byDepartment[dept].tasks.total += emp.taskCounts.total;
    byDepartment[dept].tasks.pending += emp.taskCounts.pending;
    byDepartment[dept].tasks.active += emp.taskCounts.active;
    byDepartment[dept].tasks.blocked += emp.taskCounts.blocked;
    byDepartment[dept].tasks.completed += emp.taskCounts.completed;
  }

  return {
    generatedAt: new Date().toISOString(),
    budgetPolicy: '₹0 / $0 hard cap',
    lockedRoleCount: employees.length,
    persistenceProvider: db.provider,
    persistenceDurable: db.provider !== 'memory',
    overallTasks: tallyTasks(allTasks),
    pendingApprovals: pendingApprovals.length,
    availabilityCounts,
    byDepartment,
    employees,
  };
}

export async function getEmployeeDetailReport(code: string, activityLimit = 30) {
  const identity = assertLockedEmployee(code);
  const db = getDatabaseAdapter();
  const [snapshot, tasks, activities] = await Promise.all([
    getEmployeeOperationalSnapshot(identity.employeeCode),
    db.list('tasks', {
      where: { assigneeCode: identity.employeeCode },
      orderBy: 'updatedAt',
      order: 'desc',
      limit: 100,
    }),
    db.list('activities', {
      where: { employeeCode: identity.employeeCode },
      orderBy: 'createdAt',
      order: 'desc',
      limit: activityLimit,
    }),
  ]);

  return {
    ...snapshot,
    tasks,
    activityHistory: activities,
  };
}
