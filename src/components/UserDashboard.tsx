import { useMemo, useState } from 'react';
import { ArrowRight, PlusCircle, Search, Trash2 } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { cancelSubmissionApi, formatApiErrorMessage } from '../lib/apiClient';
import { checkSubmissionThrottle, DEFAULT_APP_CONFIG } from '../lib/appConfig';
import { centsToDollarsString, pointsToDollarsString } from '../lib/pennyMath';
import { AppView, SubmissionStatus } from '../types/pennyvault';

interface UserDashboardProps {
  onNavigate: (view: AppView) => void;
}

const CANCELLABLE_STATES = new Set([
  'draft',
  'submitted',
  'pending_verification',
  'balance_verified',
]);

export function UserDashboard({ onNavigate }: UserDashboardProps) {
  const { user, profile, submissions, transactions, ledgerEntries, loadingData, signInWithGoogle } =
    useAuth();
  const [statusFilter, setStatusFilter] = useState<'all' | SubmissionStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [cancelingId, setCancelingId] = useState<string | null>(null);
  const [cancelError, setCancelError] = useState<string | null>(null);

  const metrics = useMemo(() => {
    let fallbackAvailable = 0;
    let fallbackPending = 0;
    let fallbackRecoveredCents = 0;
    for (const sub of submissions) {
      if (sub.status === 'approved') {
        fallbackAvailable += sub.pennyPoints;
        fallbackRecoveredCents += sub.grossCents;
      } else if (sub.status === 'pending') {
        fallbackPending += sub.pennyPoints;
      }
    }
    const throttle = checkSubmissionThrottle({
      recentSubmissionTimestampsMs: submissions.map((s) => s.createdAtMs),
    });

    return {
      availablePoints: profile ? profile.availablePoints : fallbackAvailable,
      pendingPoints: profile ? profile.pendingPoints : fallbackPending,
      reservedPoints: profile?.reservedPoints ?? 0,
      redeemedPoints: profile?.redeemedPoints ?? 0,
      reversedPoints: profile?.reversedPoints ?? 0,
      fractionalRemainderHundredths: profile?.fractionalRemainderHundredths ?? 0,
      lifetimeRecoveredCents: profile ? profile.lifetimeRecoveredCents : fallbackRecoveredCents,
      submissionCount: profile ? Math.max(profile.totalSubmissions, submissions.length) : submissions.length,
      remainingDaily: throttle.remainingDaily,
    };
  }, [profile, submissions]);

  const filteredSubmissions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return submissions.filter((sub) => {
      if (statusFilter !== 'all' && sub.status !== statusFilter) return false;
      if (!q) return true;
      const inId = sub.id.toLowerCase().includes(q);
      const inLifecycle = (sub.lifecycleState ?? sub.status).toLowerCase().includes(q);
      const inCards = sub.cards.some(
        (c) => c.merchant.toLowerCase().includes(q) || c.testLabel.toLowerCase().includes(q)
      );
      return inId || inLifecycle || inCards;
    });
  }, [submissions, statusFilter, searchQuery]);

  async function handleCancelSubmission(submissionId: string) {
    setCancelingId(submissionId);
    setCancelError(null);
    try {
      await cancelSubmissionApi({ submissionId });
    } catch (err) {
      setCancelError(formatApiErrorMessage(err, 'Unable to cancel submission.'));
    } finally {
      setCancelingId(null);
    }
  }

  if (!user) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-14">
        <div className="bg-[#181B21] border border-[#262B35] rounded-2xl p-8 text-center space-y-5">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F1F3F5]">
            Sign in to view your PennyVault
          </h1>
          <p className="text-sm sm:text-base text-[#9BA3B0] max-w-md mx-auto leading-relaxed">
            Use Google Sign-In to track your available Penny Points, pending synthetic test
            submissions, and lifetime recovered value.
          </p>
          <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              className="min-h-[48px] px-6 py-3 rounded-xl bg-[#C87A4B] hover:bg-[#D89060] text-[#111317] font-semibold text-sm transition-colors cursor-pointer"
            >
              Sign In with Google
            </button>
            <button
              type="button"
              onClick={() => onNavigate('calculator')}
              className="min-h-[48px] px-5 py-3 rounded-xl bg-[#111317] hover:bg-[#20242C] border border-[#2C323E] text-sm font-medium text-[#E5E7EB] transition-colors cursor-pointer"
            >
              Try Reward Calculator
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 lg:py-12 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#F1F3F5]">
            Your Vault Dashboard
          </h1>
          <p className="text-sm text-[#9BA3B0]">
            Track available Penny Points, pending test batches, and daily sandbox quota (
            <span className="font-mono text-[#D89060] tabular-nums">
              {metrics.remainingDaily}/{DEFAULT_APP_CONFIG.dailySubmissionLimit}
            </span>{' '}
            remaining today).
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('trade-in')}
          className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#C87A4B] hover:bg-[#D89060] text-[#111317] text-sm font-semibold inline-flex items-center gap-2 self-start sm:self-auto whitespace-nowrap shrink-0 cursor-pointer"
        >
          <PlusCircle className="w-4 h-4" />
          New Test Trade-In
        </button>
      </div>

      {/* KPI Metrics Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#181B21] border border-[#262B35] rounded-2xl p-5 space-y-1">
          <p className="text-xs text-[#8E96A4]">Available Penny Points</p>
          <p className="font-mono text-2xl sm:text-3xl font-bold text-[#10B981] tabular-nums">
            {metrics.availablePoints.toLocaleString('en-US')}
          </p>
          <p className="text-xs font-mono text-[#9BA3B0] tabular-nums">
            {pointsToDollarsString(metrics.availablePoints)} reward value
            {metrics.fractionalRemainderHundredths > 0
              ? ` (+${metrics.fractionalRemainderHundredths}/100 carry)`
              : ''}
          </p>
        </div>

        <div className="bg-[#181B21] border border-[#262B35] rounded-2xl p-5 space-y-1">
          <p className="text-xs text-[#8E96A4]">Pending Points</p>
          <p className="font-mono text-2xl sm:text-3xl font-bold text-[#D89060] tabular-nums">
            {metrics.pendingPoints.toLocaleString('en-US')}
          </p>
          <p className="text-xs font-mono text-[#9BA3B0] tabular-nums">
            {pointsToDollarsString(metrics.pendingPoints)} awaiting verification
          </p>
        </div>

        <div className="bg-[#181B21] border border-[#262B35] rounded-2xl p-5 space-y-1">
          <p className="text-xs text-[#8E96A4]">Lifetime Recovered Value</p>
          <p className="font-mono text-2xl sm:text-3xl font-bold text-[#F1F3F5] tabular-nums">
            {centsToDollarsString(metrics.lifetimeRecoveredCents)}
          </p>
          <p className="text-xs text-[#9BA3B0]">
            {metrics.reservedPoints > 0 || metrics.redeemedPoints > 0 || metrics.reversedPoints > 0
              ? `Reserved ${metrics.reservedPoints} · Redeemed ${metrics.redeemedPoints} · Reversed ${metrics.reversedPoints}`
              : 'Gross card value issued'}
          </p>
        </div>

        <div className="bg-[#181B21] border border-[#262B35] rounded-2xl p-5 space-y-1">
          <p className="text-xs text-[#8E96A4]">Total Submissions</p>
          <p className="font-mono text-2xl sm:text-3xl font-bold text-[#F1F3F5] tabular-nums">
            {metrics.submissionCount}
          </p>
          <button
            type="button"
            onClick={() => onNavigate('rewards')}
            className="text-xs font-medium text-[#D89060] hover:text-[#E5A77B] inline-flex items-center gap-1"
          >
            Browse rewards
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>
      </div>

      {cancelError && (
        <div
          role="alert"
          className="rounded-xl bg-[#2A1818] border border-[#7F2929] p-3.5 text-xs sm:text-sm text-[#FCA5A5]"
        >
          {cancelError}
        </div>
      )}

      {/* Submission History Section */}
      <section className="bg-[#181B21] border border-[#262B35] rounded-2xl overflow-hidden">
        <div className="p-5 border-b border-[#242832] flex flex-col md:flex-row md:items-center justify-between gap-4">
          <h2 className="font-display text-lg font-semibold text-[#F1F3F5]">
            Submission History
          </h2>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            {/* Search */}
            <div className="relative">
              <Search className="w-4 h-4 text-[#8E96A4] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search merchant or ID..."
                aria-label="Search submission history"
                className="w-full sm:w-56 min-h-[40px] pl-9 pr-3 rounded-xl bg-[#111317] border border-[#2C323E] text-xs sm:text-sm text-[#F1F3F5] focus:outline-none focus:border-[#C87A4B]"
              />
            </div>

            {/* Filter Tabs */}
            <div className="inline-flex p-1 rounded-xl bg-[#111317] border border-[#262B35] self-start">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'pending', label: 'Pending' },
                  { id: 'approved', label: 'Approved' },
                  { id: 'rejected', label: 'Rejected' },
                ] as const
              ).map((status) => (
                <button
                  key={status.id}
                  type="button"
                  onClick={() => setStatusFilter(status.id)}
                  className={`min-h-[34px] px-3 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    statusFilter === status.id
                      ? 'bg-[#252A35] text-[#F1F3F5]'
                      : 'text-[#8E96A4] hover:text-[#E5E7EB]'
                  }`}
                >
                  {status.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {loadingData ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map((row) => (
              <div key={row} className="h-12 rounded-xl bg-[#1F232C] animate-pulse" />
            ))}
          </div>
        ) : filteredSubmissions.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm text-[#9BA3B0]">
              {submissions.length === 0
                ? 'No synthetic test submissions recorded yet.'
                : 'No submissions match your current filter.'}
            </p>
            {submissions.length === 0 && (
              <button
                type="button"
                onClick={() => onNavigate('trade-in')}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#C87A4B] hover:bg-[#D89060] text-[#111317] text-sm font-semibold transition-colors cursor-pointer"
              >
                Submit Your First Synthetic Card
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#242832] text-xs text-[#8E96A4]">
                  <th className="py-3.5 px-5 font-medium">Date</th>
                  <th className="py-3.5 px-4 font-medium">Batch Details</th>
                  <th className="py-3.5 px-4 font-medium text-right">Cards</th>
                  <th className="py-3.5 px-4 font-medium text-right">Gross</th>
                  <th className="py-3.5 px-4 font-medium text-right">Rate</th>
                  <th className="py-3.5 px-4 font-medium text-right">Penny Points</th>
                  <th className="py-3.5 px-4 font-medium">Lifecycle</th>
                  <th className="py-3.5 px-5 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#222630] text-sm">
                {filteredSubmissions.map((sub) => {
                  const statusTone =
                    sub.status === 'approved'
                      ? 'text-[#10B981]'
                      : sub.status === 'rejected'
                      ? 'text-[#F87171]'
                      : 'text-[#D89060]';
                  const lifecycleLabel = (sub.lifecycleState ?? sub.status).replace(/_/g, ' ');
                  const canCancel =
                    sub.status === 'pending' &&
                    (!sub.lifecycleState || CANCELLABLE_STATES.has(sub.lifecycleState));

                  return (
                    <tr key={sub.id} className="hover:bg-[#1C2028]/60 transition-colors">
                      <td className="py-3.5 px-5 font-mono text-xs text-[#9BA3B0] whitespace-nowrap tabular-nums">
                        {new Date(sub.createdAtMs).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                        })}
                      </td>
                      <td className="py-3.5 px-4 min-w-[180px]">
                        <p className="font-medium text-[#F1F3F5] truncate max-w-[260px]">
                          {sub.cards[0]?.merchant || 'Synthetic Batch'}
                          {sub.cards.length > 1 ? ` +${sub.cards.length - 1} more` : ''}
                        </p>
                        <p className="text-xs text-[#8E96A4] font-mono">
                          {sub.mode} · {sub.id.slice(0, 8)}
                          {typeof sub.acquiredCardCount === 'number' &&
                          sub.acquiredCardCount < sub.cardCount
                            ? ` · ${sub.acquiredCardCount}/${sub.cardCount} acquired`
                            : ''}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-[#E5E7EB] tabular-nums">
                        {sub.cardCount}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-[#E5E7EB] tabular-nums">
                        {centsToDollarsString(sub.grossCents)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-[#9BA3B0] tabular-nums">
                        {sub.recoveryRatePercent}%
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-semibold text-[#F1F3F5] tabular-nums">
                        {sub.pennyPoints.toLocaleString('en-US')} pts
                      </td>
                      <td className="py-3.5 px-4">
                        <span className={`text-xs font-semibold capitalize ${statusTone}`}>
                          {sub.status}
                        </span>
                        <span className="block text-[11px] font-mono text-[#8E96A4] capitalize">
                          {lifecycleLabel}
                        </span>
                      </td>
                      <td className="py-3.5 px-5 text-right">
                        {canCancel ? (
                          <button
                            type="button"
                            disabled={cancelingId === sub.id}
                            onClick={() => void handleCancelSubmission(sub.id)}
                            aria-label={`Cancel pending submission ${sub.id}`}
                            className="p-2 rounded-lg text-[#8E96A4] hover:text-[#F87171] hover:bg-[#231B1E] transition-colors disabled:opacity-40 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        ) : (
                          <span className="text-xs text-[#6B7280]">Locked</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Append-Only Penny Points Ledger */}
      <section className="bg-[#181B21] border border-[#262B35] rounded-2xl overflow-hidden">
        <div className="p-5 border-b border-[#242832] flex items-center justify-between gap-4">
          <h2 className="font-display text-lg font-semibold text-[#F1F3F5]">
            Penny Points Ledger (Append-Only)
          </h2>
          <span className="text-xs text-[#8E96A4]">Synthetic Sandbox Entries</span>
        </div>

        {ledgerEntries.length === 0 && transactions.length === 0 ? (
          <p className="p-6 text-sm text-[#8E96A4]">
            Pending reservations, issuances, cancellations, and adjustments are recorded here in
            append-only order.
          </p>
        ) : ledgerEntries.length > 0 ? (
          <div className="divide-y divide-[#222630]">
            {ledgerEntries.map((entry) => {
              const displayDelta =
                entry.pointsDelta !== 0 ? entry.pointsDelta : entry.pendingDelta;
              const isPositive = displayDelta >= 0;
              return (
                <div
                  key={entry.id}
                  className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="space-y-0.5 min-w-0">
                    <p className="text-sm font-medium text-[#F1F3F5] capitalize">
                      {entry.entryType.replace(/_/g, ' ')}
                    </p>
                    <p className="text-xs text-[#8E96A4] truncate">
                      {entry.reason} · Bal after: {entry.availablePointsAfter} avail /{' '}
                      {entry.pendingPointsAfter} pending
                    </p>
                  </div>
                  <div className="flex items-center gap-4 shrink-0">
                    <span className="font-mono text-xs text-[#8E96A4] tabular-nums">
                      {new Date(entry.createdAtMs).toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                      })}
                    </span>
                    <span
                      className={`font-mono text-sm font-semibold tabular-nums ${
                        entry.pointsDelta > 0
                          ? 'text-[#10B981]'
                          : entry.pointsDelta < 0
                          ? 'text-[#F87171]'
                          : 'text-[#D89060]'
                      }`}
                    >
                      {isPositive ? '+' : ''}
                      {displayDelta.toLocaleString('en-US')} pts
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="divide-y divide-[#222630]">
            {transactions.map((tx) => (
              <div
                key={tx.id}
                className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="space-y-0.5 min-w-0">
                  <p className="text-sm font-medium text-[#F1F3F5] capitalize">
                    {tx.type.replace('_', ' ')}
                  </p>
                  <p className="text-xs text-[#8E96A4] truncate">
                    {tx.note || `Submission ${tx.submissionId.slice(0, 8)}`}
                  </p>
                </div>
                <div className="flex items-center gap-4 shrink-0">
                  <span className="font-mono text-xs text-[#8E96A4] tabular-nums">
                    {new Date(tx.createdAtMs).toLocaleDateString('en-US', {
                      month: 'short',
                      day: 'numeric',
                    })}
                  </span>
                  <span
                    className={`font-mono text-sm font-semibold tabular-nums ${
                      tx.pointsDelta >= 0 ? 'text-[#10B981]' : 'text-[#F87171]'
                    }`}
                  >
                    {tx.pointsDelta >= 0 ? '+' : ''}
                    {tx.pointsDelta.toLocaleString('en-US')} pts
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
