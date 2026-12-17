import { Timestamp } from 'firebase-admin/firestore';
import { Router } from 'express';
import { VALIDATION_LIMITS } from '../../../src/lib/validationConstants.js';
import { FirestoreVaultAdapter, mapFirestoreSubmission, } from '../../adapters/firestoreVaultAdapter.js';
import { getFirebaseAdminFirestore } from '../../config/firebaseAdmin.js';
import { AuthError, requireAuthenticatedUser, requireVerifiedEmail, } from '../../middleware/auth.js';
import { getRuntimeAppConfig } from '../../services/appConfigService.js';
import { createAuthoritativeSubmission, NotFoundError, transitionAuthoritativeSubmission, } from '../../services/vaultEngine.js';
import { RequestValidationError } from '../../validators/submissionValidator.js';
export const submissionRouter = Router();
submissionRouter.use(requireAuthenticatedUser, requireVerifiedEmail);
submissionRouter.get('/', async (req, res, next) => {
    try {
        const authReq = req;
        const rawLimit = Number.parseInt(String(req.query.limit ?? '25'), 10);
        const pageLimit = Number.isFinite(rawLimit)
            ? Math.min(Math.max(rawLimit, 1), 50)
            : 25;
        const rawCursor = req.query.cursor;
        let cursorMs = null;
        if (rawCursor !== undefined && String(rawCursor).trim() !== '') {
            const parsed = Number.parseInt(String(rawCursor), 10);
            if (!Number.isFinite(parsed) || parsed <= 0) {
                throw new RequestValidationError('cursor must be a valid epoch millisecond timestamp.');
            }
            cursorMs = parsed;
        }
        const db = getFirebaseAdminFirestore();
        let q = db
            .collection('submissions')
            .where('userId', '==', authReq.caller.uid)
            .orderBy('createdAt', 'desc');
        if (cursorMs !== null) {
            q = q.startAfter(Timestamp.fromMillis(cursorMs));
        }
        const snap = await q.limit(pageLimit + 1).get();
        const hasMore = snap.docs.length > pageLimit;
        const sliced = snap.docs.slice(0, pageLimit);
        const submissions = sliced.map((doc) => mapFirestoreSubmission(doc.data(), doc.id));
        const nextCursor = hasMore && submissions.length > 0
            ? String(submissions[submissions.length - 1].createdAtMs)
            : null;
        res.json({
            requestId: authReq.requestId,
            submissions,
            hasMore,
            nextCursor,
        });
    }
    catch (error) {
        next(error);
    }
});
submissionRouter.post('/', async (req, res, next) => {
    try {
        const authReq = req;
        const config = await getRuntimeAppConfig();
        const db = getFirebaseAdminFirestore();
        const runner = new FirestoreVaultAdapter(db);
        const headerIdemp = req.header('x-idempotency-key');
        const rawBody = typeof req.body === 'object' && req.body !== null && !Array.isArray(req.body)
            ? {
                ...req.body,
                ...(headerIdemp && !req.body.idempotencyKey
                    ? { idempotencyKey: headerIdemp }
                    : {}),
            }
            : req.body;
        // Duplicate detection & locking execute atomically inside the Firestore transaction
        // via /duplicateRegistry/{dup_env_hash} in vaultEngine.createAuthoritativeSubmission.
        const result = await createAuthoritativeSubmission({
            runner,
            config,
            environment: config.environmentMode,
            caller: authReq.caller,
            rawBody,
            requestId: authReq.requestId,
        });
        res.setHeader('X-RateLimit-Remaining', String(result.rateLimitRemaining));
        res.status(result.idempotentReplay ? 200 : 201).json({
            requestId: authReq.requestId,
            idempotentReplay: result.idempotentReplay,
            rateLimitRemaining: result.rateLimitRemaining,
            submission: result.submission,
        });
    }
    catch (error) {
        next(error);
    }
});
submissionRouter.post('/:id/cancel', async (req, res, next) => {
    try {
        const authReq = req;
        const submissionId = req.params.id;
        if (!VALIDATION_LIMITS.ID_PATTERN.test(submissionId)) {
            throw new RequestValidationError('Invalid submission ID format.');
        }
        const db = getFirebaseAdminFirestore();
        const existingSnap = await db.collection('submissions').doc(submissionId).get();
        if (!existingSnap.exists) {
            throw new NotFoundError(`Submission "${submissionId}" was not found.`);
        }
        const existingData = existingSnap.data();
        if (existingData.userId !== authReq.caller.uid && !authReq.caller.isAdmin) {
            throw new AuthError(403, 'FORBIDDEN', 'You can only cancel your own pending submissions.');
        }
        const config = await getRuntimeAppConfig();
        const runner = new FirestoreVaultAdapter(db);
        const reason = typeof req.body?.reason === 'string' && req.body.reason.trim()
            ? req.body.reason.trim()
            : 'Cancelled by submitting member prior to verification.';
        const outcome = await transitionAuthoritativeSubmission({
            runner,
            config,
            environment: config.environmentMode,
            submissionId,
            targetState: 'cancelled',
            actor: {
                uid: authReq.caller.uid,
                role: authReq.caller.role,
            },
            reason,
            idempotencyKey: req.header('x-idempotency-key') || undefined,
            requestId: authReq.requestId,
        });
        res.json({
            requestId: authReq.requestId,
            submission: outcome.submission,
            idempotentReplay: outcome.idempotentReplay,
        });
    }
    catch (error) {
        next(error);
    }
});
submissionRouter.get('/:id/history', async (req, res, next) => {
    try {
        const authReq = req;
        const submissionId = req.params.id;
        if (!VALIDATION_LIMITS.ID_PATTERN.test(submissionId)) {
            throw new RequestValidationError('Invalid submission ID format.');
        }
        const db = getFirebaseAdminFirestore();
        const subSnap = await db.collection('submissions').doc(submissionId).get();
        if (!subSnap.exists) {
            throw new NotFoundError(`Submission "${submissionId}" was not found.`);
        }
        const subData = subSnap.data();
        if (subData.userId !== authReq.caller.uid && !authReq.caller.isAdmin) {
            throw new AuthError(403, 'FORBIDDEN', 'Access denied to transaction history.');
        }
        const historySnap = await db
            .collection('transactionStateHistory')
            .where('submissionId', '==', submissionId)
            .orderBy('createdAt', 'asc')
            .limit(50)
            .get();
        const history = historySnap.docs.map((d) => d.data());
        res.json({
            requestId: authReq.requestId,
            submissionId,
            history,
        });
    }
    catch (error) {
        next(error);
    }
});
//# sourceMappingURL=submissionRoutes.js.map