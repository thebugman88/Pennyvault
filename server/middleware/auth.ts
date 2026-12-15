import type { NextFunction, Request, Response } from 'express';
import type { UserRole } from '../../src/lib/validationConstants.ts';
import { getFirebaseAdminAuth, getFirebaseAdminFirestore } from '../config/firebaseAdmin.ts';
import {
  type AdminPermission,
  hasAnyAdminRole,
  hasPermission,
  resolveRoleFromClaims,
} from '../config/rbac.ts';

export interface AuthenticatedCaller {
  uid: string;
  email: string;
  displayName: string;
  emailVerified: boolean;
  role: UserRole;
  isAdmin: boolean;
  claims: Record<string, unknown>;
}

export interface AuthenticatedRequest extends Request {
  requestId: string;
  caller: AuthenticatedCaller;
}

export class AuthError extends Error {
  public readonly statusCode: number;
  public readonly code: string;

  constructor(statusCode: number, code: string, message: string) {
    super(message);
    this.name = 'AuthError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

export async function requireAuthenticatedUser(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.header('authorization') || '';
    if (!authHeader.startsWith('Bearer ')) {
      throw new AuthError(401, 'MISSING_AUTH_TOKEN', 'Authorization Bearer token is required.');
    }

    const token = authHeader.slice('Bearer '.length).trim();
    if (!token || token.length < 20) {
      throw new AuthError(401, 'INVALID_AUTH_TOKEN', 'Malformed Firebase ID token.');
    }

    const decoded = await getFirebaseAdminAuth().verifyIdToken(token);
    let role = resolveRoleFromClaims(decoded as Record<string, unknown>);

    // If custom claim wasn't present, opportunistically inspect /admins/{uid} when IAM permits
    if (role === 'member' && decoded.email_verified === true) {
      try {
        const adminDoc = await getFirebaseAdminFirestore()
          .collection('admins')
          .doc(decoded.uid)
          .get();
        if (adminDoc.exists) {
          const data = adminDoc.data() as Record<string, unknown> | undefined;
          const docRole = data?.role;
          role =
            typeof docRole === 'string' && docRole !== 'member'
              ? (docRole as UserRole)
              : 'admin';
        }
      } catch {
        // Ignore IAM errors in Starter Tier preview; claim verification still succeeded
      }
    }

    const email = typeof decoded.email === 'string' ? decoded.email : '';
    const displayName =
      typeof decoded.name === 'string' && decoded.name.trim()
        ? decoded.name.trim()
        : email.split('@')[0] || 'PennyVault Member';

    (req as AuthenticatedRequest).caller = {
      uid: decoded.uid,
      email,
      displayName,
      emailVerified: decoded.email_verified === true,
      role,
      isAdmin: decoded.email_verified === true && hasAnyAdminRole(role),
      claims: decoded as Record<string, unknown>,
    };
    next();
  } catch (error) {
    if (error instanceof AuthError) {
      next(error);
      return;
    }
    next(
      new AuthError(
        401,
        'TOKEN_VERIFICATION_FAILED',
        'Firebase ID token could not be verified.'
      )
    );
  }
}

export function requireVerifiedEmail(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  const caller = (req as AuthenticatedRequest).caller;
  if (!caller || !caller.emailVerified || !caller.email) {
    next(
      new AuthError(
        403,
        'EMAIL_VERIFICATION_REQUIRED',
        'A verified Google email address is required for this operation.'
      )
    );
    return;
  }
  next();
}

export function requirePermission(permission: AdminPermission) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const caller = (req as AuthenticatedRequest).caller;
    if (!caller || !caller.emailVerified) {
      next(new AuthError(403, 'FORBIDDEN', 'Verified administrator authentication required.'));
      return;
    }
    if (!hasPermission(caller.role, permission)) {
      next(
        new AuthError(
          403,
          'INSUFFICIENT_ROLE_PERMISSION',
          `Role "${caller.role}" does not hold permission "${permission}".`
        )
      );
      return;
    }
    next();
  };
}
