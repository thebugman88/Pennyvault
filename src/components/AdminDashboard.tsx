import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { DocumentSnapshot } from 'firebase/firestore';
import {
  Activity,
  AlertTriangle,
  Check,
  Database,
  Lock,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import {
  adminAdjustLedgerApi,
  adminFetchDiagnosticsApi,
  adminFetchOverviewApi,
  adminTransitionSubmissionApi,
  adminUpdateConfigApi,
  fetchBackendHealth,
  fetchBackendPublicConfig,
  fetchMerchantsAndReadiness,
  formatApiErrorMessage,
  IntegrationReadinessSnapshotResponse,
} from '../lib/apiClient';
import { DEFAULT_APP_CONFIG, PennyVaultRuntimeConfig } from '../lib/appConfig';
import { adminFetchPlatformData } from '../lib/firestoreService';
import { centsToDollarsString } from '../lib/pennyMath';
import { TransactionLifecycleState } from '../lib/validationConstants';
import {
  BackendDiagnosticsReport,
  BackendHealthStatus,
  LedgerEntryRecord,
  PlatformStats,
  RateLimitWindowSummary,
  SecurityAuditRecord,
  TradeInSubmission,
  UserProfile,
} from '../types/pennyvault';

type AdminTab = 'queue' | 'users' | 'security' | 'config';

const NEXT_ACTIONS_BY_STATE: Partial<
  Record<
    TransactionLifecycleState,
    Array<{ target: TransactionLifecycleState; label: string; tone: 'emerald' | 'copper' | 'red'; requiredPerm: string }>
  >
> = {
  submitted: [
    { target: 'pending_verification', label: 'Start Verification', tone: 'copper', requiredPerm: 'submissions:transition' },
    { target: 'rejected', label: 'Reject', tone: 'red', requiredPerm: 'submissions:transition' },
  ],
  pending_verification: [
    { target: 'balance_verified', label: 'Verify Balance', tone: 'copper', requiredPerm: 'submissions:transition' },
    { target: 'acquired', label: 'Acquire & Verify', tone: 'emerald', requiredPerm: 'submissions:transition' },
    { target: 'flagged_for_fraud', label: 'Flag Fraud', tone: 'red', requiredPerm: 'submissions:fraud_flag' },
    { target: 'rejected', label: 'Reject', tone: 'red', requiredPerm: 'submissions:transition' },
  ],
  balance_verified: [
    { target: 'acquired', label: 'Acquire Cards', tone: 'emerald', requiredPerm: 'submissions:transition' },
    { target: 'flagged_for_fraud', label: 'Flag Fraud', tone: 'red', requiredPerm: 'submissions:fraud_flag' },
    { target: 'rejected', label: 'Reject', tone: 'red', requiredPerm: 'submissions:transition' },
  ],
  pending_acquisition: [
    { target: 'acquired', label: 'Confirm Acquisition', tone: 'emerald', requiredPerm: 'submissions:transition' },
    { target: 'rejected', label: 'Reject', tone: 'red', requiredPerm: 'submissions:transition' },
  ],
  acquired: [
    { target: 'reward_issued', label: 'Issue Reward', tone: 'emerald', requiredPerm: 'submissions:transition' },
    { target: 'pending_liquidation', label: 'Queue Liquidation', tone: 'copper', requiredPerm: 'submissions:transition' },
    { target: 'disputed', label: 'Mark Disputed', tone: 'red', requiredPerm: 'disputes:resolve' },
  ],
  pending_liquidation: [
    { target: 'liquidated', label: 'Mark Liquidated', tone: 'copper', requiredPerm: 'submissions:transition' },
    { target: 'reward_issued', label: 'Issue Reward', tone: 'emerald', requiredPerm: 'submissions:transition' },
    { target: 'disputed', label: 'Mark Disputed', tone: 'red', requiredPerm: 'disputes:resolve' },
  ],
  liquidated: [
    { target: 'reward_issued', label: 'Issue Reward', tone: 'emerald', requiredPerm: 'submissions:transition' },
    { target: 'disputed', label: 'Mark Disputed', tone: 'red', requiredPerm: 'disputes:resolve' },
  ],
  reward_issued: [
    { target: 'disputed', label: 'Open Dispute', tone: 'copper', requiredPerm: 'disputes:resolve' },
    { target: 'reversed', label: 'Reverse Points', tone: 'red', requiredPerm: 'disputes:resolve' },
  ],
  flagged_for_fraud: [
    { target: 'pending_verification', label: 'Return to Verification', tone: 'copper', requiredPerm: 'submissions:transition' },
    { target: 'rejected', label: 'Reject', tone: 'red', requiredPerm: 'submissions:transition' },
  ],
  disputed: [
    { target: 'reward_issued', label: 'Resolve -> Issue', tone: 'emerald', requiredPerm: 'submissions:transition' },
    { target: 'reversed', label: 'Resolve -> Reverse', tone: 'red', requiredPerm: 'disputes:resolve' },
  ],
};

function badgeClassForStatus(status: string): string {
  if (status === 'CONNECTED') return 'text-[#10B981]';
  if (status === 'IAM_RESTRICTED' || status === 'DEGRADED') return 'text-[#D89060]';
  return 'text-[#F87171]';
}

export function AdminDashboard() {
  const { user, backendSession, isAdmin } = useAuth();
  const [activeTab, setActiveTab] = useState<AdminTab>('queue');

  const [users, setUsers] = useState<UserProfile[]>([]);
  const [submissions, setSubmissions] = useState<TradeInSubmission[]>([]);
  const [ledgerEntries, setLedgerEntries] = useState<LedgerEntryRecord[]>([]);
  const [audits, setAudits] = useState<SecurityAuditRecord[]>([]);
  const [rateLimits, setRateLimits] = useState<RateLimitWindowSummary[]>([]);
  const [health, setHealth] = useState<BackendHealthStatus | null>(null);
  const [diagnostics, setDiagnostics] = useState<BackendDiagnosticsReport | null>(null);
  const [runtimeConfig, setRuntimeConfig] = useState<PennyVaultRuntimeConfig>(DEFAULT_APP_CONFIG);
  const [integrations, setIntegrations] = useState<IntegrationReadinessSnapshotResponse | null>(
    null
  );

  const [lastSubDoc, setLastSubDoc] = useState<DocumentSnapshot | null>(null);
  const [hasMoreSubs, setHasMoreSubs] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [statusFilter, setStatusFilter] = useState<'pending' | 'all'>('pending');
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});
  const [selectedCardIndices, setSelectedCardIndices] = useState<Record<string, number[]>>({});

  // Manual Ledger Adjustment Form
  const [adjUserId, setAdjUserId] = useState('');
  const [adjDelta, setAdjDelta] = useState('50');
  const [adjReason, setAdjReason] = useState('');
  const [adjSubmitting, setAdjSubmitting] = useState(false);
  const [configSaving, setConfigSaving] = useState(false);

  const permissionsSet = useMemo(
    () => new Set(backendSession?.permissions ?? []),
    [backendSession?.permissions]
  );

  const loadData = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    setError(null);
    try {
      const overview = await adminFetchOverviewApi();
      setHealth(overview.health);
      setDiagnostics(overview.diagnostics);
      setRuntimeConfig(overview.config);
      setIntegrations(overview.integrations);
      setUsers(overview.users);
      setSubmissions(overview.submissions);
      setLedgerEntries(overview.ledgerEntries);
      setAudits(overview.audits);
      setRateLimits(overview.rateLimits);
      setHasMoreSubs(false);
      setLastSubDoc(null);
      if (overview.users.length > 0 && !adjUserId) {
        setAdjUserId(overview.users[0].uid);
      }
    } catch (overviewErr) {
      // Fallback when Admin SDK Firestore IAM is unavailable in Starter Tier preview
      try {
        const [healthRes, diagRes, cfgRes, merchRes, clientData] = await Promise.all([
          fetchBackendHealth().catch(() => null),
          adminFetchDiagnosticsApi().catch(() => null),
          fetchBackendPublicConfig().catch(() => null),
          fetchMerchantsAndReadiness().catch(() => null),
          adminFetchPlatformData(),
        ]);
        if (healthRes) setHealth(healthRes);
        if (diagRes) setDiagnostics(diagRes);
        if (cfgRes?.config) setRuntimeConfig(cfgRes.config);
        if (merchRes?.readiness) setIntegrations(merchRes.readiness);
        setUsers(clientData.users);
        setSubmissions(clientData.submissions);
        setLastSubDoc(clientData.lastSubmissionDoc);
        setHasMoreSubs(clientData.hasMoreSubmissions);
        if (clientData.users.length > 0 && !adjUserId) {
          setAdjUserId(clientData.users[0].uid);
        }
      } catch (fallbackErr) {
        setError(
          formatApiErrorMessage(
            fallbackErr instanceof Error ? fallbackErr : overviewErr,
            'Failed to load administrator data.'
          )
        );
      }
    } finally {
      setLoading(false);
    }
  }, [isAdmin, adjUserId]);

  async function handleLoadMoreSubmissions() {
    if (!isAdmin || !lastSubDoc || loadingMore) return;
    setLoadingMore(true);
    try {
      const next = await adminFetchPlatformData({ lastSubmissionSnap: lastSubDoc });
      setSubmissions((prev) => [...prev, ...next.submissions]);
      setLastSubDoc(next.lastSubmissionDoc);
      setHasMoreSubs(next.hasMoreSubmissions);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load more submissions.');
    } finally {
      setLoadingMore(false);
    }
  }

  useEffect(() => {
    if (isAdmin) {
      void loadData();
    }
  }, [isAdmin, loadData]);

  const stats: PlatformStats = useMemo(() => {
    let pendingCount = 0;
    let approvedCount = 0;
    let rejectedCount = 0;
    let totalGrossCents = 0;
    let approvedRecoveredPoints = 0;
    let approvedRetainedCents = 0;

    for (const sub of submissions) {
      totalGrossCents += sub.grossCents;
      if (sub.status === 'pending') pendingCount += 1;
      if (sub.status === 'approved') {
        approvedCount += 1;
        approvedRecoveredPoints += sub.pennyPoints;
        approvedRetainedCents += sub.platformRetainedCents;
      }
      if (sub.status === 'rejected') rejectedCount += 1;
    }

    return {
      totalUsers: users.length,
      totalSubmissions: submissions.length,
      pendingCount,
      approvedCount,
      rejectedCount,
      totalGrossCents,
      approvedRecoveredPoints,
      approvedRetainedCents,
    };
  }, [users, submissions]);

  const liabilityTotals = useMemo(
    () =>
      users.reduce(
        (acc, u) => ({
          availablePoints: acc.availablePoints + u.availablePoints,
          pendingPoints: acc.pendingPoints + u.pendingPoints,
          reservedPoints: acc.reservedPoints + (u.reservedPoints ?? 0),
          redeemedPoints: acc.redeemedPoints + (u.redeemedPoints ?? 0),
          reversedPoints: acc.reversedPoints + (u.reversedPoints ?? 0),
        }),
        {
          availablePoints: 0,
          pendingPoints: 0,
          reservedPoints: 0,
          redeemedPoints: 0,
          reversedPoints: 0,
        }
      ),
    [users]
  );

  const visibleSubmissions = useMemo(() => {
    if (statusFilter === 'pending') {
      return submissions.filter((s) => s.status === 'pending');
    }
    return submissions;
  }, [submissions, statusFilter]);

  function toggleCardAcquisitionIndex(subId: string, cardCount: number, idx: number) {
    setSelectedCardIndices((prev) => {
      const current = prev[subId] ?? Array.from({ length: cardCount }, (_, i) => i);
      const exists = current.includes(idx);
      const next = exists ? current.filter((n) => n !== idx) : [...current, idx].sort((a, b) => a - b);
      return { ...prev, [subId]: next };
    });
  }

  async function handleTransition(
    sub: TradeInSubmission,
    targetState: TransactionLifecycleState
  ) {
    if (!user) return;
    setProcessingId(sub.id);
    setError(null);
    setStatusMessage(null);
    try {
      const reason =
        (reviewNotes[sub.id] ?? '').trim() ||
        `Lifecycle transition to ${targetState} by ${user.email ?? user.uid}.`;
      const selected = selectedCardIndices[sub.id];
      const acquiredCardIndices =
        targetState === 'acquired' &&
        Array.isArray(selected) &&
        selected.length > 0 &&
        selected.length < sub.cardCount
          ? selected
          : undefined;

      await adminTransitionSubmissionApi({
        submissionId: sub.id,
        targetState,
        reason,
        acquiredCardIndices,
        idempotencyKey: `adm_${sub.id}_${targetState}_${Date.now()}`,
      });
      setStatusMessage(
        `Submission ${sub.id.slice(0, 8)} transitioned to ${targetState.replace(/_/g, ' ')}.`
      );
      await loadData();
    } catch (err) {
      setError(formatApiErrorMessage(err, 'Unable to transition submission state.'));
    } finally {
      setProcessingId(null);
    }
  }

  async function handleManualAdjustment(e: React.FormEvent) {
    e.preventDefault();
    if (!adjUserId) return;
    setAdjSubmitting(true);
    setError(null);
    setStatusMessage(null);
    try {
      const parsedDelta = Number.parseInt(adjDelta, 10);
      if (!Number.isInteger(parsedDelta) || parsedDelta === 0) {
        throw new Error('Points delta must be a non-zero integer.');
      }
      const res = await adminAdjustLedgerApi({
        userId: adjUserId,
        pointsDelta: parsedDelta,
        reason: adjReason.trim() || 'Manual sandbox ledger adjustment',
        idempotencyKey: `adj_${adjUserId}_${Date.now()}`,
      });
      setStatusMessage(
        `Ledger entry ${res.ledgerEntryId} recorded (${parsedDelta > 0 ? '+' : ''}${parsedDelta} pts).`
      );
      setAdjReason('');
      await loadData();
    } catch (err) {
      setError(formatApiErrorMessage(err, 'Unable to record ledger adjustment.'));
    } finally {
      setAdjSubmitting(false);
    }
  }

  async function handleToggleConfigFlag(
    key: 'maintenanceMode' | 'submissionsSuspended'
  ) {
    setConfigSaving(true);
    setError(null);
    setStatusMessage(null);
    try {
      const nextVal = !runtimeConfig[key];
      const res = await adminUpdateConfigApi({ [key]: nextVal });
      setRuntimeConfig(res.config);
      setStatusMessage(`Updated ${key} to ${String(nextVal)}.`);
    } catch (err) {
      setError(formatApiErrorMessage(err, `Unable to update ${key}.`));
    } finally {
      setConfigSaving(false);
    }
  }

  if (!user || !isAdmin) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-14">
        <div className="bg-[#181B21] border border-[#4E2525] rounded-2xl p-8 text-center space-y-4">
          <ShieldAlert className="w-8 h-8 text-[#F87171] mx-auto" />
          <h1 className="font-display text-2xl font-bold text-[#F1F3F5]">
            Administrator Access Restricted
          </h1>
          <p className="text-sm text-[#9BA3B0]">
            This console is protected exclusively by server-verified Firebase Auth custom claims,
            RBAC permissions, token revocation checks, and locked Firestore security rules.
          </p>
        </div>
      </div>
    );
  }

  const isIamRestricted =
    health?.checks.firestoreConnectivity === 'IAM_RESTRICTED' ||
    diagnostics?.checks.firestoreWrite === 'IAM_RESTRICTED';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 lg:py-12 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-medium text-[#10B981] inline-flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4" />
            Verified Administrator Console · Role: {backendSession?.role ?? 'claims-verified'}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#F1F3F5]">
            Platform Operations & Backend Governance
          </h1>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={() => void loadData()}
          className="min-h-[44px] px-4 py-2 rounded-xl bg-[#181B21] hover:bg-[#222630] border border-[#2C323E] text-sm font-medium text-[#E5E7EB] inline-flex items-center gap-2 self-start sm:self-auto cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh Data
        </button>
      </div>

      {/* IAM Notice when running in Starter Tier AI Studio Preview */}
      {isIamRestricted && (
        <div className="rounded-xl bg-[#1D1A15] border border-[#C87A4B]/50 p-4 flex items-start gap-3 text-xs sm:text-sm text-[#E5C8B0]">
          <AlertTriangle className="w-5 h-5 text-[#D89060] shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-semibold text-[#F1F3F5]">
              Preview Environment Notice: Server-Side Firestore Admin IAM Restricted
            </p>
            <p className="leading-relaxed">
              The Express gateway (<span className="font-mono">/api/v1</span>) and Firebase ID token
              verification are active, while Admin SDK Firestore writes require{' '}
              <span className="font-mono">roles/datastore.user</span> and{' '}
              <span className="font-mono">roles/firebaseauth.admin</span> in Cloud Run / GCP IAM (see{' '}
              <span className="font-mono">DEPLOYMENT_CHECKLIST.md</span>).
            </p>
          </div>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-xl bg-[#2A1818] border border-[#7F2929] p-4 text-sm text-[#FCA5A5]"
        >
          {error}
        </div>
      )}

      {statusMessage && (
        <div
          role="status"
          className="rounded-xl bg-[#15221D] border border-[#10B981]/50 p-4 text-sm text-[#A7F3D0]"
        >
          {statusMessage}
        </div>
      )}

      {/* Platform KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#181B21] border border-[#262B35] rounded-2xl p-5 space-y-1">
          <p className="text-xs text-[#8E96A4]">Registered Users</p>
          <p className="font-mono text-2xl sm:text-3xl font-bold text-[#F1F3F5] tabular-nums">
            {stats.totalUsers}
          </p>
          <p className="text-xs font-mono text-[#8E96A4] tabular-nums">
            {liabilityTotals.availablePoints.toLocaleString('en-US')} avail pts liability
          </p>
        </div>
        <div className="bg-[#181B21] border border-[#262B35] rounded-2xl p-5 space-y-1">
          <p className="text-xs text-[#8E96A4]">Test Submissions</p>
          <p className="font-mono text-2xl sm:text-3xl font-bold text-[#F1F3F5] tabular-nums">
            {stats.totalSubmissions}
          </p>
          <p className="text-xs text-[#D89060] font-mono tabular-nums">
            {stats.pendingCount} pending review
          </p>
        </div>
        <div className="bg-[#181B21] border border-[#262B35] rounded-2xl p-5 space-y-1">
          <p className="text-xs text-[#8E96A4]">Gross Test Value</p>
          <p className="font-mono text-2xl sm:text-3xl font-bold text-[#10B981] tabular-nums">
            {centsToDollarsString(stats.totalGrossCents)}
          </p>
          <p className="text-xs font-mono text-[#8E96A4] tabular-nums">
            {liabilityTotals.pendingPoints.toLocaleString('en-US')} pending pts
          </p>
        </div>
        <div className="bg-[#181B21] border border-[#262B35] rounded-2xl p-5 space-y-1">
          <p className="text-xs text-[#8E96A4]">Retained Share (Issued)</p>
          <p className="font-mono text-2xl sm:text-3xl font-bold text-[#D89060] tabular-nums">
            {centsToDollarsString(stats.approvedRetainedCents)}
          </p>
          <p className="text-xs font-mono text-[#8E96A4] uppercase">
            env: {runtimeConfig.environmentMode}
          </p>
        </div>
      </div>

      {/* Console Tab Bar */}
      <div className="flex flex-wrap gap-2 border-b border-[#242832] pb-3">
        {(
          [
            { id: 'queue', label: 'Submissions & Lifecycle', icon: Database },
            { id: 'users', label: 'Users & Penny Ledger', icon: Users },
            { id: 'security', label: 'Diagnostics, Rate Limits & Audits', icon: Activity },
            { id: 'config', label: 'Config & Kill Switches', icon: Sliders },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[40px] px-4 py-2 rounded-xl text-xs sm:text-sm font-medium inline-flex items-center gap-2 transition-colors cursor-pointer ${
                active
                  ? 'bg-[#C87A4B] text-[#111317] font-semibold'
                  : 'bg-[#181B21] border border-[#262B35] text-[#9BA3B0] hover:text-[#F1F3F5]'
              }`}
            >
              <Icon className="w-4 h-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: Submissions & 14-State Lifecycle */}
      {activeTab === 'queue' && (
        <section className="bg-[#181B21] border border-[#262B35] rounded-2xl overflow-hidden">
          <div className="p-5 border-b border-[#242832] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <h2 className="font-display text-lg font-semibold text-[#F1F3F5]">
              Synthetic Submissions & 14-State Lifecycle Queue
            </h2>
            <div className="inline-flex p-1 rounded-xl bg-[#111317] border border-[#262B35] self-start">
              <button
                type="button"
                onClick={() => setStatusFilter('pending')}
                className={`min-h-[34px] px-3.5 rounded-lg text-xs font-medium cursor-pointer ${
                  statusFilter === 'pending'
                    ? 'bg-[#C87A4B] text-[#111317] font-semibold'
                    : 'text-[#9BA3B0]'
                }`}
              >
                Pending ({stats.pendingCount})
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter('all')}
                className={`min-h-[34px] px-3.5 rounded-lg text-xs font-medium cursor-pointer ${
                  statusFilter === 'all'
                    ? 'bg-[#C87A4B] text-[#111317] font-semibold'
                    : 'text-[#9BA3B0]'
                }`}
              >
                All ({stats.totalSubmissions})
              </button>
            </div>
          </div>

          {visibleSubmissions.length === 0 ? (
            <p className="p-8 text-center text-sm text-[#8E96A4]">
              No synthetic submissions in this queue.
            </p>
          ) : (
            <div className="divide-y divide-[#222630]">
              {visibleSubmissions.map((sub) => {
                const currentLifecycle: TransactionLifecycleState =
                  sub.lifecycleState ??
                  (sub.status === 'approved'
                    ? 'reward_issued'
                    : sub.status === 'rejected'
                    ? 'rejected'
                    : 'pending_verification');
                const actions = (NEXT_ACTIONS_BY_STATE[currentLifecycle] ?? []).filter(
                  (act) => permissionsSet.size === 0 || permissionsSet.has(act.requiredPerm)
                );
                const canSelectPartial =
                  sub.cardCount > 1 &&
                  (currentLifecycle === 'pending_verification' ||
                    currentLifecycle === 'balance_verified' ||
                    currentLifecycle === 'pending_acquisition');
                const selectedIndices =
                  selectedCardIndices[sub.id] ??
                  Array.from({ length: sub.cardCount }, (_, i) => i);

                return (
                  <div key={sub.id} className="p-5 space-y-3">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#8E96A4]">
                          <span className="font-semibold text-[#F1F3F5]">{sub.userDisplayName}</span>
                          <span>·</span>
                          <span className="truncate">{sub.userEmail}</span>
                          <span>·</span>
                          <span className="font-mono">{sub.mode}</span>
                          <span>·</span>
                          <span className="font-mono px-2 py-0.5 rounded bg-[#111317] border border-[#2C323E] text-[#D89060]">
                            {currentLifecycle}
                          </span>
                        </div>
                        <p className="text-sm text-[#E5E7EB]">
                          {sub.cardCount} synthetic {sub.cardCount === 1 ? 'card' : 'cards'}
                          {typeof sub.acquiredCardCount === 'number' &&
                          sub.acquiredCardCount < sub.cardCount
                            ? ` (${sub.acquiredCardCount} acquired)`
                            : ''}{' '}
                          ·{' '}
                          <span className="font-mono tabular-nums">
                            {centsToDollarsString(sub.grossCents)}
                          </span>{' '}
                          gross at <span className="font-mono">{sub.recoveryRatePercent}%</span> →{' '}
                          <span className="font-mono font-semibold text-[#10B981] tabular-nums">
                            {sub.pennyPoints} pts
                          </span>
                        </p>
                        <p className="text-xs text-[#8E96A4] truncate">
                          {sub.cards
                            .map((c) => `${c.merchant} [${c.testLabel}] (${centsToDollarsString(c.balanceCents)})`)
                            .join(' · ')}
                        </p>
                      </div>

                      {actions.length > 0 ? (
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <input
                            type="text"
                            maxLength={300}
                            placeholder="Audit reason..."
                            value={reviewNotes[sub.id] ?? ''}
                            onChange={(e) =>
                              setReviewNotes((prev) => ({ ...prev, [sub.id]: e.target.value }))
                            }
                            aria-label={`Audit note for submission ${sub.id}`}
                            className="min-h-[38px] px-3 rounded-xl bg-[#111317] border border-[#2C323E] text-xs text-[#F1F3F5] w-44 focus:outline-none focus:border-[#C87A4B]"
                          />
                          {actions.map((act) => (
                            <button
                              key={act.target}
                              type="button"
                              disabled={processingId === sub.id}
                              onClick={() => void handleTransition(sub, act.target)}
                              className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40 ${
                                act.tone === 'emerald'
                                  ? 'bg-[#10B981] hover:bg-[#34D399] text-[#0D1114]'
                                  : act.tone === 'red'
                                  ? 'bg-[#2A1B1E] hover:bg-[#3A2226] border border-[#7F2929] text-[#FCA5A5]'
                                  : 'bg-[#252A35] hover:bg-[#2F3543] border border-[#384050] text-[#F1F3F5]'
                              }`}
                            >
                              {act.tone === 'emerald' ? (
                                <Check className="w-3.5 h-3.5" />
                              ) : act.tone === 'red' ? (
                                <X className="w-3.5 h-3.5" />
                              ) : null}
                              {act.label}
                            </button>
                          ))}
                        </div>
                      ) : (
                        <span className="text-xs font-mono text-[#8E96A4] capitalize shrink-0">
                          {currentLifecycle.replace(/_/g, ' ')}
                        </span>
                      )}
                    </div>

                    {canSelectPartial && (
                      <div className="pt-2 border-t border-[#222630] flex flex-wrap items-center gap-2 text-xs">
                        <span className="text-[#8E96A4]">Cards to acquire ({selectedIndices.length}/{sub.cardCount}):</span>
                        {sub.cards.map((card, idx) => {
                          const checked = selectedIndices.includes(idx);
                          return (
                            <label
                              key={`${sub.id}-card-${idx}`}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#111317] border border-[#2C323E] text-[#E5E7EB] cursor-pointer"
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() =>
                                  toggleCardAcquisitionIndex(sub.id, sub.cardCount, idx)
                                }
                              />
                              <span className="font-mono">
                                #{idx + 1} {card.testLabel} ({centsToDollarsString(card.balanceCents)})
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {hasMoreSubs && (
            <div className="p-4 border-t border-[#222630] bg-[#14171D] flex justify-center">
              <button
                type="button"
                disabled={loadingMore}
                onClick={() => void handleLoadMoreSubmissions()}
                className="min-h-[40px] px-5 py-2 rounded-xl bg-[#181B21] hover:bg-[#222630] border border-[#2C323E] text-xs font-semibold text-[#E5E7EB] transition-colors cursor-pointer disabled:opacity-50"
              >
                {loadingMore ? 'Loading next page...' : 'Load More Submissions'}
              </button>
            </div>
          )}
        </section>
      )}

      {/* TAB 2: Registered Users, Liabilities & Manual Ledger Adjustment */}
      {activeTab === 'users' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {[
              { label: 'Available Liability', val: liabilityTotals.availablePoints, color: 'text-[#10B981]' },
              { label: 'Pending Liability', val: liabilityTotals.pendingPoints, color: 'text-[#D89060]' },
              { label: 'Reserved Points', val: liabilityTotals.reservedPoints, color: 'text-[#F1F3F5]' },
              { label: 'Redeemed Total', val: liabilityTotals.redeemedPoints, color: 'text-[#9BA3B0]' },
              { label: 'Reversed Total', val: liabilityTotals.reversedPoints, color: 'text-[#F87171]' },
            ].map((item) => (
              <div key={item.label} className="bg-[#181B21] border border-[#262B35] rounded-xl p-4">
                <p className="text-xs text-[#8E96A4]">{item.label}</p>
                <p className={`font-mono text-xl font-bold tabular-nums mt-1 ${item.color}`}>
                  {item.val.toLocaleString('en-US')}
                </p>
              </div>
            ))}
          </div>

          <section className="bg-[#181B21] border border-[#262B35] rounded-2xl overflow-hidden">
            <div className="p-5 border-b border-[#242832]">
              <h2 className="font-display text-lg font-semibold text-[#F1F3F5]">
                Registered Users ({users.length})
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#242832] text-xs text-[#8E96A4]">
                    <th className="py-3.5 px-5 font-medium">User</th>
                    <th className="py-3.5 px-4 font-medium">Role</th>
                    <th className="py-3.5 px-4 font-medium text-right">Subs</th>
                    <th className="py-3.5 px-4 font-medium text-right">Pending</th>
                    <th className="py-3.5 px-4 font-medium text-right">Available</th>
                    <th className="py-3.5 px-5 font-medium text-right">Remainder</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#222630] text-sm">
                  {users.map((u) => (
                    <tr key={u.uid} className="hover:bg-[#1C2028]/60">
                      <td className="py-3.5 px-5">
                        <p className="font-medium text-[#F1F3F5]">{u.displayName}</p>
                        <p className="text-xs text-[#8E96A4]">{u.email}</p>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-[#9BA3B0]">{u.role}</td>
                      <td className="py-3.5 px-4 text-right font-mono text-[#E5E7EB] tabular-nums">
                        {u.totalSubmissions}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-[#D89060] tabular-nums">
                        {u.pendingPoints.toLocaleString('en-US')}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-semibold text-[#10B981] tabular-nums">
                        {u.availablePoints.toLocaleString('en-US')}
                      </td>
                      <td className="py-3.5 px-5 text-right font-mono text-xs text-[#8E96A4] tabular-nums">
                        {u.fractionalRemainderHundredths ?? 0}/100
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="bg-[#181B21] border border-[#262B35] rounded-2xl p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold text-[#F1F3F5]">
              Authoritative Manual Ledger Adjustment
            </h2>
            {(permissionsSet.size === 0 || permissionsSet.has('ledger:reverse')) ? (
              <form
                onSubmit={(e) => void handleManualAdjustment(e)}
                className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end"
              >
                <div className="space-y-1">
                  <label className="text-xs text-[#9BA3B0] block">Target User</label>
                  <select
                    value={adjUserId}
                    onChange={(e) => setAdjUserId(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl bg-[#111317] border border-[#2C323E] text-xs text-[#F1F3F5]"
                  >
                    {users.map((u) => (
                      <option key={u.uid} value={u.uid}>
                        {u.displayName} ({u.email})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-[#9BA3B0] block">Points Delta (+/- integer)</label>
                  <input
                    type="number"
                    value={adjDelta}
                    onChange={(e) => setAdjDelta(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl bg-[#111317] border border-[#2C323E] font-mono text-sm text-[#F1F3F5]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-[#9BA3B0] block">Audit Reason</label>
                  <input
                    type="text"
                    required
                    placeholder="Required adjustment note"
                    value={adjReason}
                    onChange={(e) => setAdjReason(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl bg-[#111317] border border-[#2C323E] text-xs text-[#F1F3F5]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={adjSubmitting || !adjUserId}
                  className="min-h-[42px] px-4 rounded-xl bg-[#C87A4B] hover:bg-[#D89060] text-[#111317] text-xs font-semibold cursor-pointer disabled:opacity-40"
                >
                  {adjSubmitting ? 'Posting Entry...' : 'Post Ledger Adjustment'}
                </button>
              </form>
            ) : (
              <p className="text-xs text-[#8E96A4]">
                Your RBAC role ({backendSession?.role}) does not hold <span className="font-mono">ledger:reverse</span> permission.
              </p>
            )}

            {ledgerEntries.length > 0 && (
              <div className="pt-4 border-t border-[#242832] space-y-2">
                <p className="text-xs font-medium text-[#8E96A4]">Recent Append-Only Ledger Entries</p>
                <div className="divide-y divide-[#222630] max-h-64 overflow-y-auto">
                  {ledgerEntries.slice(0, 15).map((entry) => (
                    <div key={entry.id} className="py-2 flex items-center justify-between text-xs gap-4">
                      <span className="font-mono text-[#D89060]">{entry.entryType}</span>
                      <span className="text-[#9BA3B0] truncate flex-1">{entry.reason}</span>
                      <span className="font-mono font-semibold text-[#F1F3F5] tabular-nums">
                        {entry.pointsDelta >= 0 ? `+${entry.pointsDelta}` : entry.pointsDelta} pts
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 3: Diagnostics, Rate Limits & Security Audits */}
      {activeTab === 'security' && (
        <div className="space-y-6">
          <section className="bg-[#181B21] border border-[#262B35] rounded-2xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg font-semibold text-[#F1F3F5]">
                Backend Diagnostics & Connectivity (Admin Only)
              </h2>
              {health && (
                <span className="font-mono text-xs px-2.5 py-1 rounded bg-[#111317] border border-[#2C323E] text-[#9BA3B0]">
                  {health.version} · uptime {health.uptimeSeconds}s
                </span>
              )}
            </div>

            {diagnostics ? (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                  {[
                    { label: 'Firestore Connectivity', val: diagnostics.checks.firestoreConnectivity },
                    { label: 'Firestore Read Probe', val: diagnostics.checks.firestoreRead },
                    { label: 'Firestore Write Probe', val: diagnostics.checks.firestoreWrite },
                    { label: 'Composite Indexes', val: diagnostics.checks.compositeIndexes },
                    { label: 'Auth Admin SDK', val: diagnostics.checks.adminAuthReadiness },
                    { label: 'App Check Mode', val: diagnostics.checks.appCheckEnforcement.toUpperCase() },
                    { label: 'Token Revocation Check', val: diagnostics.checks.tokenRevocationCheck ? 'ENABLED' : 'STANDARD' },
                    { label: 'Database ID', val: diagnostics.firestoreDatabaseId },
                  ].map((item) => (
                    <div key={item.label} className="bg-[#111317] border border-[#262B35] rounded-xl p-3.5 space-y-1">
                      <p className="text-[#8E96A4]">{item.label}</p>
                      <p className={`font-mono font-semibold truncate ${badgeClassForStatus(item.val)}`}>
                        {item.val}
                      </p>
                    </div>
                  ))}
                </div>

                {diagnostics.remediationHints.length > 0 && (
                  <div className="bg-[#111317] border border-[#2C323E] rounded-xl p-4 space-y-1.5 text-xs">
                    <p className="font-semibold text-[#D89060]">Remediation & Hardening Hints</p>
                    <ul className="list-disc pl-4 space-y-1 text-[#9BA3B0]">
                      {diagnostics.remediationHints.map((hint, idx) => (
                        <li key={idx}>{hint}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-sm text-[#8E96A4]">Diagnostics probe unavailable.</p>
            )}
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="bg-[#181B21] border border-[#262B35] rounded-2xl overflow-hidden">
              <div className="p-5 border-b border-[#242832]">
                <h2 className="font-display text-base font-semibold text-[#F1F3F5]">
                  Rate-Limit Windows ({rateLimits.length})
                </h2>
              </div>
              {rateLimits.length === 0 ? (
                <p className="p-6 text-xs text-[#8E96A4]">
                  No server-side rate-limit counters recorded yet (requires Admin SDK Firestore writes).
                </p>
              ) : (
                <div className="divide-y divide-[#222630] max-h-80 overflow-y-auto">
                  {rateLimits.map((rl) => (
                    <div
                      key={`${rl.scope}-${rl.identifierKey}`}
                      className="px-5 py-3 flex items-center justify-between text-xs"
                    >
                      <div>
                        <p className="font-mono text-[#F1F3F5]">{rl.scope}</p>
                        <p className="font-mono text-[#8E96A4]">{rl.identifierKey}</p>
                      </div>
                      <div className="text-right font-mono tabular-nums">
                        <p className="text-[#10B981]">
                          {rl.count}/{rl.limit}
                        </p>
                        <p className="text-[#F87171]">blocked: {rl.blockedCount}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="bg-[#181B21] border border-[#262B35] rounded-2xl overflow-hidden">
              <div className="p-5 border-b border-[#242832]">
                <h2 className="font-display text-base font-semibold text-[#F1F3F5]">
                  Security Audit Trail ({audits.length})
                </h2>
              </div>
              {audits.length === 0 ? (
                <p className="p-6 text-xs text-[#8E96A4]">
                  Security audit events appear here once server-side admin/state actions execute.
                </p>
              ) : (
                <div className="divide-y divide-[#222630] max-h-80 overflow-y-auto">
                  {audits.map((audit) => (
                    <div key={audit.id} className="px-5 py-3 space-y-0.5 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-[#D89060]">{audit.action}</span>
                        <span className="font-mono text-[#8E96A4]">{audit.targetPath}</span>
                      </div>
                      <p className="text-[#9BA3B0]">{audit.summary}</p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* TAB 4: Runtime Config, Locked Kill Switches & Readiness */}
      {activeTab === 'config' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section className="bg-[#181B21] border border-[#262B35] rounded-2xl p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold text-[#F1F3F5]">
              Runtime Governance & Kill Switches
            </h2>
            <p className="text-xs text-[#8E96A4]">
              Operational switches managed by <span className="font-mono">super_admin</span> via{' '}
              <span className="font-mono">PATCH /api/v1/admin/config</span>. Commercial kill switches
              remain locked in Phase 3.5 sandbox.
            </p>
            <div className="divide-y divide-[#222630]">
              {(
                [
                  {
                    key: 'maintenanceMode',
                    label: 'Platform Maintenance Mode',
                    desc: 'Temporarily signals maintenance across backend health & trade-in entrypoints.',
                  },
                  {
                    key: 'submissionsSuspended',
                    label: 'Suspend New Submissions',
                    desc: 'Emergency switch to reject new POST /api/v1/submissions requests.',
                  },
                ] as const
              ).map((item) => {
                const enabled = runtimeConfig[item.key];
                const canConfigUpdate =
                  permissionsSet.size === 0 || permissionsSet.has('config:update');
                return (
                  <div key={item.key} className="py-3.5 flex items-center justify-between gap-4">
                    <div>
                      <p className="text-sm font-medium text-[#F1F3F5]">{item.label}</p>
                      <p className="text-xs text-[#8E96A4]">{item.desc}</p>
                    </div>
                    <button
                      type="button"
                      disabled={configSaving || !canConfigUpdate}
                      onClick={() => void handleToggleConfigFlag(item.key)}
                      className={`min-h-[36px] px-3.5 rounded-lg text-xs font-mono font-semibold shrink-0 cursor-pointer disabled:opacity-40 ${
                        enabled
                          ? 'bg-[#10B981]/20 border border-[#10B981]/50 text-[#10B981]'
                          : 'bg-[#111317] border border-[#2C323E] text-[#9BA3B0]'
                      }`}
                    >
                      {enabled ? 'ENABLED' : 'OFF'}
                    </button>
                  </div>
                );
              })}

              {(
                [
                  {
                    key: 'sandboxOnly',
                    label: 'Synthetic Sandbox Only Mode',
                    desc: 'Server-locked in Phase 3.5; blocks all live commercial gift card claims.',
                  },
                  {
                    key: 'liveVerificationKillSwitch',
                    label: 'Live Balance Verification Kill Switch',
                    desc: 'Server-locked in Phase 3.5 until merchant authorization & Phase 4 contracts.',
                  },
                  {
                    key: 'rewardIssuanceKillSwitch',
                    label: 'Live Reward Issuance Kill Switch',
                    desc: 'Server-locked in Phase 3.5; real reward catalog issuance remains disabled.',
                  },
                ] as const
              ).map((item) => (
                <div key={item.key} className="py-3.5 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium text-[#F1F3F5]">{item.label}</p>
                    <p className="text-xs text-[#8E96A4]">{item.desc}</p>
                  </div>
                  <span className="min-h-[34px] px-3 rounded-lg text-[11px] font-mono font-semibold shrink-0 inline-flex items-center gap-1.5 bg-[#1D1A15] border border-[#C87A4B]/50 text-[#D89060]">
                    <Lock className="w-3.5 h-3.5" />
                    LOCKED (SANDBOX)
                  </span>
                </div>
              ))}
            </div>
          </section>

          <section className="bg-[#181B21] border border-[#262B35] rounded-2xl p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold text-[#F1F3F5]">
              Integration Readiness & Production Gate
            </h2>
            {integrations ? (
              <div className="space-y-3">
                {integrations.connectors.map((c) => (
                  <div
                    key={c.id}
                    className="p-3.5 rounded-xl bg-[#111317] border border-[#262B35] space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-medium text-[#F1F3F5]">{c.name}</p>
                      <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-[#181B21] border border-[#2C323E] text-[#D89060]">
                        {c.readinessStatus}
                      </span>
                    </div>
                    <p className="text-xs text-[#8E96A4]">{c.summary}</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[#8E96A4]">Loading connector readiness snapshot...</p>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
