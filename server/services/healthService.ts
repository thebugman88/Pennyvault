import type {
  BackendDiagnosticsReport,
  BackendHealthStatus,
  DiagnosticStatusLabel,
} from '../../src/types/pennyvault.ts';
import { loadServerEnvironment } from '../config/env.ts';
import {
  getFirebaseAdminAuth,
  probeAuthAdminReadiness,
  probeFirestoreAdminConnectivity,
  probeFirestoreDiagnostics,
} from '../config/firebaseAdmin.ts';
import { getRuntimeAppConfig } from './appConfigService.ts';

const processStartedAtMs = Date.now();

export async function buildBackendHealthStatus(
  requestId: string
): Promise<BackendHealthStatus> {
  const env = loadServerEnvironment();
  let adminSdkStatus: DiagnosticStatusLabel = 'CONNECTED';
  try {
    getFirebaseAdminAuth();
  } catch {
    adminSdkStatus = 'UNAVAILABLE';
  }

  const [firestoreProbe, config] = await Promise.all([
    probeFirestoreAdminConnectivity(),
    getRuntimeAppConfig(),
  ]);

  const healthy =
    adminSdkStatus === 'CONNECTED' && firestoreProbe.status === 'CONNECTED';

  return {
    status: healthy ? 'ok' : 'degraded',
    service: 'pennyvault-api-gateway',
    version: 'phase-3.5.0',
    environment: config.environmentMode || env.environmentMode,
    uptimeSeconds: Math.floor((Date.now() - processStartedAtMs) / 1000),
    timestamp: new Date().toISOString(),
    requestId,
    checks: {
      expressApi: 'CONNECTED',
      firebaseAdminSdk: adminSdkStatus,
      idTokenVerification: adminSdkStatus === 'CONNECTED' ? 'CONNECTED' : 'UNAVAILABLE',
      firestoreConnectivity: firestoreProbe.status,
      appCheckMode: env.appCheckEnforcement,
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

export async function buildBackendDiagnosticsReport(
  requestId: string
): Promise<BackendDiagnosticsReport> {
  const env = loadServerEnvironment();
  const [fsDiag, authDiag, config] = await Promise.all([
    probeFirestoreDiagnostics(),
    probeAuthAdminReadiness(),
    getRuntimeAppConfig(),
  ]);

  const remediationHints = [
    ...fsDiag.detailHints,
    ...(authDiag.hint ? [authDiag.hint] : []),
  ];

  if (env.appCheckEnforcement === 'off') {
    remediationHints.push(
      'App Check enforcement is currently "off". Set VITE_FIREBASE_APPCHECK_SITE_KEY and APP_CHECK_ENFORCEMENT="monitor" or "enforce" before public beta.'
    );
  }

  const healthy =
    fsDiag.firestoreConnectivity === 'CONNECTED' &&
    fsDiag.compositeIndexes === 'CONNECTED' &&
    authDiag.status === 'CONNECTED';

  return {
    requestId,
    status: healthy ? 'ok' : 'degraded',
    timestamp: new Date().toISOString(),
    environment: config.environmentMode || env.environmentMode,
    projectId: env.firebaseConfig.projectId,
    firestoreDatabaseId: env.firebaseConfig.firestoreDatabaseId,
    checks: {
      firestoreConnectivity: fsDiag.firestoreConnectivity,
      firestoreRead: fsDiag.firestoreRead,
      firestoreWrite: fsDiag.firestoreWrite,
      compositeIndexes: fsDiag.compositeIndexes,
      adminAuthReadiness: authDiag.status,
      appCheckEnforcement: env.appCheckEnforcement,
      tokenRevocationCheck: env.requireTokenRevocationCheck,
    },
    remediationHints,
  };
}
