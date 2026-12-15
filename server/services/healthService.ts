import type { BackendHealthStatus } from '../../src/types/pennyvault.ts';
import { loadServerEnvironment } from '../config/env.ts';
import {
  getFirebaseAdminAuth,
  probeFirestoreAdminConnectivity,
} from '../config/firebaseAdmin.ts';
import { getRuntimeAppConfig } from './appConfigService.ts';

const processStartedAtMs = Date.now();

export async function buildBackendHealthStatus(
  requestId: string
): Promise<BackendHealthStatus> {
  const env = loadServerEnvironment();
  let adminSdkStatus: 'initialized' | 'error' = 'initialized';
  try {
    getFirebaseAdminAuth();
  } catch {
    adminSdkStatus = 'error';
  }

  const [firestoreProbe, config] = await Promise.all([
    probeFirestoreAdminConnectivity(),
    getRuntimeAppConfig(),
  ]);

  const healthy =
    adminSdkStatus === 'initialized' && firestoreProbe.status === 'connected';

  return {
    status: healthy ? 'ok' : 'degraded',
    service: 'pennyvault-api-gateway',
    version: 'phase-3.0.0',
    environment: config.environmentMode || env.environmentMode,
    uptimeSeconds: Math.floor((Date.now() - processStartedAtMs) / 1000),
    timestamp: new Date().toISOString(),
    requestId,
    checks: {
      expressApi: 'ready',
      firebaseAdminSdk: adminSdkStatus,
      idTokenVerification: 'ready',
      firestoreAdmin: firestoreProbe.status,
      firestoreDatabaseId: env.firebaseConfig.firestoreDatabaseId,
      ...(firestoreProbe.detail ? { detail: firestoreProbe.detail } : {}),
    },
    flags: {
      sandboxOnly: config.sandboxOnly,
      maintenanceMode: config.maintenanceMode,
      submissionsSuspended: config.submissionsSuspended,
      liveVerificationKillSwitch: config.liveVerificationKillSwitch,
      rewardIssuanceKillSwitch: config.rewardIssuanceKillSwitch,
    },
  };
}
