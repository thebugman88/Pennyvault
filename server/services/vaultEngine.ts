import { DEFAULT_APP_CONFIG, type PennyVaultRuntimeConfig } from '../../src/lib/appConfig.ts';
import { calculateRecovery } from '../../src/lib/pennyMath.ts';
import type {
  EnvironmentMode,
  TransactionLifecycleState,
  UserRole,
} from '../../src/lib/validationConstants.ts';
import type {
  LedgerEntryRecord,
  PointTransaction,
  SecurityAuditRecord,
  TradeInSubmission,
  TransactionStateHistoryRecord,
  UserProfile,
} from '../../src/types/pennyvault.ts';
import {
  validateBulkSubmissionInput,
  type ValidatedSubmissionPayload,
} from '../validators/submissionValidator.ts';
import {
  computeLedgerMutation,
  LedgerInvariantError,
  normalizeUserBalances,
} from './ledgerService.ts';
import {
  evaluateRateLimitWindow,
  getRateLimitPolicy,
  type RateLimitCounterState,
  RateLimitExceededError,
  type RateLimitScope,
} from './rateLimitService.ts';
import {
  assertValidStateTransition,
  buildStateTransitionAudit,
  mapLifecycleToSummaryStatus,
} from './transactionStateMachine.ts';

export interface IdempotencyRecord {
  key: string;
  userId: string;
  operation: string;
  resourceId: string;
  responsePayload: Record<string, unknown>;
  createdAtMs: number;
}

export interface VaultTxContext {
  nowMs: number;
  getUser(uid: string): Promise<UserProfile | null>;
  upsertUser(uid: string, user: UserProfile): Promise<void>;
  getSubmission(id: string): Promise<TradeInSubmission | null>;
  saveSubmission(submission: TradeInSubmission): Promise<void>;
  getRateLimit(key: string): Promise<RateLimitCounterState | null>;
  saveRateLimit(
    key: string,
    scope: RateLimitScope,
    identifierKey: string,
    limit: number,
    state: RateLimitCounterState
  ): Promise<void>;
  getIdempotency(key: string): Promise<IdempotencyRecord | null>;
  saveIdempotency(record: IdempotencyRecord): Promise<void>;
  createLedgerEntry(entry: Omit<LedgerEntryRecord, 'id'>): Promise<string>;
  createTransaction(tx: Omit<PointTransaction, 'id'>): Promise<string>;
  createStateHistory(history: Omit<TransactionStateHistoryRecord, 'id'>): Promise<string>;
  createSecurityAudit(audit: Omit<SecurityAuditRecord, 'id'>): Promise<string>;
  newId(prefix: string): string;
}

export interface VaultTransactionRunner {
  run<T>(fn: (tx: VaultTxContext) => Promise<T>): Promise<T>;
}

export class ConflictError extends Error {
  public readonly statusCode = 409;
  public readonly code: string;

  constructor(message: string, code = 'CONFLICT') {
    super(message);
    this.name = 'ConflictError';
    this.code = code;
  }
}

export class NotFoundError extends Error {
  public readonly statusCode = 404;
  public readonly code = 'NOT_FOUND';

  constructor(message: string) {
    super(message);
    this.name = 'NotFoundError';
  }
}

export class ServiceUnavailableError extends Error {
  public readonly statusCode = 503;
  public readonly code: string;

  constructor(message: string, code = 'SERVICE_SUSPENDED') {
    super(message);
    this.name = 'ServiceUnavailableError';
    this.code = code;
  }
}

export async function createAuthoritativeSubmission(params: {
  runner: VaultTransactionRunner;
  config?: PennyVaultRuntimeConfig;
  environment: EnvironmentMode;
  caller: {
    uid: string;
    email: string;
    displayName: string;
    emailVerified: boolean;
  };
  rawBody: unknown;
  requestId: string;
  existingSyntheticIds?: Set<string>;
}): Promise<{
  submission: TradeInSubmission;
  idempotentReplay: boolean;
  rateLimitRemaining: number;
}> {
  const cfg = params.config ?? DEFAULT_APP_CONFIG;
  if (cfg.maintenanceMode) {
    throw new ServiceUnavailableError(
      'Platform is currently in maintenance mode.',
      'MAINTENANCE_MODE'
    );
  }
  if (cfg.submissionsSuspended) {
    throw new ServiceUnavailableError(
      'New trade-in submissions are temporarily suspended by an administrator.',
      'SUBMISSIONS_SUSPENDED'
    );
  }

  const validated: ValidatedSubmissionPayload = validateBulkSubmissionInput(params.rawBody, {
    config: cfg,
    existingSyntheticIds: params.existingSyntheticIds,
  });

  const scopedIdempotencyKey = validated.idempotencyKey
    ? `sub_${params.caller.uid}_${validated.idempotencyKey}`
    : undefined;

  return params.runner.run(async (tx) => {
    if (scopedIdempotencyKey) {
      const existingIdemp = await tx.getIdempotency(scopedIdempotencyKey);
      if (existingIdemp) {
        const existingSub = await tx.getSubmission(existingIdemp.resourceId);
        if (existingSub) {
          return {
            submission: existingSub,
            idempotentReplay: true,
            rateLimitRemaining: cfg.dailySubmissionLimit,
          };
        }
      }
    }

    // 1. Read all rate-limit & user documents BEFORE any writes (Firestore transaction contract)
    const dailyKey = `submission_create:${params.caller.uid}`;
    const dailyPolicy = getRateLimitPolicy('submission_create', cfg);
    const bulkKey = `bulk_submission:${params.caller.uid}`;
    const bulkPolicy = getRateLimitPolicy('bulk_submission', cfg);

    const [currentDaily, currentBulk, existingUser] = await Promise.all([
      tx.getRateLimit(dailyKey),
      validated.mode === 'bulk' ? tx.getRateLimit(bulkKey) : Promise.resolve(null),
      tx.getUser(params.caller.uid),
    ]);

    const dailyEval = evaluateRateLimitWindow({
      currentState: currentDaily,
      policy: dailyPolicy,
      nowMs: tx.nowMs,
    });
    const bulkEval =
      validated.mode === 'bulk'
        ? evaluateRateLimitWindow({
            currentState: currentBulk,
            policy: bulkPolicy,
            nowMs: tx.nowMs,
          })
        : null;

    await tx.saveRateLimit(
      dailyKey,
      'submission_create',
      params.caller.uid,
      dailyPolicy.maxRequests,
      dailyEval.nextState
    );
    if (!dailyEval.allowed) {
      throw new RateLimitExceededError(dailyEval);
    }

    if (validated.mode === 'bulk' && bulkEval) {
      await tx.saveRateLimit(
        bulkKey,
        'bulk_submission',
        params.caller.uid,
        bulkPolicy.maxRequests,
        bulkEval.nextState
      );
      if (!bulkEval.allowed) {
        throw new RateLimitExceededError(bulkEval);
      }
    }

    // 2. Initialize or update user profile
    const baseUser: UserProfile = existingUser ?? {
      uid: params.caller.uid,
      displayName: params.caller.displayName || 'PennyVault Member',
      email: params.caller.email,
      preferredRewardCategory: 'retail',
      emailNotifications: true,
      role: 'member',
      availablePoints: 0,
      pendingPoints: 0,
      reservedPoints: 0,
      redeemedPoints: 0,
      reversedPoints: 0,
      fractionalRemainderHundredths: 0,
      lifetimeRecoveredCents: 0,
      totalSubmissions: 0,
      createdAtMs: tx.nowMs,
      updatedAtMs: tx.nowMs,
    };

    // 3. Authoritative financial calculation (estimate for pending display, remainder NOT consumed until reward_issued)
    const breakdown = calculateRecovery(
      validated.cards.map((c) => c.balanceCents),
      {
        priorRemainderHundredths: 0,
        rates: {
          tier1RatePercent: cfg.tier1RatePercent,
          tier2RatePercent: cfg.tier2RatePercent,
          tier3RatePercent: cfg.tier3RatePercent,
          minBalanceCents: cfg.minBalanceCents,
          maxBalanceCents: cfg.maxBalanceCents,
        },
      }
    );

    const submissionId = tx.newId('sub');
    const submission: TradeInSubmission = {
      id: submissionId,
      userId: params.caller.uid,
      userEmail: params.caller.email,
      userDisplayName: baseUser.displayName,
      mode: validated.mode,
      status: 'pending',
      lifecycleState: 'pending_verification',
      environment: params.environment,
      isSyntheticTest: true,
      cardCount: breakdown.cardCount,
      grossCents: breakdown.grossCents,
      recoveryRatePercent: breakdown.recoveryRatePercent,
      pennyPoints: breakdown.pennyPoints,
      pendingPointsReserved: breakdown.pennyPoints,
      exactPointsHundredths: breakdown.exactPointsHundredths,
      fractionalRemainderHundredths: breakdown.fractionalRemainderHundredths,
      platformRetainedCents: breakdown.platformRetainedCents,
      ...(validated.idempotencyKey ? { idempotencyKey: validated.idempotencyKey } : {}),
      cards: validated.cards,
      createdAtMs: tx.nowMs,
      updatedAtMs: tx.nowMs,
    };

    // 4. Ledger entry for pending reward obligation
    const ledgerOutcome = computeLedgerMutation(baseUser, {
      entryType: 'pending_reward',
      userId: params.caller.uid,
      submissionId,
      pointsDelta: 0,
      pendingDelta: breakdown.pennyPoints,
      reservedDelta: 0,
      redeemedDelta: 0,
      reversedDelta: 0,
      remainderHundredthsDelta: 0,
      recoveredCentsDelta: 0,
      submissionsCountDelta: 1,
      isSyntheticTest: true,
      environment: params.environment,
      idempotencyKey: scopedIdempotencyKey || `pending_${submissionId}`,
      actorUid: params.caller.uid,
      reason: `Synthetic ${validated.mode} submission logged (${breakdown.cardCount} cards).`,
      nowMs: tx.nowMs,
    });

    const updatedUser: UserProfile = {
      ...baseUser,
      ...ledgerOutcome.nextBalances,
      ...(validated.acceptedPolicyVersion
        ? { acceptedPolicyVersion: validated.acceptedPolicyVersion }
        : {}),
      updatedAtMs: tx.nowMs,
    };

    await tx.saveSubmission(submission);
    await tx.upsertUser(params.caller.uid, updatedUser);
    await tx.createLedgerEntry(ledgerOutcome.ledgerEntry);
    await tx.createStateHistory(
      buildStateTransitionAudit({
        submissionId,
        userId: params.caller.uid,
        previousState: 'submitted',
        newState: 'pending_verification',
        actorUid: params.caller.uid,
        actorRole: baseUser.role,
        reason: 'Synthetic submission validated and queued for verification.',
        environment: params.environment,
        nowMs: tx.nowMs,
      })
    );
    await tx.createSecurityAudit({
      actorUid: params.caller.uid,
      actorRole: baseUser.role,
      action: 'submission_created',
      targetPath: `submissions/${submissionId}`,
      summary: `Validated ${validated.mode} synthetic batch (${breakdown.cardCount} cards, ${breakdown.pennyPoints} pending pts).`,
      environment: params.environment,
      requestId: params.requestId,
      createdAtMs: tx.nowMs,
    });

    if (scopedIdempotencyKey) {
      await tx.saveIdempotency({
        key: scopedIdempotencyKey,
        userId: params.caller.uid,
        operation: 'submission_create',
        resourceId: submissionId,
        responsePayload: { submissionId },
        createdAtMs: tx.nowMs,
      });
    }

    return {
      submission,
      idempotentReplay: false,
      rateLimitRemaining: dailyEval.remaining,
    };
  });
}

export async function transitionAuthoritativeSubmission(params: {
  runner: VaultTransactionRunner;
  config?: PennyVaultRuntimeConfig;
  environment: EnvironmentMode;
  submissionId: string;
  targetState: TransactionLifecycleState;
  actor: {
    uid: string;
    role: UserRole;
  };
  reason: string;
  acquiredCardIndices?: number[];
  idempotencyKey?: string;
  requestId: string;
}): Promise<{
  submission: TradeInSubmission;
  idempotentReplay: boolean;
  ledgerEntryId?: string;
  transactionId?: string;
}> {
  const cfg = params.config ?? DEFAULT_APP_CONFIG;
  const cleanReason = params.reason.trim();
  if (!cleanReason) {
    throw new LedgerInvariantError('Lifecycle state transitions require a non-empty audit reason.');
  }

  return params.runner.run(async (tx) => {
    const idempKey = params.idempotencyKey
      ? `tx_${params.submissionId}_${params.targetState}_${params.idempotencyKey}`
      : undefined;

    if (idempKey) {
      const prior = await tx.getIdempotency(idempKey);
      if (prior) {
        const currentSub = await tx.getSubmission(params.submissionId);
        if (currentSub) {
          return {
            submission: currentSub,
            idempotentReplay: true,
          };
        }
      }
    }

    const submission = await tx.getSubmission(params.submissionId);
    if (!submission) {
      throw new NotFoundError(`Submission "${params.submissionId}" was not found.`);
    }

    const currentState: TransactionLifecycleState =
      submission.lifecycleState ??
      (submission.status === 'approved'
        ? 'reward_issued'
        : submission.status === 'rejected'
        ? 'rejected'
        : 'pending_verification');

    // Enforce transition matrix
    assertValidStateTransition(currentState, params.targetState);

    const user = await tx.getUser(submission.userId);
    if (!user) {
      throw new NotFoundError(`Owning user profile "${submission.userId}" was not found.`);
    }

    const balances = normalizeUserBalances(user);
    const currentPendingReserved =
      submission.pendingPointsReserved ?? submission.pennyPoints;

    // Recalculate tier if a subset of acquired cards was verified during acquisition/issuance
    let effectiveAcquiredIndices =
      submission.acquiredCardIndices ??
      submission.cards.map((_, idx) => idx);
    let effectiveAcquiredCount = submission.acquiredCardCount ?? submission.cardCount;
    let effectiveAcquiredGrossCents = submission.acquiredGrossCents ?? submission.grossCents;
    let effectiveRecoveryRate = submission.recoveryRatePercent;
    let effectivePoints = submission.pennyPoints;
    let effectiveRetainedCents = submission.platformRetainedCents;
    let effectiveExactHundredths =
      submission.exactPointsHundredths ?? submission.grossCents * submission.recoveryRatePercent;
    let effectiveRemainderAfter = balances.fractionalRemainderHundredths;
    let nextPendingReserved = currentPendingReserved;

    if (
      (params.targetState === 'acquired' || params.targetState === 'reward_issued') &&
      Array.isArray(params.acquiredCardIndices) &&
      params.acquiredCardIndices.length > 0
    ) {
      const uniqueIndices = Array.from(new Set(params.acquiredCardIndices)).filter(
        (idx) => Number.isInteger(idx) && idx >= 0 && idx < submission.cards.length
      );
      if (uniqueIndices.length === 0) {
        throw new LedgerInvariantError(
          'acquiredCardIndices contained no valid card indices for this submission.'
        );
      }
      effectiveAcquiredIndices = uniqueIndices;
      const acquiredBalances = uniqueIndices.map((idx) => submission.cards[idx].balanceCents);
      const calc = calculateRecovery(acquiredBalances, {
        priorRemainderHundredths:
          params.targetState === 'reward_issued' ? balances.fractionalRemainderHundredths : 0,
        rates: {
          tier1RatePercent: cfg.tier1RatePercent,
          tier2RatePercent: cfg.tier2RatePercent,
          tier3RatePercent: cfg.tier3RatePercent,
          minBalanceCents: cfg.minBalanceCents,
          maxBalanceCents: cfg.maxBalanceCents,
        },
      });
      effectiveAcquiredCount = calc.cardCount;
      effectiveAcquiredGrossCents = calc.grossCents;
      effectiveRecoveryRate = calc.recoveryRatePercent;
      effectivePoints = calc.pennyPoints;
      effectiveRetainedCents = calc.platformRetainedCents;
      effectiveExactHundredths = calc.exactPointsHundredths;
      if (params.targetState === 'reward_issued') {
        effectiveRemainderAfter = calc.fractionalRemainderHundredths;
      }
    } else if (params.targetState === 'reward_issued') {
      const acquiredBalances = effectiveAcquiredIndices.map(
        (idx) => submission.cards[idx]?.balanceCents ?? 0
      );
      const calc = calculateRecovery(acquiredBalances, {
        priorRemainderHundredths: balances.fractionalRemainderHundredths,
        rates: {
          tier1RatePercent: cfg.tier1RatePercent,
          tier2RatePercent: cfg.tier2RatePercent,
          tier3RatePercent: cfg.tier3RatePercent,
          minBalanceCents: cfg.minBalanceCents,
          maxBalanceCents: cfg.maxBalanceCents,
        },
      });
      effectivePoints = calc.pennyPoints;
      effectiveRetainedCents = calc.platformRetainedCents;
      effectiveExactHundredths = calc.exactPointsHundredths;
      effectiveRemainderAfter = calc.fractionalRemainderHundredths;
    }

    let ledgerEntryId: string | undefined;
    let transactionId: string | undefined;
    let nextUserBalances = balances;

    if (
      params.targetState === 'acquired' &&
      effectivePoints !== currentPendingReserved
    ) {
      const pendingDiff = effectivePoints - currentPendingReserved;
      const clampedDelta =
        pendingDiff < 0
          ? -Math.min(balances.pendingPoints, Math.abs(pendingDiff))
          : pendingDiff;
      if (clampedDelta !== 0) {
        const adjOutcome = computeLedgerMutation(balances, {
          entryType: clampedDelta < 0 ? 'reward_cancellation' : 'pending_reward',
          userId: submission.userId,
          submissionId: submission.id,
          pointsDelta: 0,
          pendingDelta: clampedDelta,
          reservedDelta: 0,
          redeemedDelta: 0,
          reversedDelta: 0,
          remainderHundredthsDelta: 0,
          recoveredCentsDelta: 0,
          submissionsCountDelta: 0,
          isSyntheticTest: true,
          environment: params.environment,
          idempotencyKey: idempKey || `acq_pending_${submission.id}`,
          actorUid: params.actor.uid,
          reason: `Adjusted pending estimate after partial acquisition (${effectiveAcquiredCount}/${submission.cardCount} cards).`,
          nowMs: tx.nowMs,
        });
        nextUserBalances = adjOutcome.nextBalances;
        ledgerEntryId = await tx.createLedgerEntry(adjOutcome.ledgerEntry);
      }
      nextPendingReserved = effectivePoints;
    } else if (params.targetState === 'reward_issued') {
      const remainderDelta = effectiveRemainderAfter - balances.fractionalRemainderHundredths;
      const pendingRelease = Math.min(balances.pendingPoints, currentPendingReserved);

      const ledgerOutcome = computeLedgerMutation(balances, {
        entryType: 'reward_issuance',
        userId: submission.userId,
        submissionId: submission.id,
        pointsDelta: effectivePoints,
        pendingDelta: -pendingRelease,
        reservedDelta: 0,
        redeemedDelta: 0,
        reversedDelta: 0,
        remainderHundredthsDelta: remainderDelta,
        recoveredCentsDelta: effectiveAcquiredGrossCents,
        submissionsCountDelta: 0,
        isSyntheticTest: true,
        environment: params.environment,
        idempotencyKey: idempKey || `issue_${submission.id}`,
        actorUid: params.actor.uid,
        reason: cleanReason,
        nowMs: tx.nowMs,
      });

      nextUserBalances = ledgerOutcome.nextBalances;
      nextPendingReserved = 0;
      ledgerEntryId = await tx.createLedgerEntry(ledgerOutcome.ledgerEntry);
      transactionId = await tx.createTransaction({
        userId: submission.userId,
        submissionId: submission.id,
        type: 'credit_recovery',
        ledgerType: 'reward_issuance',
        pointsDelta: effectivePoints,
        remainderDeltaHundredths: remainderDelta,
        balanceAfterPoints: nextUserBalances.availablePoints,
        grossCents: effectiveAcquiredGrossCents,
        isSyntheticTest: true,
        environment: params.environment,
        ...(idempKey ? { idempotencyKey: idempKey } : {}),
        note: cleanReason,
        createdBy: params.actor.uid,
        createdAtMs: tx.nowMs,
      });
    } else if (params.targetState === 'rejected' || params.targetState === 'cancelled') {
      const pendingRelease = Math.min(balances.pendingPoints, currentPendingReserved);
      if (pendingRelease > 0) {
        const ledgerOutcome = computeLedgerMutation(balances, {
          entryType: 'reward_cancellation',
          userId: submission.userId,
          submissionId: submission.id,
          pointsDelta: 0,
          pendingDelta: -pendingRelease,
          reservedDelta: 0,
          redeemedDelta: 0,
          reversedDelta: 0,
          remainderHundredthsDelta: 0,
          recoveredCentsDelta: 0,
          submissionsCountDelta: 0,
          isSyntheticTest: true,
          environment: params.environment,
          idempotencyKey: idempKey || `cancel_${submission.id}`,
          actorUid: params.actor.uid,
          reason: cleanReason,
          nowMs: tx.nowMs,
        });
        nextUserBalances = ledgerOutcome.nextBalances;
        nextPendingReserved = 0;
        ledgerEntryId = await tx.createLedgerEntry(ledgerOutcome.ledgerEntry);
      }
    } else if (params.targetState === 'reversed') {
      const pointsToReverse =
        currentState === 'reward_issued' || currentState === 'disputed'
          ? submission.pennyPoints
          : 0;
      const pendingRelease =
        pointsToReverse === 0 ? Math.min(balances.pendingPoints, currentPendingReserved) : 0;

      const ledgerOutcome = computeLedgerMutation(balances, {
        entryType: 'reward_reversal',
        userId: submission.userId,
        submissionId: submission.id,
        pointsDelta: -pointsToReverse,
        pendingDelta: -pendingRelease,
        reservedDelta: 0,
        redeemedDelta: 0,
        reversedDelta: pointsToReverse,
        remainderHundredthsDelta: 0,
        recoveredCentsDelta: pointsToReverse > 0 ? -effectiveAcquiredGrossCents : 0,
        submissionsCountDelta: 0,
        isSyntheticTest: true,
        environment: params.environment,
        idempotencyKey: idempKey || `reverse_${submission.id}`,
        actorUid: params.actor.uid,
        reason: cleanReason,
        nowMs: tx.nowMs,
      });
      nextUserBalances = ledgerOutcome.nextBalances;
      nextPendingReserved = 0;
      ledgerEntryId = await tx.createLedgerEntry(ledgerOutcome.ledgerEntry);

      if (pointsToReverse > 0) {
        transactionId = await tx.createTransaction({
          userId: submission.userId,
          submissionId: submission.id,
          type: 'reversal',
          ledgerType: 'reward_reversal',
          pointsDelta: -pointsToReverse,
          balanceAfterPoints: nextUserBalances.availablePoints,
          grossCents: effectiveAcquiredGrossCents,
          isSyntheticTest: true,
          environment: params.environment,
          ...(idempKey ? { idempotencyKey: idempKey } : {}),
          note: cleanReason,
          createdBy: params.actor.uid,
          createdAtMs: tx.nowMs,
        });
      }
    }

    const updatedSubmission: TradeInSubmission = {
      ...submission,
      status: mapLifecycleToSummaryStatus(params.targetState),
      lifecycleState: params.targetState,
      acquiredCardCount: effectiveAcquiredCount,
      acquiredCardIndices: effectiveAcquiredIndices,
      acquiredGrossCents: effectiveAcquiredGrossCents,
      recoveryRatePercent: effectiveRecoveryRate,
      pennyPoints: effectivePoints,
      pendingPointsReserved: nextPendingReserved,
      exactPointsHundredths: effectiveExactHundredths,
      fractionalRemainderHundredths: effectiveRemainderAfter,
      platformRetainedCents: effectiveRetainedCents,
      reviewNote: cleanReason,
      reviewedBy: params.actor.uid,
      updatedAtMs: tx.nowMs,
    };

    const updatedUser: UserProfile = {
      ...user,
      ...nextUserBalances,
      updatedAtMs: tx.nowMs,
    };

    await tx.saveSubmission(updatedSubmission);
    await tx.upsertUser(submission.userId, updatedUser);
    await tx.createStateHistory(
      buildStateTransitionAudit({
        submissionId: submission.id,
        userId: submission.userId,
        previousState: currentState,
        newState: params.targetState,
        actorUid: params.actor.uid,
        actorRole: params.actor.role,
        reason: cleanReason,
        txId: transactionId,
        environment: params.environment,
        nowMs: tx.nowMs,
      })
    );
    await tx.createSecurityAudit({
      actorUid: params.actor.uid,
      actorRole: params.actor.role,
      action: `lifecycle_${params.targetState}`,
      targetPath: `submissions/${submission.id}`,
      summary: `Transitioned synthetic submission ${submission.id} from ${currentState} to ${params.targetState}.`,
      environment: params.environment,
      requestId: params.requestId,
      createdAtMs: tx.nowMs,
    });

    if (idempKey) {
      await tx.saveIdempotency({
        key: idempKey,
        userId: params.actor.uid,
        operation: 'lifecycle_transition',
        resourceId: submission.id,
        responsePayload: {
          submissionId: submission.id,
          lifecycleState: params.targetState,
          ...(ledgerEntryId ? { ledgerEntryId } : {}),
          ...(transactionId ? { transactionId } : {}),
        },
        createdAtMs: tx.nowMs,
      });
    }

    return {
      submission: updatedSubmission,
      idempotentReplay: false,
      ledgerEntryId,
      transactionId,
    };
  });
}
