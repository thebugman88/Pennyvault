import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import { createPennyVaultApp } from '../../server.ts';
import { DEFAULT_APP_CONFIG } from '../../src/lib/appConfig.ts';
import { InMemoryVaultAdapter } from '../adapters/inMemoryVaultAdapter.ts';
import { computeLedgerMutation, reconcileLedgerEntries } from './ledgerService.ts';
import { RateLimitExceededError } from './rateLimitService.ts';
import { InvalidStateTransitionError } from './transactionStateMachine.ts';
import {
  createAuthoritativeSubmission,
  transitionAuthoritativeSubmission,
} from './vaultEngine.ts';

function makeCaller(uid = 'user_alpha') {
  return {
    uid,
    email: `${uid}@example.com`,
    displayName: 'Alpha Tester',
    emailVerified: true,
  };
}

function makeCardPayload(count: number, balanceCents = 100, prefix = 'SYNTH') {
  return {
    mode: count === 1 ? 'individual' : 'bulk',
    isSyntheticTest: true,
    cards: Array.from({ length: count }, (_, i) => ({
      category: 'retail',
      merchant: 'Northstar Coffee (Test)',
      testLabel: `${prefix}-${i + 1}`,
      balanceCents,
    })),
  };
}

test('Fixed-precision fractional remainder carries across batches with zero point loss', async () => {
  let now = 1_700_000_000_000;
  const adapter = new InMemoryVaultAdapter(() => now);
  const caller = makeCaller('user_frac');

  // Batch 1: 1 card @ $0.01 (70%) => 0.70 pts exact (0 whole pending/issued, 70 hundredths remainder)
  const s1 = await createAuthoritativeSubmission({
    runner: adapter,
    environment: 'sandbox',
    caller,
    rawBody: { ...makeCardPayload(1, 1, 'FRAC1'), idempotencyKey: 'frac_1' },
    requestId: 'req_1',
  });
  assert.equal(s1.submission.pennyPoints, 0);
  assert.equal(s1.submission.exactPointsHundredths, 70);

  await transitionAuthoritativeSubmission({
    runner: adapter,
    environment: 'sandbox',
    submissionId: s1.submission.id,
    targetState: 'balance_verified',
    actor: { uid: 'admin_1', role: 'admin' },
    reason: 'Verified synthetic balance.',
    requestId: 'req_2',
  });
  await transitionAuthoritativeSubmission({
    runner: adapter,
    environment: 'sandbox',
    submissionId: s1.submission.id,
    targetState: 'acquired',
    actor: { uid: 'admin_1', role: 'admin' },
    reason: 'Synthetic card acquired.',
    requestId: 'req_3',
  });
  const issued1 = await transitionAuthoritativeSubmission({
    runner: adapter,
    environment: 'sandbox',
    submissionId: s1.submission.id,
    targetState: 'reward_issued',
    actor: { uid: 'admin_1', role: 'admin' },
    reason: 'Issued synthetic points.',
    requestId: 'req_4',
  });
  assert.equal(issued1.submission.pennyPoints, 0);
  assert.equal(adapter.users.get(caller.uid)?.availablePoints, 0);
  assert.equal(adapter.users.get(caller.uid)?.fractionalRemainderHundredths, 70);

  now += 20_000; // pass 15s cooldown

  // Batch 2: 1 card @ $0.01 (70%) => 0.70 + 0.70 prior = 1.40 pts => 1 whole pt + 40 hundredths!
  const s2 = await createAuthoritativeSubmission({
    runner: adapter,
    environment: 'sandbox',
    caller,
    rawBody: { ...makeCardPayload(1, 1, 'FRAC2'), idempotencyKey: 'frac_2' },
    requestId: 'req_5',
  });
  await transitionAuthoritativeSubmission({
    runner: adapter,
    environment: 'sandbox',
    submissionId: s2.submission.id,
    targetState: 'balance_verified',
    actor: { uid: 'admin_1', role: 'admin' },
    reason: 'Verified synthetic balance.',
    requestId: 'req_6',
  });
  await transitionAuthoritativeSubmission({
    runner: adapter,
    environment: 'sandbox',
    submissionId: s2.submission.id,
    targetState: 'acquired',
    actor: { uid: 'admin_1', role: 'admin' },
    reason: 'Synthetic card acquired.',
    requestId: 'req_7',
  });
  await transitionAuthoritativeSubmission({
    runner: adapter,
    environment: 'sandbox',
    submissionId: s2.submission.id,
    targetState: 'reward_issued',
    actor: { uid: 'admin_1', role: 'admin' },
    reason: 'Issued synthetic points with carry-forward remainder.',
    requestId: 'req_8',
  });

  const userAfter = adapter.users.get(caller.uid)!;
  assert.equal(userAfter.availablePoints, 1);
  assert.equal(userAfter.fractionalRemainderHundredths, 40);

  const reconciled = reconcileLedgerEntries(adapter.ledgerEntries);
  assert.equal(reconciled.availablePoints, userAfter.availablePoints);
  assert.equal(reconciled.pendingPoints, userAfter.pendingPoints);
  assert.equal(
    reconciled.fractionalRemainderHundredths,
    userAfter.fractionalRemainderHundredths
  );
});

test('Partial acquisition recalculates tier strictly from acquired card count & enforces state machine', async () => {
  const adapter = new InMemoryVaultAdapter(() => 1_700_000_100_000);
  const caller = makeCaller('user_tier');

  // Submit 5 cards ($1.00 each -> initially estimated at 75% = 375 pending pts)
  const sub = await createAuthoritativeSubmission({
    runner: adapter,
    environment: 'sandbox',
    caller,
    rawBody: makeCardPayload(5, 100, 'TIER'),
    requestId: 'req_t1',
  });
  assert.equal(sub.submission.recoveryRatePercent, 75);
  assert.equal(sub.submission.pennyPoints, 375);

  // Invalid shortcut directly from pending_verification -> reward_issued must fail
  await assert.rejects(
    () =>
      transitionAuthoritativeSubmission({
        runner: adapter,
        environment: 'sandbox',
        submissionId: sub.submission.id,
        targetState: 'reward_issued',
        actor: { uid: 'admin_1', role: 'admin' },
        reason: 'Shortcut attempt',
        requestId: 'req_t2',
      }),
    InvalidStateTransitionError
  );

  await transitionAuthoritativeSubmission({
    runner: adapter,
    environment: 'sandbox',
    submissionId: sub.submission.id,
    targetState: 'balance_verified',
    actor: { uid: 'admin_1', role: 'admin' },
    reason: '4 of 5 cards verified.',
    requestId: 'req_t3',
  });

  // Only 4 cards acquired -> tier drops from 75% (5-9) to 70% (1-4): 400 * 70% = 280 pts!
  const acquired = await transitionAuthoritativeSubmission({
    runner: adapter,
    environment: 'sandbox',
    submissionId: sub.submission.id,
    targetState: 'acquired',
    acquiredCardIndices: [0, 1, 2, 3],
    actor: { uid: 'admin_1', role: 'admin' },
    reason: 'Acquired 4 eligible cards; card 5 rejected.',
    requestId: 'req_t4',
  });
  assert.equal(acquired.submission.acquiredCardCount, 4);
  assert.equal(acquired.submission.recoveryRatePercent, 70);
  assert.equal(acquired.submission.pennyPoints, 280);

  await transitionAuthoritativeSubmission({
    runner: adapter,
    environment: 'sandbox',
    submissionId: sub.submission.id,
    targetState: 'reward_issued',
    actor: { uid: 'admin_1', role: 'admin' },
    reason: 'Credited points for 4 acquired cards.',
    requestId: 'req_t5',
  });

  const user = adapter.users.get(caller.uid)!;
  assert.equal(user.availablePoints, 280);
  assert.equal(user.pendingPoints, 0);

  // Reversal moves 280 from available to reversed and prevents double-reversal
  await transitionAuthoritativeSubmission({
    runner: adapter,
    environment: 'sandbox',
    submissionId: sub.submission.id,
    targetState: 'reversed',
    actor: { uid: 'admin_1', role: 'admin' },
    reason: 'Synthetic chargeback simulation.',
    requestId: 'req_t6',
  });
  assert.equal(adapter.users.get(caller.uid)?.availablePoints, 0);
  assert.equal(adapter.users.get(caller.uid)?.reversedPoints, 280);

  await assert.rejects(
    () =>
      transitionAuthoritativeSubmission({
        runner: adapter,
        environment: 'sandbox',
        submissionId: sub.submission.id,
        targetState: 'reward_issued',
        actor: { uid: 'admin_1', role: 'admin' },
        reason: 'Post-terminal mutation attempt',
        requestId: 'req_t7',
      }),
    InvalidStateTransitionError
  );
});

test('Idempotency prevents duplicate credits and rate limiting blocks rapid bursts & daily cap', async () => {
  let now = 1_700_000_200_000;
  const adapter = new InMemoryVaultAdapter(() => now);
  const caller = makeCaller('user_rate');

  const first = await createAuthoritativeSubmission({
    runner: adapter,
    environment: 'sandbox',
    caller,
    rawBody: { ...makeCardPayload(1, 100, 'IDEM'), idempotencyKey: 'same_key_123' },
    requestId: 'req_i1',
  });
  assert.equal(first.idempotentReplay, false);

  // Replay with same idempotencyKey returns existing submission without cooldown error or double points
  const replay = await createAuthoritativeSubmission({
    runner: adapter,
    environment: 'sandbox',
    caller,
    rawBody: { ...makeCardPayload(1, 100, 'IDEM'), idempotencyKey: 'same_key_123' },
    requestId: 'req_i2',
  });
  assert.equal(replay.idempotentReplay, true);
  assert.equal(replay.submission.id, first.submission.id);
  assert.equal(adapter.users.get(caller.uid)?.pendingPoints, 70);

  // Immediate second distinct submission hits 15s cooldown
  await assert.rejects(
    () =>
      createAuthoritativeSubmission({
        runner: adapter,
        environment: 'sandbox',
        caller,
        rawBody: makeCardPayload(1, 100, 'COOLDOWN'),
        requestId: 'req_i3',
      }),
    RateLimitExceededError
  );

  // Advance clock by 20s each time up to 10/24h limit (first took slot 1)
  for (let i = 2; i <= DEFAULT_APP_CONFIG.dailySubmissionLimit; i += 1) {
    now += 20_000;
    await createAuthoritativeSubmission({
      runner: adapter,
      environment: 'sandbox',
      caller,
      rawBody: makeCardPayload(1, 100, `DAY${i}`),
      requestId: `req_d${i}`,
    });
  }

  now += 20_000;
  await assert.rejects(
    () =>
      createAuthoritativeSubmission({
        runner: adapter,
        environment: 'sandbox',
        caller,
        rawBody: makeCardPayload(1, 100, 'OVER_CAP'),
        requestId: 'req_over',
      }),
    RateLimitExceededError
  );
});

test('Concurrent transactions serialize cleanly without negative balances or lost updates', async () => {
  const adapter = new InMemoryVaultAdapter(() => 1_700_000_500_000);
  const caller = makeCaller('user_conc');

  const subs = [];
  for (let i = 0; i < 3; i += 1) {
    adapter.setClock(() => 1_700_000_500_000 + i * 20_000);
    const created = await createAuthoritativeSubmission({
      runner: adapter,
      environment: 'sandbox',
      caller,
      rawBody: makeCardPayload(1, 100, `CONC${i}`),
      requestId: `req_c${i}`,
    });
    await transitionAuthoritativeSubmission({
      runner: adapter,
      environment: 'sandbox',
      submissionId: created.submission.id,
      targetState: 'balance_verified',
      actor: { uid: 'admin_1', role: 'admin' },
      reason: 'Verified',
      requestId: `req_cv${i}`,
    });
    await transitionAuthoritativeSubmission({
      runner: adapter,
      environment: 'sandbox',
      submissionId: created.submission.id,
      targetState: 'acquired',
      actor: { uid: 'admin_1', role: 'admin' },
      reason: 'Acquired',
      requestId: `req_ca${i}`,
    });
    subs.push(created.submission);
  }

  // Execute all 3 reward issuances concurrently
  await Promise.all(
    subs.map((sub, idx) =>
      transitionAuthoritativeSubmission({
        runner: adapter,
        environment: 'sandbox',
        submissionId: sub.id,
        targetState: 'reward_issued',
        actor: { uid: 'admin_1', role: 'admin' },
        reason: `Concurrent issuance ${idx}`,
        requestId: `req_ci${idx}`,
      })
    )
  );

  const user = adapter.users.get(caller.uid)!;
  assert.equal(user.availablePoints, 210);
  assert.equal(user.pendingPoints, 0);

  // Ledger negative-balance guard
  assert.throws(
    () =>
      computeLedgerMutation(user, {
        entryType: 'reward_reversal',
        userId: caller.uid,
        pointsDelta: -211,
        pendingDelta: 0,
        reservedDelta: 0,
        redeemedDelta: 0,
        reversedDelta: 211,
        remainderHundredthsDelta: 0,
        recoveredCentsDelta: 0,
        submissionsCountDelta: 0,
        isSyntheticTest: true,
        environment: 'sandbox',
        idempotencyKey: 'neg_guard_test',
        actorUid: 'admin_1',
        reason: 'Attempt overdraft',
      }),
    /Insufficient available Penny Points/
  );
});

test('Express API gateway exposes health/config/merchants, security headers, and enforces auth on protected routes', async () => {
  const originalEnv = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  const { app } = await createPennyVaultApp();
  const server = http.createServer(app);

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address() as { port: number };
  const baseUrl = `http://127.0.0.1:${address.port}`;

  try {
    const healthRes = await fetch(`${baseUrl}/api/v1/health`);
    assert.equal(healthRes.status, 200);
    assert.equal(healthRes.headers.get('x-content-type-options'), 'nosniff');
    assert.ok(healthRes.headers.get('x-request-id'));
    const healthJson = (await healthRes.json()) as { checks: { expressApi: string } };
    assert.equal(healthJson.checks.expressApi, 'ready');

    const unauthSubmit = await fetch(`${baseUrl}/api/v1/submissions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(makeCardPayload(1, 100)),
    });
    assert.equal(unauthSubmit.status, 401);

    const adminRes = await fetch(`${baseUrl}/api/v1/admin/overview`);
    assert.equal(adminRes.status, 401);

    const notFoundApi = await fetch(`${baseUrl}/api/v1/does-not-exist`);
    assert.equal(notFoundApi.status, 404);
  } finally {
    process.env.NODE_ENV = originalEnv;
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
