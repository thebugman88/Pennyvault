import { VALIDATION_LIMITS } from './validationConstants.ts';

export type TierRatePercent = 0 | 70 | 75 | 80 | number;

export interface TierRatesConfig {
  tier1RatePercent: number;
  tier2RatePercent: number;
  tier3RatePercent: number;
  minBalanceCents?: number;
  maxBalanceCents?: number;
}

export interface TierInfo {
  ratePercent: TierRatePercent;
  tierName: string;
  rangeLabel: string;
  cardsNeededForNextTier: number;
  nextTierRatePercent: number | null;
}

export interface RecoveryBreakdown {
  cardCount: number;
  grossCents: number;
  recoveryRatePercent: TierRatePercent;
  platformRetainedPercent: number;
  pennyPoints: number;
  userRewardCents: number;
  platformRetainedCents: number;
  /** Exact user reward in 1/100ths of a Penny Point (pure integer, zero float error) */
  exactPointsHundredths: number;
  /** Remainder carried forward in 1/100ths of a Penny Point (0..99) */
  fractionalRemainderHundredths: number;
  /** Prior fractional remainder consumed into this calculation (0..99) */
  priorRemainderHundredthsUsed: number;
  tierInfo: TierInfo;
}

export const POINTS_PER_DOLLAR = 100;
export const HUNDREDTHS_PER_POINT = 100;

export const DEFAULT_TIER_RATES: TierRatesConfig = {
  tier1RatePercent: 70,
  tier2RatePercent: 75,
  tier3RatePercent: 80,
  minBalanceCents: VALIDATION_LIMITS.MIN_CARD_BALANCE_CENTS,
  maxBalanceCents: VALIDATION_LIMITS.MAX_CARD_BALANCE_CENTS,
};

export function getTierInfo(cardCount: number, rates: TierRatesConfig = DEFAULT_TIER_RATES): TierInfo {
  if (!Number.isFinite(cardCount) || cardCount <= 0) {
    return {
      ratePercent: 0,
      tierName: 'No Cards Selected',
      rangeLabel: 'Add 1+ eligible card',
      cardsNeededForNextTier: 1,
      nextTierRatePercent: rates.tier1RatePercent,
    };
  }
  if (cardCount <= 4) {
    return {
      ratePercent: rates.tier1RatePercent,
      tierName: 'Standard Recovery',
      rangeLabel: '1–4 eligible cards',
      cardsNeededForNextTier: 5 - cardCount,
      nextTierRatePercent: rates.tier2RatePercent,
    };
  }
  if (cardCount <= 9) {
    return {
      ratePercent: rates.tier2RatePercent,
      tierName: 'Bundle Boost',
      rangeLabel: '5–9 eligible cards',
      cardsNeededForNextTier: 10 - cardCount,
      nextTierRatePercent: rates.tier3RatePercent,
    };
  }
  return {
    ratePercent: rates.tier3RatePercent,
    tierName: 'Vault Bulk Tier',
    rangeLabel: '10+ eligible cards',
    cardsNeededForNextTier: 0,
    nextTierRatePercent: null,
  };
}

export function dollarsToCents(dollars: number): number {
  if (!Number.isFinite(dollars)) return NaN;
  return Math.round(dollars * 100);
}

export function centsToDollarsString(cents: number): string {
  const safeCents = Number.isFinite(cents) ? Math.round(cents) : 0;
  const sign = safeCents < 0 ? '-' : '';
  const abs = Math.abs(safeCents);
  const dollars = Math.floor(abs / 100);
  const remainder = abs % 100;
  return `${sign}$${dollars.toLocaleString('en-US')}.${remainder.toString().padStart(2, '0')}`;
}

export function pointsToDollarsString(points: number): string {
  return centsToDollarsString(Math.round(points));
}

export function formatRemainderHundredths(hundredths: number): string {
  const safe = Math.max(0, Math.round(hundredths));
  return `0.${safe.toString().padStart(2, '0')} pts`;
}

export function validateCardBalanceCents(
  balanceCents: number,
  bounds?: { minBalanceCents?: number; maxBalanceCents?: number }
): string | null {
  const min = bounds?.minBalanceCents ?? VALIDATION_LIMITS.MIN_CARD_BALANCE_CENTS;
  const max = bounds?.maxBalanceCents ?? VALIDATION_LIMITS.MAX_CARD_BALANCE_CENTS;

  if (!Number.isInteger(balanceCents) || Number.isNaN(balanceCents)) {
    return 'Enter a valid dollar amount.';
  }
  if (balanceCents < min) {
    return `Balance must be at least ${centsToDollarsString(min)}.`;
  }
  if (balanceCents > max) {
    return `Only cards with remaining balances of ${centsToDollarsString(max)} or less are eligible.`;
  }
  return null;
}

export function calculateRecovery(
  cardBalancesCents: number[],
  options?: {
    priorRemainderHundredths?: number;
    rates?: TierRatesConfig;
  }
): RecoveryBreakdown {
  const rates = options?.rates ?? DEFAULT_TIER_RATES;
  const priorRemainder = Number.isInteger(options?.priorRemainderHundredths)
    ? Math.max(0, Math.min(99, options?.priorRemainderHundredths ?? 0))
    : 0;

  if (cardBalancesCents.length === 0) {
    return {
      cardCount: 0,
      grossCents: 0,
      recoveryRatePercent: 0,
      platformRetainedPercent: 0,
      pennyPoints: 0,
      userRewardCents: 0,
      platformRetainedCents: 0,
      exactPointsHundredths: 0,
      fractionalRemainderHundredths: priorRemainder,
      priorRemainderHundredthsUsed: priorRemainder,
      tierInfo: getTierInfo(0, rates),
    };
  }

  let grossCents = 0;
  for (const balance of cardBalancesCents) {
    const err = validateCardBalanceCents(balance, {
      minBalanceCents: rates.minBalanceCents,
      maxBalanceCents: rates.maxBalanceCents,
    });
    if (err) {
      throw new Error(err);
    }
    grossCents += balance;
  }

  const cardCount = cardBalancesCents.length;
  const tierInfo = getTierInfo(cardCount, rates);
  const recoveryRatePercent = tierInfo.ratePercent;

  // Fixed-precision integer arithmetic in hundredths of a Penny Point (100 = 1 whole Penny Point = $0.01)
  const exactPointsHundredths = grossCents * recoveryRatePercent;
  const totalAvailableHundredths = exactPointsHundredths + priorRemainder;
  const pennyPoints = Math.floor(totalAvailableHundredths / HUNDREDTHS_PER_POINT);
  const fractionalRemainderHundredths = totalAvailableHundredths % HUNDREDTHS_PER_POINT;
  const userRewardCents = pennyPoints;
  const platformRetainedCents = grossCents - pennyPoints;

  return {
    cardCount,
    grossCents,
    recoveryRatePercent,
    platformRetainedPercent: 100 - recoveryRatePercent,
    pennyPoints,
    userRewardCents,
    platformRetainedCents,
    exactPointsHundredths,
    fractionalRemainderHundredths,
    priorRemainderHundredthsUsed: priorRemainder,
    tierInfo,
  };
}

