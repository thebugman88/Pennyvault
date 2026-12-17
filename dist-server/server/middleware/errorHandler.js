import { isIamPermissionDeniedError } from '../config/firebaseAdmin.js';
import { LedgerInvariantError } from '../services/ledgerService.js';
import { RateLimitExceededError } from '../services/rateLimitService.js';
import { InvalidStateTransitionError } from '../services/transactionStateMachine.js';
import { ConflictError, NotFoundError, ServiceUnavailableError, } from '../services/vaultEngine.js';
import { RequestValidationError } from '../validators/submissionValidator.js';
import { AuthError } from './auth.js';
export function apiErrorHandler(err, req, res, _next) {
    const requestId = req.requestId || 'unknown';
    if (err instanceof RateLimitExceededError) {
        res.setHeader('Retry-After', String(err.retryAfterSeconds));
        res.status(429).json({
            error: {
                code: err.code,
                message: err.message,
                retryAfterSeconds: err.retryAfterSeconds,
                scope: err.scope,
                requestId,
            },
        });
        return;
    }
    if (err instanceof RequestValidationError) {
        res.status(400).json({
            error: {
                code: err.code,
                message: err.message,
                details: err.details,
                requestId,
            },
        });
        return;
    }
    if (err instanceof AuthError) {
        res.status(err.statusCode).json({
            error: {
                code: err.code,
                message: err.message,
                requestId,
            },
        });
        return;
    }
    if (err instanceof InvalidStateTransitionError ||
        err instanceof LedgerInvariantError ||
        err instanceof ConflictError) {
        res.status(409).json({
            error: {
                code: err.code,
                message: err.message,
                requestId,
            },
        });
        return;
    }
    if (err instanceof NotFoundError) {
        res.status(404).json({
            error: {
                code: err.code,
                message: err.message,
                requestId,
            },
        });
        return;
    }
    if (err instanceof ServiceUnavailableError) {
        res.status(503).json({
            error: {
                code: err.code,
                message: err.message,
                requestId,
            },
        });
        return;
    }
    if (isIamPermissionDeniedError(err)) {
        res.status(503).json({
            error: {
                code: 'IAM_RESTRICTED',
                message: 'Server-side Firestore IAM is unavailable in this environment. Deploy the backend to Cloud Run or grant roles/datastore.user to the runtime service account.',
                requestId,
            },
        });
        return;
    }
    if (err instanceof Error && err.message.startsWith('CORS origin')) {
        res.status(403).json({
            error: {
                code: 'CORS_FORBIDDEN',
                message: err.message,
                requestId,
            },
        });
        return;
    }
    console.error(JSON.stringify({
        level: 'error',
        requestId,
        message: err instanceof Error ? err.message : 'Unhandled API error',
    }));
    res.status(500).json({
        error: {
            code: 'INTERNAL_SERVER_ERROR',
            message: 'An unexpected backend error occurred.',
            requestId,
        },
    });
}
//# sourceMappingURL=errorHandler.js.map