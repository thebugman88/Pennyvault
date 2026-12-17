import { PennyVaultRuntimeConfig } from './appConfig';
import { getAppCheckTokenValue } from './appCheck';
import { auth } from './firebase';
import { RewardCategory, SupportTopic, TransactionLifecycleState, UserRole } from './validationConstants';
import {
  BackendDiagnosticsReport,
  BackendHealthStatus,
  LedgerEntryRecord,
  RateLimitWindowSummary,
  SecurityAuditRecord,
  SubmissionMode,
  TradeInCard,
  TradeInSubmission,
  TransactionStateHistoryRecord,
  UserProfile,
} from '../types/pennyvault';

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly retryAfterSeconds?: number;
  public readonly requestId?: string;

  constructor(params: {
    status: number;
    code: string;
    message: string;
    retryAfterSeconds?: number;
    requestId?: string;
  }) {
    super(params.message);
    this.name = 'ApiClientError';
    this.status = params.status;
    this.code = params.code;
    this.retryAfterSeconds = params.retryAfterSeconds;
    this.requestId = params.requestId;
  }
}

async function getRequestHeaders(
  authenticated: boolean,
  extra?: Record<string, string>
): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...extra,
  };
  if (authenticated) {
    const currentUser = auth.currentUser;
    if (currentUser) {
      const token = await currentUser.getIdToken();
      headers.Authorization = `Bearer ${token}`;
    }
  }
  const appCheckToken = await getAppCheckTokenValue();
  if (appCheckToken) {
    headers['X-Firebase-AppCheck'] = appCheckToken;
  }
  return headers;
}

async function apiRequest<T>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
    body?: unknown;
    authenticated?: boolean;
    idempotencyKey?: string;
  } = {}
): Promise<T> {
  const { method = 'GET', body, authenticated = false, idempotencyKey } = options;
  const extraHeaders: Record<string, string> = {};
  if (idempotencyKey) {
    extraHeaders['X-Idempotency-Key'] = idempotencyKey;
  }

  const headers = await getRequestHeaders(authenticated, extraHeaders);

  const response = await fetch(path, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const retryAfterHeader = response.headers.get('Retry-After');
  const parsedRetryHeader = retryAfterHeader ? Number.parseInt(retryAfterHeader, 10) : undefined;

  let payload: Record<string, unknown> = {};
  try {
    payload = (await response.json()) as Record<string, unknown>;
  } catch {
    payload = {};
  }

  if (!response.ok) {
    const errObj = (payload.error as Record<string, unknown> | undefined) ?? {};
    throw new ApiClientError({
      status: response.status,
      code: String(errObj.code ?? `HTTP_${response.status}`),
      message: String(
        errObj.message ?? `Request to ${path} failed with status ${response.status}.`
      ),
      retryAfterSeconds:
        typeof errObj.retryAfterSeconds === 'number'
          ? errObj.retryAfterSeconds
          : Number.isFinite(parsedRetryHeader)
          ? parsedRetryHeader
          : undefined,
      requestId: typeof errObj.requestId === 'string' ? errObj.requestId : undefined,
    });
  }

  return payload as T;
}

export function formatApiErrorMessage(error: unknown, fallback = 'Request failed.'): string {
  if (error instanceof ApiClientError) {
    if (error.code === 'IAM_RESTRICTED') {
      return `${error.message} (Preview container lacks GCP IAM permissions for server-side Firestore Admin SDK writes; deploy to Cloud Run or grant IAM to activate.)`;
    }
    if (error.status === 429 && error.retryAfterSeconds) {
      return `${error.message} Retry in ${error.retryAfterSeconds}s.`;
    }
    return error.message;
  }
  return error instanceof Error ? error.message : fallback;
}

export async function fetchBackendHealth(): Promise<BackendHealthStatus> {
  return apiRequest<BackendHealthStatus>('/api/v1/health');
}

export async function fetchBackendPublicConfig(): Promise<{
  requestId: string;
  config: PennyVaultRuntimeConfig;
}> {
  return apiRequest('/api/v1/config');
}

export interface IntegrationReadinessSnapshotResponse {
  sandboxOnly: boolean;
  liveVerificationKillSwitch: boolean;
  rewardIssuanceKillSwitch: boolean;
  connectors: Array<{
    id: string;
    name: string;
    category: string;
    mode: string;
    liveEnabled: boolean;
    killSwitchEngaged: boolean;
    readinessStatus: string;
    summary: string;
  }>;
}

export async function fetchMerchantsAndReadiness(): Promise<{
  requestId: string;
  sandboxOnly: boolean;
  merchants: string[];
  readiness: IntegrationReadinessSnapshotResponse;
}> {
  return apiRequest('/api/v1/merchants');
}

export interface BackendSessionInfo {
  requestId: string;
  uid: string;
  email: string;
  emailVerified: boolean;
  role: UserRole;
  isAdmin: boolean;
  revocationChecked?: boolean;
  permissions: string[];
  profileSynced: boolean;
  iamStatus: 'connected' | 'iam_restricted';
}

export async function verifyBackendSession(): Promise<BackendSessionInfo> {
  return apiRequest<BackendSessionInfo>('/api/v1/auth/session', {
    method: 'POST',
    authenticated: true,
    body: {},
  });
}

export async function submitSyntheticBatchApi(params: {
  mode: SubmissionMode;
  cards: Array<{
    category: RewardCategory;
    merchant: string;
    testLabel: string;
    balanceCents: number;
  }>;
  idempotencyKey: string;
}): Promise<{
  requestId: string;
  idempotentReplay: boolean;
  rateLimitRemaining: number;
  submission: TradeInSubmission;
}> {
  return apiRequest('/api/v1/submissions', {
    method: 'POST',
    authenticated: true,
    idempotencyKey: params.idempotencyKey,
    body: {
      mode: params.mode,
      isSyntheticTest: true,
      idempotencyKey: params.idempotencyKey,
      cards: params.cards,
    },
  });
}

export async function cancelSubmissionApi(params: {
  submissionId: string;
  reason?: string;
  idempotencyKey?: string;
}): Promise<{
  requestId: string;
  submission: TradeInSubmission;
  idempotentReplay: boolean;
}> {
  return apiRequest(`/api/v1/submissions/${encodeURIComponent(params.submissionId)}/cancel`, {
    method: 'POST',
    authenticated: true,
    idempotencyKey: params.idempotencyKey,
    body: {
      reason: params.reason || 'Cancelled by submitting member prior to verification.',
    },
  });
}

export async function fetchSubmissionHistoryApi(submissionId: string): Promise<{
  requestId: string;
  submissionId: string;
  history: TransactionStateHistoryRecord[];
}> {
  return apiRequest(`/api/v1/submissions/${encodeURIComponent(submissionId)}/history`, {
    method: 'GET',
    authenticated: true,
  });
}

export async function fetchMyLedgerApi(): Promise<{
  requestId: string;
  entries: LedgerEntryRecord[];
  hasMore?: boolean;
  nextCursor?: string | null;
  totalEntryCount?: number;
  reconciled: {
    availablePoints: number;
    pendingPoints: number;
    reservedPoints: number;
    redeemedPoints: number;
    reversedPoints: number;
    fractionalRemainderHundredths: number;
  };
  summaryMatchesLedger: boolean;
}> {
  return apiRequest('/api/v1/ledger/me', {
    method: 'GET',
    authenticated: true,
  });
}

export async function submitSupportTicketApi(params: {
  senderName: string;
  topic: SupportTopic;
  message: string;
}): Promise<{ requestId: string; ticketId: string }> {
  return apiRequest('/api/v1/support', {
    method: 'POST',
    authenticated: true,
    body: params,
  });
}

export interface AdminOverviewResponse {
  requestId: string;
  role: UserRole;
  permissions: string[];
  health: BackendHealthStatus;
  diagnostics: BackendDiagnosticsReport;
  config: PennyVaultRuntimeConfig;
  integrations: IntegrationReadinessSnapshotResponse;
  users: UserProfile[];
  submissions: TradeInSubmission[];
  ledgerEntries: LedgerEntryRecord[];
  audits: SecurityAuditRecord[];
  rateLimits: RateLimitWindowSummary[];
  liabilityTotals: {
    availablePoints: number;
    pendingPoints: number;
    reservedPoints: number;
    redeemedPoints: number;
    reversedPoints: number;
  };
}

export async function adminFetchOverviewApi(): Promise<AdminOverviewResponse> {
  return apiRequest<AdminOverviewResponse>('/api/v1/admin/overview', {
    method: 'GET',
    authenticated: true,
  });
}

export async function adminFetchDiagnosticsApi(): Promise<BackendDiagnosticsReport> {
  return apiRequest<BackendDiagnosticsReport>('/api/v1/admin/diagnostics', {
    method: 'GET',
    authenticated: true,
  });
}

export async function adminTransitionSubmissionApi(params: {
  submissionId: string;
  targetState: TransactionLifecycleState;
  reason: string;
  acquiredCardIndices?: number[];
  idempotencyKey?: string;
}): Promise<{
  requestId: string;
  submission: TradeInSubmission;
  idempotentReplay: boolean;
}> {
  return apiRequest(
    `/api/v1/admin/submissions/${encodeURIComponent(params.submissionId)}/transition`,
    {
      method: 'POST',
      authenticated: true,
      idempotencyKey: params.idempotencyKey,
      body: {
        targetState: params.targetState,
        reason: params.reason,
        acquiredCardIndices: params.acquiredCardIndices,
        idempotencyKey: params.idempotencyKey,
      },
    }
  );
}

export async function adminAdjustLedgerApi(params: {
  userId: string;
  pointsDelta: number;
  reason: string;
  idempotencyKey: string;
}): Promise<{
  requestId: string;
  idempotentReplay: boolean;
  ledgerEntryId: string;
  transactionId: string;
  availablePointsAfter?: number;
}> {
  return apiRequest('/api/v1/admin/ledger/adjust', {
    method: 'POST',
    authenticated: true,
    idempotencyKey: params.idempotencyKey,
    body: params,
  });
}

export async function adminUpdateConfigApi(
  patch: Partial<
    Pick<
      PennyVaultRuntimeConfig,
      | 'maintenanceMode'
      | 'submissionsSuspended'
      | 'dailySubmissionLimit'
      | 'bulkHourlyLimit'
      | 'submissionCooldownSeconds'
    >
  >
): Promise<{ requestId: string; config: PennyVaultRuntimeConfig }> {
  return apiRequest('/api/v1/admin/config', {
    method: 'PATCH',
    authenticated: true,
    body: patch,
  });
}

export function inferCategoryForMerchant(merchant: string): RewardCategory {
  const lower = merchant.toLowerCase();
  if (lower.includes('coffee') || lower.includes('dining') || lower.includes('cafe')) {
    return 'dining';
  }
  if (lower.includes('books') || lower.includes('cinema') || lower.includes('music') || lower.includes('digital')) {
    return 'digital';
  }
  if (lower.includes('charity') || lower.includes('community') || lower.includes('aid')) {
    return 'charity';
  }
  return 'retail';
}

export function normalizeDraftCardWithCategory(card: TradeInCard): TradeInCard & { category: RewardCategory } {
  return {
    ...card,
    category: card.category ?? inferCategoryForMerchant(card.merchant),
  };
}
