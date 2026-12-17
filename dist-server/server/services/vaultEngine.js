import crypto from 'node:crypto';
import { DEFAULT_APP_CONFIG } from '../../src/lib/appConfig.js';
import { calculateRecovery } from '../../src/lib/pennyMath.js';
import { validateBulkSubmissionInput, } from '../validators/submissionValidator.js';
import { buildDuplicateRegistryKey, canReuseDuplicateRecord, } from './duplicateRegistryService.js';
import { computeLedgerMutation, LedgerInvariantError, normalizeUserBalances, } from './ledgerService.js';
import { evaluateRateLimitWindow, getRateLimitPolicy, RateLimitExceededError, } from './rateLimitService.js';
import { assertValidStateTransition, buildStateTransitionAudit, mapLifecycleToSummaryStatus, } from './transactionStateMachine.js';
export class ConflictError extends Error {
    statusCode = 409;
    code;
    constructor(message, code = 'CONFLICT') {
        super(message);
        this.name = 'ConflictError';
        this.code = code;
    }
}
export class NotFoundError extends Error {
    statusCode = 404;
    code = 'NOT_FOUND';
    constructor(message) {
        super(message);
        this.name = 'NotFoundError';
    }
}
export class ServiceUnavailableError extends Error {
    statusCode = 503;
    code;
    constructor(message, code = 'SERVICE_SUSPENDED') {
        super(message);
        this.name = 'ServiceUnavailableError';
        this.code = code;
    }
}
function stableSortValue(value) {
    if (Array.isArray(value)) {
        return value.map((item) => stableSortValue(item));
    }
    if (value && typeof value === 'object') {
        const sorted = {};
        for (const key of Object.keys(value).sort()) {
            const entry = value[key];
            if (entry !== undefined) {
                sorted[key] = stableSortValue(entry);
            }
        }
        return sorted;
    }
    return value;
}
export function computeCanonicalPayloadHash(payload) {
    const canonicalJson = JSON.stringify(stableSortValue(payload));
    return crypto.createHash('sha256').update(canonicalJson).digest('hex');
}
export async function createAuthoritativeSubmission(params) {
    const cfg = params.config ?? DEFAULT_APP_CONFIG;
    if (cfg.maintenanceMode) {
        throw new ServiceUnavailableError('Platform is currently in maintenance mode.', 'MAINTENANCE_MODE');
    }
    if (cfg.submissionsSuspended) {
        throw new ServiceUnavailableError('New trade-in submissions are temporarily suspended by an administrator.', 'SUBMISSIONS_SUSPENDED');
    }
    const validated = validateBulkSubmissionInput(params.rawBody, {
        config: cfg,
        existingSyntheticIds: params.existingSyntheticIds,
    });
    const scopedIdempotencyKey = validated.idempotencyKey
        ? `sub_${params.environment}_${params.caller.uid}_${validated.idempotencyKey}`
        : undefined;
    const requestPayloadHash = computeCanonicalPayloadHash({
        environment: params.environment,
        mode: validated.mode,
        cards: validated.cards,
    });
    const cardLocks = validated.cards.map((card) => ({
        card,
        ...buildDuplicateRegistryKey(params.environment, card.testLabel),
    }));
    return params.runner.run(async (tx) => {
        // 1. Check idempotency key & payload hash consistency first
        if (scopedIdempotencyKey) {
            const existingIdemp = await tx.getIdempotency(scopedIdempotencyKey);
            if (existingIdemp) {
                if (existingIdemp.payloadHash && existingIdemp.payloadHash !== requestPayloadHash) {
                    throw new ConflictError('Idempotency key was previously used with a different submission payload.', 'IDEMPOTENCY_KEY_CONFLICT');
                }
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
        // 2. Read ALL rate-limit, user, and duplicateRegistry documents BEFORE any writes
        const dailyKey = `submission_create:${params.caller.uid}`;
        const dailyPolicy = getRateLimitPolicy('submission_create', cfg);
        const bulkKey = `bulk_submission:${params.caller.uid}`;
        const bulkPolicy = getRateLimitPolicy('bulk_submission', cfg);
        const [currentDaily, currentBulk, existingUser, existingDuplicateDocs] = await Promise.all([
            tx.getRateLimit(dailyKey),
            validated.mode === 'bulk' ? tx.getRateLimit(bulkKey) : Promise.resolve(null),
            tx.getUser(params.caller.uid),
            Promise.all(cardLocks.map((lock) => tx.getDuplicateRecord(lock.registryId))),
        ]);
        for (let i = 0; i < existingDuplicateDocs.length; i += 1) {
            const dup = existingDuplicateDocs[i];
            if (!canReuseDuplicateRecord(dup)) {
                throw new ConflictError(`Synthetic card identifier "${cardLocks[i].card.testLabel}" is already locked by another ${dup?.status ?? 'active'} submission.`, 'DUPLICATE_SYNTHETIC_CARD');
            }
        }
        const dailyEval = evaluateRateLimitWindow({
            currentState: currentDaily,
            policy: dailyPolicy,
            nowMs: tx.nowMs,
        });
        const bulkEval = validated.mode === 'bulk'
            ? evaluateRateLimitWindow({
                currentState: currentBulk,
                policy: bulkPolicy,
                nowMs: tx.nowMs,
            })
            : null;
        await tx.saveRateLimit(dailyKey, 'submission_create', params.caller.uid, dailyPolicy.maxRequests, dailyEval.nextState);
        if (!dailyEval.allowed) {
            throw new RateLimitExceededError(dailyEval);
        }
        if (validated.mode === 'bulk' && bulkEval) {
            await tx.saveRateLimit(bulkKey, 'bulk_submission', params.caller.uid, bulkPolicy.maxRequests, bulkEval.nextState);
            if (!bulkEval.allowed) {
                throw new RateLimitExceededError(bulkEval);
            }
        }
        // 3. Initialize or update user profile
        const baseUser = existingUser ?? {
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
        // 4. Authoritative financial calculation (fractional remainder NOT consumed until reward_issued)
        const breakdown = calculateRecovery(validated.cards.map((c) => c.balanceCents), {
            priorRemainderHundredths: 0,
            rates: {
                tier1RatePercent: cfg.tier1RatePercent,
                tier2RatePercent: cfg.tier2RatePercent,
                tier3RatePercent: cfg.tier3RatePercent,
                minBalanceCents: cfg.minBalanceCents,
                maxBalanceCents: cfg.maxBalanceCents,
            },
        });
        const submissionId = tx.newId('sub');
        const submission = {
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
        // 5. Ledger entry for pending reward obligation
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
        const updatedUser = {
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
        for (const lock of cardLocks) {
            await tx.saveDuplicateRecord({
                id: lock.registryId,
                environment: params.environment,
                cardFingerprint: lock.cardFingerprint,
                testLabelNormalized: lock.testLabelNormalized,
                merchant: lock.card.merchant,
                submissionId,
                userId: params.caller.uid,
                status: 'active',
                createdAtMs: tx.nowMs,
                updatedAtMs: tx.nowMs,
            });
        }
        await tx.createStateHistory(buildStateTransitionAudit({
            submissionId,
            userId: params.caller.uid,
            previousState: 'submitted',
            newState: 'pending_verification',
            actorUid: params.caller.uid,
            actorRole: baseUser.role,
            reason: 'Synthetic submission validated and queued for verification.',
            environment: params.environment,
            nowMs: tx.nowMs,
        }));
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
                payloadHash: requestPayloadHash,
                environment: params.environment,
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
export async function transitionAuthoritativeSubmission(params) {
    const cfg = params.config ?? DEFAULT_APP_CONFIG;
    const cleanReason = params.reason.trim();
    if (!cleanReason) {
        throw new LedgerInvariantError('Lifecycle state transitions require a non-empty audit reason.');
    }
    const normalizedIndices = Array.isArray(params.acquiredCardIndices)
        ? Array.from(new Set(params.acquiredCardIndices)).sort((a, b) => a - b)
        : undefined;
    const requestPayloadHash = computeCanonicalPayloadHash({
        environment: params.environment,
        submissionId: params.submissionId,
        targetState: params.targetState,
        acquiredCardIndices: normalizedIndices ?? null,
    });
    return params.runner.run(async (tx) => {
        const idempKey = params.idempotencyKey
            ? `tx_${params.environment}_${params.submissionId}_${params.targetState}_${params.idempotencyKey}`
            : undefined;
        if (idempKey) {
            const prior = await tx.getIdempotency(idempKey);
            if (prior) {
                if (prior.payloadHash && prior.payloadHash !== requestPayloadHash) {
                    throw new ConflictError('Idempotency key was previously used with different transition parameters.', 'IDEMPOTENCY_KEY_CONFLICT');
                }
                const currentSub = await tx.getSubmission(params.submissionId);
                if (currentSub) {
                    return {
                        submission: currentSub,
                        idempotentReplay: true,
                    };
                }
            }
        }
        // 1. Read submission, owning user, AND duplicate locks BEFORE any writes
        const submission = await tx.getSubmission(params.submissionId);
        if (!submission) {
            throw new NotFoundError(`Submission "${params.submissionId}" was not found.`);
        }
        const currentState = submission.lifecycleState ??
            (submission.status === 'approved'
                ? 'reward_issued'
                : submission.status === 'rejected'
                    ? 'rejected'
                    : 'pending_verification');
        // Enforce transition matrix
        assertValidStateTransition(currentState, params.targetState);
        const cardLockKeys = submission.cards.map((card, idx) => ({
            idx,
            card,
            ...buildDuplicateRegistryKey(submission.environment ?? params.environment, card.testLabel),
        }));
        const [user, existingLocks] = await Promise.all([
            tx.getUser(submission.userId),
            Promise.all(cardLockKeys.map((k) => tx.getDuplicateRecord(k.registryId))),
        ]);
        if (!user) {
            throw new NotFoundError(`Owning user profile "${submission.userId}" was not found.`);
        }
        const balances = normalizeUserBalances(user);
        const currentPendingReserved = submission.pendingPointsReserved ?? submission.pennyPoints;
        // Recalculate tier if a subset of acquired cards was verified during acquisition/issuance
        let effectiveAcquiredIndices = submission.acquiredCardIndices ??
            submission.cards.map((_, idx) => idx);
        let effectiveAcquiredCount = submission.acquiredCardCount ?? submission.cardCount;
        let effectiveAcquiredGrossCents = submission.acquiredGrossCents ?? submission.grossCents;
        let effectiveRecoveryRate = submission.recoveryRatePercent;
        let effectivePoints = submission.pennyPoints;
        let effectiveRetainedCents = submission.platformRetainedCents;
        let effectiveExactHundredths = submission.exactPointsHundredths ?? submission.grossCents * submission.recoveryRatePercent;
        let effectiveRemainderAfter = balances.fractionalRemainderHundredths;
        let nextPendingReserved = currentPendingReserved;
        if ((params.targetState === 'acquired' || params.targetState === 'reward_issued') &&
            Array.isArray(params.acquiredCardIndices) &&
            params.acquiredCardIndices.length > 0) {
            const uniqueIndices = Array.from(new Set(params.acquiredCardIndices)).filter((idx) => Number.isInteger(idx) && idx >= 0 && idx < submission.cards.length);
            if (uniqueIndices.length === 0) {
                throw new LedgerInvariantError('acquiredCardIndices contained no valid card indices for this submission.');
            }
            effectiveAcquiredIndices = uniqueIndices;
            const acquiredBalances = uniqueIndices.map((idx) => submission.cards[idx].balanceCents);
            const calc = calculateRecovery(acquiredBalances, {
                priorRemainderHundredths: params.targetState === 'reward_issued' ? balances.fractionalRemainderHundredths : 0,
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
        }
        else if (params.targetState === 'reward_issued') {
            const acquiredBalances = effectiveAcquiredIndices.map((idx) => submission.cards[idx]?.balanceCents ?? 0);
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
        let ledgerEntryId;
        let transactionId;
        let nextUserBalances = balances;
        if (params.targetState === 'acquired' &&
            effectivePoints !== currentPendingReserved) {
            const pendingDiff = effectivePoints - currentPendingReserved;
            const clampedDelta = pendingDiff < 0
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
        }
        else if (params.targetState === 'reward_issued') {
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
        }
        else if (params.targetState === 'rejected' || params.targetState === 'cancelled') {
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
        }
        else if (params.targetState === 'reversed') {
            const pointsToReverse = currentState === 'reward_issued' || currentState === 'disputed'
                ? submission.pennyPoints
                : 0;
            const pendingRelease = pointsToReverse === 0 ? Math.min(balances.pendingPoints, currentPendingReserved) : 0;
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
        // Update duplicateRegistry locks when cards are rejected/cancelled/reversed/partially acquired/issued
        const acquiredSet = new Set(effectiveAcquiredIndices);
        for (let i = 0; i < cardLockKeys.length; i += 1) {
            const existingLock = existingLocks[i];
            if (existingLock && existingLock.submissionId !== submission.id) {
                continue;
            }
            const keyInfo = cardLockKeys[i];
            let nextDupStatus = null;
            if (params.targetState === 'rejected' ||
                params.targetState === 'cancelled' ||
                params.targetState === 'reversed') {
                nextDupStatus = 'released';
            }
            else if (params.targetState === 'acquired') {
                nextDupStatus = acquiredSet.has(keyInfo.idx) ? 'active' : 'released';
            }
            else if (params.targetState === 'reward_issued') {
                nextDupStatus = acquiredSet.has(keyInfo.idx) ? 'issued' : 'released';
            }
            if (nextDupStatus && existingLock) {
                await tx.saveDuplicateRecord({
                    ...existingLock,
                    status: nextDupStatus,
                    updatedAtMs: tx.nowMs,
                });
            }
        }
        const updatedSubmission = {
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
        const updatedUser = {
            ...user,
            ...nextUserBalances,
            updatedAtMs: tx.nowMs,
        };
        await tx.saveSubmission(updatedSubmission);
        await tx.upsertUser(submission.userId, updatedUser);
        await tx.createStateHistory(buildStateTransitionAudit({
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
        }));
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
                payloadHash: requestPayloadHash,
                environment: params.environment,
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
//# sourceMappingURL=vaultEngine.js.map