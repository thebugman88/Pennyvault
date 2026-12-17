import type {
  AdminRole,
  EnvironmentMode,
  LedgerEntryType,
  RewardCategory,
  SupportTopic,
  TransactionLifecycleState,
  UserRole,
} from '../lib/validationConstants.ts';

export type AppView =
  | 'landing'
  | 'dashboard'
  | 'trade-in'
  | 'calculator'
  | 'rewards'
  | 'profile'
  | 'admin'
  | 'about'
  | 'how-it-works'
  | 'faq'
  | 'contact'
  | 'supported-cards'
  | 'penny-points'
  | 'security-trust'
  | 'coming-soon'
  | 'legal';

export type LegalPolicyKey =
  | 'terms-of-service'
  | 'privacy-policy'
  | 'cookie-policy'
  | 'acceptable-use'
  | 'gift-card-submission'
  | 'ownership-declaration'
  | 'fraud-prevention'
  | 'rewards-redemption'
  | 'refund-reversal'
  | 'dispute-resolution'
  | 'account-deletion'
  | 'data-retention'
  | 'electronic-signature'
  | 'accessibility';

export type DiagnosticStatusLabel =
  | 'CONNECTED'
  | 'DEGRADED'
  | 'IAM_RESTRICTED'
  | 'NOT_CONFIGURED'
  | 'UNAVAILABLE'
  | 'DISABLED';

export interface TradeInCard {
  category?: RewardCategory;
  merchant: string;
  testLabel: string;
  balanceCents: number;
}

export type SubmissionStatus = 'pending' | 'approved' | 'rejected';
export type SubmissionMode = 'individual' | 'bulk';

export interface TradeInSubmission {
  id: string;
  userId: string;
  userEmail: string;
  userDisplayName: string;
  mode: SubmissionMode;
  status: SubmissionStatus;
  lifecycleState?: TransactionLifecycleState;
  environment?: EnvironmentMode;
  isSyntheticTest: true;
  cardCount: number;
  acquiredCardCount?: number;
  acquiredCardIndices?: number[];
  grossCents: number;
  acquiredGrossCents?: number;
  recoveryRatePercent: number;
  pennyPoints: number;
  pendingPointsReserved?: number;
  exactPointsHundredths?: number;
  fractionalRemainderHundredths?: number;
  platformRetainedCents: number;
  idempotencyKey?: string;
  cards: TradeInCard[];
  reviewNote?: string;
  reviewedBy?: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface DuplicateRegistryRecord {
  id: string;
  environment: EnvironmentMode;
  cardFingerprint: string;
  testLabelNormalized: string;
  merchant: string;
  submissionId: string;
  userId: string;
  status: 'active' | 'issued' | 'released';
  createdAtMs: number;
  updatedAtMs: number;
}

export interface PointTransaction {
  id: string;
  userId: string;
  submissionId: string;
  type: 'credit_recovery' | 'reversal' | 'adjustment';
  ledgerType?: LedgerEntryType;
  pointsDelta: number;
  remainderDeltaHundredths?: number;
  balanceAfterPoints?: number;
  grossCents: number;
  isSyntheticTest: true;
  environment?: EnvironmentMode;
  idempotencyKey?: string;
  note?: string;
  createdBy: string;
  createdAtMs: number;
}

export interface LedgerEntryRecord {
  id: string;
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
}

export interface TransactionStateHistoryRecord {
  id: string;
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

export interface SecurityAuditRecord {
  id: string;
  actorUid: string;
  actorRole?: UserRole;
  action: string;
  targetPath: string;
  summary: string;
  environment?: EnvironmentMode;
  requestId?: string;
  createdAtMs: number;
}

export interface PolicyAcceptanceRecord {
  id: string;
  userId: string;
  policyKey: string;
  policyVersion: string;
  isDraftPolicy: boolean;
  acceptedAtMs: number;
}

export interface SupportRequestRecord {
  id: string;
  userId: string;
  senderName: string;
  senderEmail: string;
  topic: SupportTopic;
  message: string;
  status: 'open' | 'reviewed' | 'closed';
  createdAtMs: number;
  updatedAtMs: number;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
  preferredRewardCategory: RewardCategory;
  emailNotifications: boolean;
  role: UserRole;
  availablePoints: number;
  pendingPoints: number;
  reservedPoints?: number;
  redeemedPoints?: number;
  reversedPoints?: number;
  fractionalRemainderHundredths?: number;
  lifetimeRecoveredCents: number;
  totalSubmissions: number;
  acceptedPolicyVersion?: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface PlatformStats {
  totalUsers: number;
  totalSubmissions: number;
  pendingCount: number;
  approvedCount: number;
  rejectedCount: number;
  totalGrossCents: number;
  approvedRecoveredPoints: number;
  approvedRetainedCents: number;
  totalPendingPointsLiability?: number;
  totalAvailablePointsLiability?: number;
  totalReservedPointsLiability?: number;
  totalRedeemedPoints?: number;
  totalReversedPoints?: number;
}

export interface BackendHealthStatus {
  status: 'ok' | 'degraded';
  service: string;
  version: string;
  environment: EnvironmentMode;
  uptimeSeconds: number;
  timestamp: string;
  requestId: string;
  checks: {
    expressApi: DiagnosticStatusLabel;
    firebaseAdminSdk: DiagnosticStatusLabel;
    idTokenVerification: DiagnosticStatusLabel;
    firestoreConnectivity: DiagnosticStatusLabel;
    appCheckMode: 'off' | 'monitor' | 'enforce';
  };
  flags: {
    sandboxOnly: boolean;
    maintenanceMode: boolean;
    submissionsSuspended: boolean;
    liveVerificationKillSwitch: boolean;
    rewardIssuanceKillSwitch: boolean;
  };
}

export interface BackendDiagnosticsReport {
  requestId: string;
  status: 'ok' | 'degraded';
  timestamp: string;
  environment: EnvironmentMode;
  projectId: string;
  firestoreDatabaseId: string;
  checks: {
    firestoreConnectivity: DiagnosticStatusLabel;
    firestoreRead: DiagnosticStatusLabel;
    firestoreWrite: DiagnosticStatusLabel;
    compositeIndexes: DiagnosticStatusLabel;
    adminAuthReadiness: DiagnosticStatusLabel;
    appCheckEnforcement: 'off' | 'monitor' | 'enforce';
    tokenRevocationCheck: boolean;
  };
  remediationHints: string[];
}

export interface RateLimitWindowSummary {
  scope: string;
  identifierKey: string;
  count: number;
  limit: number;
  windowStartMs: number;
  lastRequestMs: number;
  blockedCount: number;
}

export interface AdminRoleClaimInfo {
  admin: boolean;
  role: AdminRole | 'member';
}
