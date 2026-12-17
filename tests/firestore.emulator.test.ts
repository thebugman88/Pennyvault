import assert from 'node:assert/strict';
import fs from 'node:fs';
import test, { after, before, beforeEach } from 'node:test';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';

let testEnv: RulesTestEnvironment;

before(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: 'pennyvault-emulator-test',
    firestore: {
      rules: fs.readFileSync('firestore.rules', 'utf8'),
      host: '127.0.0.1',
      port: 8080,
    },
  });
});

beforeEach(async () => {
  await testEnv.clearFirestore();
});

after(async () => {
  if (testEnv) {
    await testEnv.cleanup();
  }
});

test('Unauthenticated users cannot read or write private collections', async () => {
  const unauthDb = testEnv.unauthenticatedContext().firestore();
  await assertFails(getDoc(doc(unauthDb, 'users', 'user_a')));
  await assertFails(getDoc(doc(unauthDb, 'submissions', 'sub_1')));
  await assertFails(getDoc(doc(unauthDb, 'ledgerEntries', 'led_1')));
  await assertFails(getDoc(doc(unauthDb, 'rateLimits', 'rl_1')));
  await assertFails(getDoc(doc(unauthDb, 'idempotencyKeys', 'k_1')));
  await assertSucceeds(getDoc(doc(unauthDb, 'appConfig', 'public')));
});

test('Verified user can create zero-balance profile and update preferences only, never balances or role', async () => {
  const ctx = testEnv.authenticatedContext('user_a', {
    email: 'a@example.com',
    email_verified: true,
  });
  const db = ctx.firestore();

  await assertSucceeds(
    setDoc(doc(db, 'users', 'user_a'), {
      uid: 'user_a',
      displayName: 'Alice',
      email: 'a@example.com',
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
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    })
  );

  await assertSucceeds(
    updateDoc(doc(db, 'users', 'user_a'), {
      displayName: 'Alice Updated',
      updatedAt: serverTimestamp(),
    })
  );

  // Blocked: direct balance tampering
  await assertFails(
    updateDoc(doc(db, 'users', 'user_a'), {
      availablePoints: 1000,
      updatedAt: serverTimestamp(),
    })
  );

  // Blocked: privilege escalation
  await assertFails(
    updateDoc(doc(db, 'users', 'user_a'), {
      role: 'super_admin',
      updatedAt: serverTimestamp(),
    })
  );
});

test('Clients cannot directly write submissions, ledgerEntries, transactions, rateLimits, or admins', async () => {
  const userCtx = testEnv.authenticatedContext('user_b', {
    email: 'b@example.com',
    email_verified: true,
  });
  const adminCtx = testEnv.authenticatedContext('admin_1', {
    email: 'admin@example.com',
    email_verified: true,
    admin: true,
    pvRole: 'super_admin',
  });

  await assertFails(
    setDoc(doc(userCtx.firestore(), 'submissions', 'sub_fake'), {
      id: 'sub_fake',
      userId: 'user_b',
    })
  );
  await assertFails(
    setDoc(doc(userCtx.firestore(), 'ledgerEntries', 'led_fake'), {
      id: 'led_fake',
      userId: 'user_b',
    })
  );
  await assertFails(
    setDoc(doc(userCtx.firestore(), 'rateLimits', 'rl_fake'), { count: 0 })
  );
  await assertFails(
    setDoc(doc(userCtx.firestore(), 'admins', 'user_b'), { uid: 'user_b' })
  );
  // Even admin client SDK cannot forge ledger entries directly outside Admin SDK backend
  await assertFails(
    setDoc(doc(adminCtx.firestore(), 'ledgerEntries', 'led_admin_bypass'), {
      id: 'led_admin_bypass',
    })
  );
});

test('Cross-user PII reads are blocked while owner and admin reads succeed', async () => {
  await testEnv.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), 'users', 'user_a'), {
      uid: 'user_a',
      email: 'a@example.com',
    });
    await setDoc(doc(context.firestore(), 'ledgerEntries', 'led_a'), {
      id: 'led_a',
      userId: 'user_a',
    });
  });

  const userB = testEnv.authenticatedContext('user_b', {
    email: 'b@example.com',
    email_verified: true,
  });
  const admin = testEnv.authenticatedContext('admin_1', {
    email: 'admin@example.com',
    email_verified: true,
    admin: true,
  });

  await assertFails(getDoc(doc(userB.firestore(), 'users', 'user_a')));
  await assertFails(getDoc(doc(userB.firestore(), 'ledgerEntries', 'led_a')));
  await assertSucceeds(getDoc(doc(admin.firestore(), 'users', 'user_a')));
  await assertSucceeds(getDoc(doc(admin.firestore(), 'ledgerEntries', 'led_a')));
});

test('Phase 3.5: /admins doc alone never grants admin privileges and revoked /admins doc blocks claims', async () => {
  await testEnv.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), 'users', 'target_u'), {
      uid: 'target_u',
      email: 'target@example.com',
    });
    await setDoc(doc(context.firestore(), 'admins', 'user_spoof'), {
      uid: 'user_spoof',
      active: true,
      role: 'super_admin',
    });
    await setDoc(doc(context.firestore(), 'admins', 'revoked_admin'), {
      uid: 'revoked_admin',
      active: false,
      revoked: true,
      role: 'admin',
    });
    await setDoc(doc(context.firestore(), 'duplicateRegistry', 'dup_sandbox_1'), {
      id: 'dup_sandbox_1',
      status: 'active',
    });
  });

  // Has /admins doc without custom claims -> DENIED
  const spoofUser = testEnv.authenticatedContext('user_spoof', {
    email: 'spoof@example.com',
    email_verified: true,
  });
  await assertFails(getDoc(doc(spoofUser.firestore(), 'users', 'target_u')));

  // Has custom claim but /admins doc has revoked: true -> DENIED
  const revokedAdmin = testEnv.authenticatedContext('revoked_admin', {
    email: 'revoked@example.com',
    email_verified: true,
    admin: true,
    pvRole: 'admin',
  });
  await assertFails(getDoc(doc(revokedAdmin.firestore(), 'users', 'target_u')));

  // Duplicate registry locked for all client SDK contexts
  await assertFails(getDoc(doc(spoofUser.firestore(), 'duplicateRegistry', 'dup_sandbox_1')));
  await assertFails(
    setDoc(doc(spoofUser.firestore(), 'duplicateRegistry', 'dup_sandbox_2'), {
      id: 'dup_sandbox_2',
    })
  );
});
