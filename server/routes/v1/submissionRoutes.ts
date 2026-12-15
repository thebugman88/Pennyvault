import { Router } from 'express';
import { VALIDATION_LIMITS } from '../../../src/lib/validationConstants.ts';
import {
  FirestoreVaultAdapter,
  mapFirestoreSubmission,
} from '../../adapters/firestoreVaultAdapter.ts';
import { getFirebaseAdminFirestore } from '../../config/firebaseAdmin.ts';
import {
  AuthError,
  type AuthenticatedRequest,
  requireAuthenticatedUser,
  requireVerifiedEmail,
} from '../../middleware/auth.ts';
import { getRuntimeAppConfig } from '../../services/appConfigService.ts';
import {
  createAuthoritativeSubmission,
  NotFoundError,
  transitionAuthoritativeSubmission,
} from '../../services/vaultEngine.ts';
import { RequestValidationError } from '../../validators/submissionValidator.ts';

export const submissionRouter = Router();

submissionRouter.use(requireAuthenticatedUser, requireVerifiedEmail);

submissionRouter.get('/', async (req, res, next) => {
  try {
    const authReq = req as AuthenticatedRequest;
    const db = getFirebaseAdminFirestore();
    const snap = await db
      .collection('submissions')
      .where('userId', '==', authReq.caller.uid)
      .limit(25)
      .get();

    const submissions = snap.docs
      .map((doc) => mapFirestoreSubmission(doc.data() as Record<string, unknown>, doc.id))
      .sort((a, b) => b.createdAtMs - a.createdAtMs);

    res.json({
      requestId: authReq.requestId,
      submissions,
    });
  } catch (error) {
    next(error);
  }
});

submissionRouter.post('/', async (req, res, next) => {
  try {
    const authReq = req as AuthenticatedRequest;
    const config = await getRuntimeAppConfig();
    const db = getFirebaseAdminFirestore();
    const runner = new FirestoreVaultAdapter(db);

    const headerIdemp = req.header('x-idempotency-key');
    const rawBody =
      typeof req.body === 'object' && req.body !== null && !Array.isArray(req.body)
        ? {
            ...(req.body as Record<string, unknown>),
            ...(headerIdemp && !(req.body as Record<string, unknown>).idempotencyKey
              ? { idempotencyKey: headerIdemp }
              : {}),
          }
        : req.body;

    // Inspect recent user submissions to guard against duplicate synthetic card labels across batches
    const recentSnap = await db
      .collection('submissions')
      .where('userId', '==', authReq.caller.uid)
      .limit(25)
      .get();

    const existingLabels = new Set<string>();
    for (const docSnap of recentSnap.docs) {
      const data = docSnap.data() as Record<string, unknown>;
      if (data.status === 'rejected' || data.lifecycleState === 'cancelled') continue;
      const cards = Array.isArray(data.cards) ? data.cards : [];
      for (const c of cards) {
        const label = (c as Record<string, unknown>)?.testLabel;
        if (typeof label === 'string') {
          existingLabels.add(label.trim().toUpperCase());
        }
      }
    }

    const result = await createAuthoritativeSubmission({
      runner,
      config,
      environment: config.environmentMode,
      caller: authReq.caller,
      rawBody,
      requestId: authReq.requestId,
      existingSyntheticIds: existingLabels,
    });

    res.setHeader('X-RateLimit-Remaining', String(result.rateLimitRemaining));
    res.status(result.idempotentReplay ? 200 : 201).json({
      requestId: authReq.requestId,
      idempotentReplay: result.idempotentReplay,
      rateLimitRemaining: result.rateLimitRemaining,
      submission: result.submission,
    });
  } catch (error) {
    next(error);
  }
});

submissionRouter.post('/:id/cancel', async (req, res, next) => {
  try {
    const authReq = req as unknown as AuthenticatedRequest;
    const submissionId = req.params.id;
    if (!VALIDATION_LIMITS.ID_PATTERN.test(submissionId)) {
      throw new RequestValidationError('Invalid submission ID format.');
    }

    const db = getFirebaseAdminFirestore();
    const existingSnap = await db.collection('submissions').doc(submissionId).get();
    if (!existingSnap.exists) {
      throw new NotFoundError(`Submission "${submissionId}" was not found.`);
    }
    const existingData = existingSnap.data() as Record<string, unknown>;
    if (existingData.userId !== authReq.caller.uid && !authReq.caller.isAdmin) {
      throw new AuthError(403, 'FORBIDDEN', 'You can only cancel your own pending submissions.');
    }

    const config = await getRuntimeAppConfig();
    const runner = new FirestoreVaultAdapter(db);
    const reason =
      typeof req.body?.reason === 'string' && req.body.reason.trim()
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
  } catch (error) {
    next(error);
  }
});

submissionRouter.get('/:id/history', async (req, res, next) => {
  try {
    const authReq = req as unknown as AuthenticatedRequest;
    const submissionId = req.params.id;
    if (!VALIDATION_LIMITS.ID_PATTERN.test(submissionId)) {
      throw new RequestValidationError('Invalid submission ID format.');
    }

    const db = getFirebaseAdminFirestore();
    const subSnap = await db.collection('submissions').doc(submissionId).get();
    if (!subSnap.exists) {
      throw new NotFoundError(`Submission "${submissionId}" was not found.`);
    }
    const subData = subSnap.data() as Record<string, unknown>;
    if (subData.userId !== authReq.caller.uid && !authReq.caller.isAdmin) {
      throw new AuthError(403, 'FORBIDDEN', 'Access denied to transaction history.');
    }

    const historySnap = await db
      .collection('transactionStateHistory')
      .where('submissionId', '==', submissionId)
      .limit(50)
      .get();

    const history = historySnap.docs
      .map((d) => d.data())
      .sort((a, b) => Number(a.createdAtMs ?? 0) - Number(b.createdAtMs ?? 0));

    res.json({
      requestId: authReq.requestId,
      submissionId,
      history,
    });
  } catch (error) {
    next(error);
  }
});
