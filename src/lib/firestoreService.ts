import { User } from 'firebase/auth';
import {
  collection,
  doc,
  DocumentSnapshot,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  startAfter,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { DEFAULT_APP_CONFIG, PennyVaultRuntimeConfig } from './appConfig';
import { db, handleFirestoreError, OperationType } from './firebase';
import { getCachedMetadata, setCachedMetadata } from './metadataCache';
import {
  AdminRole,
  EnvironmentMode,
  LedgerEntryType,
  RewardCategory,
  TransactionLifecycleState,
  UserRole,
  VALIDATION_LIMITS,
} from './validationConstants';
import {
  LedgerEntryRecord,
  PointTransaction,
  PolicyAcceptanceRecord,
  SubmissionStatus,
  TradeInCard,
  TradeInSubmission,
  UserProfile,
} from '../types/pennyvault';

function toMillis(value: unknown): number {
  if (value instanceof Timestamp) {
    return value.toMillis();
  }
  if (typeof value === 'number') {
    return value;
  }
  return Date.now();
}

function mapUserProfile(data: Record<string, unknown>, fallbackUid: string): UserProfile {
  const rawRole = String(data.role ?? 'member');
  const role: UserRole =
    rawRole === 'member' ||
    VALIDATION_LIMITS.ADMIN_ROLES.includes(rawRole as AdminRole)
      ? (rawRole as UserRole)
      : 'member';

  return {
    uid: String(data.uid ?? fallbackUid),
    displayName: String(data.displayName ?? 'Member'),
    email: String(data.email ?? ''),
    photoURL: typeof data.photoURL === 'string' && data.photoURL.length > 0 ? data.photoURL : undefined,
    preferredRewardCategory: VALIDATION_LIMITS.REWARD_CATEGORIES.includes(
      data.preferredRewardCategory as RewardCategory
    )
      ? (data.preferredRewardCategory as RewardCategory)
      : 'retail',
    emailNotifications: Boolean(data.emailNotifications ?? true),
    role,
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
    createdAtMs: toMillis(data.createdAt),
    updatedAtMs: toMillis(data.updatedAt),
  };
}

function mapSubmission(data: Record<string, unknown>, fallbackId: string): TradeInSubmission {
  const rawCards = Array.isArray(data.cards) ? data.cards : [];
  const cards: TradeInCard[] = rawCards.map((item) => {
    const record = item as Record<string, unknown>;
    return {
      category: VALIDATION_LIMITS.REWARD_CATEGORIES.includes(record.category as RewardCategory)
        ? (record.category as RewardCategory)
        : undefined,
      merchant: String(record.merchant ?? ''),
      testLabel: String(record.testLabel ?? ''),
      balanceCents: Number(record.balanceCents ?? 0),
    };
  });

  const rawLifecycle = data.lifecycleState;
  const lifecycleState: TransactionLifecycleState | undefined =
    typeof rawLifecycle === 'string' &&
    VALIDATION_LIMITS.LIFECYCLE_STATES.includes(rawLifecycle as TransactionLifecycleState)
      ? (rawLifecycle as TransactionLifecycleState)
      : undefined;

  return {
    id: String(data.id ?? fallbackId),
    userId: String(data.userId ?? ''),
    userEmail: String(data.userEmail ?? ''),
    userDisplayName: String(data.userDisplayName ?? 'Member'),
    mode: data.mode === 'bulk' ? 'bulk' : 'individual',
    status: (data.status as SubmissionStatus) ?? 'pending',
    lifecycleState,
    isSyntheticTest: true,
    environment: VALIDATION_LIMITS.ENVIRONMENT_MODES.includes(data.environment as EnvironmentMode)
      ? (data.environment as EnvironmentMode)
      : 'sandbox',
    idempotencyKey: typeof data.idempotencyKey === 'string' ? data.idempotencyKey : undefined,
    cardCount: Number(data.cardCount ?? cards.length),
    acquiredCardCount:
      typeof data.acquiredCardCount === 'number' ? data.acquiredCardCount : undefined,
    acquiredCardIndices: Array.isArray(data.acquiredCardIndices)
      ? data.acquiredCardIndices.filter((n): n is number => Number.isInteger(n))
      : undefined,
    grossCents: Number(data.grossCents ?? 0),
    recoveryRatePercent: Number(data.recoveryRatePercent ?? 70),
    pennyPoints: Number(data.pennyPoints ?? 0),
    pendingPointsReserved:
      typeof data.pendingPointsReserved === 'number' ? data.pendingPointsReserved : undefined,
    exactPointsHundredths:
      typeof data.exactPointsHundredths === 'number' ? data.exactPointsHundredths : undefined,
    fractionalRemainderHundredths:
      typeof data.fractionalRemainderHundredths === 'number'
        ? data.fractionalRemainderHundredths
        : undefined,
    platformRetainedCents: Number(data.platformRetainedCents ?? 0),
    cards,
    reviewNote: typeof data.reviewNote === 'string' ? data.reviewNote : undefined,
    reviewedBy: typeof data.reviewedBy === 'string' ? data.reviewedBy : undefined,
    createdAtMs: toMillis(data.createdAt),
    updatedAtMs: toMillis(data.updatedAt),
  };
}

function mapTransaction(data: Record<string, unknown>, fallbackId: string): PointTransaction {
  return {
    id: String(data.id ?? fallbackId),
    userId: String(data.userId ?? ''),
    submissionId: String(data.submissionId ?? ''),
    type:
      data.type === 'reversal' || data.type === 'adjustment' ? data.type : 'credit_recovery',
    ledgerType: VALIDATION_LIMITS.LEDGER_ENTRY_TYPES.includes(data.ledgerType as LedgerEntryType)
      ? (data.ledgerType as LedgerEntryType)
      : undefined,
    pointsDelta: Number(data.pointsDelta ?? 0),
    balanceAfterPoints:
      typeof data.balanceAfterPoints === 'number' ? data.balanceAfterPoints : undefined,
    grossCents: Number(data.grossCents ?? 0),
    isSyntheticTest: true,
    note: typeof data.note === 'string' ? data.note : undefined,
    createdBy: String(data.createdBy ?? ''),
    createdAtMs: toMillis(data.createdAt),
  };
}

function mapLedgerEntry(data: Record<string, unknown>, fallbackId: string): LedgerEntryRecord {
  const rawType = String(data.entryType ?? 'admin_adjustment');
  const entryType: LedgerEntryType = VALIDATION_LIMITS.LEDGER_ENTRY_TYPES.includes(
    rawType as LedgerEntryType
  )
    ? (rawType as LedgerEntryType)
    : 'admin_adjustment';

  return {
    id: String(data.id ?? fallbackId),
    userId: String(data.userId ?? ''),
    submissionId: typeof data.submissionId === 'string' ? data.submissionId : undefined,
    entryType,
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
    fractionalRemainderHundredthsAfter: Number(data.fractionalRemainderHundredthsAfter ?? 0),
    isSyntheticTest: true,
    environment: VALIDATION_LIMITS.ENVIRONMENT_MODES.includes(data.environment as EnvironmentMode)
      ? (data.environment as EnvironmentMode)
      : 'sandbox',
    idempotencyKey: String(data.idempotencyKey ?? ''),
    actorUid: String(data.actorUid ?? ''),
    reason: String(data.reason ?? ''),
    createdAtMs: toMillis(data.createdAt),
  };
}

function sanitizeDisplayName(raw: string | null | undefined, email: string): string {
  const base = (raw && raw.trim()) || email.split('@')[0] || 'PennyVault Member';
  return base.slice(0, VALIDATION_LIMITS.DISPLAY_NAME_MAX);
}

export async function getPublicAppConfig(): Promise<PennyVaultRuntimeConfig> {
  const cached = getCachedMetadata<PennyVaultRuntimeConfig>('appConfig:public');
  if (cached) return cached;

  try {
    const snap = await getDoc(doc(db, 'appConfig', 'public'));
    if (!snap.exists()) {
      setCachedMetadata('appConfig:public', DEFAULT_APP_CONFIG);
      return DEFAULT_APP_CONFIG;
    }
    const data = snap.data() as Record<string, unknown>;
    const merged: PennyVaultRuntimeConfig = {
      ...DEFAULT_APP_CONFIG,
      maxBalanceCents: Number(data.maxBalanceCents ?? DEFAULT_APP_CONFIG.maxBalanceCents),
      minBalanceCents: Number(data.minBalanceCents ?? DEFAULT_APP_CONFIG.minBalanceCents),
      tier1RatePercent: Number(data.tier1RatePercent ?? DEFAULT_APP_CONFIG.tier1RatePercent),
      tier2RatePercent: Number(data.tier2RatePercent ?? DEFAULT_APP_CONFIG.tier2RatePercent),
      tier3RatePercent: Number(data.tier3RatePercent ?? DEFAULT_APP_CONFIG.tier3RatePercent),
      pointsPerDollar: Number(data.pointsPerDollar ?? DEFAULT_APP_CONFIG.pointsPerDollar),
      maxCardsPerSubmission: Number(
        data.maxCardsPerSubmission ?? DEFAULT_APP_CONFIG.maxCardsPerSubmission
      ),
      dailySubmissionLimit: Number(
        data.dailySubmissionLimit ?? DEFAULT_APP_CONFIG.dailySubmissionLimit
      ),
      bulkHourlyLimit: Number(data.bulkHourlyLimit ?? DEFAULT_APP_CONFIG.bulkHourlyLimit),
      submissionCooldownSeconds: Number(
        data.submissionCooldownSeconds ?? DEFAULT_APP_CONFIG.submissionCooldownSeconds
      ),
      supportDailyLimit: Number(data.supportDailyLimit ?? DEFAULT_APP_CONFIG.supportDailyLimit),
      supportCooldownSeconds: Number(
        data.supportCooldownSeconds ?? DEFAULT_APP_CONFIG.supportCooldownSeconds
      ),
      apiRequestsPerMinute: Number(
        data.apiRequestsPerMinute ?? DEFAULT_APP_CONFIG.apiRequestsPerMinute
      ),
      currentPolicyVersion: String(
        data.currentPolicyVersion ?? DEFAULT_APP_CONFIG.currentPolicyVersion
      ),
      environmentMode: VALIDATION_LIMITS.ENVIRONMENT_MODES.includes(
        data.environmentMode as EnvironmentMode
      )
        ? (data.environmentMode as EnvironmentMode)
        : DEFAULT_APP_CONFIG.environmentMode,
      sandboxOnly: true,
      maintenanceMode: Boolean(data.maintenanceMode ?? DEFAULT_APP_CONFIG.maintenanceMode),
      submissionsSuspended: Boolean(
        data.submissionsSuspended ?? DEFAULT_APP_CONFIG.submissionsSuspended
      ),
      liveVerificationKillSwitch: true,
      rewardIssuanceKillSwitch: true,
    };
    setCachedMetadata('appConfig:public', merged);
    return merged;
  } catch {
    return DEFAULT_APP_CONFIG;
  }
}

export async function ensureUserProfile(user: User): Promise<UserProfile> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return mapUserProfile(snap.data() as Record<string, unknown>, user.uid);
    }

    const email = (user.email ?? '').slice(0, VALIDATION_LIMITS.EMAIL_MAX);
    const displayName = sanitizeDisplayName(user.displayName, email);
    const photoURL = (user.photoURL ?? '').slice(0, VALIDATION_LIMITS.PHOTO_URL_MAX);

    const payload: Record<string, unknown> = {
      uid: user.uid,
      displayName,
      email,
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
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (photoURL.length > 0) {
      payload.photoURL = photoURL;
    }

    await setDoc(ref, payload);
    const created = await getDoc(ref);
    if (created.exists()) {
      return mapUserProfile(created.data() as Record<string, unknown>, user.uid);
    }
    return mapUserProfile(payload, user.uid);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Authoritative client check aligned strictly with backend RBAC:
 * - Verified email required.
 * - Custom claims (pvRole in ADMIN_ROLES or admin === true) are the SOLE grant source.
 * - /admins/{uid} is NEVER a privilege fallback; it can only revoke/restrict claims.
 */
export async function checkAdminAccess(user: User): Promise<boolean> {
  if (!user.emailVerified || !user.email) return false;
  try {
    const tokenResult = await user.getIdTokenResult();
    const claims = tokenResult.claims ?? {};
    const pvRole = claims.pvRole;
    const hasValidPvRole =
      typeof pvRole === 'string' &&
      VALIDATION_LIMITS.ADMIN_ROLES.includes(pvRole as AdminRole);
    const hasAdminFlag = claims.admin === true;

    if (claims.admin === false) return false;
    if (!hasValidPvRole && !hasAdminFlag) {
      return false;
    }

    // Optional restriction check against /admins/{uid} metadata (never grants access)
    try {
      const adminSnap = await getDoc(doc(db, 'admins', user.uid));
      if (adminSnap.exists()) {
        const data = adminSnap.data() as Record<string, unknown>;
        if (data.revoked === true || data.disabled === true || data.active === false) {
          return false;
        }
      }
    } catch {
      // Ignore read errors; custom claims remain authoritative
    }

    return true;
  } catch {
    return false;
  }
}

export function subscribeUserProfile(
  uid: string,
  onData: (profile: UserProfile | null) => void
): () => void {
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      onData(mapUserProfile(snap.data() as Record<string, unknown>, uid));
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

export function subscribeUserSubmissions(
  uid: string,
  onData: (submissions: TradeInSubmission[]) => void,
  maxItems = DEFAULT_APP_CONFIG.dashboardPageSize
): () => void {
  const path = 'submissions';
  const q = query(
    collection(db, path),
    where('userId', '==', uid),
    orderBy('createdAt', 'desc'),
    limit(maxItems)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) =>
        mapSubmission(d.data() as Record<string, unknown>, d.id)
      );
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeUserTransactions(
  uid: string,
  onData: (transactions: PointTransaction[]) => void,
  maxItems = 25
): () => void {
  const path = 'transactions';
  const q = query(
    collection(db, path),
    where('userId', '==', uid),
    orderBy('createdAt', 'desc'),
    limit(maxItems)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) =>
        mapTransaction(d.data() as Record<string, unknown>, d.id)
      );
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeUserLedgerEntries(
  uid: string,
  onData: (entries: LedgerEntryRecord[]) => void,
  maxItems = 35
): () => void {
  const path = 'ledgerEntries';
  const q = query(
    collection(db, path),
    where('userId', '==', uid),
    orderBy('createdAt', 'desc'),
    limit(maxItems)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) =>
        mapLedgerEntry(d.data() as Record<string, unknown>, d.id)
      );
      onData(items);
    },
    () => {
      onData([]);
    }
  );
}

export async function updateUserPreferences(
  uid: string,
  updates: {
    displayName: string;
    preferredRewardCategory: RewardCategory;
    emailNotifications: boolean;
  }
): Promise<void> {
  const cleanName = updates.displayName.trim().slice(0, VALIDATION_LIMITS.DISPLAY_NAME_MAX);
  if (cleanName.length < VALIDATION_LIMITS.DISPLAY_NAME_MIN) {
    throw new Error('Display name cannot be empty.');
  }
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: cleanName,
      preferredRewardCategory: updates.preferredRewardCategory,
      emailNotifications: Boolean(updates.emailNotifications),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function recordPolicyAcceptance(params: {
  user: User;
  policyKey: string;
  policyVersion?: string;
}): Promise<PolicyAcceptanceRecord> {
  const { user, policyKey, policyVersion = DEFAULT_APP_CONFIG.currentPolicyVersion } = params;
  if (!user.emailVerified) {
    throw new Error('Verified sign-in required to record policy acknowledgement.');
  }
  const cleanKey = policyKey.trim().toLowerCase().slice(0, 64);
  if (!VALIDATION_LIMITS.POLICY_KEY_PATTERN.test(cleanKey)) {
    throw new Error('Invalid policy key.');
  }
  const cleanVersion = policyVersion.trim().slice(0, VALIDATION_LIMITS.POLICY_VERSION_MAX);
  const accRef = doc(collection(db, 'policyAcceptances'));
  const accId = accRef.id;

  try {
    const batch = writeBatch(db);
    batch.set(accRef, {
      id: accId,
      userId: user.uid,
      policyKey: cleanKey,
      policyVersion: cleanVersion,
      isDraftPolicy: true,
      acceptedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'users', user.uid), {
      acceptedPolicyVersion: cleanVersion,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return {
      id: accId,
      userId: user.uid,
      policyKey: cleanKey,
      policyVersion: cleanVersion,
      isDraftPolicy: true,
      acceptedAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `policyAcceptances/${accId}`);
  }
}

export async function fetchUserPolicyAcceptances(uid: string): Promise<PolicyAcceptanceRecord[]> {
  try {
    const q = query(
      collection(db, 'policyAcceptances'),
      where('userId', '==', uid),
      orderBy('acceptedAt', 'desc'),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: String(data.id ?? d.id),
        userId: String(data.userId ?? uid),
        policyKey: String(data.policyKey ?? ''),
        policyVersion: String(data.policyVersion ?? ''),
        isDraftPolicy: Boolean(data.isDraftPolicy ?? true),
        acceptedAtMs: toMillis(data.acceptedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'policyAcceptances');
  }
}

export async function adminFetchPlatformData(params?: {
  pageSize?: number;
  lastSubmissionSnap?: DocumentSnapshot | null;
}): Promise<{
  users: UserProfile[];
  submissions: TradeInSubmission[];
  lastSubmissionDoc: DocumentSnapshot | null;
  hasMoreSubmissions: boolean;
}> {
  const pageSize = params?.pageSize ?? DEFAULT_APP_CONFIG.adminPageSize;
  try {
    const subQuery = params?.lastSubmissionSnap
      ? query(
          collection(db, 'submissions'),
          orderBy('createdAt', 'desc'),
          startAfter(params.lastSubmissionSnap),
          limit(pageSize + 1)
        )
      : query(collection(db, 'submissions'), orderBy('createdAt', 'desc'), limit(pageSize + 1));

    const [usersSnap, submissionsSnap] = await Promise.all([
      getDocs(query(collection(db, 'users'), limit(100))),
      getDocs(subQuery),
    ]);

    const users = usersSnap.docs.map((d) =>
      mapUserProfile(d.data() as Record<string, unknown>, d.id)
    );
    const hasMoreSubmissions = submissionsSnap.docs.length > pageSize;
    const slicedDocs = submissionsSnap.docs.slice(0, pageSize);
    const submissions = slicedDocs.map((d) =>
      mapSubmission(d.data() as Record<string, unknown>, d.id)
    );

    return {
      users,
      submissions,
      lastSubmissionDoc: slicedDocs.length > 0 ? slicedDocs[slicedDocs.length - 1] : null,
      hasMoreSubmissions,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'admin/platformData');
  }
}
