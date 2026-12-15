import { useMemo, useState } from 'react';
import { ArrowRight, Lock } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { centsToDollarsString } from '../lib/pennyMath';
import { UPCOMING_REWARDS } from '../lib/syntheticCatalog';
import { RewardCategory } from '../lib/validationConstants';
import { AppView } from '../types/pennyvault';

interface RewardsPageProps {
  onNavigate: (view: AppView) => void;
}

export function RewardsPage({ onNavigate }: RewardsPageProps) {
  const { user, submissions, signInWithGoogle } = useAuth();
  const [categoryFilter, setCategoryFilter] = useState<'all' | RewardCategory>('all');

  const availablePoints = useMemo(
    () =>
      submissions
        .filter((s) => s.status === 'approved')
        .reduce((acc, s) => acc + s.pennyPoints, 0),
    [submissions]
  );

  const visibleRewards = useMemo(() => {
    if (categoryFilter === 'all') return UPCOMING_REWARDS;
    return UPCOMING_REWARDS.filter((item) => item.category === categoryFilter);
  }, [categoryFilter]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 lg:py-12 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1.5 max-w-2xl">
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#F1F3F5]">
            Upcoming Digital Rewards
          </h1>
          <p className="text-sm sm:text-base text-[#9BA3B0]">
            Redemption catalog preview. 100 Penny Points equals $1.00 in future digital reward value.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#181B21] border border-[#262B35] self-start">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'retail', label: 'Retail' },
              { id: 'dining', label: 'Dining' },
              { id: 'digital', label: 'Digital' },
              { id: 'charity', label: 'Charity' },
            ] as const
          ).map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategoryFilter(cat.id)}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                categoryFilter === cat.id
                  ? 'bg-[#C87A4B] text-[#111317] font-semibold'
                  : 'text-[#9BA3B0] hover:text-[#F1F3F5]'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* Points Progress Strip */}
      <div className="bg-[#181B21] border border-[#262B35] rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs text-[#8E96A4]">
            {user ? 'Your Approved Balance' : 'Foundation Preview Mode'}
          </p>
          <p className="font-mono text-2xl font-bold text-[#F1F3F5] tabular-nums">
            {user ? `${availablePoints.toLocaleString('en-US')} Penny Points` : '100 Penny Points = $1.00'}
          </p>
          <p className="text-xs text-[#9BA3B0]">
            Live reward fulfillment opens in a future phase after merchant partnerships are connected.
          </p>
        </div>

        {user ? (
          <button
            type="button"
            onClick={() => onNavigate('trade-in')}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#252A35] hover:bg-[#2F3543] border border-[#353C4A] text-sm font-medium text-[#F1F3F5] inline-flex items-center gap-2 self-start sm:self-auto whitespace-nowrap shrink-0 cursor-pointer"
          >
            Earn Test Points
            <ArrowRight className="w-4 h-4 text-[#D89060]" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => void signInWithGoogle()}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#C87A4B] hover:bg-[#D89060] text-[#111317] text-sm font-semibold whitespace-nowrap shrink-0 self-start sm:self-auto cursor-pointer"
          >
            Sign In to Track Progress
          </button>
        )}
      </div>

      {/* Rewards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {visibleRewards.map((reward) => {
          const progressPct = user
            ? Math.min(100, Math.round((availablePoints / reward.pointsCost) * 100))
            : 0;
          const barColor =
            reward.accentTone === 'emerald'
              ? 'bg-[#10B981]'
              : reward.accentTone === 'bronze'
              ? 'bg-[#9C6B3B]'
              : 'bg-[#C87A4B]';

          return (
            <article
              key={reward.id}
              className="bg-[#181B21] border border-[#262B35] rounded-2xl p-6 flex flex-col justify-between gap-6"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 text-xs text-[#8E96A4]">
                  <span className="capitalize">{reward.brand} · {reward.category}</span>
                  <span className="font-mono text-[#10B981] tabular-nums">
                    {centsToDollarsString(reward.dollarValueCents)}
                  </span>
                </div>
                <h2 className="font-display text-lg font-semibold text-[#F1F3F5]">
                  {reward.title}
                </h2>
                <p className="text-sm text-[#9BA3B0] leading-relaxed">{reward.summary}</p>
              </div>

              <div className="space-y-3 pt-4 border-t border-[#242832]">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono font-semibold text-[#F1F3F5] tabular-nums">
                    {reward.pointsCost.toLocaleString('en-US')} Penny Points
                  </span>
                  {user && (
                    <span className="font-mono text-[#9BA3B0] tabular-nums">
                      {progressPct}% funded
                    </span>
                  )}
                </div>

                {user && (
                  <div className="h-1.5 w-full rounded-full bg-[#111317] overflow-hidden">
                    <div
                      className={`h-full ${barColor} transition-all duration-200`}
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                )}

                <div className="flex items-center justify-between text-xs text-[#8E96A4] pt-1">
                  <span className="inline-flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-[#D89060]" />
                    Coming Soon · Foundation Preview
                  </span>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
