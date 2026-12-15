import {
  type EnvironmentMode,
  type TransactionLifecycleState,
  type UserRole,
  VALIDATION_LIMITS,
} from '../../src/lib/validationConstants.ts';
import type { SubmissionStatus } from '../../src/types/pennyvault.ts';

export class InvalidStateTransitionError extends Error {
  public readonly statusCode = 409;
  public readonly code = 'INVALID_STATE_TRANSITION';

  constructor(fromState: TransactionLifecycleState, toState: TransactionLifecycleState) {
    super(`Transition from "${fromState}" to "${toState}" is not permitted.`);
    this.name = 'InvalidStateTransitionError';
  }
}

/**
 * Exhaustive Transaction State Machine transition matrix covering all 14 states.
 * Terminal states (rejected, cancelled, reversed) permit zero outbound transitions.
 */
export const ALLOWED_STATE_TRANSITIONS: Record<
  TransactionLifecycleState,
  readonly TransactionLifecycleState[]
> = {
  draft: ['submitted', 'cancelled'],
  submitted: ['pending_verification', 'flagged_for_fraud', 'rejected', 'cancelled'],
  pending_verification: ['balance_verified', 'flagged_for_fraud', 'rejected', 'cancelled'],
  balance_verified: ['pending_acquisition', 'acquired', 'flagged_for_fraud', 'rejected'],
  pending_acquisition: ['acquired', 'flagged_for_fraud', 'rejected'],
  acquired: ['pending_liquidation', 'reward_issued', 'disputed', 'flagged_for_fraud'],
  pending_liquidation: ['liquidated', 'disputed', 'flagged_for_fraud'],
  liquidated: ['reward_issued', 'disputed'],
  reward_issued: ['disputed', 'reversed'],
  flagged_for_fraud: ['pending_verification', 'rejected', 'reversed'],
  disputed: ['reward_issued', 'reversed', 'rejected'],
  rejected: [],
  cancelled: [],
  reversed: [],
};

export const TERMINAL_STATES = new Set<TransactionLifecycleState>([
  'rejected',
  'cancelled',
  'reversed',
]);

export function isValidLifecycleState(value: unknown): value is TransactionLifecycleState {
  return (
    typeof value === 'string' &&
    VALIDATION_LIMITS.LIFECYCLE_STATES.includes(value as TransactionLifecycleState)
  );
}

export function canTransitionState(
  fromState: TransactionLifecycleState,
  toState: TransactionLifecycleState
): boolean {
  return ALLOWED_STATE_TRANSITIONS[fromState]?.includes(toState) ?? false;
}

export function assertValidStateTransition(
  fromState: TransactionLifecycleState,
  toState: TransactionLifecycleState
): void {
  if (!canTransitionState(fromState, toState)) {
    throw new InvalidStateTransitionError(fromState, toState);
  }
}

export function mapLifecycleToSummaryStatus(state: TransactionLifecycleState): SubmissionStatus {
  if (state === 'reward_issued') return 'approved';
  if (state === 'rejected' || state === 'cancelled' || state === 'reversed') return 'rejected';
  return 'pending';
}

export interface StateHistoryDraft {
  submissionId: string;
  userId: string;
  previousState: TransactionLifecycleState;
  newState: TransactionLifecycleState;
  actorUid: string;
  actorRole: UserRole;
  reason: string;
  txId?: string;
  environment: EnvironmentMode;
  createdAtMs: number;
}

export function buildStateTransitionAudit(params: {
  submissionId: string;
  userId: string;
  previousState: TransactionLifecycleState;
  newState: TransactionLifecycleState;
  actorUid: string;
  actorRole: UserRole;
  reason: string;
  txId?: string;
  environment: EnvironmentMode;
  nowMs?: number;
}): StateHistoryDraft {
  const cleanReason = params.reason.trim().slice(0, VALIDATION_LIMITS.REVIEW_NOTE_MAX);
  if (!cleanReason) {
    throw new Error('Every lifecycle state transition requires an explicit audit reason.');
  }
  return {
    submissionId: params.submissionId,
    userId: params.userId,
    previousState: params.previousState,
    newState: params.newState,
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    reason: cleanReason,
    ...(params.txId ? { txId: params.txId } : {}),
    environment: params.environment,
    createdAtMs: params.nowMs ?? Date.now(),
  };
}
