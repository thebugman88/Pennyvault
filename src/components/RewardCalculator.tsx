import { useMemo, useState } from 'react';
import { ArrowRight, Plus, RotateCcw, Trash2 } from 'lucide-react';
import {
  calculateRecovery,
  centsToDollarsString,
  dollarsToCents,
  validateCardBalanceCents,
} from '../lib/pennyMath';
import { VALIDATION_LIMITS } from '../lib/validationConstants';
import { TradeInCard } from '../types/pennyvault';

interface RewardCalculatorProps {
  onSendToTradeIn: (cards: TradeInCard[]) => void;
}

export function RewardCalculator({ onSendToTradeIn }: RewardCalculatorProps) {
  const [calcMode, setCalcMode] = useState<'quick' | 'custom'>('quick');
  const [cardCount, setCardCount] = useState<number>(5);
  const [avgBalanceDollars, setAvgBalanceDollars] = useState<string>('1.50');
  const [customBalances, setCustomBalances] = useState<number[]>([145, 89, 192, 60]);
  const [newCardDollars, setNewCardDollars] = useState<string>('1.25');
  const [inputError, setInputError] = useState<string | null>(null);

  const quickParsedCents = useMemo(() => {
    const parsed = Number.parseFloat(avgBalanceDollars);
    return dollarsToCents(parsed);
  }, [avgBalanceDollars]);

  const quickValidationError = useMemo(() => {
    if (avgBalanceDollars.trim() === '') return 'Enter a balance between $0.01 and $2.00.';
    return validateCardBalanceCents(quickParsedCents);
  }, [avgBalanceDollars, quickParsedCents]);

  const activeBalances = useMemo(() => {
    if (calcMode === 'quick') {
      if (quickValidationError) return [];
      return Array.from({ length: cardCount }, () => quickParsedCents);
    }
    return customBalances;
  }, [calcMode, cardCount, quickParsedCents, quickValidationError, customBalances]);

  const breakdown = useMemo(() => calculateRecovery(activeBalances), [activeBalances]);

  function handleAddCustomCard() {
    setInputError(null);
    if (customBalances.length >= VALIDATION_LIMITS.MAX_CARDS_PER_SUBMISSION) {
      setInputError(`Maximum ${VALIDATION_LIMITS.MAX_CARDS_PER_SUBMISSION} cards per batch.`);
      return;
    }
    const cents = dollarsToCents(Number.parseFloat(newCardDollars));
    const err = validateCardBalanceCents(cents);
    if (err) {
      setInputError(err);
      return;
    }
    setCustomBalances((prev) => [...prev, cents]);
  }

  function handleTransferToTradeIn() {
    if (activeBalances.length === 0) return;
    const generated: TradeInCard[] = activeBalances.map((balanceCents, idx) => ({
      category: 'dining',
      merchant: 'Northstar Coffee (Test)',
      testLabel: `CALC-${String(idx + 1).padStart(3, '0')}`,
      balanceCents,
    }));
    onSendToTradeIn(generated);
  }

  const tierProgressPercent =
    breakdown.cardCount >= 10
      ? 100
      : Math.min(100, Math.round((breakdown.cardCount / 10) * 100));

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 lg:py-12 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#F1F3F5]">
            Reward Calculator
          </h1>
          <p className="text-sm sm:text-base text-[#9BA3B0]">
            Estimate your Penny Points across card quantities and micro-balances up to $2.00 each.
          </p>
        </div>

        {/* Mode Segmented Control */}
        <div className="inline-flex p-1 rounded-xl bg-[#181B21] border border-[#262B35] self-start">
          <button
            type="button"
            onClick={() => setCalcMode('quick')}
            className={`min-h-[40px] px-4 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              calcMode === 'quick'
                ? 'bg-[#C87A4B] text-[#111317] font-semibold'
                : 'text-[#9BA3B0] hover:text-[#F1F3F5]'
            }`}
          >
            Quick Estimator
          </button>
          <button
            type="button"
            onClick={() => setCalcMode('custom')}
            className={`min-h-[40px] px-4 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              calcMode === 'custom'
                ? 'bg-[#C87A4B] text-[#111317] font-semibold'
                : 'text-[#9BA3B0] hover:text-[#F1F3F5]'
            }`}
          >
            Custom Card Mix
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Controls */}
        <div className="lg:col-span-7 bg-[#181B21] border border-[#262B35] rounded-2xl p-6 space-y-6">
          {calcMode === 'quick' ? (
            <>
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="calc-card-count"
                    className="text-sm font-medium text-[#E5E7EB]"
                  >
                    Number of Eligible Cards
                  </label>
                  <span className="font-mono text-lg font-semibold text-[#D89060] tabular-nums">
                    {cardCount} {cardCount === 1 ? 'card' : 'cards'}
                  </span>
                </div>
                <input
                  id="calc-card-count"
                  type="range"
                  min={1}
                  max={25}
                  value={cardCount}
                  onChange={(e) => setCardCount(Number(e.target.value))}
                  className="w-full accent-[#C87A4B] cursor-pointer"
                />
                <div className="flex items-center justify-between text-xs text-[#8E96A4] font-mono tabular-nums">
                  <span>1 card (70%)</span>
                  <span>5 cards (75%)</span>
                  <span>10+ cards (80%)</span>
                </div>
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="calc-avg-balance"
                  className="block text-sm font-medium text-[#E5E7EB]"
                >
                  Average Balance Per Card (USD, max $2.00)
                </label>
                <div className="flex flex-wrap items-center gap-3">
                  <div className="relative flex-1 min-w-[160px]">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-mono text-sm text-[#8E96A4]">
                      $
                    </span>
                    <input
                      id="calc-avg-balance"
                      type="number"
                      step="0.01"
                      min="0.01"
                      max="2.00"
                      value={avgBalanceDollars}
                      onChange={(e) => setAvgBalanceDollars(e.target.value)}
                      className="w-full min-h-[44px] pl-8 pr-4 rounded-xl bg-[#111317] border border-[#2C323E] text-[#F1F3F5] font-mono text-sm tabular-nums focus:outline-none focus:border-[#C87A4B]"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    {['0.50', '1.00', '1.50', '2.00'].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setAvgBalanceDollars(preset)}
                        className={`min-h-[44px] px-3 rounded-xl border text-xs font-mono tabular-nums transition-colors cursor-pointer ${
                          avgBalanceDollars === preset
                            ? 'bg-[#252A35] border-[#C87A4B] text-[#F1F3F5]'
                            : 'bg-[#111317] border-[#262B35] text-[#9BA3B0] hover:text-[#F1F3F5]'
                        }`}
                      >
                        ${preset}
                      </button>
                    ))}
                  </div>
                </div>
                {quickValidationError && (
                  <p role="alert" className="text-xs text-[#F87171]">
                    {quickValidationError}
                  </p>
                )}
              </div>
            </>
          ) : (
            <div className="space-y-5">
              <div className="space-y-2">
                <label
                  htmlFor="custom-card-amount"
                  className="block text-sm font-medium text-[#E5E7EB]"
                >
                  Add Card Balance ($0.01 – $2.00)
                </label>
                <div className="flex items-center gap-3">
                  <div className="relative flex-1">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-mono text-sm text-[#8E96A4]">
                      $
                    </span>
                    <input
                      id="custom-card-amount"
                      type="number"
                      step="0.01"
                      min="0.01"
                      max="2.00"
                      value={newCardDollars}
                      onChange={(e) => setNewCardDollars(e.target.value)}
                      className="w-full min-h-[44px] pl-8 pr-4 rounded-xl bg-[#111317] border border-[#2C323E] text-[#F1F3F5] font-mono text-sm tabular-nums focus:outline-none focus:border-[#C87A4B]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleAddCustomCard}
                    className="min-h-[44px] px-4 rounded-xl bg-[#C87A4B] hover:bg-[#D89060] text-[#111317] font-semibold text-sm inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    Add Card
                  </button>
                </div>
                {inputError && (
                  <p role="alert" className="text-xs text-[#F87171]">
                    {inputError}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs text-[#8E96A4]">
                  <span>Simulated Cards ({customBalances.length})</span>
                  {customBalances.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setCustomBalances([])}
                      className="inline-flex items-center gap-1 text-[#9BA3B0] hover:text-[#F1F3F5]"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Clear All
                    </button>
                  )}
                </div>

                {customBalances.length === 0 ? (
                  <p className="text-sm text-[#8E96A4] py-6 text-center border border-dashed border-[#2A2F3A] rounded-xl">
                    Add at least one card balance above to preview your recovery payout.
                  </p>
                ) : (
                  <div className="divide-y divide-[#232730] border border-[#262B35] rounded-xl bg-[#14171C] max-h-64 overflow-y-auto">
                    {customBalances.map((cents, index) => (
                      <div
                        key={`${index}-${cents}`}
                        className="flex items-center justify-between px-4 py-2.5 text-sm"
                      >
                        <span className="text-[#9BA3B0]">Card #{index + 1}</span>
                        <div className="flex items-center gap-4">
                          <span className="font-mono font-medium text-[#F1F3F5] tabular-nums">
                            {centsToDollarsString(cents)}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setCustomBalances((prev) => prev.filter((_, i) => i !== index))
                            }
                            aria-label={`Remove Card #${index + 1}`}
                            className="p-1.5 text-[#8E96A4] hover:text-[#F87171] transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Tier Progress Bar */}
          <div className="pt-4 border-t border-[#242832] space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#9BA3B0]">
                Active Tier:{' '}
                <strong className="text-[#F1F3F5]">
                  {breakdown.tierInfo.tierName} ({breakdown.recoveryRatePercent}%)
                </strong>
              </span>
              {breakdown.tierInfo.nextTierRatePercent ? (
                <span className="text-[#D89060]">
                  Add {breakdown.tierInfo.cardsNeededForNextTier} more{' '}
                  {breakdown.tierInfo.cardsNeededForNextTier === 1 ? 'card' : 'cards'} for{' '}
                  {breakdown.tierInfo.nextTierRatePercent}%
                </span>
              ) : (
                <span className="text-[#10B981]">Maximum 80% tier reached</span>
              )}
            </div>
            <div className="h-2 w-full rounded-full bg-[#111317] overflow-hidden border border-[#252A34]">
              <div
                className="h-full bg-gradient-to-r from-[#C87A4B] to-[#10B981] transition-all duration-200"
                style={{ width: `${tierProgressPercent}%` }}
              />
            </div>
          </div>
        </div>

        {/* Right Live Output Panel */}
        <div className="lg:col-span-5 bg-[#181B21] border border-[#C87A4B]/50 rounded-2xl p-6 space-y-6">
          <div className="space-y-1">
            <p className="text-xs font-medium text-[#D89060]">Estimated Recovery Payout</p>
            <div className="flex items-baseline gap-2.5">
              <span
                data-testid="calc-penny-points"
                className="font-mono text-4xl font-bold text-[#F1F3F5] tabular-nums"
              >
                {breakdown.pennyPoints.toLocaleString('en-US')}
              </span>
              <span className="text-sm font-medium text-[#10B981]">Penny Points</span>
            </div>
            <p className="text-xs text-[#8E96A4] font-mono tabular-nums">
              Equivalent future reward value: {centsToDollarsString(breakdown.userRewardCents)}
            </p>
          </div>

          <div className="space-y-3 pt-4 border-t border-[#262B35] text-sm">
            <div className="flex items-center justify-between">
              <span className="text-[#9BA3B0]">Eligible Cards</span>
              <span className="font-mono text-[#F1F3F5] tabular-nums">{breakdown.cardCount}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#9BA3B0]">Gross Card Balances</span>
              <span className="font-mono text-[#F1F3F5] tabular-nums">
                {centsToDollarsString(breakdown.grossCents)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#9BA3B0]">User Recovery Rate</span>
              <span className="font-mono font-semibold text-[#10B981] tabular-nums">
                {breakdown.recoveryRatePercent}%
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#9BA3B0]">
                PennyVault Retained ({breakdown.platformRetainedPercent}%)
              </span>
              <span className="font-mono text-[#9BA3B0] tabular-nums">
                {centsToDollarsString(breakdown.platformRetainedCents)}
              </span>
            </div>
          </div>

          <button
            type="button"
            disabled={breakdown.cardCount === 0}
            onClick={handleTransferToTradeIn}
            className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#C87A4B] hover:bg-[#D89060] disabled:opacity-40 disabled:cursor-not-allowed text-[#111317] font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            Load Cards Into Trade-In Sandbox
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
