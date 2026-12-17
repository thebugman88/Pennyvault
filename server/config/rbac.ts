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

export class InvalidRoleClaimError extends Error {
  public readonly statusCode = 403;
  public readonly code = 'INVALID_ADMIN_ROLE_CLAIM';

  constructor(message: string) {
    super(message);
    this.name = 'InvalidRoleClaimError';
  }
}

/**
 * Role-Based Access Control (RBAC) permission matrix.
 * Six-role hierarchy; live merchant/payout permissions do not exist in sandbox phases.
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

/**
 * Validates Firebase Auth custom claims strictly against the explicit ADMIN_ROLES allowlist.
 * Rejects unknown, malformed, or conflicting claims rather than silently ignoring them.
 */
export function resolveValidatedClaimsRole(
  claims: Record<string, unknown> | undefined
): UserRole {
  if (!claims) return 'member';

  if (claims.admin !== undefined && typeof claims.admin !== 'boolean') {
    throw new InvalidRoleClaimError('Malformed "admin" custom claim type.');
  }

  if (claims.pvRole !== undefined) {
    if (typeof claims.pvRole !== 'string' || !isAdminRole(claims.pvRole)) {
      throw new InvalidRoleClaimError(
        'Custom claim "pvRole" is not an authorized PennyVault administrator role.'
      );
    }
    if (claims.admin === false) {
      throw new InvalidRoleClaimError(
        'Conflicting administrator claims: "admin" is false while "pvRole" is set.'
      );
    }
    return claims.pvRole;
  }

  if (claims.admin === true) {
    return 'admin';
  }

  return 'member';
}

export function resolveRoleFromClaims(
  claims: Record<string, unknown> | undefined
): UserRole {
  return resolveValidatedClaimsRole(claims);
}

export function hasPermission(role: UserRole, permission: AdminPermission): boolean {
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}

export function hasAnyAdminRole(role: UserRole): boolean {
  return role !== 'member';
}
