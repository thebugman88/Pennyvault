import { type AdminRole, type UserRole, VALIDATION_LIMITS } from '../../src/lib/validationConstants.ts';

export type AdminPermission =
  | 'health:read'
  | 'users:read'
  | 'submissions:read'
  | 'submissions:verify_synthetic'
  | 'submissions:transition'
  | 'submissions:fraud_flag'
  | 'disputes:resolve'
  | 'ledger:read'
  | 'ledger:reverse'
  | 'audits:read'
  | 'rate_limits:read'
  | 'config:read'
  | 'config:update'
  | 'integrations:read'
  | 'support:read'
  | 'support:update';

/**
 * Role-Based Access Control (RBAC) permission matrix.
 * Roles are prepared structurally for future expansion; only Phase 3 sandbox
 * permissions (monitoring, synthetic review, fraud flagging, audit/ledger viewing,
 * and safe config management) are granted. Live payout/settlement actions do not exist.
 */
export const ROLE_PERMISSIONS: Record<UserRole, readonly AdminPermission[]> = {
  member: [],
  read_only_auditor: [
    'health:read',
    'users:read',
    'submissions:read',
    'ledger:read',
    'audits:read',
    'rate_limits:read',
    'config:read',
    'integrations:read',
  ],
  customer_support: [
    'health:read',
    'users:read',
    'submissions:read',
    'ledger:read',
    'support:read',
    'support:update',
  ],
  fraud_reviewer: [
    'health:read',
    'users:read',
    'submissions:read',
    'submissions:fraud_flag',
    'disputes:resolve',
    'audits:read',
    'rate_limits:read',
  ],
  financial_operator: [
    'health:read',
    'submissions:read',
    'submissions:verify_synthetic',
    'submissions:transition',
    'ledger:read',
    'ledger:reverse',
    'audits:read',
    'config:read',
  ],
  admin: [
    'health:read',
    'users:read',
    'submissions:read',
    'submissions:verify_synthetic',
    'submissions:transition',
    'submissions:fraud_flag',
    'disputes:resolve',
    'ledger:read',
    'ledger:reverse',
    'audits:read',
    'rate_limits:read',
    'config:read',
    'integrations:read',
    'support:read',
    'support:update',
  ],
  super_admin: [
    'health:read',
    'users:read',
    'submissions:read',
    'submissions:verify_synthetic',
    'submissions:transition',
    'submissions:fraud_flag',
    'disputes:resolve',
    'ledger:read',
    'ledger:reverse',
    'audits:read',
    'rate_limits:read',
    'config:read',
    'config:update',
    'integrations:read',
    'support:read',
    'support:update',
  ],
};

export function isAdminRole(role: unknown): role is AdminRole {
  return (
    typeof role === 'string' &&
    VALIDATION_LIMITS.ADMIN_ROLES.includes(role as AdminRole)
  );
}

export function resolveRoleFromClaims(claims: Record<string, unknown> | undefined): UserRole {
  if (!claims) return 'member';
  const claimedRole = claims.pvRole;
  if (isAdminRole(claimedRole)) {
    return claimedRole;
  }
  if (claims.admin === true) {
    return 'admin';
  }
  return 'member';
}

export function hasPermission(role: UserRole, permission: AdminPermission): boolean {
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}

export function hasAnyAdminRole(role: UserRole): boolean {
  return role !== 'member';
}
