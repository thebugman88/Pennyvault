import { Router } from 'express';
import {
  type TransactionLifecycleState,
  VALIDATION_LIMITS,
} from '../../../src/lib/validationConstants.ts';
import {
  FirestoreVaultAdapter,
  mapFirestoreSubmission,
  mapFirestoreUser,
  mapLedgerEntry,
} from '../../adapters/firestoreVaultAdapter.ts';
import { getFirebaseAdminFirestore } from '../../config/firebaseAdmin.ts';
import { hasPermission } from '../../config/rbac.ts';
import {
  AuthError,
  type AuthenticatedRequest,
  requireAuthenticatedUser,
  requirePermission,
  requireVerifiedEmail,
} from '../../middleware/auth.ts';
import { enforceEdgeRateLimit } from '../../middleware/rateLimit.ts';
import {
  getRuntimeAppConfig,
  updateRuntimeAppConfig,
} from '../../services/appConfigService.ts';
import { buildBackendHealthStatus } from '../../services/healthService.ts';
import { getIntegrationReadinessSnapshot } from '../../services/integrationService.ts';
import { computeLedgerMutation } from '../../services/ledgerService.ts';
import { isValidLifecycleState } from '../../services/transactionStateMachine.ts';
import {
  NotFoundError,
  transitionAuthoritativeSubmission,
} from '../../services/vaultEngine.ts';
import { RequestValidationError } from '../../validators/submissionValidator.ts';

export const adminRouter = Router();

adminRouter.use(
  requireAuthenticatedUser,
  requireVerifiedEmail,
  enforceEdgeRateLimit('admin_operation')
);

adminRouter.get(
  '/overview',
  requirePermission('health:read'),
  async (req, res, next) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const db = getFirebaseAdminFirestore();
      const [health, config, usersSnap, subsSnap, ledgerSnap, auditsSnap, rateLimitsSnap] =
        await Promise.all([
          buildBackendHealthStatus(authReq.requestId),
          getRuntimeAppConfig(),
          db.collection('users').limit(100).get(),
          db.collection('submissions').orderBy('createdAt', 'desc').limit(50).get(),
          db.collection('ledgerEntries').orderBy('createdAt', 'desc').limit(50).get(),
          db.collection('securityAudits').orderBy('createdAt', 'desc').limit(30).get(),
          db.collection('rateLimits').limit(30).get(),
        ]);

      const users = usersSnap.docs.map((d) =>
        mapFirestoreUser(d.data() as Record<string, unknown>, d.id)
      );
      const submissions = subsSnap.docs.map((d) =>
        mapFirestoreSubmission(d.data() as Record<string, unknown>, d.id)
      );
      const ledgerEntries = ledgerSnap.docs.map((d) =>
        mapLedgerEntry(d.data() as Record<string, unknown>, d.id)
      );
      const audits = auditsSnap.docs.map((d) => d.data());
      const rateLimits = rateLimitsSnap.docs.map((d) => d.data());

      const liabilityTotals = users.reduce(
        (acc, u) => ({
          availablePoints: acc.availablePoints + u.availablePoints,
          pendingPoints: acc.pendingPoints + u.pendingPoints,
          reservedPoints: acc.reservedPoints + (u.reservedPoints ?? 0),
          redeemedPoints: acc.redeemedPoints + (u.redeemedPoints ?? 0),
          reversedPoints: acc.reversedPoints + (u.reversedPoints ?? 0),
        }),
        {
          availablePoints: 0,
          pendingPoints: 0,
          reservedPoints: 0,
          redeemedPoints: 0,
          reversedPoints: 0,
        }
      );

      res.json({
        requestId: authReq.requestId,
        health,
        config,
        integrations: getIntegrationReadinessSnapshot(config),
        users,
        submissions,
        ledgerEntries,
        audits,
        rateLimits,
        liabilityTotals,
      });
    } catch (error) {
      next(error);
    }
  }
);

adminRouter.post(
  '/submissions/:id/transition',
  async (req, res, next) => {
    try {
      const authReq = req as unknown as AuthenticatedRequest;
      const submissionId = req.params.id;
      if (!VALIDATION_LIMITS.ID_PATTERN.test(submissionId)) {
        throw new RequestValidationError('Invalid submission ID.');
      }

      const targetState = req.body?.targetState;
      if (!isValidLifecycleState(targetState)) {
        throw new RequestValidationError('Invalid targetState lifecycle value.');
      }

      // Enforce granular RBAC permission per target lifecycle action
      const neededPermission =
        targetState === 'flagged_for_fraud'
          ? 'submissions:fraud_flag'
          : targetState === 'disputed' || targetState === 'reversed'
          ? 'disputes:resolve'
          : 'submissions:transition';

      if (!hasPermission(authReq.caller.role, neededPermission)) {
        throw new AuthError(
          403,
          'INSUFFICIENT_ROLE_PERMISSION',
          `Role "${authReq.caller.role}" cannot perform transition to "${targetState}".`
        );
      }

      const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim() : '';
      if (!reason) {
        throw new RequestValidationError(
          'A non-empty audit reason is required for state transitions.'
        );
      }

      const acquiredCardIndices = Array.isArray(req.body?.acquiredCardIndices)
        ? (req.body.acquiredCardIndices as number[])
        : undefined;

      const config = await getRuntimeAppConfig();
      const db = getFirebaseAdminFirestore();
      const runner = new FirestoreVaultAdapter(db);

      const outcome = await transitionAuthoritativeSubmission({
        runner,
        config,
        environment: config.environmentMode,
        submissionId,
        targetState: targetState as TransactionLifecycleState,
        actor: {
          uid: authReq.caller.uid,
          role: authReq.caller.role,
        },
        reason,
        acquiredCardIndices,
        idempotencyKey:
          (typeof req.body?.idempotencyKey === 'string' && req.body.idempotencyKey) ||
          req.header('x-idempotency-key') ||
          undefined,
        requestId: authReq.requestId,
      });

      res.json({
        requestId: authReq.requestId,
        ...outcome,
      });
    } catch (error) {
      next(error);
    }
  }
);

adminRouter.post(
  '/ledger/adjust',
  requirePermission('ledger:reverse'),
  async (req, res, next) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const userId = typeof req.body?.userId === 'string' ? req.body.userId.trim() : '';
      const pointsDelta = req.body?.pointsDelta;
      const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim() : '';
      const idempotencyKey =
        (typeof req.body?.idempotencyKey === 'string' && req.body.idempotencyKey.trim()) ||
        req.header('x-idempotency-key') ||
        '';

      if (!VALIDATION_LIMITS.ID_PATTERN.test(userId)) {
        throw new RequestValidationError('Valid userId is required.');
      }
      if (!Number.isInteger(pointsDelta) || pointsDelta === 0) {
        throw new RequestValidationError('pointsDelta must be a non-zero integer.');
      }
      if (!reason) {
        throw new RequestValidationError('reason is required for ledger adjustments.');
      }
      if (!idempotencyKey || !VALIDATION_LIMITS.ID_PATTERN.test(idempotencyKey)) {
        throw new RequestValidationError('Valid idempotencyKey is required.');
      }

      const config = await getRuntimeAppConfig();
      const db = getFirebaseAdminFirestore();
      const runner = new FirestoreVaultAdapter(db);

      const result = await runner.run(async (tx) => {
        const scopedKey = `adj_${userId}_${idempotencyKey}`;
        const existing = await tx.getIdempotency(scopedKey);
        if (existing) {
          return { idempotentReplay: true, ...existing.responsePayload };
        }

        const user = await tx.getUser(userId);
        if (!user) {
          throw new NotFoundError(`User "${userId}" was not found.`);
        }

        const outcome = computeLedgerMutation(user, {
          entryType: 'admin_adjustment',
          userId,
          pointsDelta,
          pendingDelta: 0,
          reservedDelta: 0,
          redeemedDelta: 0,
          reversedDelta: pointsDelta < 0 ? Math.abs(pointsDelta) : 0,
          remainderHundredthsDelta: 0,
          recoveredCentsDelta: 0,
          submissionsCountDelta: 0,
          isSyntheticTest: true,
          environment: config.environmentMode,
          idempotencyKey: scopedKey,
          actorUid: authReq.caller.uid,
          reason,
          nowMs: tx.nowMs,
        });

        await tx.upsertUser(userId, {
          ...user,
          ...outcome.nextBalances,
          updatedAtMs: tx.nowMs,
        });
        const ledgerEntryId = await tx.createLedgerEntry(outcome.ledgerEntry);
        const transactionId = await tx.createTransaction({
          userId,
          submissionId: 'admin_adjustment',
          type: 'adjustment',
          ledgerType: 'admin_adjustment',
          pointsDelta,
          balanceAfterPoints: outcome.nextBalances.availablePoints,
          grossCents: 0,
          isSyntheticTest: true,
          environment: config.environmentMode,
          idempotencyKey: scopedKey,
          note: reason,
          createdBy: authReq.caller.uid,
          createdAtMs: tx.nowMs,
        });
        await tx.createSecurityAudit({
          actorUid: authReq.caller.uid,
          actorRole: authReq.caller.role,
          action: 'ledger_admin_adjustment',
          targetPath: `users/${userId}`,
          summary: `Adjusted available points by ${pointsDelta} pts (${reason}).`,
          environment: config.environmentMode,
          requestId: authReq.requestId,
          createdAtMs: tx.nowMs,
        });
        await tx.saveIdempotency({
          key: scopedKey,
          userId: authReq.caller.uid,
          operation: 'ledger_adjust',
          resourceId: ledgerEntryId,
          responsePayload: { ledgerEntryId, transactionId },
          createdAtMs: tx.nowMs,
        });

        return {
          idempotentReplay: false,
          ledgerEntryId,
          transactionId,
          availablePointsAfter: outcome.nextBalances.availablePoints,
        };
      });

      res.json({
        requestId: authReq.requestId,
        ...result,
      });
    } catch (error) {
      next(error);
    }
  }
);

adminRouter.patch(
  '/config',
  requirePermission('config:update'),
  async (req, res, next) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const updated = await updateRuntimeAppConfig({
        patch: (req.body ?? {}) as Record<string, unknown>,
        actorUid: authReq.caller.uid,
        requestId: authReq.requestId,
      });
      res.json({
        requestId: authReq.requestId,
        config: updated,
      });
    } catch (error) {
      next(error);
    }
  }
);

adminRouter.get(
  '/audits',
  requirePermission('audits:read'),
  async (req, res, next) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const db = getFirebaseAdminFirestore();
      const snap = await db
        .collection('securityAudits')
        .orderBy('createdAt', 'desc')
        .limit(50)
        .get();
      res.json({
        requestId: authReq.requestId,
        audits: snap.docs.map((d) => d.data()),
      });
    } catch (error) {
      next(error);
    }
  }
);

adminRouter.get(
  '/rate-limits',
  requirePermission('rate_limits:read'),
  async (req, res, next) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const db = getFirebaseAdminFirestore();
      const snap = await db.collection('rateLimits').limit(50).get();
      res.json({
        requestId: authReq.requestId,
        rateLimits: snap.docs.map((d) => d.data()),
      });
    } catch (error) {
      next(error);
    }
  }
);

adminRouter.get(
  '/integrations',
  requirePermission('integrations:read'),
  async (req, res, next) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const config = await getRuntimeAppConfig();
      res.json({
        requestId: authReq.requestId,
        integrations: getIntegrationReadinessSnapshot(config),
      });
    } catch (error) {
      next(error);
    }
  }
);
