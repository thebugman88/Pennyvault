import { getAppCheck } from 'firebase-admin/app-check';
import { loadServerEnvironment } from '../config/env.js';
import { getFirebaseAdminApp } from '../config/firebaseAdmin.js';
import { AuthError } from './auth.js';
export function verifyAppCheckIfConfigured() {
    return async (req, _res, next) => {
        const env = loadServerEnvironment();
        const mode = env.appCheckEnforcement;
        const ctxReq = req;
        if (mode === 'off') {
            ctxReq.appCheckVerified = false;
            next();
            return;
        }
        // Health and public GET endpoints can be probed by load balancers
        if (req.method === 'GET' && req.path === '/health') {
            ctxReq.appCheckVerified = false;
            next();
            return;
        }
        const token = (req.header('x-firebase-appcheck') || '').trim();
        if (!token) {
            if (mode === 'enforce') {
                next(new AuthError(401, 'APP_CHECK_REQUIRED', 'Valid X-Firebase-AppCheck token is required.'));
                return;
            }
            console.warn(JSON.stringify({
                level: 'warn',
                requestId: ctxReq.requestId,
                event: 'app_check_missing',
                mode,
                path: req.path,
            }));
            ctxReq.appCheckVerified = false;
            next();
            return;
        }
        try {
            const claims = await getAppCheck(getFirebaseAdminApp()).verifyToken(token);
            ctxReq.appCheckVerified = true;
            ctxReq.appCheckAppId = claims.appId;
            next();
        }
        catch (error) {
            if (mode === 'enforce') {
                next(new AuthError(401, 'APP_CHECK_INVALID', 'Firebase App Check token verification failed.'));
                return;
            }
            console.warn(JSON.stringify({
                level: 'warn',
                requestId: ctxReq.requestId,
                event: 'app_check_invalid',
                mode,
                path: req.path,
                reason: error instanceof Error ? error.message : 'verification_failed',
            }));
            ctxReq.appCheckVerified = false;
            next();
        }
    };
}
//# sourceMappingURL=appCheck.js.map