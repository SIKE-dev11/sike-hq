import { ApiError } from '../errors.ts';

export const CANONICAL_TASK_STATES = ['pending', 'active', 'blocked', 'completed'] as const;
export type CanonicalTaskState = (typeof CANONICAL_TASK_STATES)[number];

export const BLOCK_REASON_CODES = [
  'MISSING_DEPENDENCY',
  'RBAC_DENIED',
  'ZERO_BUDGET_GATE',
  'MISSING_INTEGRATION',
  'OWNER_APPROVAL_REQUIRED',
  'ACCEPTANCE_CRITERIA_UNMET',
  'MISSING_DELIVERABLE',
] as const;
export type BlockReasonCode = (typeof BLOCK_REASON_CODES)[number];

export interface StructuredBlockReason {
  code: BlockReasonCode;
  message: string;
  technicalDetail?: string;
}

export const DELIVERABLE_KINDS = [
  'file_path',
  'pr_url',
  'commit_url',
  'db_record_id',
  'artifact_ref',
] as const;
export type DeliverableKind = (typeof DELIVERABLE_KINDS)[number];

export interface TaskDeliverable {
  kind: DeliverableKind;
  reference: string;
  summary?: string;
}

export interface AcceptanceCriterion {
  criterion: string;
  passed: boolean;
}

export interface TaskTransitionLog {
  taskId: string;
  employeeId: string;
  fromState: CanonicalTaskState;
  toState: CanonicalTaskState;
  actor: string;
  timestamp: string;
  reason: string;
  blockReason?: StructuredBlockReason;
  deliverable?: TaskDeliverable;
}

// Strict transition table: pending cannot jump directly to completed; completed is terminal.
const ALLOWED_TRANSITIONS: Readonly<Record<CanonicalTaskState, readonly CanonicalTaskState[]>> = {
  pending: ['active', 'blocked'],
  active: ['completed', 'blocked', 'pending'],
  blocked: ['pending', 'active'],
  completed: [],
};

const PAID_COST_KEYWORDS =
  /\b(paid api|paid model|paid tier|paid credit|billing activation|credit card|metered saas|upgrade plan|subscribe|purchase credits|openai billing|anthropic billing)\b/i;

const SAFE_RECORD_REF = /^[a-zA-Z0-9._:/-]{1,256}$/;

export function normalizeCanonicalState(raw: unknown): CanonicalTaskState {
  if (typeof raw !== 'string') return 'pending';
  const lower = raw.trim().toLowerCase();
  if (lower === 'pending') return 'pending';
  if (lower === 'active' || lower === 'in progress — demo') return 'active';
  if (lower === 'blocked' || lower === 'blocked — demo' || lower === 'awaiting review' || lower === 'paused — demo') {
    return 'blocked';
  }
  if (lower === 'completed' || lower === 'completed — demo') return 'completed';
  return 'pending';
}

export function canTransitionTaskState(
  fromState: CanonicalTaskState,
  toState: CanonicalTaskState
): boolean {
  return ALLOWED_TRANSITIONS[fromState].includes(toState);
}

export function assertValidTaskTransition(
  fromState: CanonicalTaskState,
  toState: CanonicalTaskState
): void {
  if (!canTransitionTaskState(fromState, toState)) {
    throw new ApiError(
      409,
      'CONFLICT',
      `Invalid task state transition: ${fromState} -> ${toState}. Allowed from "${fromState}": ${ALLOWED_TRANSITIONS[fromState].join(', ') || 'none (terminal state)'}.`
    );
  }
}

export function evaluateZeroBudgetGate(input: {
  estimatedCost?: unknown;
  requiresPaidService?: unknown;
  text: string;
}): StructuredBlockReason | null {
  if (input.requiresPaidService === true) {
    return {
      code: 'ZERO_BUDGET_GATE',
      message: 'Blocked by strict ₹0 budget policy: task requires a paid service.',
      technicalDetail: 'requiresPaidService=true is prohibited under the ₹0/$0 hard cap.',
    };
  }

  if (input.estimatedCost !== undefined && input.estimatedCost !== null) {
    const num = Number(input.estimatedCost);
    if (!Number.isFinite(num) || num < 0) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'estimatedCost must be a non-negative finite number.');
    }
    if (num > 0) {
      return {
        code: 'ZERO_BUDGET_GATE',
        message: `Blocked by strict ₹0 budget policy: estimated cost (${num}) exceeds ₹0 hard cap.`,
        technicalDetail: 'Only free-tier, local, or existing repository providers are permitted.',
      };
    }
  }

  if (PAID_COST_KEYWORDS.test(input.text)) {
    return {
      code: 'ZERO_BUDGET_GATE',
      message: 'Blocked by strict ₹0 budget policy: task references paid API, billing, or credits.',
      technicalDetail: 'Paid compute or billing activations cannot be executed automatically.',
    };
  }

  return null;
}

export function validateDeliverable(raw: unknown): {
  deliverable?: TaskDeliverable;
  blockReason?: StructuredBlockReason;
} {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {
      blockReason: {
        code: 'MISSING_DELIVERABLE',
        message: 'Task cannot be marked completed without a verifiable deliverable reference.',
        technicalDetail: `Expected deliverable object with kind (${DELIVERABLE_KINDS.join(', ')}) and reference.`,
      },
    };
  }

  const record = raw as Record<string, unknown>;
  const kind = record.kind;
  const reference = typeof record.reference === 'string' ? record.reference.trim() : '';
  const summary = typeof record.summary === 'string' ? record.summary.trim().slice(0, 500) : undefined;

  if (typeof kind !== 'string' || !(DELIVERABLE_KINDS as readonly string[]).includes(kind)) {
    return {
      blockReason: {
        code: 'MISSING_DELIVERABLE',
        message: 'Invalid deliverable kind; completion refused.',
        technicalDetail: `Allowed kinds: ${DELIVERABLE_KINDS.join(', ')}.`,
      },
    };
  }

  if (!reference || reference.length > 512) {
    return {
      blockReason: {
        code: 'MISSING_DELIVERABLE',
        message: 'Deliverable reference must be a non-empty string up to 512 characters.',
      },
    };
  }

  if (kind === 'pr_url' || kind === 'commit_url') {
    try {
      const parsed = new URL(reference);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        return {
          blockReason: {
            code: 'MISSING_DELIVERABLE',
            message: 'Deliverable URL must use https: or http: protocol.',
          },
        };
      }
    } catch {
      return {
        blockReason: {
          code: 'MISSING_DELIVERABLE',
          message: `Deliverable ${kind} is not a valid URL.`,
        },
      };
    }
  } else if (kind === 'file_path') {
    if (
      reference.includes('..') ||
      reference.includes('\0') ||
      reference.includes('\\') ||
      reference.startsWith('/')
    ) {
      return {
        blockReason: {
          code: 'MISSING_DELIVERABLE',
          message: 'Deliverable file_path must be a safe repository-relative path without traversal.',
        },
      };
    }
  } else if (!SAFE_RECORD_REF.test(reference)) {
    return {
      blockReason: {
        code: 'MISSING_DELIVERABLE',
        message: `Deliverable ${kind} contains invalid characters.`,
      },
    };
  }

  return {
    deliverable: {
      kind: kind as DeliverableKind,
      reference,
      ...(summary ? { summary } : {}),
    },
  };
}

export function validateAcceptanceCriteria(raw: unknown): {
  criteria?: AcceptanceCriterion[];
  blockReason?: StructuredBlockReason;
} {
  if (!Array.isArray(raw) || raw.length === 0) {
    return {
      blockReason: {
        code: 'ACCEPTANCE_CRITERIA_UNMET',
        message: 'Task cannot be marked completed without verified acceptance criteria.',
        technicalDetail: 'Provide at least one acceptance criterion with passed=true.',
      },
    };
  }

  const criteria: AcceptanceCriterion[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      return {
        blockReason: {
          code: 'ACCEPTANCE_CRITERIA_UNMET',
          message: 'Invalid acceptance criterion format.',
        },
      };
    }
    const obj = item as Record<string, unknown>;
    const text = typeof obj.criterion === 'string' ? obj.criterion.trim() : '';
    const passed = obj.passed === true;
    if (!text || text.length > 300) {
      return {
        blockReason: {
          code: 'ACCEPTANCE_CRITERIA_UNMET',
          message: 'Each acceptance criterion must be 1–300 characters.',
        },
      };
    }
    criteria.push({ criterion: text, passed });
  }

  const failed = criteria.filter((c) => !c.passed);
  if (failed.length > 0) {
    return {
      blockReason: {
        code: 'ACCEPTANCE_CRITERIA_UNMET',
        message: `${failed.length} acceptance criteria have not passed validation.`,
        technicalDetail: failed.map((f) => f.criterion).join('; ').slice(0, 400),
      },
    };
  }

  return { criteria };
}
