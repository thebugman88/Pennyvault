import { FieldValue, type Firestore, Timestamp } from 'firebase-admin/firestore';
import {
  type EnvironmentMode,
  type LedgerEntryType,
  type RewardCategory,
  type TransactionLifecycleState,
  type UserRole,
  VALIDATION_LIMITS,
} from '../../src/lib/validationConstants.ts';
import type {
  DuplicateRegistryRecord,
  LedgerEntryRecord,
  PointTransaction,
  SecurityAuditRecord,
  TradeInCard,
  TradeInSubmission,
  TransactionStateHistoryRecord,
  UserProfile,
} from '../../src/types/pennyvault.ts';
import type { RateLimitCounterState, RateLimitScope } from '../services/rateLimitService.ts';
import type {
  IdempotencyRecord,
  VaultTransactionRunner,
  VaultTxContext,
} from '../services/vaultEngine.ts';

function toMs(value: unknown, fallback: number): number {
  if (value instanceof Timestamp) return value.toMillis();
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  return fallback;
}

export function mapFirestoreUser(data: Record<string, unknown>, uid: string): UserProfile {
  return {
    uid: String(data.uid ?? uid),
    displayName: String(data.displayName ?? 'Member'),
    email: String(data.email ?? ''),
    photoURL: typeof data.photoURL === 'string' && data.photoURL ? data.photoURL : undefined,
    preferredRewardCategory: VALIDATION_LIMITS.REWARD_CATEGORIES.includes(
      data.preferredRewardCategory as RewardCategory
    )
      ? (data.preferredRewardCategory as RewardCategory)
      : 'retail',
    emailNotifications: Boolean(data.emailNotifications ?? true),
    role: (typeof data.role === 'string' ? data.role : 'member') as UserRole,
    availablePoints: Number(data.availablePoints ?? 0),
    pendingPoints: Number(data.pendingPoints ?? 0),
    reservedPoints: Number(data.reservedPoints ?? 0),
    redeemedPoints: Number(data.redeemedPoints ?? 0),
    reversedPoints: Number(data.reversedPoints ?? 0),
    fractionalRemainderHundredths: Number(data.fractionalRemainderHundredths ?? 0),
    lifetimeRecoveredCents: Number(data.lifetimeRecoveredCents ?? 0),
    totalSubmissions: Number(data.totalSubmissions ?? 0),
    acceptedPolicyVersion:
      typeof data.acceptedPolicyVersion === 'string' ? data.acceptedPolicyVersion : undefined,
    createdAtMs: toMs(data.createdAt, Date.now()),
    updatedAtMs: toMs(data.updatedAt, Date.now()),
  };
}

export function mapFirestoreSubmission(
  data: Record<string, unknown>,
  id: string
): TradeInSubmission {
  const rawCards = Array.isArray(data.cards) ? data.cards : [];
  const cards: TradeInCard[] = rawCards.map((item) => {
    const rec = item as Record<string, unknown>;
    return {
      ...(typeof rec.category === 'string'
        ? { category: rec.category as RewardCategory }
        : {}),
      merchant: String(rec.merchant ?? ''),
      testLabel: String(rec.testLabel ?? ''),
      balanceCents: Number(rec.balanceCents ?? 0),
    };
  });

  return {
    id: String(data.id ?? id),
    userId: String(data.userId ?? ''),
    userEmail: String(data.userEmail ?? ''),
    userDisplayName: String(data.userDisplayName ?? 'Member'),
    mode: data.mode === 'bulk' ? 'bulk' : 'individual',
    status: (data.status as TradeInSubmission['status']) ?? 'pending',
    lifecycleState:
      typeof data.lifecycleState === 'string'
        ? (data.lifecycleState as TransactionLifecycleState)
        : undefined,
    environment:
      typeof data.environment === 'string'
        ? (data.environment as EnvironmentMode)
        : 'sandbox',
    isSyntheticTest: true,
    cardCount: Number(data.cardCount ?? cards.length),
    acquiredCardCount:
      typeof data.acquiredCardCount === 'number' ? data.acquiredCardCount : undefined,
    acquiredCardIndices: Array.isArray(data.acquiredCardIndices)
      ? (data.acquiredCardIndices as number[])
      : undefined,
    grossCents: Number(data.grossCents ?? 0),
    acquiredGrossCents:
      typeof data.acquiredGrossCents === 'number' ? data.acquiredGrossCents : undefined,
    recoveryRatePercent: Number(data.recoveryRatePercent ?? 70),
    pennyPoints: Number(data.pennyPoints ?? 0),
    pendingPointsReserved:
      typeof data.pendingPointsReserved === 'number'
        ? data.pendingPointsReserved
        : undefined,
    exactPointsHundredths:
      typeof data.exactPointsHundredths === 'number'
        ? data.exactPointsHundredths
        : undefined,
    fractionalRemainderHundredths:
      typeof data.fractionalRemainderHundredths === 'number'
        ? data.fractionalRemainderHundredths
        : undefined,
    platformRetainedCents: Number(data.platformRetainedCents ?? 0),
    idempotencyKey:
      typeof data.idempotencyKey === 'string' ? data.idempotencyKey : undefined,
    cards,
    reviewNote: typeof data.reviewNote === 'string' ? data.reviewNote : undefined,
    reviewedBy: typeof data.reviewedBy === 'string' ? data.reviewedBy : undefined,
    createdAtMs: toMs(data.createdAt, Date.now()),
    updatedAtMs: toMs(data.updatedAt, Date.now()),
  };
}

export class FirestoreVaultAdapter implements VaultTransactionRunner {
  private readonly db: Firestore;

  constructor(db: Firestore) {
    this.db = db;
  }

  run<T>(fn: (tx: VaultTxContext) => Promise<T>): Promise<T> {
    const db = this.db;
    return db.runTransaction(async (fsTx) => {
      const nowMs = Date.now();
      const ctx: VaultTxContext = {
        nowMs,
        newId: (prefix: string) => `${prefix}_${db.collection('_ids').doc().id}`,

        async getUser(uid: string): Promise<UserProfile | null> {
          const snap = await fsTx.get(db.collection('users').doc(uid));
          if (!snap.exists) return null;
          return mapFirestoreUser(snap.data() as Record<string, unknown>, uid);
        },

        async upsertUser(uid: string, user: UserProfile): Promise<void> {
          const ref = db.collection('users').doc(uid);
          const payload: Record<string, unknown> = {
            uid: user.uid,
            displayName: user.displayName,
            email: user.email,
            preferredRewardCategory: user.preferredRewardCategory,
            emailNotifications: user.emailNotifications,
            role: user.role,
            availablePoints: user.availablePoints,
            pendingPoints: user.pendingPoints,
            reservedPoints: user.reservedPoints ?? 0,
            redeemedPoints: user.redeemedPoints ?? 0,
            reversedPoints: user.reversedPoints ?? 0,
            fractionalRemainderHundredths: user.fractionalRemainderHundredths ?? 0,
            lifetimeRecoveredCents: user.lifetimeRecoveredCents,
            totalSubmissions: user.totalSubmissions,
            createdAt: Timestamp.fromMillis(user.createdAtMs),
            updatedAt: FieldValue.serverTimestamp(),
          };
          if (user.photoURL) payload.photoURL = user.photoURL;
          if (user.acceptedPolicyVersion) {
            payload.acceptedPolicyVersion = user.acceptedPolicyVersion;
          }
          fsTx.set(ref, payload, { merge: true });
        },

        async getSubmission(id: string): Promise<TradeInSubmission | null> {
          const snap = await fsTx.get(db.collection('submissions').doc(id));
          if (!snap.exists) return null;
          return mapFirestoreSubmission(snap.data() as Record<string, unknown>, id);
        },

        async saveSubmission(sub: TradeInSubmission): Promise<void> {
          const ref = db.collection('submissions').doc(sub.id);
          fsTx.set(ref, {
            id: sub.id,
            userId: sub.userId,
            userEmail: sub.userEmail,
            userDisplayName: sub.userDisplayName,
            mode: sub.mode,
            status: sub.status,
            lifecycleState: sub.lifecycleState ?? 'pending_verification',
            environment: sub.environment ?? 'sandbox',
            isSyntheticTest: true,
            cardCount: sub.cardCount,
            ...(sub.acquiredCardCount !== undefined
              ? { acquiredCardCount: sub.acquiredCardCount }
              : {}),
            ...(sub.acquiredCardIndices !== undefined
              ? { acquiredCardIndices: sub.acquiredCardIndices }
              : {}),
            grossCents: sub.grossCents,
            ...(sub.acquiredGrossCents !== undefined
              ? { acquiredGrossCents: sub.acquiredGrossCents }
              : {}),
            recoveryRatePercent: sub.recoveryRatePercent,
            pennyPoints: sub.pennyPoints,
            ...(sub.pendingPointsReserved !== undefined
              ? { pendingPointsReserved: sub.pendingPointsReserved }
              : {}),
            ...(sub.exactPointsHundredths !== undefined
              ? { exactPointsHundredths: sub.exactPointsHundredths }
              : {}),
            ...(sub.fractionalRemainderHundredths !== undefined
              ? { fractionalRemainderHundredths: sub.fractionalRemainderHundredths }
              : {}),
            platformRetainedCents: sub.platformRetainedCents,
            ...(sub.idempotencyKey ? { idempotencyKey: sub.idempotencyKey } : {}),
            cards: sub.cards,
            ...(sub.reviewNote !== undefined ? { reviewNote: sub.reviewNote } : {}),
            ...(sub.reviewedBy !== undefined ? { reviewedBy: sub.reviewedBy } : {}),
            createdAt: Timestamp.fromMillis(sub.createdAtMs),
            updatedAt: FieldValue.serverTimestamp(),
          });
        },

        async getDuplicateRecord(registryId: string): Promise<DuplicateRegistryRecord | null> {
          const snap = await fsTx.get(db.collection('duplicateRegistry').doc(registryId));
          if (!snap.exists) return null;
          const d = snap.data() as Record<string, unknown>;
          return {
            id: String(d.id ?? registryId),
            environment: (d.environment as EnvironmentMode) ?? 'sandbox',
            cardFingerprint: String(d.cardFingerprint ?? ''),
            testLabelNormalized: String(d.testLabelNormalized ?? ''),
            merchant: String(d.merchant ?? ''),
            submissionId: String(d.submissionId ?? ''),
            userId: String(d.userId ?? ''),
            status:
              d.status === 'issued' || d.status === 'released' ? d.status : 'active',
            createdAtMs: toMs(d.createdAt, nowMs),
            updatedAtMs: toMs(d.updatedAt, nowMs),
          };
        },

        async saveDuplicateRecord(record: DuplicateRegistryRecord): Promise<void> {
          fsTx.set(db.collection('duplicateRegistry').doc(record.id), {
            id: record.id,
            environment: record.environment,
            cardFingerprint: record.cardFingerprint,
            testLabelNormalized: record.testLabelNormalized,
            merchant: record.merchant,
            submissionId: record.submissionId,
            userId: record.userId,
            status: record.status,
            createdAt: Timestamp.fromMillis(record.createdAtMs),
            updatedAt: FieldValue.serverTimestamp(),
          });
        },

        async getRateLimit(key: string): Promise<RateLimitCounterState | null> {
          const safeKey = key.replace(/[^a-zA-Z0-9_-]/g, '_');
          const snap = await fsTx.get(db.collection('rateLimits').doc(safeKey));
          if (!snap.exists) return null;
          const d = snap.data() as Record<string, unknown>;
          return {
            count: Number(d.count ?? 0),
            windowStartMs: Number(d.windowStartMs ?? 0),
            lastRequestMs: Number(d.lastRequestMs ?? 0),
            blockedCount: Number(d.blockedCount ?? 0),
          };
        },

        async saveRateLimit(
          key: string,
          scope: RateLimitScope,
          identifierKey: string,
          limit: number,
          state: RateLimitCounterState
        ): Promise<void> {
          const safeKey = key.replace(/[^a-zA-Z0-9_-]/g, '_');
          fsTx.set(db.collection('rateLimits').doc(safeKey), {
            id: safeKey,
            scope,
            identifierKey,
            count: state.count,
            limit,
            windowStartMs: state.windowStartMs,
            lastRequestMs: state.lastRequestMs,
            blockedCount: state.blockedCount,
            updatedAt: FieldValue.serverTimestamp(),
          });
        },

        async getIdempotency(key: string): Promise<IdempotencyRecord | null> {
          const safeKey = key.replace(/[^a-zA-Z0-9_-]/g, '_');
          const snap = await fsTx.get(db.collection('idempotencyKeys').doc(safeKey));
          if (!snap.exists) return null;
          const d = snap.data() as Record<string, unknown>;
          return {
            key: String(d.key ?? safeKey),
            userId: String(d.userId ?? ''),
            operation: String(d.operation ?? ''),
            resourceId: String(d.resourceId ?? ''),
            payloadHash: typeof d.payloadHash === 'string' ? d.payloadHash : undefined,
            environment:
              typeof d.environment === 'string'
                ? (d.environment as EnvironmentMode)
                : undefined,
            responsePayload: (d.responsePayload as Record<string, unknown>) ?? {},
            createdAtMs: toMs(d.createdAt, nowMs),
          };
        },

        async saveIdempotency(record: IdempotencyRecord): Promise<void> {
          const safeKey = record.key.replace(/[^a-zA-Z0-9_-]/g, '_');
          fsTx.set(db.collection('idempotencyKeys').doc(safeKey), {
            key: safeKey,
            userId: record.userId,
            operation: record.operation,
            resourceId: record.resourceId,
            ...(record.payloadHash ? { payloadHash: record.payloadHash } : {}),
            ...(record.environment ? { environment: record.environment } : {}),
            responsePayload: record.responsePayload,
            createdAt: FieldValue.serverTimestamp(),
          });
        },

        async createLedgerEntry(entry: Omit<LedgerEntryRecord, 'id'>): Promise<string> {
          const ref = db.collection('ledgerEntries').doc();
          fsTx.set(ref, {
            id: ref.id,
            ...entry,
            createdAt: FieldValue.serverTimestamp(),
          });
          return ref.id;
        },

        async createTransaction(txItem: Omit<PointTransaction, 'id'>): Promise<string> {
          const ref = db.collection('transactions').doc();
          fsTx.set(ref, {
            id: ref.id,
            ...txItem,
            createdAt: FieldValue.serverTimestamp(),
          });
          return ref.id;
        },

        async createStateHistory(
          history: Omit<TransactionStateHistoryRecord, 'id'>
        ): Promise<string> {
          const ref = db.collection('transactionStateHistory').doc();
          fsTx.set(ref, {
            id: ref.id,
            ...history,
            createdAt: FieldValue.serverTimestamp(),
          });
          return ref.id;
        },

        async createSecurityAudit(audit: Omit<SecurityAuditRecord, 'id'>): Promise<string> {
          const ref = db.collection('securityAudits').doc();
          fsTx.set(ref, {
            id: ref.id,
            ...audit,
            createdAt: FieldValue.serverTimestamp(),
          });
          return ref.id;
        },
      };

      return fn(ctx);
    });
  }
}

export function mapLedgerEntry(
  data: Record<string, unknown>,
  id: string
): LedgerEntryRecord {
  return {
    id: String(data.id ?? id),
    userId: String(data.userId ?? ''),
    submissionId: typeof data.submissionId === 'string' ? data.submissionId : undefined,
    entryType: (data.entryType as LedgerEntryType) ?? 'pending_reward',
    pointsDelta: Number(data.pointsDelta ?? 0),
    pendingDelta: Number(data.pendingDelta ?? 0),
    reservedDelta: Number(data.reservedDelta ?? 0),
    redeemedDelta: Number(data.redeemedDelta ?? 0),
    reversedDelta: Number(data.reversedDelta ?? 0),
    remainderHundredthsDelta: Number(data.remainderHundredthsDelta ?? 0),
    availablePointsAfter: Number(data.availablePointsAfter ?? 0),
    pendingPointsAfter: Number(data.pendingPointsAfter ?? 0),
    reservedPointsAfter: Number(data.reservedPointsAfter ?? 0),
    redeemedPointsAfter: Number(data.redeemedPointsAfter ?? 0),
    reversedPointsAfter: Number(data.reversedPointsAfter ?? 0),
    fractionalRemainderHundredthsAfter: Number(
      data.fractionalRemainderHundredthsAfter ?? 0
    ),
    isSyntheticTest: true,
    environment: (data.environment as EnvironmentMode) ?? 'sandbox',
    idempotencyKey: String(data.idempotencyKey ?? ''),
    actorUid: String(data.actorUid ?? ''),
    reason: String(data.reason ?? ''),
    createdAtMs: toMs(data.createdAt, Date.now()),
  };
}
