import { FieldValue } from 'firebase-admin/firestore';
import { DEFAULT_APP_CONFIG, type PennyVaultRuntimeConfig } from '../../src/lib/appConfig.ts';
import { type EnvironmentMode, VALIDATION_LIMITS } from '../../src/lib/validationConstants.ts';
import { loadServerEnvironment } from '../config/env.ts';
import {
  getFirebaseAdminFirestore,
  isIamPermissionDeniedError,
} from '../config/firebaseAdmin.ts';
import { RequestValidationError } from '../validators/submissionValidator.ts';

let cachedServerConfig: {
  value: PennyVaultRuntimeConfig;
  expiresAtMs: number;
} | null = null;

const CONFIG_TTL_MS = 60_000;

export async function getRuntimeAppConfig(): Promise<PennyVaultRuntimeConfig> {
  const now = Date.now();
  if (cachedServerConfig && cachedServerConfig.expiresAtMs > now) {
    return cachedServerConfig.value;
  }

  const env = loadServerEnvironment();
  const baseDefault: PennyVaultRuntimeConfig = {
    ...DEFAULT_APP_CONFIG,
    environmentMode: env.environmentMode,
    sandboxOnly: env.environmentMode === 'sandbox' ? true : DEFAULT_APP_CONFIG.sandboxOnly,
  };

  try {
    const snap = await getFirebaseAdminFirestore()
      .collection('appConfig')
      .doc('public')
      .get();

    if (!snap.exists) {
      cachedServerConfig = { value: baseDefault, expiresAtMs: now + CONFIG_TTL_MS };
      return baseDefault;
    }

    const data = snap.data() as Record<string, unknown>;
    const merged: PennyVaultRuntimeConfig = {
      ...baseDefault,
      maxBalanceCents: Number(data.maxBalanceCents ?? baseDefault.maxBalanceCents),
      minBalanceCents: Number(data.minBalanceCents ?? baseDefault.minBalanceCents),
      tier1RatePercent: Number(data.tier1RatePercent ?? baseDefault.tier1RatePercent),
      tier2RatePercent: Number(data.tier2RatePercent ?? baseDefault.tier2RatePercent),
      tier3RatePercent: Number(data.tier3RatePercent ?? baseDefault.tier3RatePercent),
      pointsPerDollar: Number(data.pointsPerDollar ?? baseDefault.pointsPerDollar),
      maxCardsPerSubmission: Number(
        data.maxCardsPerSubmission ?? baseDefault.maxCardsPerSubmission
      ),
      dailySubmissionLimit: Number(
        data.dailySubmissionLimit ?? baseDefault.dailySubmissionLimit
      ),
      submissionCooldownSeconds: Number(
        data.submissionCooldownSeconds ?? baseDefault.submissionCooldownSeconds
      ),
      bulkHourlyLimit: Number(data.bulkHourlyLimit ?? baseDefault.bulkHourlyLimit),
      supportDailyLimit: Number(data.supportDailyLimit ?? baseDefault.supportDailyLimit),
      supportCooldownSeconds: Number(
        data.supportCooldownSeconds ?? baseDefault.supportCooldownSeconds
      ),
      apiRequestsPerMinute: Number(
        data.apiRequestsPerMinute ?? baseDefault.apiRequestsPerMinute
      ),
      currentPolicyVersion: String(
        data.currentPolicyVersion ?? baseDefault.currentPolicyVersion
      ),
      sandboxOnly: Boolean(data.sandboxOnly ?? baseDefault.sandboxOnly),
      environmentMode: VALIDATION_LIMITS.ENVIRONMENT_MODES.includes(
        data.environmentMode as EnvironmentMode
      )
        ? (data.environmentMode as EnvironmentMode)
        : baseDefault.environmentMode,
      maintenanceMode: Boolean(data.maintenanceMode ?? baseDefault.maintenanceMode),
      submissionsSuspended: Boolean(
        data.submissionsSuspended ?? baseDefault.submissionsSuspended
      ),
      liveVerificationKillSwitch: Boolean(
        data.liveVerificationKillSwitch ?? baseDefault.liveVerificationKillSwitch
      ),
      rewardIssuanceKillSwitch: Boolean(
        data.rewardIssuanceKillSwitch ?? baseDefault.rewardIssuanceKillSwitch
      ),
    };

    cachedServerConfig = { value: merged, expiresAtMs: now + CONFIG_TTL_MS };
    return merged;
  } catch (error) {
    if (!isIamPermissionDeniedError(error)) {
      console.warn('getRuntimeAppConfig fallback to defaults:', error);
    }
    return baseDefault;
  }
}

export async function updateRuntimeAppConfig(params: {
  patch: Partial<PennyVaultRuntimeConfig>;
  actorUid: string;
  requestId: string;
}): Promise<PennyVaultRuntimeConfig> {
  const current = await getRuntimeAppConfig();
  const next: PennyVaultRuntimeConfig = {
    ...current,
    ...params.patch,
  };

  if (
    !Number.isInteger(next.minBalanceCents) ||
    !Number.isInteger(next.maxBalanceCents) ||
    next.minBalanceCents < 1 ||
    next.maxBalanceCents > 200 ||
    next.minBalanceCents > next.maxBalanceCents
  ) {
    throw new RequestValidationError(
      'Balance bounds must be integer cents within [1..200].'
    );
  }
  for (const rate of [next.tier1RatePercent, next.tier2RatePercent, next.tier3RatePercent]) {
    if (!Number.isInteger(rate) || rate < 50 || rate > 95) {
      throw new RequestValidationError('Tier recovery rates must be integers in [50..95].');
    }
  }
  if (
    !Number.isInteger(next.maxCardsPerSubmission) ||
    next.maxCardsPerSubmission < 1 ||
    next.maxCardsPerSubmission > 50
  ) {
    throw new RequestValidationError('maxCardsPerSubmission must be in [1..50].');
  }
  if (
    !Number.isInteger(next.dailySubmissionLimit) ||
    next.dailySubmissionLimit < 1 ||
    next.dailySubmissionLimit > 100
  ) {
    throw new RequestValidationError('dailySubmissionLimit must be in [1..100].');
  }
  if (
    !Number.isInteger(next.submissionCooldownSeconds) ||
    next.submissionCooldownSeconds < 0 ||
    next.submissionCooldownSeconds > 3600
  ) {
    throw new RequestValidationError('submissionCooldownSeconds must be in [0..3600].');
  }

  const db = getFirebaseAdminFirestore();
  const auditRef = db.collection('securityAudits').doc();
  const batch = db.batch();

  batch.set(
    db.collection('appConfig').doc('public'),
    {
      id: 'public',
      maxBalanceCents: next.maxBalanceCents,
      minBalanceCents: next.minBalanceCents,
      tier1RatePercent: next.tier1RatePercent,
      tier2RatePercent: next.tier2RatePercent,
      tier3RatePercent: next.tier3RatePercent,
      pointsPerDollar: 100,
      maxCardsPerSubmission: next.maxCardsPerSubmission,
      dailySubmissionLimit: next.dailySubmissionLimit,
      submissionCooldownSeconds: next.submissionCooldownSeconds,
      bulkHourlyLimit: next.bulkHourlyLimit,
      supportDailyLimit: next.supportDailyLimit,
      supportCooldownSeconds: next.supportCooldownSeconds,
      apiRequestsPerMinute: next.apiRequestsPerMinute,
      currentPolicyVersion: next.currentPolicyVersion,
      sandboxOnly: true,
      environmentMode: next.environmentMode,
      maintenanceMode: next.maintenanceMode,
      submissionsSuspended: next.submissionsSuspended,
      liveVerificationKillSwitch: next.liveVerificationKillSwitch,
      rewardIssuanceKillSwitch: next.rewardIssuanceKillSwitch,
      updatedAt: FieldValue.serverTimestamp(),
    },
    { merge: true }
  );

  batch.set(auditRef, {
    id: auditRef.id,
    actorUid: params.actorUid,
    action: 'app_config_updated',
    targetPath: 'appConfig/public',
    summary: `Updated runtime config (maintenance=${next.maintenanceMode}, suspended=${next.submissionsSuspended}, dailyLimit=${next.dailySubmissionLimit}).`,
    environment: next.environmentMode,
    requestId: params.requestId,
    createdAt: FieldValue.serverTimestamp(),
  });

  await batch.commit();
  cachedServerConfig = { value: next, expiresAtMs: Date.now() + CONFIG_TTL_MS };
  return next;
}
