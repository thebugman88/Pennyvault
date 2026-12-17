import { loadServerEnvironment } from '../config/env.js';
import { getFirebaseAdminAuth, getFirebaseAdminFirestore } from '../config/firebaseAdmin.js';
import { hasAnyAdminRole, hasPermission, InvalidRoleClaimError, isAdminRole, resolveValidatedClaimsRole, } from '../config/rbac.js';
export class AuthError extends Error {
    statusCode;
    code;
    constructor(statusCode, code, message) {
        super(message);
        this.name = 'AuthError';
        this.statusCode = statusCode;
        this.code = code;
    }
}
/**
 * Evaluates /admins/{uid} ONLY as metadata/restriction state.
 * Crucially, missing /admins/{uid} or /admins/{uid} existence NEVER grants privileges!
 * Admin privileges come exclusively from verified Firebase Auth custom claims.
 */
export function evaluateAdminRegistryDoc(docData, claimedRole) {
    if (!docData) {
        return { restricted: false };
    }
    if (docData.revoked === true) {
        return {
            restricted: true,
            reason: 'Administrator access has been revoked in the registry.',
        };
    }
    if (docData.disabled === true || docData.active === false) {
        return {
            restricted: true,
            reason: 'Administrator account is marked inactive or disabled in the registry.',
        };
    }
    if (typeof docData.role === 'string') {
        if (!isAdminRole(docData.role)) {
            return {
                restricted: true,
                reason: 'Administrator registry role value is invalid.',
            };
        }
        if (docData.role !== claimedRole) {
            return {
                restricted: true,
                reason: 'Administrator registry role mismatches token custom claim.',
            };
        }
    }
    return { restricted: false };
}
export async function authenticateBearerToken(params) {
    const authHeader = params.authHeader || '';
    if (!authHeader.startsWith('Bearer ')) {
        throw new AuthError(401, 'MISSING_AUTH_TOKEN', 'Authorization Bearer token is required.');
    }
    const token = authHeader.slice('Bearer '.length).trim();
    if (!token || token.length < 20) {
        throw new AuthError(401, 'INVALID_AUTH_TOKEN', 'Malformed Firebase ID token.');
    }
    const verifyFn = params.deps?.verifyIdToken ??
        (async (idToken, checkRevoked) => (await getFirebaseAdminAuth().verifyIdToken(idToken, Boolean(checkRevoked))));
    let decoded;
    try {
        decoded = await verifyFn(token, params.checkRevoked);
    }
    catch (error) {
        const errCode = error && typeof error === 'object' && 'code' in error
            ? String(error.code)
            : '';
        if (errCode === 'auth/id-token-revoked') {
            throw new AuthError(401, 'TOKEN_REVOKED', 'Firebase ID token has been revoked. Please sign in again.');
        }
        if (errCode === 'auth/user-disabled') {
            throw new AuthError(401, 'ACCOUNT_DISABLED', 'User account has been disabled in Firebase Authentication.');
        }
        throw new AuthError(401, 'TOKEN_VERIFICATION_FAILED', 'Firebase ID token could not be verified.');
    }
    let role;
    try {
        role = resolveValidatedClaimsRole(decoded);
    }
    catch (error) {
        if (error instanceof InvalidRoleClaimError) {
            throw new AuthError(error.statusCode, error.code, error.message);
        }
        throw error;
    }
    const uid = String(decoded.uid || decoded.sub || '');
    if (!uid) {
        throw new AuthError(401, 'INVALID_AUTH_TOKEN', 'Token does not carry a valid subject UID.');
    }
    const email = typeof decoded.email === 'string' ? decoded.email : '';
    const emailVerified = decoded.email_verified === true;
    const displayName = typeof decoded.name === 'string' && decoded.name.trim()
        ? decoded.name.trim()
        : email.split('@')[0] || 'PennyVault Member';
    // Claims are the SOLE authority for admin role; /admins/{uid} is evaluated strictly for restrictions.
    let isAdmin = emailVerified && Boolean(email) && hasAnyAdminRole(role);
    if (isAdmin) {
        try {
            const fetchAdminDoc = params.deps?.getAdminRegistryDoc ??
                (async (targetUid) => {
                    const snap = await getFirebaseAdminFirestore()
                        .collection('admins')
                        .doc(targetUid)
                        .get();
                    return snap.exists ? (snap.data() ?? null) : null;
                });
            const registryDoc = await fetchAdminDoc(uid);
            const restriction = evaluateAdminRegistryDoc(registryDoc, role);
            if (restriction.restricted) {
                throw new AuthError(403, 'ADMIN_ACCESS_RESTRICTED', restriction.reason || 'Administrator privileges are currently restricted.');
            }
        }
        catch (error) {
            if (error instanceof AuthError) {
                throw error;
            }
            // Ignore Starter Tier IAM PERMISSION_DENIED during optional restriction lookup;
            // missing IAM never elevates anyone because custom claims are already verified.
        }
    }
    return {
        uid,
        email,
        displayName,
        emailVerified,
        role,
        isAdmin,
        revocationChecked: params.checkRevoked,
        claims: decoded,
    };
}
function createAuthMiddleware(options) {
    return async (req, _res, next) => {
        try {
            const env = loadServerEnvironment();
            const shouldCheckRevoked = options.checkRevoked || env.requireTokenRevocationCheck;
            const caller = await authenticateBearerToken({
                authHeader: req.header('authorization'),
                checkRevoked: shouldCheckRevoked,
            });
            req.caller = caller;
            next();
        }
        catch (error) {
            if (error instanceof AuthError) {
                next(error);
                return;
            }
            next(new AuthError(401, 'TOKEN_VERIFICATION_FAILED', 'Firebase ID token could not be verified.'));
        }
    };
}
export const requireAuthenticatedUser = createAuthMiddleware({ checkRevoked: false });
export function requireSensitiveAuthenticatedUser(req, res, next) {
    const env = loadServerEnvironment();
    const middleware = createAuthMiddleware({
        checkRevoked: env.requireTokenRevocationCheck,
    });
    return middleware(req, res, next);
}
export function requireVerifiedEmail(req, _res, next) {
    const caller = req.caller;
    if (!caller || !caller.emailVerified || !caller.email) {
        next(new AuthError(403, 'EMAIL_VERIFICATION_REQUIRED', 'A verified Google email address is required for this operation.'));
        return;
    }
    next();
}
export function requireAdminAccess(req, _res, next) {
    const caller = req.caller;
    if (!caller || !caller.emailVerified || !caller.email || !caller.isAdmin || !hasAnyAdminRole(caller.role)) {
        next(new AuthError(403, 'ADMIN_PRIVILEGES_REQUIRED', 'Verified administrator custom claims are required for this endpoint.'));
        return;
    }
    next();
}
export function requirePermission(permission) {
    return (req, _res, next) => {
        const caller = req.caller;
        if (!caller || !caller.emailVerified || !caller.isAdmin) {
            next(new AuthError(403, 'ADMIN_PRIVILEGES_REQUIRED', 'Verified administrator authentication required.'));
            return;
        }
        if (!hasPermission(caller.role, permission)) {
            next(new AuthError(403, 'INSUFFICIENT_ROLE_PERMISSION', `Role "${caller.role}" does not hold permission "${permission}".`));
            return;
        }
        next();
    };
}
//# sourceMappingURL=auth.js.map