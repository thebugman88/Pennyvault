import { useCallback, useEffect, useMemo, useState } from 'react';
import { DocumentSnapshot } from 'firebase/firestore';
import { Check, RefreshCw, ShieldAlert, ShieldCheck, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { adminFetchPlatformData, adminReviewSubmission } from '../lib/firestoreService';
import { centsToDollarsString } from '../lib/pennyMath';
import { PlatformStats, TradeInSubmission, UserProfile } from '../types/pennyvault';

export function AdminDashboard() {
  const { user, isAdmin } = useAuth();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [submissions, setSubmissions] = useState<TradeInSubmission[]>([]);
  const [lastSubDoc, setLastSubDoc] = useState<DocumentSnapshot | null>(null);
  const [hasMoreSubs, setHasMoreSubs] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'pending' | 'all'>('pending');
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});

  const loadData = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    setError(null);
    try {
      const data = await adminFetchPlatformData();
      setUsers(data.users);
      setSubmissions(data.submissions);
      setLastSubDoc(data.lastSubmissionDoc);
      setHasMoreSubs(data.hasMoreSubmissions);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load administrator data.');
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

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

  const userLiveSummaries = useMemo(() => {
    const map = new Map<string, { pendingPts: number; availablePts: number; count: number }>();
    for (const sub of submissions) {
      const current = map.get(sub.userId) ?? { pendingPts: 0, availablePts: 0, count: 0 };
      current.count += 1;
      if (sub.status === 'pending') current.pendingPts += sub.pennyPoints;
      if (sub.status === 'approved') current.availablePts += sub.pennyPoints;
      map.set(sub.userId, current);
    }
    return map;
  }, [submissions]);

  const visibleSubmissions = useMemo(() => {
    if (statusFilter === 'pending') {
      return submissions.filter((s) => s.status === 'pending');
    }
    return submissions;
  }, [submissions, statusFilter]);

  async function handleReview(sub: TradeInSubmission, decision: 'approved' | 'rejected') {
    if (!user) return;
    setProcessingId(sub.id);
    setError(null);
    try {
      const userSubs = submissions.filter((s) => s.userId === sub.userId);
      await adminReviewSubmission({
        submission: sub,
        decision,
        adminUid: user.uid,
        reviewNote: reviewNotes[sub.id] ?? '',
        allUserSubmissions: userSubs,
      });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to review submission.');
    } finally {
      setProcessingId(null);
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
            This console is protected by server-enforced Firestore access rules and is restricted
            to verified platform administrators.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 lg:py-12 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-medium text-[#10B981] inline-flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4" />
            Verified Administrator Console
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#F1F3F5]">
            Platform Operations & Test Review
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

      {error && (
        <div role="alert" className="rounded-xl bg-[#2A1818] border border-[#7F2929] p-4 text-sm text-[#FCA5A5]">
          {error}
        </div>
      )}

      {/* Platform KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#181B21] border border-[#262B35] rounded-2xl p-5 space-y-1">
          <p className="text-xs text-[#8E96A4]">Registered Users</p>
          <p className="font-mono text-2xl sm:text-3xl font-bold text-[#F1F3F5] tabular-nums">
            {stats.totalUsers}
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
        </div>
        <div className="bg-[#181B21] border border-[#262B35] rounded-2xl p-5 space-y-1">
          <p className="text-xs text-[#8E96A4]">Retained Share (Approved)</p>
          <p className="font-mono text-2xl sm:text-3xl font-bold text-[#D89060] tabular-nums">
            {centsToDollarsString(stats.approvedRetainedCents)}
          </p>
        </div>
      </div>

      {/* Test Submissions Queue */}
      <section className="bg-[#181B21] border border-[#262B35] rounded-2xl overflow-hidden">
        <div className="p-5 border-b border-[#242832] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <h2 className="font-display text-lg font-semibold text-[#F1F3F5]">
            Synthetic Test Submissions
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
            {visibleSubmissions.map((sub) => (
              <div
                key={sub.id}
                className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#8E96A4]">
                    <span className="font-semibold text-[#F1F3F5]">{sub.userDisplayName}</span>
                    <span>·</span>
                    <span className="truncate">{sub.userEmail}</span>
                    <span>·</span>
                    <span className="font-mono">{sub.mode}</span>
                  </div>
                  <p className="text-sm text-[#E5E7EB]">
                    {sub.cardCount} synthetic {sub.cardCount === 1 ? 'card' : 'cards'} ·{' '}
                    <span className="font-mono tabular-nums">
                      {centsToDollarsString(sub.grossCents)}
                    </span>{' '}
                    gross at <span className="font-mono">{sub.recoveryRatePercent}%</span> →{' '}
                    <span className="font-mono font-semibold text-[#10B981] tabular-nums">
                      {sub.pennyPoints} pts
                    </span>
                  </p>
                  <p className="text-xs text-[#8E96A4] truncate">
                    {sub.cards.map((c) => `${c.merchant} (${centsToDollarsString(c.balanceCents)})`).join(' · ')}
                  </p>
                </div>

                {sub.status === 'pending' ? (
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <input
                      type="text"
                      maxLength={300}
                      placeholder="Optional note"
                      value={reviewNotes[sub.id] ?? ''}
                      onChange={(e) =>
                        setReviewNotes((prev) => ({ ...prev, [sub.id]: e.target.value }))
                      }
                      aria-label={`Review note for submission ${sub.id}`}
                      className="min-h-[40px] px-3 rounded-xl bg-[#111317] border border-[#2C323E] text-xs text-[#F1F3F5] w-44 focus:outline-none focus:border-[#C87A4B]"
                    />
                    <button
                      type="button"
                      disabled={processingId === sub.id}
                      onClick={() => void handleReview(sub, 'approved')}
                      className="min-h-[40px] px-3.5 rounded-xl bg-[#10B981] hover:bg-[#34D399] text-[#0D1114] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                    >
                      <Check className="w-4 h-4" />
                      Approve
                    </button>
                    <button
                      type="button"
                      disabled={processingId === sub.id}
                      onClick={() => void handleReview(sub, 'rejected')}
                      className="min-h-[40px] px-3.5 rounded-xl bg-[#2A1B1E] hover:bg-[#3A2226] border border-[#7F2929] text-[#FCA5A5] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                    >
                      <X className="w-4 h-4" />
                      Reject
                    </button>
                  </div>
                ) : (
                  <span
                    className={`text-xs font-semibold capitalize shrink-0 ${
                      sub.status === 'approved' ? 'text-[#10B981]' : 'text-[#F87171]'
                    }`}
                  >
                    {sub.status}
                  </span>
                )}
              </div>
            ))}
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

      {/* Registered Users Directory */}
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
                <th className="py-3.5 px-4 font-medium">Email</th>
                <th className="py-3.5 px-4 font-medium text-right">Submissions</th>
                <th className="py-3.5 px-4 font-medium text-right">Pending Pts</th>
                <th className="py-3.5 px-5 font-medium text-right">Available Pts</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#222630] text-sm">
              {users.map((u) => {
                const live = userLiveSummaries.get(u.uid);
                const pending = live ? live.pendingPts : u.pendingPoints;
                const available = live ? live.availablePts : u.availablePoints;
                const count = live ? live.count : u.totalSubmissions;

                return (
                  <tr key={u.uid} className="hover:bg-[#1C2028]/60">
                    <td className="py-3.5 px-5 font-medium text-[#F1F3F5]">{u.displayName}</td>
                    <td className="py-3.5 px-4 text-xs text-[#9BA3B0]">{u.email}</td>
                    <td className="py-3.5 px-4 text-right font-mono text-[#E5E7EB] tabular-nums">
                      {count}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-[#D89060] tabular-nums">
                      {pending.toLocaleString('en-US')}
                    </td>
                    <td className="py-3.5 px-5 text-right font-mono font-semibold text-[#10B981] tabular-nums">
                      {available.toLocaleString('en-US')}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
