import { ensureBackendInitialized } from '../bootstrap.ts';
import { getDatabaseAdapter } from '../db/index.ts';
import { ApiError } from '../errors.ts';
import { logServerEvent } from '../logger.ts';
import {
  assertAllowedMethod,
  assertTrustedMutation,
  getQueryParams,
  parseLimit,
  readJsonBody,
  requireAuth,
  sendError,
  sendOk,
  validateEmployeeCode,
  validateEnum,
  validateId,
  validateString,
  type BackendRequestLike,
  type BackendResponseLike,
} from '../security.ts';
import {
  AVAILABILITY_STATES,
  buildOperationsReport,
  executeEmployeeTaskHook,
  getEmployeeDetailReport,
  intakeEmployeeTask,
  setEmployeeAvailability,
  transitionEmployeeTaskStatus,
  type AvailabilityState,
} from './operations.ts';
import {
  BLOCK_REASON_CODES,
  CANONICAL_TASK_STATES,
  type BlockReasonCode,
  type CanonicalTaskState,
  type StructuredBlockReason,
} from './stateMachine.ts';

const TASK_PRIORITIES = ['Low', 'Medium', 'High', 'Critical'] as const;

export async function handleOperationsRequest(
  req: BackendRequestLike,
  res: BackendResponseLike
): Promise<void> {
  try {
    const method = assertAllowedMethod(req, res, ['GET', 'POST']);
    if (!method) return;

    const session = requireAuth(req, res);
    if (!session) return;

    await ensureBackendInitialized();
    const params = getQueryParams(req);

    if (method === 'GET') {
      if (params.view === 'activity') {
        const db = getDatabaseAdapter();
        const where = params.code
          ? { employeeCode: validateEmployeeCode(params.code, 'code') as string }
          : undefined;
        const items = await db.list('activities', {
          where,
          orderBy: 'createdAt',
          order: 'desc',
          limit: parseLimit(params.limit, 50, 200),
        });
        sendOk(res, 200, { items, count: items.length });
        return;
      }

      if (params.code) {
        const detail = await getEmployeeDetailReport(
          params.code,
          parseLimit(params.limit, 30, 200)
        );
        sendOk(res, 200, { employee: detail });
        return;
      }

      const report = await buildOperationsReport();
      sendOk(res, 200, report);
      return;
    }

    if (!assertTrustedMutation(req, res)) return;
    const body = await readJsonBody(req, 32 * 1024);
    const action = validateEnum(body.action, 'action', [
      'set-state',
      'intake-task',
      'execute-task',
      'update-task-status',
    ] as const);

    const employeeCode = validateEmployeeCode(body.employeeCode, 'employeeCode') as string;

    if (action === 'set-state') {
      const availability = validateEnum(
        body.availability,
        'availability',
        AVAILABILITY_STATES
      ) as AvailabilityState;
      const note = validateString(body.note, 'note', { min: 0, max: 500, optional: true });
      const employee = await setEmployeeAvailability({
        employeeCode,
        availability,
        note,
        actor: session.displayName,
      });
      sendOk(res, 200, { employee });
      return;
    }

    if (action === 'intake-task') {
      const title = validateString(body.title, 'title', { min: 1, max: 160 }) as string;
      const description = validateString(body.description, 'description', {
        min: 0,
        max: 2000,
        optional: true,
      });
      const priority = validateEnum(body.priority, 'priority', TASK_PRIORITIES, {
        optional: true,
      });
      const category = validateString(body.category, 'category', {
        min: 0,
        max: 64,
        optional: true,
      });
      const dueDate = validateString(body.dueDate, 'dueDate', {
        min: 0,
        max: 32,
        optional: true,
      });

      const result = await intakeEmployeeTask({
        employeeCode,
        title,
        description,
        priority,
        category,
        dueDate,
        estimatedCost: body.estimatedCost,
        requiresPaidService: body.requiresPaidService,
        approvalRequired: body.approvalRequired === true,
        actor: session.displayName,
      });
      sendOk(res, 201, result);
      return;
    }

    if (action === 'execute-task') {
      const taskId = validateId(body.taskId, 'taskId');
      const result = await executeEmployeeTaskHook({
        employeeCode,
        taskId,
        actor: session.displayName,
      });
      sendOk(res, 200, result);
      return;
    }

    // update-task-status (strict canonical state machine)
    const taskId = validateId(body.taskId, 'taskId');
    const toState = validateEnum(
      body.status,
      'status',
      CANONICAL_TASK_STATES
    ) as CanonicalTaskState;
    const reason = validateString(body.reason ?? body.note, 'reason', {
      min: 0,
      max: 500,
      optional: true,
    });

    let blockReason: StructuredBlockReason | undefined;
    if (toState === 'blocked' && body.blockReason && typeof body.blockReason === 'object') {
      const rawBlock = body.blockReason as Record<string, unknown>;
      const code = validateEnum(
        rawBlock.code,
        'blockReason.code',
        BLOCK_REASON_CODES
      ) as BlockReasonCode;
      const message = validateString(rawBlock.message, 'blockReason.message', {
        min: 1,
        max: 500,
      }) as string;
      const technicalDetail = validateString(
        rawBlock.technicalDetail,
        'blockReason.technicalDetail',
        { min: 0, max: 500, optional: true }
      );
      blockReason = { code, message, ...(technicalDetail ? { technicalDetail } : {}) };
    }

    const result = await transitionEmployeeTaskStatus({
      employeeCode,
      taskId,
      toState,
      reason,
      blockReason,
      deliverable: body.deliverable,
      acceptanceCriteria: body.acceptanceCriteria,
      actor: session.displayName,
    });
    sendOk(res, 200, result);
  } catch (err) {
    if (!(err instanceof ApiError)) {
      logServerEvent('error', 'api.operations.error', {
        message: err instanceof Error ? err.message : 'Unknown error',
      });
    }
    sendError(res, err);
  }
}
