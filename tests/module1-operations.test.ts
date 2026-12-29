import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import routerHandler from '../api/router.ts';
import { createUserSession, SESSION_COOKIE_NAME } from '../api/_lib/auth.ts';
import {
  getDatabaseAdapter,
  registerDatabaseAdapter,
  resetDatabaseAdapterCache,
} from '../api/_lib/db/index.ts';
import { FileDatabaseAdapter } from '../api/_lib/db/fileAdapter.ts';
import { MemoryDatabaseAdapter } from '../api/_lib/db/memoryAdapter.ts';
import { handleOperationsRequest } from '../api/_lib/employees/handler.ts';
import {
  buildOperationsReport,
  executeEmployeeTaskHook,
  getEmployeeDetailReport,
  intakeEmployeeTask,
  setEmployeeAvailability,
  transitionEmployeeTaskStatus,
} from '../api/_lib/employees/operations.ts';
import {
  assertLockedEmployee,
  LOCKED_EMPLOYEES,
  listLockedEmployees,
} from '../api/_lib/employees/registry.ts';
import {
  CANONICAL_TASK_STATES,
  canTransitionTaskState,
  evaluateZeroBudgetGate,
  normalizeCanonicalState,
  validateAcceptanceCriteria,
  validateDeliverable,
} from '../api/_lib/employees/stateMachine.ts';
import { ApiError } from '../api/_lib/errors.ts';
import { INITIAL_EMPLOYEES } from '../src/data/employees.ts';

interface MockResponseState {
  statusCode: number;
  headers: Record<string, string | string[]>;
  body: unknown;
}

function createMockRes() {
  const state: MockResponseState = {
    statusCode: 200,
    headers: {},
    body: null,
  };
  const res = {
    setHeader(name: string, value: string | string[]) {
      state.headers[name.toLowerCase()] = value;
    },
    get statusCode() {
      return state.statusCode;
    },
    set statusCode(code: number) {
      state.statusCode = code;
    },
    status(code: number) {
      state.statusCode = code;
      return res;
    },
    json(payload: unknown) {
      state.body = payload;
      return res;
    },
    end(data?: string) {
      if (data) {
        try {
          state.body = JSON.parse(data);
        } catch {
          state.body = data;
        }
      }
      return res;
    },
  };
  return { res, state };
}

function findServerlessFunctionFiles(apiDir: string): string[] {
  const results: string[] = [];
  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      const rel = path.relative(apiDir, full).replace(/\\/g, '/');
      if (rel === '_lib' || rel.startsWith('_lib/')) continue;
      if (entry.isDirectory()) {
        walk(full);
      } else if (entry.isFile() && /\.(ts|js|mjs|cjs)$/.test(entry.name)) {
        results.push(rel);
      }
    }
  };
  walk(apiDir);
  return results.sort();
}

function makeAuthCookie(): string {
  const { token } = createUserSession('owner');
  return `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`;
}

async function runTests(): Promise<void> {
  const prevEnv = {
    SIKE_USER_NAME: process.env.SIKE_USER_NAME,
    SIKE_PASSWORD: process.env.SIKE_PASSWORD,
    SIKE_DB_PROVIDER: process.env.SIKE_DB_PROVIDER,
    SIKE_DB_FILE: process.env.SIKE_DB_FILE,
    GEMINI_API_KEY: process.env.GEMINI_API_KEY,
    OPENAI_API_KEY: process.env.OPENAI_API_KEY,
    ANTHROPIC_API_KEY: process.env.ANTHROPIC_API_KEY,
    GITHUB_TOKEN: process.env.GITHUB_TOKEN,
    YOUTUBE_API_KEY: process.env.YOUTUBE_API_KEY,
  };

  process.env.SIKE_USER_NAME = 'owner';
  process.env.SIKE_PASSWORD = 'test-password-123';
  process.env.SIKE_DB_PROVIDER = 'memory';
  delete process.env.GEMINI_API_KEY;
  delete process.env.OPENAI_API_KEY;
  delete process.env.ANTHROPIC_API_KEY;
  delete process.env.GITHUB_TOKEN;
  delete process.env.YOUTUBE_API_KEY;

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sike-m1-test-'));
  const tempDbFile = path.join(tempDir, 'ops-test.json');

  try {
    // 1. Vercel Hobby plan serverless function count guard (<= 12; expected 6)
    const apiDir = path.resolve(process.cwd(), 'api');
    const fnFiles = findServerlessFunctionFiles(apiDir);
    assert.ok(
      fnFiles.length <= 12,
      `Expected <= 12 Vercel serverless functions, found ${fnFiles.length}: ${fnFiles.join(', ')}`
    );
    assert.deepEqual(fnFiles, [
      'auth/login.ts',
      'auth/logout.ts',
      'auth/session.ts',
      'cron/backup.ts',
      'health.ts',
      'router.ts',
    ]);
    console.log('PASS [1] Vercel Hobby function limit guard (6/12):', fnFiles.join(', '));

    // 2. Locked E01-E20 seed registry matches src/data/employees.ts verbatim & is immutable
    const locked = listLockedEmployees();
    assert.equal(locked.length, 20);
    assert.equal(INITIAL_EMPLOYEES.length, 20);
    assert.ok(Object.isFrozen(LOCKED_EMPLOYEES));

    for (let i = 0; i < 20; i += 1) {
      const seed = INITIAL_EMPLOYEES[i];
      const reg = locked[i];
      assert.equal(reg.id, seed.id);
      assert.equal(reg.employeeCode, seed.employeeCode);
      assert.equal(reg.name, seed.name);
      assert.equal(reg.role, seed.role);
      assert.equal(reg.department, seed.department);
      assert.ok(Object.isFrozen(reg));
      assert.ok(Object.isFrozen(reg.contract));
      assert.equal(reg.contract.executionMode, 'planning-only');
      assert.equal(reg.contract.canPublishDirectly, false);
      assert.equal(reg.contract.canMutateExternalSystems, false);
      assert.equal(reg.contract.canModifyCredentials, false);
    }
    assert.equal(assertLockedEmployee('e01').name, 'Chief of Staff');
    assert.equal(assertLockedEmployee('E06').name, 'Script Writer');
    assert.equal(assertLockedEmployee('E15').name, 'GitHub Repository Engineer');
    assert.equal(assertLockedEmployee('E20').name, 'Security & Privacy Officer');
    assert.throws(() => assertLockedEmployee('E21'), (err: unknown) => err instanceof ApiError && err.status === 400);
    console.log('PASS [2] All 20 seed roles (E01–E20) match src/data/employees.ts and are deeply frozen');

    // 3. Canonical state machine validation
    assert.deepEqual([...CANONICAL_TASK_STATES], ['pending', 'active', 'blocked', 'completed']);
    assert.equal(normalizeCanonicalState('In Progress — demo'), 'active');
    assert.equal(normalizeCanonicalState('Awaiting Review'), 'blocked');
    assert.equal(normalizeCanonicalState('Completed — demo'), 'completed');
    assert.equal(canTransitionTaskState('pending', 'active'), true);
    assert.equal(canTransitionTaskState('pending', 'blocked'), true);
    assert.equal(canTransitionTaskState('pending', 'completed'), false);
    assert.equal(canTransitionTaskState('active', 'completed'), true);
    assert.equal(canTransitionTaskState('active', 'blocked'), true);
    assert.equal(canTransitionTaskState('blocked', 'active'), true);
    assert.equal(canTransitionTaskState('completed', 'active'), false);
    assert.equal(canTransitionTaskState('completed', 'pending'), false);
    assert.equal(canTransitionTaskState('completed', 'blocked'), false);
    console.log('PASS [3] Canonical state machine transition table verified');

    // 4. Deliverable & acceptance criteria validators (honest reporting + safe paths/URLs)
    assert.equal(validateDeliverable(null).blockReason?.code, 'MISSING_DELIVERABLE');
    assert.equal(
      validateDeliverable({ kind: 'pr_url', reference: 'javascript:alert(1)' }).blockReason?.code,
      'MISSING_DELIVERABLE'
    );
    assert.equal(
      validateDeliverable({ kind: 'file_path', reference: '../secret/.env' }).blockReason?.code,
      'MISSING_DELIVERABLE'
    );
    assert.equal(
      validateDeliverable({ kind: 'file_path', reference: '/etc/passwd' }).blockReason?.code,
      'MISSING_DELIVERABLE'
    );
    assert.equal(
      validateDeliverable({ kind: 'file_path', reference: 'docs/PHASE1_BACKEND.md' }).deliverable?.reference,
      'docs/PHASE1_BACKEND.md'
    );
    assert.equal(
      validateDeliverable({ kind: 'pr_url', reference: 'https://github.com/org/repo/pull/42' }).deliverable?.kind,
      'pr_url'
    );
    assert.equal(validateAcceptanceCriteria([]).blockReason?.code, 'ACCEPTANCE_CRITERIA_UNMET');
    assert.equal(
      validateAcceptanceCriteria([{ criterion: 'Unit tests pass', passed: false }]).blockReason?.code,
      'ACCEPTANCE_CRITERIA_UNMET'
    );
    assert.equal(
      validateAcceptanceCriteria([{ criterion: 'Unit tests pass', passed: true }]).criteria?.length,
      1
    );
    console.log('PASS [4] Deliverable & acceptance criteria validation enforced');

    // 5. Reset to clean memory DB and test task lifecycle, RBAC, ₹0 budget gate, approval gate, audit logs
    resetDatabaseAdapterCache();
    registerDatabaseAdapter('memory', () => new MemoryDatabaseAdapter());
    process.env.SIKE_DB_PROVIDER = 'memory';

    // 5a. Valid lifecycle: pending -> active -> blocked -> active -> completed
    const cleanIntake = await intakeEmployeeTask({
      employeeCode: 'E06',
      title: 'Draft Episode 12 script outline',
      description: 'Internal planning outline for review.',
      category: 'Writing',
      actor: 'owner',
    });
    assert.equal(cleanIntake.task.status, 'pending');
    assert.equal(cleanIntake.approvalEnforced, false);
    assert.equal(cleanIntake.blockReason, null);

    // Invalid jump pending -> completed must fail with 409
    await assert.rejects(
      () =>
        transitionEmployeeTaskStatus({
          employeeCode: 'E06',
          taskId: cleanIntake.task.id,
          toState: 'completed',
          deliverable: { kind: 'file_path', reference: 'docs/script.md' },
          acceptanceCriteria: [{ criterion: 'Reviewed', passed: true }],
          actor: 'owner',
        }),
      (err: unknown) => err instanceof ApiError && err.status === 409
    );

    const activated = await transitionEmployeeTaskStatus({
      employeeCode: 'E06',
      taskId: cleanIntake.task.id,
      toState: 'active',
      reason: 'Starting outline work',
      actor: 'owner',
    });
    assert.equal(activated.task.status, 'active');

    // Completion without deliverable or passed criteria must fail with 400
    await assert.rejects(
      () =>
        transitionEmployeeTaskStatus({
          employeeCode: 'E06',
          taskId: cleanIntake.task.id,
          toState: 'completed',
          actor: 'owner',
        }),
      (err: unknown) => err instanceof ApiError && err.status === 400
    );

    // Active -> blocked -> active
    const blocked = await transitionEmployeeTaskStatus({
      employeeCode: 'E06',
      taskId: cleanIntake.task.id,
      toState: 'blocked',
      blockReason: { code: 'MISSING_DEPENDENCY', message: 'Waiting for research brief.' },
      actor: 'owner',
    });
    assert.equal(blocked.task.status, 'blocked');
    assert.equal((blocked.task.blockReason as { code: string }).code, 'MISSING_DEPENDENCY');

    const resumed = await transitionEmployeeTaskStatus({
      employeeCode: 'E06',
      taskId: cleanIntake.task.id,
      toState: 'active',
      reason: 'Research brief received',
      actor: 'owner',
    });
    assert.equal(resumed.task.status, 'active');

    // Honest execution hook reports missing LLM key rather than faking completion
    const execMissing = await executeEmployeeTaskHook({
      employeeCode: 'E06',
      taskId: cleanIntake.task.id,
      actor: 'owner',
    });
    assert.equal(execMissing.executed, false);
    assert.equal(execMissing.outcome, 'blocked_missing_dependencies');
    assert.ok(execMissing.missingDependencies.includes('llm_provider'));
    assert.equal(execMissing.taskStatus, 'blocked');

    // Move back to active and complete with valid criteria + deliverable
    await transitionEmployeeTaskStatus({
      employeeCode: 'E06',
      taskId: cleanIntake.task.id,
      toState: 'active',
      reason: 'Manual human draft ready',
      actor: 'owner',
    });

    const completed = await transitionEmployeeTaskStatus({
      employeeCode: 'E06',
      taskId: cleanIntake.task.id,
      toState: 'completed',
      deliverable: { kind: 'file_path', reference: 'docs/ep12-outline.md', summary: 'Human draft outline' },
      acceptanceCriteria: [{ criterion: 'Outline contains 3-act structure', passed: true }],
      actor: 'owner',
    });
    assert.equal(completed.task.status, 'completed');

    // Completed is terminal
    await assert.rejects(
      () =>
        transitionEmployeeTaskStatus({
          employeeCode: 'E06',
          taskId: cleanIntake.task.id,
          toState: 'active',
          actor: 'owner',
        }),
      (err: unknown) => err instanceof ApiError && err.status === 409
    );

    // Audit log contains required fields
    const detail = await getEmployeeDetailReport('E06', 50);
    assert.ok(detail.activityHistory.length >= 6);
    const sampleLog = detail.activityHistory[0];
    for (const key of ['taskId', 'employeeId', 'fromState', 'toState', 'actor', 'timestamp', 'reason']) {
      assert.ok(key in sampleLog, `Missing audit field "${key}"`);
    }
    console.log('PASS [5] Lifecycle transitions, honest dependency reporting, and audit logs verified');

    // 6. RBAC denial (E06 Script Writer cannot execute Security category)
    const rbacIntake = await intakeEmployeeTask({
      employeeCode: 'E06',
      title: 'Audit firewall rules',
      category: 'Security',
      actor: 'owner',
    });
    assert.equal(rbacIntake.task.status, 'blocked');
    assert.equal(rbacIntake.blockReason?.code, 'RBAC_DENIED');
    await assert.rejects(
      () =>
        transitionEmployeeTaskStatus({
          employeeCode: 'E06',
          taskId: rbacIntake.task.id,
          toState: 'active',
          actor: 'owner',
        }),
      (err: unknown) => err instanceof ApiError && err.status === 403
    );
    const rbacExec = await executeEmployeeTaskHook({
      employeeCode: 'E06',
      taskId: rbacIntake.task.id,
      actor: 'owner',
    });
    assert.equal(rbacExec.executed, false);
    assert.equal(rbacExec.outcome, 'blocked_rbac_denied');
    console.log('PASS [6] RBAC blueprint enforcement verified');

    // 7. Strict ₹0 budget gate (cost > 0, requiresPaidService, paid keyword)
    assert.equal(evaluateZeroBudgetGate({ estimatedCost: 5, text: 'Draft note' })?.code, 'ZERO_BUDGET_GATE');
    assert.equal(
      evaluateZeroBudgetGate({ requiresPaidService: true, text: 'Draft note' })?.code,
      'ZERO_BUDGET_GATE'
    );
    assert.equal(
      evaluateZeroBudgetGate({ text: 'Run task on paid API with openai billing' })?.code,
      'ZERO_BUDGET_GATE'
    );
    const budgetIntake = await intakeEmployeeTask({
      employeeCode: 'E16',
      title: 'Provision metered SaaS plan',
      estimatedCost: 25,
      requiresPaidService: true,
      category: 'Governance',
      actor: 'owner',
    });
    assert.equal(budgetIntake.task.status, 'blocked');
    assert.equal(budgetIntake.blockReason?.code, 'ZERO_BUDGET_GATE');
    const budgetExec = await executeEmployeeTaskHook({
      employeeCode: 'E16',
      taskId: budgetIntake.task.id,
      actor: 'owner',
    });
    assert.equal(budgetExec.executed, false);
    assert.equal(budgetExec.outcome, 'blocked_zero_budget_gate');
    console.log('PASS [7] Strict ₹0 budget gate verified');

    // 8. Mandatory owner approval gate
    const pubIntake = await intakeEmployeeTask({
      employeeCode: 'E14',
      title: 'Publish YouTube video #12',
      category: 'Publishing Preparation',
      actor: 'owner',
    });
    assert.equal(pubIntake.approvalEnforced, true);
    assert.equal(pubIntake.task.status, 'blocked');
    assert.equal(pubIntake.blockReason?.code, 'OWNER_APPROVAL_REQUIRED');
    assert.ok(pubIntake.approvalRecord);
    const aprExecBlocked = await executeEmployeeTaskHook({
      employeeCode: 'E14',
      taskId: pubIntake.task.id,
      actor: 'owner',
    });
    assert.equal(aprExecBlocked.outcome, 'blocked_owner_approval_required');
    await assert.rejects(
      () =>
        transitionEmployeeTaskStatus({
          employeeCode: 'E14',
          taskId: pubIntake.task.id,
          toState: 'active',
          actor: 'owner',
        }),
      (err: unknown) => err instanceof ApiError && err.status === 403
    );

    // Approve the linked approval record, then activation succeeds
    await getDatabaseAdapter().patch('approvals', pubIntake.approvalRecord.id, { status: 'Approved' });
    const pubActivated = await transitionEmployeeTaskStatus({
      employeeCode: 'E14',
      taskId: pubIntake.task.id,
      toState: 'active',
      reason: 'Owner approved release preparation',
      actor: 'owner',
    });
    assert.equal(pubActivated.task.status, 'active');
    console.log('PASS [8] Mandatory owner approval gate verified');

    // 9. Cross-instance persistence across reload using FileDatabaseAdapter
    process.env.SIKE_DB_PROVIDER = 'file';
    process.env.SIKE_DB_FILE = tempDbFile;
    registerDatabaseAdapter('file', () => new FileDatabaseAdapter(tempDbFile));
    resetDatabaseAdapterCache();

    await setEmployeeAvailability({
      employeeCode: 'E15',
      availability: 'reviewing',
      note: 'Checking repo audit',
      actor: 'owner',
    });
    const persistedIntake = await intakeEmployeeTask({
      employeeCode: 'E15',
      title: 'Inspect dependency tree',
      category: 'Review',
      actor: 'owner',
    });

    // Simulate cold restart with brand new FileDatabaseAdapter instance
    resetDatabaseAdapterCache();
    registerDatabaseAdapter('file', () => new FileDatabaseAdapter(tempDbFile));

    const reloadedReport = await buildOperationsReport();
    assert.equal(reloadedReport.persistenceProvider, 'file');
    assert.equal(reloadedReport.persistenceDurable, true);
    assert.equal(reloadedReport.lockedRoleCount, 20);
    const e15 = reloadedReport.employees.find((e) => e.identity.employeeCode === 'E15');
    assert.ok(e15);
    assert.equal(e15.availability, 'reviewing');
    assert.equal(e15.taskCounts.pending, 1);

    const reloadedDetail = await getEmployeeDetailReport('E15', 10);
    assert.ok(reloadedDetail.tasks.some((t) => t.id === persistedIntake.task.id));
    console.log('PASS [9] FileDatabaseAdapter persistence across reload verified');

    // 10. /api/router dispatch, auth (401), CSRF origin check (403), unknown route (404)
    const cookie = makeAuthCookie();

    // Unauthenticated call -> 401
    {
      const { res, state } = createMockRes();
      await routerHandler(
        { method: 'GET', url: '/api/router?__route=operations', headers: {} },
        res
      );
      assert.equal(state.statusCode, 401);
    }

    // Authenticated GET via __route=operations -> 200
    {
      const { res, state } = createMockRes();
      await routerHandler(
        { method: 'GET', url: '/api/router?__route=operations', headers: { cookie } },
        res
      );
      assert.equal(state.statusCode, 200);
      assert.equal((state.body as { lockedRoleCount: number }).lockedRoleCount, 20);
    }

    // Authenticated GET via pathname /api/tasks -> 200
    {
      const { res, state } = createMockRes();
      await routerHandler(
        { method: 'GET', url: '/api/tasks', headers: { cookie } },
        res
      );
      assert.equal(state.statusCode, 200);
    }

    // Unknown route -> 404
    {
      const { res, state } = createMockRes();
      await routerHandler(
        { method: 'GET', url: '/api/router?__route=nonexistent', headers: { cookie } },
        res
      );
      assert.equal(state.statusCode, 404);
    }

    // Untrusted mutation origin -> 403
    {
      const { res, state } = createMockRes();
      await handleOperationsRequest(
        {
          method: 'POST',
          url: '/api/operations',
          headers: { cookie, origin: 'https://evil.example' },
          body: { action: 'set-state', employeeCode: 'E01', availability: 'working' },
        },
        res
      );
      assert.equal(state.statusCode, 403);
    }

    // Trusted POST intake-task via /api/router -> 201
    {
      const { res, state } = createMockRes();
      await routerHandler(
        {
          method: 'POST',
          url: '/api/router?__route=operations',
          headers: { cookie, 'x-requested-with': 'sike-client' },
          body: {
            action: 'intake-task',
            employeeCode: 'E01',
            title: 'Compile Module 1 summary',
            category: 'Reporting',
          },
        },
        res
      );
      assert.equal(state.statusCode, 201);
      assert.equal((state.body as { task: { status: string } }).task.status, 'pending');
    }

    console.log('PASS [10] /api/router dispatch, auth (401), CSRF (403), and 404 handling verified');
    console.log('\nALL MODULE 1 TESTS PASSED (10/10)');
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
    resetDatabaseAdapterCache();
    for (const [key, value] of Object.entries(prevEnv)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

runTests().catch((err) => {
  console.error('MODULE 1 TEST FAILED:', err);
  process.exit(1);
});
