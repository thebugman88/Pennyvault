import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const rulesText = fs.readFileSync('firestore.rules', 'utf8');

function simulateUserProfileCreate(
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
  const allowed = [
    ...required,
    'photoURL',
    'acceptedPolicyVersion',
    'reservedPoints',
    'redeemedPoints',
    'reversedPoints',
    'fractionalRemainderHundredths',
  ];
  const keys = Object.keys(payload);
  if (!required.every((k) => keys.includes(k))) return false;
  if (!keys.every((k) => allowed.includes(k))) return false;
  if (payload.role !== 'member') return false;
  if (payload.availablePoints !== 0 || payload.pendingPoints !== 0) return false;
  if (payload.reservedPoints && payload.reservedPoints !== 0) return false;
  if (payload.lifetimeRecoveredCents !== 0 || payload.totalSubmissions !== 0) return false;
  return true;
}

test('Phase 3.5 firestore.rules removes /admins privilege fallback and locks backend collections including duplicateRegistry', () => {
  assert.match(rulesText, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;\s*\}/);
  assert.match(rulesText, /request\.auth\.token\.email_verified == true/);
  assert.match(rulesText, /request\.auth\.token\.admin == true/);
  assert.match(rulesText, /function isAdminClaim\(\)/);
  assert.match(rulesText, /function isNotRestrictedInAdminsRegistry\(\)/);
  assert.match(rulesText, /function isAdmin\(\)\s*\{\s*return isAdminClaim\(\) && isNotRestrictedInAdminsRegistry\(\);\s*\}/);
  assert.doesNotMatch(
    rulesText,
    /\|\|\s*exists\(\/databases\/\$\(database\)\/documents\/admins\//
  );
  assert.doesNotMatch(rulesText, /gmail\.com|@/);
  assert.doesNotMatch(rulesText, /allow list:\s*if isSignedIn\(\);/);

  // Verify backend-only write locks for all sensitive Phase 3.5 collections
  const serverOnlyCollections = [
    'submissions',
    'transactions',
    'ledgerEntries',
    'transactionStateHistory',
    'rateLimits',
    'supportRequests',
    'securityAudits',
    'appConfig',
    'admins',
  ];
  for (const col of serverOnlyCollections) {
    const blockRegex = new RegExp(
      `match /${col}/\\{[^}]+\\}[\\s\\S]*?allow create, update, delete: if false;`
    );
    assert.match(rulesText, blockRegex, `Expected backend-only write lock on /${col}`);
  }

  assert.match(
    rulesText,
    /match \/idempotencyKeys\/\{idempotencyKey\}\s*\{\s*allow read, write: if false;\s*\}/
  );
  assert.match(
    rulesText,
    /match \/duplicateRegistry\/\{registryId\}\s*\{\s*allow read, write: if false;\s*\}/
  );
});

test('Phase 3 user profile create invariant rejects privilege escalation, initial balance tampering, and ghost fields', () => {
  const baseUser = {
    uid: 'user_123',
    displayName: 'Alex Tester',
    email: 'alex@example.com',
    preferredRewardCategory: 'retail',
    emailNotifications: true,
    role: 'member',
    availablePoints: 0,
    pendingPoints: 0,
    reservedPoints: 0,
    redeemedPoints: 0,
    reversedPoints: 0,
    fractionalRemainderHundredths: 0,
    lifetimeRecoveredCents: 0,
    totalSubmissions: 0,
    createdAt: 'SERVER_TIME',
    updatedAt: 'SERVER_TIME',
  };

  assert.equal(
    simulateUserProfileCreate(baseUser, 'user_123', 'alex@example.com', true),
    true
  );
  assert.equal(
    simulateUserProfileCreate({ ...baseUser, role: 'super_admin' }, 'user_123', 'alex@example.com', true),
    false
  );
  assert.equal(
    simulateUserProfileCreate({ ...baseUser, availablePoints: 100 }, 'user_123', 'alex@example.com', true),
    false
  );
  assert.equal(
    simulateUserProfileCreate({ ...baseUser, reservedPoints: 50 }, 'user_123', 'alex@example.com', true),
    false
  );
  assert.equal(
    simulateUserProfileCreate({ ...baseUser, isVerified: true }, 'user_123', 'alex@example.com', true),
    false
  );
  assert.equal(
    simulateUserProfileCreate(baseUser, 'user_123', 'alex@example.com', false),
    false
  );
});
