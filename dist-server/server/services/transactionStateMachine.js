import { VALIDATION_LIMITS, } from '../../src/lib/validationConstants.js';
export class InvalidStateTransitionError extends Error {
    statusCode = 409;
    code = 'INVALID_STATE_TRANSITION';
    constructor(fromState, toState) {
        super(`Transition from "${fromState}" to "${toState}" is not permitted.`);
        this.name = 'InvalidStateTransitionError';
    }
}
/**
 * Exhaustive Transaction State Machine transition matrix covering all 14 states.
 * Terminal states (rejected, cancelled, reversed) permit zero outbound transitions.
 */
export const ALLOWED_STATE_TRANSITIONS = {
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
export const TERMINAL_STATES = new Set([
    'rejected',
    'cancelled',
    'reversed',
]);
export function isValidLifecycleState(value) {
    return (typeof value === 'string' &&
        VALIDATION_LIMITS.LIFECYCLE_STATES.includes(value));
}
export function canTransitionState(fromState, toState) {
    return ALLOWED_STATE_TRANSITIONS[fromState]?.includes(toState) ?? false;
}
export function assertValidStateTransition(fromState, toState) {
    if (!canTransitionState(fromState, toState)) {
        throw new InvalidStateTransitionError(fromState, toState);
    }
}
export function mapLifecycleToSummaryStatus(state) {
    if (state === 'reward_issued')
        return 'approved';
    if (state === 'rejected' || state === 'cancelled' || state === 'reversed')
        return 'rejected';
    return 'pending';
}
export function buildStateTransitionAudit(params) {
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
//# sourceMappingURL=transactionStateMachine.js.map