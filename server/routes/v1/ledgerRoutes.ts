import { FieldValue, Timestamp } from 'firebase-admin/firestore';
import { Router } from 'express';
import { SYNTHETIC_TEST_MERCHANTS, SYNTHETIC_TEST_PRESETS } from '../../../src/lib/syntheticCatalog.ts';
import { type SupportTopic, VALIDATION_LIMITS } from '../../../src/lib/validationConstants.ts';
import { mapLedgerEntry } from '../../adapters/firestoreVaultAdapter.ts';
import { getFirebaseAdminFirestore } from '../../config/firebaseAdmin.ts';
import {
  type AuthenticatedRequest,
  requireAuthenticatedUser,
  requireVerifiedEmail,
} from '../../middleware/auth.ts';
import type { RequestWithContext } from '../../middleware/requestContext.ts';
import { getRuntimeAppConfig } from '../../services/appConfigService.ts';
import { getIntegrationReadinessSnapshot } from '../../services/integrationService.ts';
import { reconcileLedgerEntries } from '../../services/ledgerService.ts';
import {
  evaluateRateLimitWindow,
  getRateLimitPolicy,
  type RateLimitCounterState,
  RateLimitExceededError,
} from '../../services/rateLimitService.ts';
import { RequestValidationError } from '../../validators/submissionValidator.ts';

export const ledgerAndCatalogRouter = Router();

ledgerAndCatalogRouter.get('/merchants', async (req, res, next) => {
  try {
    const config = await getRuntimeAppConfig();
    const readiness = getIntegrationReadinessSnapshot(config);
    res.json({
      requestId: (req as RequestWithContext).requestId,
      sandboxOnly: true,
      merchants: SYNTHETIC_TEST_MERCHANTS,
      presets: SYNTHETIC_TEST_PRESETS,
      readiness,
    });
  } catch (error) {
    next(error);
  }
});

ledgerAndCatalogRouter.get(
  '/ledger/me',
  requireAuthenticatedUser,
  requireVerifiedEmail,
  async (req, res, next) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const rawLimit = Number.parseInt(String(req.query.limit ?? '50'), 10);
      const pageLimit = Number.isFinite(rawLimit)
        ? Math.min(Math.max(rawLimit, 1), 100)
        : 50;

      const rawCursor = req.query.cursor;
      let cursorMs: number | null = null;
      if (rawCursor !== undefined && String(rawCursor).trim() !== '') {
        const parsed = Number.parseInt(String(rawCursor), 10);
        if (!Number.isFinite(parsed) || parsed <= 0) {
          throw new RequestValidationError('cursor must be a valid epoch millisecond timestamp.');
        }
        cursorMs = parsed;
      }

      const db = getFirebaseAdminFirestore();
      let pageQuery = db
        .collection('ledgerEntries')
        .where('userId', '==', authReq.caller.uid)
        .orderBy('createdAt', 'desc');

      if (cursorMs !== null) {
        pageQuery = pageQuery.startAfter(Timestamp.fromMillis(cursorMs));
      }

      const [ledgerPageSnap, allForReconcileSnap, userSnap] = await Promise.all([
        pageQuery.limit(pageLimit + 1).get(),
        db
          .collection('ledgerEntries')
          .where('userId', '==', authReq.caller.uid)
          .orderBy('createdAt', 'desc')
          .get(),
        db.collection('users').doc(authReq.caller.uid).get(),
      ]);

      const hasMore = ledgerPageSnap.docs.length > pageLimit;
      const entries = ledgerPageSnap.docs
        .slice(0, pageLimit)
        .map((d) => mapLedgerEntry(d.data() as Record<string, unknown>, d.id));
      const nextCursor =
        hasMore && entries.length > 0
          ? String(entries[entries.length - 1].createdAtMs)
          : null;

      const allEntries = allForReconcileSnap.docs.map((d) =>
        mapLedgerEntry(d.data() as Record<string, unknown>, d.id)
      );
      const reconciled = reconcileLedgerEntries(allEntries);
      const userData = (userSnap.data() as Record<string, unknown> | undefined) ?? {};

      res.json({
        requestId: authReq.requestId,
        entries,
        hasMore,
        nextCursor,
        totalEntryCount: allEntries.length,
        reconciled,
        summaryMatchesLedger:
          Number(userData.availablePoints ?? 0) === reconciled.availablePoints &&
          Number(userData.pendingPoints ?? 0) === reconciled.pendingPoints &&
          Number(userData.reservedPoints ?? 0) === reconciled.reservedPoints &&
          Number(userData.redeemedPoints ?? 0) === reconciled.redeemedPoints &&
          Number(userData.reversedPoints ?? 0) === reconciled.reversedPoints &&
          Number(userData.fractionalRemainderHundredths ?? 0) ===
            reconciled.fractionalRemainderHundredths,
      });
    } catch (error) {
      next(error);
    }
  }
);

ledgerAndCatalogRouter.post(
  '/support',
  requireAuthenticatedUser,
  requireVerifiedEmail,
  async (req, res, next) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const config = await getRuntimeAppConfig();
      const body = req.body as Record<string, unknown>;

      const senderName =
        typeof body?.senderName === 'string' ? body.senderName.trim().slice(0, 80) : '';
      const topic = body?.topic as SupportTopic;
      const message =
        typeof body?.message === 'string' ? body.message.trim().slice(0, 1000) : '';

      if (!senderName) {
        throw new RequestValidationError('senderName is required.');
      }
      if (!VALIDATION_LIMITS.SUPPORT_TOPICS.includes(topic)) {
        throw new RequestValidationError('Invalid support topic.');
      }
      if (
        message.length < VALIDATION_LIMITS.SUPPORT_MESSAGE_MIN ||
        message.length > VALIDATION_LIMITS.SUPPORT_MESSAGE_MAX
      ) {
        throw new RequestValidationError(
          `Support message must be ${VALIDATION_LIMITS.SUPPORT_MESSAGE_MIN}–${VALIDATION_LIMITS.SUPPORT_MESSAGE_MAX} characters.`
        );
      }
      if (VALIDATION_LIMITS.PAN_LIKE_PATTERN.test(message)) {
        throw new RequestValidationError(
          'Do not include gift card numbers or payment digits in support tickets.'
        );
      }

      const db = getFirebaseAdminFirestore();
      const ticketId = await db.runTransaction(async (fsTx) => {
        const rateKey = `support_request_${authReq.caller.uid}`;
        const rateRef = db.collection('rateLimits').doc(rateKey);
        const rateSnap = await fsTx.get(rateRef);
        const policy = getRateLimitPolicy('support_request', config);
        const currentState: RateLimitCounterState | null = rateSnap.exists
          ? {
              count: Number(rateSnap.data()?.count ?? 0),
              windowStartMs: Number(rateSnap.data()?.windowStartMs ?? 0),
              lastRequestMs: Number(rateSnap.data()?.lastRequestMs ?? 0),
              blockedCount: Number(rateSnap.data()?.blockedCount ?? 0),
            }
          : null;

        const evaluation = evaluateRateLimitWindow({
          currentState,
          policy,
          nowMs: Date.now(),
        });
        fsTx.set(rateRef, {
          id: rateKey,
          scope: 'support_request',
          identifierKey: authReq.caller.uid,
          count: evaluation.nextState.count,
          limit: policy.maxRequests,
          windowStartMs: evaluation.nextState.windowStartMs,
          lastRequestMs: evaluation.nextState.lastRequestMs,
          blockedCount: evaluation.nextState.blockedCount,
          updatedAt: FieldValue.serverTimestamp(),
        });
        if (!evaluation.allowed) {
          throw new RateLimitExceededError(evaluation);
        }

        const reqRef = db.collection('supportRequests').doc();
        fsTx.set(reqRef, {
          id: reqRef.id,
          userId: authReq.caller.uid,
          senderName,
          senderEmail: authReq.caller.email.slice(0, VALIDATION_LIMITS.EMAIL_MAX),
          topic,
          message,
          status: 'open',
          createdAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
        });
        return reqRef.id;
      });

      res.status(201).json({
        requestId: authReq.requestId,
        ticketId,
      });
    } catch (error) {
      next(error);
    }
  }
);
