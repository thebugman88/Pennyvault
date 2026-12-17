import { FieldValue } from 'firebase-admin/firestore';
import { loadServerEnvironment } from '../server/config/env.ts';
import {
  getFirebaseAdminFirestore,
  isIamPermissionDeniedError,
} from '../server/config/firebaseAdmin.ts';
import { buildDuplicateRegistryKey } from '../server/services/duplicateRegistryService.ts';
import { DEFAULT_APP_CONFIG } from '../src/lib/appConfig.ts';
import type { EnvironmentMode, TransactionLifecycleState } from '../src/lib/validationConstants.ts';

interface MigrationOptions {
  execute: boolean;
  allowProduction: boolean;
  actor: string;
}

function parseArgs(argv: string[]): MigrationOptions {
  let execute = false;
  let allowProduction = false;
  let actor = 'migration-cli';

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--execute') execute = true;
    else if (arg === '--allow-production') allowProduction = true;
    else if (arg === '--actor' && argv[i + 1]) actor = argv[++i].trim().slice(0, 80);
  }

  return { execute, allowProduction, actor };
}

function mapSubmissionToDuplicateStatus(
  status: string,
  lifecycleState?: string
): 'active' | 'issued' | 'released' {
  const effective = lifecycleState as TransactionLifecycleState | undefined;
  if (
    effective === 'rejected' ||
    effective === 'cancelled' ||
    effective === 'reversed' ||
    status === 'rejected'
  ) {
    return 'released';
  }
  if (effective === 'reward_issued' || status === 'approved') {
    return 'issued';
  }
  return 'active';
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const env = loadServerEnvironment();

  if (env.environmentMode === 'production' && !opts.allowProduction) {
    throw new Error(
      'Refusing to run against production without explicit --allow-production flag.'
    );
  }

  console.log(
    JSON.stringify({
      phase: '3.5-migration',
      mode: opts.execute ? 'EXECUTE' : 'DRY_RUN',
      environment: env.environmentMode,
      projectId: env.firebaseConfig.projectId,
      databaseId: env.firebaseConfig.firestoreDatabaseId,
    })
  );

  const db = getFirebaseAdminFirestore();

  // 1. Inspect existing submissions to backfill /duplicateRegistry
  const subsSnap = await db.collection('submissions').get();
  let scannedCards = 0;
  let plannedWrites = 0;
  const skippedConflicts: string[] = [];

  for (const subDoc of subsSnap.docs) {
    const sub = subDoc.data() as Record<string, unknown>;
    const submissionId = String(sub.id ?? subDoc.id);
    const userId = String(sub.userId ?? '');
    const subEnv = (typeof sub.environment === 'string'
      ? sub.environment
      : env.environmentMode) as EnvironmentMode;
    const status = String(sub.status ?? 'pending');
    const lifecycleState =
      typeof sub.lifecycleState === 'string' ? sub.lifecycleState : undefined;
    const dupStatus = mapSubmissionToDuplicateStatus(status, lifecycleState);
    const cards = Array.isArray(sub.cards) ? sub.cards : [];

    for (const cardRaw of cards) {
      scannedCards += 1;
      const card = cardRaw as Record<string, unknown>;
      const testLabel = typeof card.testLabel === 'string' ? card.testLabel : '';
      const merchant = typeof card.merchant === 'string' ? card.merchant : '';
      if (!testLabel) continue;

      const key = buildDuplicateRegistryKey(subEnv, testLabel);
      const dupRef = db.collection('duplicateRegistry').doc(key.registryId);
      const existingDup = await dupRef.get();

      if (existingDup.exists) {
        const existingData = existingDup.data() as Record<string, unknown>;
        if (existingData.submissionId !== submissionId && existingData.status !== 'released') {
          skippedConflicts.push(
            `${key.registryId} (existing=${String(existingData.submissionId)}, skipped=${submissionId})`
          );
          continue;
        }
      }

      plannedWrites += 1;
      if (opts.execute) {
        await dupRef.set(
          {
            id: key.registryId,
            environment: subEnv,
            cardFingerprint: key.cardFingerprint,
            testLabelNormalized: key.testLabelNormalized,
            merchant,
            submissionId,
            userId,
            status: dupStatus,
            createdAt: sub.createdAt ?? FieldValue.serverTimestamp(),
            updatedAt: FieldValue.serverTimestamp(),
          },
          { merge: true }
        );
      }
    }
  }

  // 2. Ensure appConfig/public exists and enforces sandbox kill switches
  const configRef = db.collection('appConfig').doc('public');
  const configSnap = await configRef.get();
  if (opts.execute) {
    await configRef.set(
      {
        id: 'public',
        ...(configSnap.exists ? {} : DEFAULT_APP_CONFIG),
        sandboxOnly: true,
        liveVerificationKillSwitch: true,
        rewardIssuanceKillSwitch: true,
        pointsPerDollar: 100,
        environmentMode: env.environmentMode,
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );

    const auditRef = db.collection('securityAudits').doc();
    await auditRef.set({
      id: auditRef.id,
      actorUid: opts.actor,
      action: 'phase35_migration_executed',
      targetPath: 'duplicateRegistry',
      summary: `Backfilled ${plannedWrites} duplicateRegistry entries across ${subsSnap.size} submissions (${skippedConflicts.length} conflicts skipped).`,
      environment: env.environmentMode,
      createdAt: FieldValue.serverTimestamp(),
    });
  }

  console.log(
    JSON.stringify(
      {
        completed: true,
        mode: opts.execute ? 'EXECUTE' : 'DRY_RUN',
        submissionsScanned: subsSnap.size,
        cardsScanned: scannedCards,
        duplicateRegistryWrites: plannedWrites,
        skippedConflicts,
        appConfigExists: configSnap.exists,
      },
      null,
      2
    )
  );
}

main().catch((err) => {
  if (isIamPermissionDeniedError(err)) {
    console.error(
      'ERROR: PERMISSION_DENIED. Run migrate-phase35.ts from an environment with roles/datastore.user IAM permissions.'
    );
  } else {
    console.error('MIGRATION FAILED:', err instanceof Error ? err.message : err);
  }
  process.exit(1);
});
