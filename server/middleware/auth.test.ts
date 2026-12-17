import assert from 'node:assert/strict';
import test from 'node:test';
import type { NextFunction, Request, Response } from 'express';
import {
  InvalidRoleClaimError,
  hasPermission,
  resolveValidatedClaimsRole,
} from '../config/rbac.ts';
import {
  AuthError,
  type AuthenticatedRequest,
  authenticateBearerToken,
  evaluateAdminRegistryDoc,
  requireAdminAccess,
  requirePermission,
} from './auth.ts';
import { resolveRateLimitClientIdentifier } from './rateLimit.ts';

function runSyncMiddleware(
  middleware: (req: Request, res: Response, next: NextFunction) => void,
  req: Partial<AuthenticatedRequest>
): Error | null {
  let captured: unknown = null;
  middleware(req as Request, {} as Response, (err?: unknown) => {
    captured = err ?? null;
  });
  return captured instanceof Error ? captured : null;
}

test('resolveValidatedClaimsRole enforces explicit 6-role allowlist and rejects malformed/conflicting claims', () => {
  assert.equal(resolveValidatedClaimsRole(undefined), 'member');
  assert.equal(resolveValidatedClaimsRole({}), 'member');
  assert.equal(resolveValidatedClaimsRole({ admin: true }), 'admin');

  for (const role of [
    'super_admin',
    'admin',
    'financial_operator',
    'fraud_reviewer',
    'customer_support',
    'read_only_auditor',
  ] as const) {
    assert.equal(resolveValidatedClaimsRole({ admin: true, pvRole: role }), role);
  }

  assert.throws(
    () => resolveValidatedClaimsRole({ admin: true, pvRole: 'god_mode' }),
    InvalidRoleClaimError
  );
  assert.throws(
    () => resolveValidatedClaimsRole({ admin: 'true' }),
    InvalidRoleClaimError
  );
  assert.throws(
    () => resolveValidatedClaimsRole({ admin: false, pvRole: 'admin' }),
    InvalidRoleClaimError
  );
});

test('evaluateAdminRegistryDoc treats /admins/{uid} strictly as restriction metadata', () => {
  assert.deepEqual(evaluateAdminRegistryDoc(null, 'admin'), { restricted: false });
  assert.deepEqual(evaluateAdminRegistryDoc({ active: true, role: 'admin' }, 'admin'), {
    restricted: false,
  });

  assert.equal(evaluateAdminRegistryDoc({ revoked: true, role: 'admin' }, 'admin').restricted, true);
  assert.equal(
    evaluateAdminRegistryDoc({ disabled: true, role: 'admin' }, 'admin').restricted,
    true
  );
  assert.equal(evaluateAdminRegistryDoc({ active: false, role: 'admin' }, 'admin').restricted, true);
  assert.equal(
    evaluateAdminRegistryDoc({ active: true, role: 'unknown_role' }, 'admin').restricted,
    true
  );
  assert.equal(
    evaluateAdminRegistryDoc({ active: true, role: 'super_admin' }, 'admin').restricted,
    true
  );
});

test('authenticateBearerToken never grants admin access via /admins/{uid} fallback without custom claims', async () => {
  const caller = await authenticateBearerToken({
    authHeader: 'Bearer valid_synthetic_id_token_1234567890',
    checkRevoked: false,
    deps: {
      verifyIdToken: async () => ({
        uid: 'user_no_claim',
        email: 'member@example.com',
        email_verified: true,
        name: 'Member User',
      }),
      // Even if a stale or spoofed /admins doc exists, privileges MUST remain member
      getAdminRegistryDoc: async () => ({
        active: true,
        role: 'super_admin',
      }),
    },
  });

  assert.equal(caller.role, 'member');
  assert.equal(caller.isAdmin, false);

  const err = runSyncMiddleware(requireAdminAccess, { caller });
  assert.ok(err instanceof AuthError);
  assert.equal(err.statusCode, 403);
  assert.equal(err.code, 'ADMIN_PRIVILEGES_REQUIRED');
});

test('authenticateBearerToken requires verified email, checks restrictions, and surfaces token revocation', async () => {
  const unverifiedAdmin = await authenticateBearerToken({
    authHeader: 'Bearer valid_synthetic_id_token_1234567890',
    checkRevoked: false,
    deps: {
      verifyIdToken: async () => ({
        uid: 'admin_unverified',
        email: 'admin@example.com',
        email_verified: false,
        admin: true,
        pvRole: 'super_admin',
      }),
    },
  });
  assert.equal(unverifiedAdmin.isAdmin, false);
  assert.ok(runSyncMiddleware(requireAdminAccess, { caller: unverifiedAdmin }) instanceof AuthError);

  await assert.rejects(
    () =>
      authenticateBearerToken({
        authHeader: 'Bearer valid_synthetic_id_token_1234567890',
        checkRevoked: true,
        deps: {
          verifyIdToken: async () => ({
            uid: 'admin_revoked_doc',
            email: 'admin@example.com',
            email_verified: true,
            admin: true,
            pvRole: 'admin',
          }),
          getAdminRegistryDoc: async () => ({
            revoked: true,
            active: false,
            role: 'admin',
          }),
        },
      }),
    (err: unknown) =>
      err instanceof AuthError && err.statusCode === 403 && err.code === 'ADMIN_ACCESS_RESTRICTED'
  );

  await assert.rejects(
    () =>
      authenticateBearerToken({
        authHeader: 'Bearer valid_synthetic_id_token_1234567890',
        checkRevoked: true,
        deps: {
          verifyIdToken: async () => {
            throw { code: 'auth/id-token-revoked' };
          },
        },
      }),
    (err: unknown) =>
      err instanceof AuthError && err.statusCode === 401 && err.code === 'TOKEN_REVOKED'
  );

  await assert.rejects(
    () =>
      authenticateBearerToken({
        authHeader: 'Bearer valid_synthetic_id_token_1234567890',
        checkRevoked: true,
        deps: {
          verifyIdToken: async () => {
            throw { code: 'auth/user-disabled' };
          },
        },
      }),
    (err: unknown) =>
      err instanceof AuthError && err.statusCode === 401 && err.code === 'ACCOUNT_DISABLED'
  );

  await assert.rejects(
    () =>
      authenticateBearerToken({
        authHeader: undefined,
        checkRevoked: false,
      }),
    (err: unknown) =>
      err instanceof AuthError && err.statusCode === 401 && err.code === 'MISSING_AUTH_TOKEN'
  );
});

test('Six-role RBAC permission boundaries enforce least privilege and block escalation', () => {
  assert.equal(hasPermission('read_only_auditor', 'submissions:read'), true);
  assert.equal(hasPermission('read_only_auditor', 'submissions:transition'), false);
  assert.equal(hasPermission('read_only_auditor', 'config:update'), false);

  assert.equal(hasPermission('customer_support', 'support:update'), true);
  assert.equal(hasPermission('customer_support', 'ledger:reverse'), false);
  assert.equal(hasPermission('customer_support', 'config:update'), false);

  assert.equal(hasPermission('fraud_reviewer', 'submissions:fraud_flag'), true);
  assert.equal(hasPermission('fraud_reviewer', 'submissions:verify_synthetic'), false);

  assert.equal(hasPermission('financial_operator', 'submissions:transition'), true);
  assert.equal(hasPermission('financial_operator', 'ledger:reverse'), true);
  assert.equal(hasPermission('financial_operator', 'config:update'), false);

  assert.equal(hasPermission('admin', 'config:update'), false);
  assert.equal(hasPermission('super_admin', 'config:update'), true);

  const auditorErr = runSyncMiddleware(requirePermission('config:update'), {
    caller: {
      uid: 'aud_1',
      email: 'aud@example.com',
      displayName: 'Auditor',
      emailVerified: true,
      role: 'read_only_auditor',
      isAdmin: true,
      revocationChecked: true,
      claims: {},
    },
  });
  assert.ok(auditorErr instanceof AuthError);
  assert.equal(auditorErr.statusCode, 403);
  assert.equal(auditorErr.code, 'INSUFFICIENT_ROLE_PERMISSION');
});

test('resolveRateLimitClientIdentifier handles trusted proxy vs raw socket IP safely', () => {
  assert.equal(
    resolveRateLimitClientIdentifier(
      {
        caller: { uid: 'uid_123' },
        ip: '203.0.113.5',
        socket: { remoteAddress: '10.0.0.1' } as Request['socket'],
      },
      true
    ),
    'uid_123'
  );
  assert.equal(
    resolveRateLimitClientIdentifier(
      {
        ip: '203.0.113.5',
        socket: { remoteAddress: '10.0.0.1' } as Request['socket'],
      },
      true
    ),
    '203.0.113.5'
  );
  assert.equal(
    resolveRateLimitClientIdentifier(
      {
        ip: '203.0.113.5',
        socket: { remoteAddress: '10.0.0.1' } as Request['socket'],
      },
      false
    ),
    '10.0.0.1'
  );
});
