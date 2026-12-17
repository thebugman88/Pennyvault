import type {
  EnvironmentMode,
  LedgerEntryType,
} from '../../src/lib/validationConstants.ts';

export interface UserBalanceSnapshot {
  availablePoints: number;
  pendingPoints: number;
  reservedPoints: number;
  redeemedPoints: number;
  reversedPoints: number;
  fractionalRemainderHundredths: number;
  lifetimeRecoveredCents: number;
  totalSubmissions: number;
}

export interface LedgerMutationInput {
  entryType: LedgerEntryType;
  userId: string;
  submissionId?: string;
  pointsDelta: number;
  pendingDelta: number;
  reservedDelta: number;
  redeemedDelta: number;
  reversedDelta: number;
  remainderHundredthsDelta: number;
  recoveredCentsDelta: number;
  submissionsCountDelta: number;
  isSyntheticTest: true;
  environment: EnvironmentMode;
  idempotencyKey: string;
  actorUid: string;
  reason: string;
  nowMs?: number;
}

export interface ComputedLedgerOutcome {
  nextBalances: UserBalanceSnapshot;
  ledgerEntry: {
    userId: string;
    submissionId?: string;
    entryType: LedgerEntryType;
    pointsDelta: number;
    pendingDelta: number;
    reservedDelta: number;
    redeemedDelta: number;
    reversedDelta: number;
    remainderHundredthsDelta: number;
    availablePointsAfter: number;
    pendingPointsAfter: number;
    reservedPointsAfter: number;
    redeemedPointsAfter: number;
    reversedPointsAfter: number;
    fractionalRemainderHundredthsAfter: number;
    isSyntheticTest: true;
    environment: EnvironmentMode;
    idempotencyKey: string;
    actorUid: string;
    reason: string;
    createdAtMs: number;
  };
}

export class LedgerInvariantError extends Error {
  public readonly statusCode = 409;
  public readonly code = 'LEDGER_INVARIANT_VIOLATION';

  constructor(message: string) {
    super(message);
    this.name = 'LedgerInvariantError';
  }
}

export function normalizeUserBalances(raw?: Partial<UserBalanceSnapshot>): UserBalanceSnapshot {
  return {
    availablePoints: Number.isInteger(raw?.availablePoints) ? Number(raw?.availablePoints) : 0,
    pendingPoints: Number.isInteger(raw?.pendingPoints) ? Number(raw?.pendingPoints) : 0,
    reservedPoints: Number.isInteger(raw?.reservedPoints) ? Number(raw?.reservedPoints) : 0,
    redeemedPoints: Number.isInteger(raw?.redeemedPoints) ? Number(raw?.redeemedPoints) : 0,
    reversedPoints: Number.isInteger(raw?.reversedPoints) ? Number(raw?.reversedPoints) : 0,
    fractionalRemainderHundredths: Number.isInteger(raw?.fractionalRemainderHundredths)
      ? Number(raw?.fractionalRemainderHundredths)
      : 0,
    lifetimeRecoveredCents: Number.isInteger(raw?.lifetimeRecoveredCents)
      ? Number(raw?.lifetimeRecoveredCents)
      : 0,
    totalSubmissions: Number.isInteger(raw?.totalSubmissions) ? Number(raw?.totalSubmissions) : 0,
  };
}

export function computeLedgerMutation(
  currentRaw: Partial<UserBalanceSnapshot>,
  input: LedgerMutationInput
): ComputedLedgerOutcome {
  if (input.isSyntheticTest !== true) {
    throw new LedgerInvariantError(
      'Sandbox boundary violation: synthetic-only mode requires isSyntheticTest === true.'
    );
  }
  if (!input.idempotencyKey || input.idempotencyKey.trim().length < 3) {
    throw new LedgerInvariantError('Ledger mutation requires a valid idempotencyKey.');
  }
  const cleanReason = input.reason.trim();
  if (!cleanReason) {
    throw new LedgerInvariantError('Ledger mutation requires an audit reason.');
  }

  const intFields: Array<[string, number]> = [
    ['pointsDelta', input.pointsDelta],
    ['pendingDelta', input.pendingDelta],
    ['reservedDelta', input.reservedDelta],
    ['redeemedDelta', input.redeemedDelta],
    ['reversedDelta', input.reversedDelta],
    ['remainderHundredthsDelta', input.remainderHundredthsDelta],
    ['recoveredCentsDelta', input.recoveredCentsDelta],
    ['submissionsCountDelta', input.submissionsCountDelta],
  ];
  for (const [name, value] of intFields) {
    if (!Number.isInteger(value) || Number.isNaN(value)) {
      throw new LedgerInvariantError(`Ledger field "${name}" must be an integer.`);
    }
  }

  const current = normalizeUserBalances(currentRaw);

  const nextBalances: UserBalanceSnapshot = {
    availablePoints: current.availablePoints + input.pointsDelta,
    pendingPoints: current.pendingPoints + input.pendingDelta,
    reservedPoints: current.reservedPoints + input.reservedDelta,
    redeemedPoints: current.redeemedPoints + input.redeemedDelta,
    reversedPoints: current.reversedPoints + input.reversedDelta,
    fractionalRemainderHundredths:
      current.fractionalRemainderHundredths + input.remainderHundredthsDelta,
    lifetimeRecoveredCents: Math.max(
      0,
      current.lifetimeRecoveredCents + input.recoveredCentsDelta
    ),
    totalSubmissions: Math.max(0, current.totalSubmissions + input.submissionsCountDelta),
  };

  if (nextBalances.availablePoints < 0) {
    throw new LedgerInvariantError(
      `Insufficient available Penny Points (${current.availablePoints} available, delta ${input.pointsDelta}).`
    );
  }
  if (nextBalances.pendingPoints < 0) {
    throw new LedgerInvariantError(
      `Pending Penny Points cannot become negative (${current.pendingPoints} pending, delta ${input.pendingDelta}).`
    );
  }
  if (nextBalances.reservedPoints < 0) {
    throw new LedgerInvariantError(
      `Reserved Penny Points cannot become negative (${current.reservedPoints} reserved, delta ${input.reservedDelta}).`
    );
  }
  if (nextBalances.redeemedPoints < 0 || nextBalances.reversedPoints < 0) {
    throw new LedgerInvariantError('Cumulative redeemed/reversed points cannot become negative.');
  }
  if (
    nextBalances.fractionalRemainderHundredths < 0 ||
    nextBalances.fractionalRemainderHundredths >= 100
  ) {
    throw new LedgerInvariantError(
      `Fractional remainder hundredths out of bounds [0..99]: ${nextBalances.fractionalRemainderHundredths}.`
    );
  }

  return {
    nextBalances,
    ledgerEntry: {
      userId: input.userId,
      ...(input.submissionId ? { submissionId: input.submissionId } : {}),
      entryType: input.entryType,
      pointsDelta: input.pointsDelta,
      pendingDelta: input.pendingDelta,
      reservedDelta: input.reservedDelta,
      redeemedDelta: input.redeemedDelta,
      reversedDelta: input.reversedDelta,
      remainderHundredthsDelta: input.remainderHundredthsDelta,
      availablePointsAfter: nextBalances.availablePoints,
      pendingPointsAfter: nextBalances.pendingPoints,
      reservedPointsAfter: nextBalances.reservedPoints,
      redeemedPointsAfter: nextBalances.redeemedPoints,
      reversedPointsAfter: nextBalances.reversedPoints,
      fractionalRemainderHundredthsAfter: nextBalances.fractionalRemainderHundredths,
      isSyntheticTest: true,
      environment: input.environment,
      idempotencyKey: input.idempotencyKey,
      actorUid: input.actorUid,
      reason: cleanReason,
      createdAtMs: input.nowMs ?? Date.now(),
    },
  };
}

export function computeRewardReservationMutation(
  currentRaw: Partial<UserBalanceSnapshot>,
  params: {
    userId: string;
    pointsToReserve: number;
    environment: EnvironmentMode;
    idempotencyKey: string;
    actorUid: string;
    reason: string;
    nowMs?: number;
  }
): ComputedLedgerOutcome {
  if (!Number.isInteger(params.pointsToReserve) || params.pointsToReserve <= 0) {
    throw new LedgerInvariantError('pointsToReserve must be a positive integer.');
  }
  return computeLedgerMutation(currentRaw, {
    entryType: 'reward_reservation',
    userId: params.userId,
    pointsDelta: -params.pointsToReserve,
    pendingDelta: 0,
    reservedDelta: params.pointsToReserve,
    redeemedDelta: 0,
    reversedDelta: 0,
    remainderHundredthsDelta: 0,
    recoveredCentsDelta: 0,
    submissionsCountDelta: 0,
    isSyntheticTest: true,
    environment: params.environment,
    idempotencyKey: params.idempotencyKey,
    actorUid: params.actorUid,
    reason: params.reason,
    nowMs: params.nowMs,
  });
}

export function computeRewardRedemptionMutation(
  currentRaw: Partial<UserBalanceSnapshot>,
  params: {
    userId: string;
    pointsToRedeem: number;
    environment: EnvironmentMode;
    idempotencyKey: string;
    actorUid: string;
    reason: string;
    nowMs?: number;
  }
): ComputedLedgerOutcome {
  if (!Number.isInteger(params.pointsToRedeem) || params.pointsToRedeem <= 0) {
    throw new LedgerInvariantError('pointsToRedeem must be a positive integer.');
  }
  return computeLedgerMutation(currentRaw, {
    entryType: 'reward_redemption',
    userId: params.userId,
    pointsDelta: 0,
    pendingDelta: 0,
    reservedDelta: -params.pointsToRedeem,
    redeemedDelta: params.pointsToRedeem,
    reversedDelta: 0,
    remainderHundredthsDelta: 0,
    recoveredCentsDelta: 0,
    submissionsCountDelta: 0,
    isSyntheticTest: true,
    environment: params.environment,
    idempotencyKey: params.idempotencyKey,
    actorUid: params.actorUid,
    reason: params.reason,
    nowMs: params.nowMs,
  });
}

export function reconcileLedgerEntries(
  entries: Array<{
    pointsDelta: number;
    pendingDelta: number;
    reservedDelta: number;
    redeemedDelta: number;
    reversedDelta: number;
    remainderHundredthsDelta: number;
  }>
): {
  availablePoints: number;
  pendingPoints: number;
  reservedPoints: number;
  redeemedPoints: number;
  reversedPoints: number;
  fractionalRemainderHundredths: number;
} {
  return entries.reduce(
    (acc, entry) => ({
      availablePoints: acc.availablePoints + entry.pointsDelta,
      pendingPoints: acc.pendingPoints + entry.pendingDelta,
      reservedPoints: acc.reservedPoints + entry.reservedDelta,
      redeemedPoints: acc.redeemedPoints + entry.redeemedDelta,
      reversedPoints: acc.reversedPoints + entry.reversedDelta,
      fractionalRemainderHundredths:
        acc.fractionalRemainderHundredths + entry.remainderHundredthsDelta,
    }),
    {
      availablePoints: 0,
      pendingPoints: 0,
      reservedPoints: 0,
      redeemedPoints: 0,
      reversedPoints: 0,
      fractionalRemainderHundredths: 0,
    }
  );
}
