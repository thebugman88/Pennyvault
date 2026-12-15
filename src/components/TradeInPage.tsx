import React, { useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, Layers, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import {
  formatApiErrorMessage,
  inferCategoryForMerchant,
  normalizeDraftCardWithCategory,
  submitSyntheticBatchApi,
} from '../lib/apiClient';
import {
  calculateRecovery,
  centsToDollarsString,
  dollarsToCents,
  validateCardBalanceCents,
} from '../lib/pennyMath';
import { SYNTHETIC_TEST_MERCHANTS, SYNTHETIC_TEST_PRESETS } from '../lib/syntheticCatalog';
import { RewardCategory, VALIDATION_LIMITS } from '../lib/validationConstants';
import { AppView, SubmissionMode, TradeInCard } from '../types/pennyvault';

interface TradeInPageProps {
  initialDraftCards: TradeInCard[];
  onClearInitialDraft: () => void;
  onNavigate: (view: AppView) => void;
}

function generateIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `sub_${crypto.randomUUID().replace(/-/g, '')}`;
  }
  return `sub_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

const CATEGORY_LABELS: Record<RewardCategory, string> = {
  retail: 'Retail',
  dining: 'Dining',
  digital: 'Digital',
  charity: 'Charity',
};

export function TradeInPage({
  initialDraftCards,
  onClearInitialDraft,
  onNavigate,
}: TradeInPageProps) {
  const { user, profile, signInWithGoogle } = useAuth();
  const [mode, setMode] = useState<SubmissionMode>(
    initialDraftCards.length > 1 ? 'bulk' : 'individual'
  );
  const [batchCards, setBatchCards] = useState<Array<TradeInCard & { category: RewardCategory }>>(
    () => initialDraftCards.map(normalizeDraftCardWithCategory)
  );

  const [merchant, setMerchant] = useState<string>(SYNTHETIC_TEST_MERCHANTS[0]);
  const [category, setCategory] = useState<RewardCategory>(
    inferCategoryForMerchant(SYNTHETIC_TEST_MERCHANTS[0])
  );
  const [testLabel, setTestLabel] = useState<string>('SYNTH-4810');
  const [balanceInput, setBalanceInput] = useState<string>('1.45');
  const [batchIdempotencyKey, setBatchIdempotencyKey] = useState<string>(() =>
    generateIdempotencyKey()
  );

  const [formError, setFormError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submittedResult, setSubmittedResult] = useState<{
    id: string;
    lifecycleState: string;
    rateLimitRemaining?: number;
  } | null>(null);

  const priorRemainderHundredths = profile?.fractionalRemainderHundredths ?? 0;

  const breakdown = useMemo(
    () =>
      calculateRecovery(
        batchCards.map((c) => c.balanceCents),
        { priorRemainderHundredths }
      ),
    [batchCards, priorRemainderHundredths]
  );

  function rotateIdempotencyKey() {
    setBatchIdempotencyKey(generateIdempotencyKey());
  }

  function handleMerchantChange(nextMerchant: string) {
    setMerchant(nextMerchant);
    setCategory(inferCategoryForMerchant(nextMerchant));
  }

  function handleAddCard(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    setSubmittedResult(null);

    if (batchCards.length >= VALIDATION_LIMITS.MAX_CARDS_PER_SUBMISSION) {
      setFormError(
        `You can submit up to ${VALIDATION_LIMITS.MAX_CARDS_PER_SUBMISSION} synthetic cards per batch.`
      );
      return;
    }

    const cleanLabel = testLabel.trim().slice(0, VALIDATION_LIMITS.TEST_LABEL_MAX);
    if (!cleanLabel) {
      setFormError('Enter a synthetic test label (e.g. SYNTH-4810).');
      return;
    }
    if (VALIDATION_LIMITS.PAN_LIKE_PATTERN.test(cleanLabel)) {
      setFormError(
        'Real gift card numbers or 13–19 digit payment numbers are blocked. Use synthetic labels like SYNTH-4810.'
      );
      return;
    }
    if (!VALIDATION_LIMITS.SYNTHETIC_LABEL_PATTERN.test(cleanLabel)) {
      setFormError(
        'Synthetic label must be 3–40 alphanumeric, dash, or underscore characters (e.g. SYNTH-4810).'
      );
      return;
    }
    if (
      batchCards.some((c) => c.testLabel.toUpperCase() === cleanLabel.toUpperCase())
    ) {
      setFormError(`Synthetic identifier "${cleanLabel}" is already in this batch.`);
      return;
    }

    const parsedDollars = Number.parseFloat(balanceInput);
    const balanceCents = dollarsToCents(parsedDollars);
    const balanceError = validateCardBalanceCents(balanceCents);
    if (balanceError) {
      setFormError(balanceError);
      return;
    }

    const nextCard: TradeInCard & { category: RewardCategory } = {
      category,
      merchant: merchant.slice(0, VALIDATION_LIMITS.MERCHANT_MAX),
      testLabel: cleanLabel,
      balanceCents,
    };

    if (mode === 'individual') {
      setBatchCards([nextCard]);
    } else {
      setBatchCards((prev) => [...prev, nextCard]);
    }
    rotateIdempotencyKey();

    const nextNumber = Math.floor(1000 + ((batchCards.length + 1) * 137) % 8999);
    setTestLabel(`SYNTH-${nextNumber}`);
    onClearInitialDraft();
  }

  function handleAddPresetBundle(count: number) {
    setFormError(null);
    setSubmittedResult(null);
    const availableSlots = VALIDATION_LIMITS.MAX_CARDS_PER_SUBMISSION - batchCards.length;
    if (availableSlots <= 0) {
      setFormError(
        `Batch is already at the ${VALIDATION_LIMITS.MAX_CARDS_PER_SUBMISSION}-card limit.`
      );
      return;
    }

    const existingUpper = new Set(batchCards.map((c) => c.testLabel.toUpperCase()));
    const additions: Array<TradeInCard & { category: RewardCategory }> = [];

    for (let i = 0; i < SYNTHETIC_TEST_PRESETS.length && additions.length < Math.min(count, availableSlots); i += 1) {
      const preset = SYNTHETIC_TEST_PRESETS[i];
      let suffix = batchCards.length + i + 1;
      let candidate = `${preset.testLabel}-${suffix}`;
      while (existingUpper.has(candidate.toUpperCase())) {
        suffix += 1;
        candidate = `${preset.testLabel}-${suffix}`;
      }
      existingUpper.add(candidate.toUpperCase());
      additions.push({
        category: preset.category,
        merchant: preset.merchant,
        testLabel: candidate,
        balanceCents: preset.balanceCents,
      });
    }

    setMode('bulk');
    setBatchCards((prev) => [...prev, ...additions]);
    rotateIdempotencyKey();
    onClearInitialDraft();
  }

  function handleRemoveCard(index: number) {
    setBatchCards((prev) => prev.filter((_, i) => i !== index));
    rotateIdempotencyKey();
  }

  async function handleSubmitBatch() {
    setSubmitError(null);
    setSubmittedResult(null);

    if (batchCards.length === 0) {
      setSubmitError('Add at least one synthetic test card before submitting.');
      return;
    }

    if (!user) {
      await signInWithGoogle();
      return;
    }

    setSubmitting(true);
    try {
      const effectiveMode: SubmissionMode = batchCards.length > 1 ? 'bulk' : mode;
      const result = await submitSyntheticBatchApi({
        mode: effectiveMode,
        cards: batchCards,
        idempotencyKey: batchIdempotencyKey,
      });
      setSubmittedResult({
        id: result.submission.id,
        lifecycleState: result.submission.lifecycleState ?? 'pending_verification',
        rateLimitRemaining: result.rateLimitRemaining,
      });
      setBatchCards([]);
      rotateIdempotencyKey();
      onClearInitialDraft();
    } catch (error) {
      setSubmitError(formatApiErrorMessage(error, 'Unable to save synthetic submission.'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 lg:py-12 space-y-6">
      {/* Header & Mode Switch */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#F1F3F5]">
            Synthetic Trade-In Sandbox
          </h1>
          <p className="text-sm sm:text-base text-[#9BA3B0]">
            Test individual or bulk submissions using synthetic cards of $2.00 or less via the
            authoritative backend API.
          </p>
        </div>

        <div className="inline-flex p-1 rounded-xl bg-[#181B21] border border-[#262B35] self-start">
          <button
            type="button"
            onClick={() => {
              setMode('individual');
              if (batchCards.length > 1) {
                setBatchCards((prev) => prev.slice(0, 1));
                rotateIdempotencyKey();
              }
            }}
            className={`min-h-[40px] px-4 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              mode === 'individual'
                ? 'bg-[#C87A4B] text-[#111317] font-semibold'
                : 'text-[#9BA3B0] hover:text-[#F1F3F5]'
            }`}
          >
            Individual Card
          </button>
          <button
            type="button"
            onClick={() => setMode('bulk')}
            className={`min-h-[40px] px-4 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              mode === 'bulk'
                ? 'bg-[#C87A4B] text-[#111317] font-semibold'
                : 'text-[#9BA3B0] hover:text-[#F1F3F5]'
            }`}
          >
            Bulk Collection
          </button>
        </div>
      </div>

      {/* Explicit Foundation Safety Banner */}
      <div className="rounded-xl bg-[#161B1A] border border-[#10B981]/30 px-4 py-3.5 flex items-start gap-3 text-xs sm:text-sm text-[#A7F3D0]">
        <ShieldCheck className="w-5 h-5 text-[#10B981] shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          <strong className="text-[#F1F3F5]">Synthetic Test Mode Active:</strong> Only submit
          synthetic placeholder labels (such as <span className="font-mono">SYNTH-4810</span>).
          13–19 digit payment numbers, real card PANs, and PINs are strictly rejected by server
          validation.
        </p>
      </div>

      {/* Submission Confirmation */}
      {submittedResult && (
        <div
          role="status"
          className="rounded-xl bg-[#15221D] border border-[#10B981]/50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-[#10B981] shrink-0 mt-0.5" />
            <div className="text-sm">
              <p className="font-semibold text-[#F1F3F5]">
                Synthetic test batch logged to your vault
              </p>
              <p className="text-xs text-[#A3ABB8] font-mono mt-0.5">
                Reference ID: {submittedResult.id} · Lifecycle: {submittedResult.lifecycleState}
                {typeof submittedResult.rateLimitRemaining === 'number'
                  ? ` · Daily Quota Left: ${submittedResult.rateLimitRemaining}`
                  : ''}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            className="min-h-[40px] px-4 py-2 rounded-lg bg-[#10B981] hover:bg-[#34D399] text-[#0E1311] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            View in Dashboard
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Builder */}
        <div className="lg:col-span-7 space-y-6">
          <form
            onSubmit={handleAddCard}
            className="bg-[#181B21] border border-[#262B35] rounded-2xl p-6 space-y-5"
          >
            <h2 className="font-display text-lg font-semibold text-[#F1F3F5]">
              {mode === 'individual' ? 'Add Individual Synthetic Card' : 'Add Card to Bulk Batch'}
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="tradein-merchant"
                  className="block text-xs font-medium text-[#A3ABB8]"
                >
                  Synthetic Test Merchant
                </label>
                <select
                  id="tradein-merchant"
                  value={merchant}
                  onChange={(e) => handleMerchantChange(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#111317] border border-[#2C323E] text-sm text-[#F1F3F5] focus:outline-none focus:border-[#C87A4B]"
                >
                  {SYNTHETIC_TEST_MERCHANTS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="tradein-category"
                  className="block text-xs font-medium text-[#A3ABB8]"
                >
                  Card Category
                </label>
                <select
                  id="tradein-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as RewardCategory)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#111317] border border-[#2C323E] text-sm text-[#F1F3F5] focus:outline-none focus:border-[#C87A4B]"
                >
                  {VALIDATION_LIMITS.REWARD_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {CATEGORY_LABELS[cat]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="tradein-label"
                  className="block text-xs font-medium text-[#A3ABB8]"
                >
                  Synthetic Card Identifier
                </label>
                <input
                  id="tradein-label"
                  type="text"
                  maxLength={VALIDATION_LIMITS.TEST_LABEL_MAX}
                  value={testLabel}
                  onChange={(e) => setTestLabel(e.target.value)}
                  placeholder="SYNTH-4810"
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#111317] border border-[#2C323E] font-mono text-sm text-[#F1F3F5] focus:outline-none focus:border-[#C87A4B]"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="tradein-balance"
                  className="block text-xs font-medium text-[#A3ABB8]"
                >
                  Remaining Balance ($0.01 – $2.00)
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-mono text-sm text-[#8E96A4]">
                    $
                  </span>
                  <input
                    id="tradein-balance"
                    type="number"
                    step="0.01"
                    min="0.01"
                    max="5.00"
                    value={balanceInput}
                    onChange={(e) => setBalanceInput(e.target.value)}
                    className="w-full min-h-[44px] pl-8 pr-3.5 rounded-xl bg-[#111317] border border-[#2C323E] font-mono text-sm text-[#F1F3F5] tabular-nums focus:outline-none focus:border-[#C87A4B]"
                  />
                </div>
              </div>
            </div>

            {formError && (
              <div role="alert" className="flex items-center gap-2 text-xs text-[#F87171]">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <button
                type="submit"
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#252A35] hover:bg-[#2F3543] border border-[#384050] text-sm font-semibold text-[#F1F3F5] inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4 text-[#D89060]" />
                {mode === 'individual' ? 'Set Card for Trade-In' : 'Add Card to Batch'}
              </button>

              {mode === 'bulk' && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleAddPresetBundle(5)}
                    className="min-h-[40px] px-3 py-1.5 rounded-lg bg-[#111317] hover:bg-[#1E222B] border border-[#2C323E] text-xs font-medium text-[#D89060] transition-colors cursor-pointer"
                  >
                    +5 Test Cards (75%)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddPresetBundle(10)}
                    className="min-h-[40px] px-3 py-1.5 rounded-lg bg-[#111317] hover:bg-[#1E222B] border border-[#2C323E] text-xs font-medium text-[#10B981] transition-colors cursor-pointer"
                  >
                    +10 Test Cards (80%)
                  </button>
                </div>
              )}
            </div>
          </form>

          {/* Current Batch Card List */}
          <div className="bg-[#181B21] border border-[#262B35] rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-[#F1F3F5]">
                Current Synthetic Batch ({batchCards.length})
              </h2>
              {batchCards.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setBatchCards([]);
                    rotateIdempotencyKey();
                    onClearInitialDraft();
                  }}
                  className="text-xs text-[#9BA3B0] hover:text-[#F1F3F5]"
                >
                  Clear Batch
                </button>
              )}
            </div>

            {batchCards.length === 0 ? (
              <div className="py-8 text-center border border-dashed border-[#2A2F3A] rounded-xl space-y-2">
                <Layers className="w-6 h-6 text-[#6B7280] mx-auto" />
                <p className="text-sm text-[#9BA3B0]">No synthetic cards in this batch yet.</p>
                <p className="text-xs text-[#6B7280]">
                  Add a card above or switch to Bulk Collection to load preset test cards.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#232730] border border-[#262B35] rounded-xl bg-[#13161B] max-h-80 overflow-y-auto">
                {batchCards.map((card, index) => (
                  <div
                    key={`${card.testLabel}-${index}`}
                    className="flex items-center justify-between gap-4 px-4 py-3 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-[#F1F3F5] truncate">{card.merchant}</p>
                      <p className="text-xs text-[#8E96A4] font-mono">
                        {card.testLabel} · {CATEGORY_LABELS[card.category]}
                      </p>
                    </div>
                    <div className="flex items-center gap-4 shrink-0">
                      <span className="font-mono font-semibold text-[#E5E7EB] tabular-nums">
                        {centsToDollarsString(card.balanceCents)}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemoveCard(index)}
                        aria-label={`Remove ${card.testLabel}`}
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

        {/* Right Batch Summary */}
        <div className="lg:col-span-5 bg-[#181B21] border border-[#C87A4B]/50 rounded-2xl p-6 space-y-6">
          <div className="space-y-1">
            <p className="text-xs font-medium text-[#D89060]">Batch Recovery Summary</p>
            <div className="flex items-baseline gap-2.5">
              <span
                data-testid="tradein-penny-points"
                className="font-mono text-4xl font-bold text-[#F1F3F5] tabular-nums"
              >
                {breakdown.pennyPoints.toLocaleString('en-US')}
              </span>
              <span className="text-sm font-medium text-[#10B981]">Pending Penny Points</span>
            </div>
            <p className="text-xs text-[#8E96A4] font-mono tabular-nums">
              Reward value: {centsToDollarsString(breakdown.userRewardCents)}
            </p>
          </div>

          <div className="space-y-3 pt-4 border-t border-[#262B35] text-sm">
            <div className="flex items-center justify-between">
              <span className="text-[#9BA3B0]">Cards in Batch</span>
              <span className="font-mono text-[#F1F3F5] tabular-nums">{breakdown.cardCount}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#9BA3B0]">Gross Synthetic Balance</span>
              <span className="font-mono text-[#F1F3F5] tabular-nums">
                {centsToDollarsString(breakdown.grossCents)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#9BA3B0]">Applied Recovery Tier</span>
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
            {(priorRemainderHundredths > 0 || breakdown.fractionalRemainderHundredths > 0) && (
              <div className="flex items-center justify-between text-xs pt-2 border-t border-[#222630]">
                <span className="text-[#8E96A4]">Fractional Remainder Carry</span>
                <span className="font-mono text-[#D89060] tabular-nums">
                  {priorRemainderHundredths}/100 → {breakdown.fractionalRemainderHundredths}/100 pt
                </span>
              </div>
            )}
          </div>

          {breakdown.tierInfo.nextTierRatePercent && (
            <p className="text-xs text-[#D89060] bg-[#1F1A17] border border-[#C87A4B]/30 rounded-xl px-3.5 py-2.5">
              Add {breakdown.tierInfo.cardsNeededForNextTier} more{' '}
              {breakdown.tierInfo.cardsNeededForNextTier === 1 ? 'card' : 'cards'} to unlock the{' '}
              {breakdown.tierInfo.nextTierRatePercent}% recovery tier.
            </p>
          )}

          {submitError && (
            <div
              role="alert"
              className="rounded-xl bg-[#2A1818] border border-[#7F2929] p-3 text-xs text-[#FCA5A5]"
            >
              {submitError}
            </div>
          )}

          <button
            type="button"
            disabled={submitting || batchCards.length === 0}
            onClick={() => void handleSubmitBatch()}
            className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#C87A4B] hover:bg-[#D89060] disabled:opacity-40 disabled:cursor-not-allowed text-[#111317] font-semibold text-sm transition-colors cursor-pointer"
          >
            {submitting
              ? 'Validating & Recording Batch...'
              : user
              ? 'Submit Synthetic Batch'
              : 'Sign In with Google to Submit'}
          </button>
        </div>
      </div>
    </div>
  );
}
