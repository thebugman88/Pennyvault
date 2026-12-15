import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateRecovery,
  centsToDollarsString,
  dollarsToCents,
  getTierInfo,
  validateCardBalanceCents,
} from './pennyMath';

test('getTierInfo returns 70%, 75%, and 80% for exact card count boundaries', () => {
  assert.equal(getTierInfo(0).ratePercent, 0);
  assert.equal(getTierInfo(1).ratePercent, 70);
  assert.equal(getTierInfo(4).ratePercent, 70);
  assert.equal(getTierInfo(4).cardsNeededForNextTier, 1);
  assert.equal(getTierInfo(5).ratePercent, 75);
  assert.equal(getTierInfo(9).ratePercent, 75);
  assert.equal(getTierInfo(9).cardsNeededForNextTier, 1);
  assert.equal(getTierInfo(10).ratePercent, 80);
  assert.equal(getTierInfo(25).ratePercent, 80);
  assert.equal(getTierInfo(10).nextTierRatePercent, null);
});

test('validateCardBalanceCents enforces $0.01 to $2.00 eligibility cap', () => {
  assert.equal(validateCardBalanceCents(1), null);
  assert.equal(validateCardBalanceCents(200), null);
  assert.ok(validateCardBalanceCents(0) !== null);
  assert.ok(validateCardBalanceCents(-50) !== null);
  assert.ok(validateCardBalanceCents(201) !== null);
  assert.ok(validateCardBalanceCents(150.5) !== null);
});

test('calculateRecovery computes exact Penny Points and retained cents across tiers', () => {
  // 1 card at $2.00 (200 cents) -> 70% = 140 Penny Points ($1.40), 60 cents retained
  const single = calculateRecovery([200]);
  assert.equal(single.recoveryRatePercent, 70);
  assert.equal(single.pennyPoints, 140);
  assert.equal(single.userRewardCents, 140);
  assert.equal(single.platformRetainedCents, 60);
  assert.equal(single.pennyPoints + single.platformRetainedCents, single.grossCents);

  // 5 cards at $1.00 each (500 cents) -> 75% = 375 Penny Points ($3.75), 125 cents retained
  const five = calculateRecovery([100, 100, 100, 100, 100]);
  assert.equal(five.recoveryRatePercent, 75);
  assert.equal(five.pennyPoints, 375);
  assert.equal(five.platformRetainedCents, 125);
  assert.equal(five.pennyPoints + five.platformRetainedCents, five.grossCents);

  // 10 cards at $1.50 each (1500 cents) -> 80% = 1200 Penny Points ($12.00), 300 cents retained
  const ten = calculateRecovery(Array(10).fill(150));
  assert.equal(ten.recoveryRatePercent, 80);
  assert.equal(ten.pennyPoints, 1200);
  assert.equal(ten.platformRetainedCents, 300);
  assert.equal(ten.pennyPoints + ten.platformRetainedCents, ten.grossCents);
});

test('calculateRecovery rejects ineligible balances over $2.00', () => {
  assert.throws(() => calculateRecovery([250]), /2\.00/);
});

test('currency formatting and dollar-to-cents conversion handle precision safely', () => {
  assert.equal(dollarsToCents(1.99), 199);
  assert.equal(dollarsToCents(0.01), 1);
  assert.equal(centsToDollarsString(140), '$1.40');
  assert.equal(centsToDollarsString(7), '$0.07');
  assert.equal(centsToDollarsString(0), '$0.00');
});

test('fixed-precision fractional remainder carries forward deterministically without floating-point loss', () => {
  // $0.01 * 70% = 0.70 pts => 0 whole pts + 70 hundredths remainder
  const first = calculateRecovery([1]);
  assert.equal(first.pennyPoints, 0);
  assert.equal(first.exactPointsHundredths, 70);
  assert.equal(first.fractionalRemainderHundredths, 70);

  // Second $0.01 * 70% with prior 70 hundredths => 140 hundredths => 1 whole pt + 40 hundredths
  const second = calculateRecovery([1], {
    priorRemainderHundredths: first.fractionalRemainderHundredths,
  });
  assert.equal(second.pennyPoints, 1);
  assert.equal(second.fractionalRemainderHundredths, 40);
});

