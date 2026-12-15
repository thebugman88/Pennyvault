import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { VALIDATION_LIMITS } from './src/lib/validationConstants';
import { calculateRecovery } from './src/lib/pennyMath';

const rulesText = fs.readFileSync('firestore.rules', 'utf8');

function simulateUserProfileRule(
  payload: Record<string, unknown>,
  authUid: string,
  authEmail: string,
  emailVerified: boolean
): boolean {
  if (!emailVerified || payload.uid !== authUid || payload.email !== authEmail) return false;
  const required = [
    'uid', 'displayName', 'email', 'preferredRewardCategory',
    'emailNotifications', 'role', 'availablePoints', 'pendingPoints',
    'lifetimeRecoveredCents', 'totalSubmissions', 'createdAt', 'updatedAt',
  ];
  const allowed = [...required, 'photoURL', 'acceptedPolicyVersion'];
  const keys = Object.keys(payload);
  if (!required.every((k) => keys.includes(k))) return false;
  if (!keys.every((k) => allowed.includes(k))) return false;
  if (payload.role !== 'member') return false;
  if (payload.availablePoints !== 0 || payload.pendingPoints !== 0) return false;
  if (payload.lifetimeRecoveredCents !== 0 || payload.totalSubmissions !== 0) return false;
  return true;
}

function simulateSubmissionRule(
  payload: Record<string, unknown>,
  authUid: string,
  authEmail: string,
  emailVerified: boolean
): boolean {
  if (!emailVerified) return false;
  if (
    typeof payload.id !== 'string' ||
    !VALIDATION_LIMITS.ID_PATTERN.test(payload.id) ||
    payload.id.length > VALIDATION_LIMITS.ID_MAX_LENGTH
  ) {
    return false;
  }
  if (payload.userId !== authUid || payload.userEmail !== authEmail) return false;
  if (payload.status !== 'pending' || payload.isSyntheticTest !== true) return false;
  if (typeof payload.cardCount !== 'number' || payload.cardCount < 1 || payload.cardCount > 25) {
    return false;
  }
  if (typeof payload.grossCents !== 'number' || payload.grossCents > payload.cardCount * 200) {
    return false;
  }
  const expectedRate = payload.cardCount >= 10 ? 80 : payload.cardCount >= 5 ? 75 : 70;
  if (payload.recoveryRatePercent !== expectedRate) return false;
  if (typeof payload.pennyPoints !== 'number' || typeof payload.platformRetainedCents !== 'number') {
    return false;
  }
  if (payload.pennyPoints + payload.platformRetainedCents !== payload.grossCents) return false;
  // Integer rounding guard matching firestore.rules
  if (
    payload.pennyPoints * 100 < payload.grossCents * expectedRate - 50 ||
    payload.pennyPoints * 100 > payload.grossCents * expectedRate + 50
  ) {
    return false;
  }
  return true;
}

test('firestore.rules uses custom claims admin check, zero hardcoded emails, and strict default-deny', () => {
  assert.match(rulesText, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;\s*\}/);
  assert.match(rulesText, /request\.auth\.token\.email_verified == true/);
  assert.match(rulesText, /request\.auth\.token\.admin == true/);
  assert.doesNotMatch(rulesText, /gmail\.com|@/);
  assert.doesNotMatch(rulesText, /allow list:\s*if isSignedIn\(\);/);
  assert.match(rulesText, /isValidUserProfile/);
  assert.match(rulesText, /isValidSubmission/);
  assert.match(rulesText, /match \/transactions\/\{transactionId\}/);
  assert.match(rulesText, /match \/policyAcceptances\/\{acceptanceId\}/);
  assert.match(rulesText, /match \/supportRequests\/\{requestId\}/);
  assert.match(rulesText, /match \/securityAudits\/\{auditId\}/);
});

test('Dirty Dozen adversarial payloads and rounding-bypass exploits are rejected', () => {
  const baseUser = {
    uid: 'user_123',
    displayName: 'Alex Tester',
    email: 'alex@example.com',
    preferredRewardCategory: 'retail',
    emailNotifications: true,
    role: 'member',
    availablePoints: 0,
    pendingPoints: 0,
    lifetimeRecoveredCents: 0,
    totalSubmissions: 0,
    createdAt: 'SERVER_TIME',
    updatedAt: 'SERVER_TIME',
  };

  assert.equal(
    simulateUserProfileRule({ ...baseUser, role: 'admin' }, 'user_123', 'alex@example.com', true),
    false
  );
  assert.equal(
    simulateUserProfileRule(
      { ...baseUser, availablePoints: 50000 },
      'user_123',
      'alex@example.com',
      true
    ),
    false
  );
  assert.equal(
    simulateUserProfileRule(
      { ...baseUser, isVerified: true },
      'user_123',
      'alex@example.com',
      true
    ),
    false
  );
  assert.equal(simulateUserProfileRule(baseUser, 'user_123', 'alex@example.com', false), false);

  const validCalc = calculateRecovery([100, 150]);
  const baseSub = {
    id: 'sub_001',
    userId: 'user_123',
    userEmail: 'alex@example.com',
    userDisplayName: 'Alex Tester',
    mode: 'bulk',
    status: 'pending',
    isSyntheticTest: true,
    cardCount: validCalc.cardCount,
    grossCents: validCalc.grossCents,
    recoveryRatePercent: validCalc.recoveryRatePercent,
    pennyPoints: validCalc.pennyPoints,
    platformRetainedCents: validCalc.platformRetainedCents,
  };

  assert.equal(simulateSubmissionRule(baseSub, 'user_123', 'alex@example.com', true), true);
  assert.equal(
    simulateSubmissionRule({ ...baseSub, status: 'approved' }, 'user_123', 'alex@example.com', true),
    false
  );
  assert.equal(
    simulateSubmissionRule(
      { ...baseSub, cardCount: 1, grossCents: 5000 },
      'user_123',
      'alex@example.com',
      true
    ),
    false
  );
  assert.equal(
    simulateSubmissionRule(
      { ...baseSub, recoveryRatePercent: 80 },
      'user_123',
      'alex@example.com',
      true
    ),
    false
  );
  // Rounding / split exploit: claiming 100% points (250 pts, 0 retained) on a 70% batch
  assert.equal(
    simulateSubmissionRule(
      { ...baseSub, pennyPoints: 250, platformRetainedCents: 0 },
      'user_123',
      'alex@example.com',
      true
    ),
    false
  );
  assert.equal(
    simulateSubmissionRule(
      { ...baseSub, userId: 'victim_999' },
      'user_123',
      'alex@example.com',
      true
    ),
    false
  );
  assert.equal(
    simulateSubmissionRule(
      { ...baseSub, id: 'x'.repeat(200) },
      'user_123',
      'alex@example.com',
      true
    ),
    false
  );
});
