import assert from 'node:assert/strict';
import test from 'node:test';
import {
  RequestValidationError,
  validateBulkSubmissionInput,
} from './submissionValidator.ts';

function makeValidCard(index: number, overrides: Record<string, unknown> = {}) {
  return {
    category: 'retail',
    merchant: 'Northstar Coffee (Test)',
    testLabel: `SYNTH-${1000 + index}`,
    balanceCents: 125,
    ...overrides,
  };
}

test('validateBulkSubmissionInput accepts valid individual and 25-card bulk submissions', () => {
  const single = validateBulkSubmissionInput({
    mode: 'individual',
    isSyntheticTest: true,
    cards: [makeValidCard(1)],
  });
  assert.equal(single.cards.length, 1);
  assert.equal(single.cards[0].balanceCents, 125);

  const bulk25 = validateBulkSubmissionInput({
    mode: 'bulk',
    isSyntheticTest: true,
    idempotencyKey: 'batch-idemp-001',
    cards: Array.from({ length: 25 }, (_, i) => makeValidCard(i)),
  });
  assert.equal(bulk25.cards.length, 25);
});

test('validateBulkSubmissionInput rejects non-synthetic, over-limit, and PAN-like inputs', () => {
  assert.throws(
    () =>
      validateBulkSubmissionInput({
        mode: 'individual',
        isSyntheticTest: false,
        cards: [makeValidCard(1)],
      }),
    RequestValidationError
  );

  assert.throws(
    () =>
      validateBulkSubmissionInput({
        mode: 'bulk',
        isSyntheticTest: true,
        cards: Array.from({ length: 26 }, (_, i) => makeValidCard(i)),
      }),
    /between 1 and 25/
  );

  // Reject card #15 having an invalid over-cap balance (not just index 0!)
  const poisonedBulk = Array.from({ length: 16 }, (_, i) =>
    makeValidCard(i, i === 15 ? { balanceCents: 201 } : {})
  );
  assert.throws(
    () =>
      validateBulkSubmissionInput({
        mode: 'bulk',
        isSyntheticTest: true,
        cards: poisonedBulk,
      }),
    /cards\[15\]\.balanceCents/
  );

  // Reject 16-digit PAN pattern in testLabel or merchant
  assert.throws(
    () =>
      validateBulkSubmissionInput({
        mode: 'individual',
        isSyntheticTest: true,
        cards: [makeValidCard(1, { testLabel: '4111222233334444' })],
      }),
    /prohibited/
  );
});

test('validateBulkSubmissionInput rejects duplicate synthetic IDs, invalid types, and unexpected fields', () => {
  assert.throws(
    () =>
      validateBulkSubmissionInput({
        mode: 'bulk',
        isSyntheticTest: true,
        cards: [
          makeValidCard(1, { testLabel: 'SYNTH-DUP' }),
          makeValidCard(2, { testLabel: 'synth-dup' }),
        ],
      }),
    /Duplicate synthetic card identifier/
  );

  assert.throws(
    () =>
      validateBulkSubmissionInput(
        {
          mode: 'individual',
          isSyntheticTest: true,
          cards: [makeValidCard(1, { testLabel: 'SYNTH-PRIOR' })],
        },
        { existingSyntheticIds: new Set(['SYNTH-PRIOR']) }
      ),
    /already been submitted/
  );

  assert.throws(
    () =>
      validateBulkSubmissionInput({
        mode: 'individual',
        isSyntheticTest: true,
        cards: [makeValidCard(1, { balanceCents: 99.5 })],
      }),
    /integer/
  );

  assert.throws(
    () =>
      validateBulkSubmissionInput({
        mode: 'individual',
        isSyntheticTest: true,
        pennyPoints: 99999,
        cards: [makeValidCard(1)],
      }),
    /Unexpected field "pennyPoints"/
  );

  assert.throws(
    () =>
      validateBulkSubmissionInput({
        mode: 'individual',
        isSyntheticTest: true,
        cards: [makeValidCard(1, { pin: '1234' })],
      }),
    /unexpected field "pin"/
  );
});
