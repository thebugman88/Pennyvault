import { VALIDATION_LIMITS } from './validationConstants';

export type TierRatePercent = 0 | 70 | 75 | 80;

export interface TierInfo {
  ratePercent: TierRatePercent;
  tierName: string;
  rangeLabel: string;
  cardsNeededForNextTier: number;
  nextTierRatePercent: 70 | 75 | 80 | null;
}

export interface RecoveryBreakdown {
  cardCount: number;
  grossCents: number;
  recoveryRatePercent: TierRatePercent;
  platformRetainedPercent: number;
  pennyPoints: number;
  userRewardCents: number;
  platformRetainedCents: number;
  tierInfo: TierInfo;
}

export const POINTS_PER_DOLLAR = 100;

export function getTierInfo(cardCount: number): TierInfo {
  if (!Number.isFinite(cardCount) || cardCount <= 0) {
    return {
      ratePercent: 0,
      tierName: 'No Cards Selected',
      rangeLabel: 'Add 1+ eligible card',
      cardsNeededForNextTier: 1,
      nextTierRatePercent: 70,
    };
  }
  if (cardCount <= 4) {
    return {
      ratePercent: 70,
      tierName: 'Standard Recovery',
      rangeLabel: '1–4 eligible cards',
      cardsNeededForNextTier: 5 - cardCount,
      nextTierRatePercent: 75,
    };
  }
  if (cardCount <= 9) {
    return {
      ratePercent: 75,
      tierName: 'Bundle Boost',
      rangeLabel: '5–9 eligible cards',
      cardsNeededForNextTier: 10 - cardCount,
      nextTierRatePercent: 80,
    };
  }
  return {
    ratePercent: 80,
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

export function validateCardBalanceCents(balanceCents: number): string | null {
  if (!Number.isInteger(balanceCents) || Number.isNaN(balanceCents)) {
    return 'Enter a valid dollar amount.';
  }
  if (balanceCents < VALIDATION_LIMITS.MIN_CARD_BALANCE_CENTS) {
    return 'Balance must be at least $0.01.';
  }
  if (balanceCents > VALIDATION_LIMITS.MAX_CARD_BALANCE_CENTS) {
    return 'Only cards with remaining balances of $2.00 or less are eligible.';
  }
  return null;
}

export function calculateRecovery(cardBalancesCents: number[]): RecoveryBreakdown {
  if (cardBalancesCents.length === 0) {
    return {
      cardCount: 0,
      grossCents: 0,
      recoveryRatePercent: 0,
      platformRetainedPercent: 0,
      pennyPoints: 0,
      userRewardCents: 0,
      platformRetainedCents: 0,
      tierInfo: getTierInfo(0),
    };
  }

  let grossCents = 0;
  for (const balance of cardBalancesCents) {
    const err = validateCardBalanceCents(balance);
    if (err) {
      throw new Error(err);
    }
    grossCents += balance;
  }

  const cardCount = cardBalancesCents.length;
  const tierInfo = getTierInfo(cardCount);
  const recoveryRatePercent = tierInfo.ratePercent;
  const pennyPoints = Math.round((grossCents * recoveryRatePercent) / 100);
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
    tierInfo,
  };
}
