import { FieldValue, Timestamp } from 'firebase-admin/firestore';
import { loadServerEnvironment } from '../server/config/env.js';
import { getFirebaseAdminFirestore, isIamPermissionDeniedError, } from '../server/config/firebaseAdmin.js';
import { buildDuplicateRegistryKey, normalizeSyntheticIdentifier, } from '../server/services/duplicateRegistryService.js';
import { DEFAULT_APP_CONFIG } from '../src/lib/appConfig.js';
function parseArgs(argv) {
    let execute = false;
    let allowProduction = false;
    for (const arg of argv) {
        if (arg === '--execute')
            execute = true;
        else if (arg === '--dry-run')
            execute = false;
        else if (arg === '--allow-production')
            allowProduction = true;
    }
    return { execute, allowProduction };
}
async function main() {
    const opts = parseArgs(process.argv.slice(2));
    const env = loadServerEnvironment();
    if (env.environmentMode === 'production' && !opts.allowProduction) {
        throw new Error('Safety lock: refusing automatic migration against PENNYVAULT_ENV=production without --allow-production.');
    }
    const db = getFirebaseAdminFirestore();
    console.log(`PennyVault Phase 3.5 Migration (${opts.execute ? 'EXECUTE MODE' : 'DRY-RUN MODE'}, env=${env.environmentMode})`);
    const summary = {
        appConfigPatched: false,
        submissionsBackfilled: 0,
        duplicateKeysBackfilled: 0,
        adminRecordsBackfilled: 0,
    };
    // 1. Ensure /appConfig/public has all Phase 3.5 defaults & locked kill switches
    const cfgRef = db.collection('appConfig').doc('public');
    const cfgSnap = await cfgRef.get();
    if (!cfgSnap.exists) {
        summary.appConfigPatched = true;
        if (opts.execute) {
            await cfgRef.set({
                id: 'public',
                ...DEFAULT_APP_CONFIG,
                sandboxOnly: true,
                environmentMode: env.environmentMode,
                liveVerificationKillSwitch: true,
                rewardIssuanceKillSwitch: true,
                updatedAt: FieldValue.serverTimestamp(),
            });
        }
    }
    else {
        const cfgData = cfgSnap.data();
        if (cfgData.sandboxOnly !== true ||
            cfgData.liveVerificationKillSwitch !== true ||
            cfgData.rewardIssuanceKillSwitch !== true ||
            cfgData.environmentMode !== env.environmentMode) {
            summary.appConfigPatched = true;
            if (opts.execute) {
                await cfgRef.set({
                    sandboxOnly: true,
                    environmentMode: env.environmentMode,
                    liveVerificationKillSwitch: true,
                    rewardIssuanceKillSwitch: true,
                    updatedAt: FieldValue.serverTimestamp(),
                }, { merge: true });
            }
        }
    }
    // 2. Backfill missing Phase 3.5 fields on existing submissions & populate /duplicateRegistry
    const subsSnap = await db.collection('submissions').get();
    for (const subDoc of subsSnap.docs) {
        const data = subDoc.data();
        const subEnv = (typeof data.environment === 'string' ? data.environment : env.environmentMode);
        const lifecycleState = typeof data.lifecycleState === 'string'
            ? data.lifecycleState
            : data.status === 'approved'
                ? 'reward_issued'
                : data.status === 'rejected'
                    ? 'rejected'
                    : 'pending_verification';
        const needsSubPatch = typeof data.environment !== 'string' ||
            typeof data.lifecycleState !== 'string' ||
            data.isSyntheticTest !== true;
        if (needsSubPatch) {
            summary.submissionsBackfilled += 1;
            if (opts.execute) {
                await subDoc.ref.set({
                    environment: subEnv,
                    lifecycleState,
                    isSyntheticTest: true,
                    updatedAt: FieldValue.serverTimestamp(),
                }, { merge: true });
            }
        }
        const cards = Array.isArray(data.cards) ? data.cards : [];
        const dupStatus = lifecycleState === 'reward_issued'
            ? 'issued'
            : lifecycleState === 'rejected' || lifecycleState === 'cancelled'
                ? 'released'
                : 'active';
        for (const rawCard of cards) {
            const label = rawCard?.testLabel;
            if (typeof label !== 'string' || !label.trim())
                continue;
            const dupKey = buildDuplicateRegistryKey(subEnv, label);
            const dupRef = db.collection('duplicateRegistry').doc(dupKey);
            const dupSnap = await dupRef.get();
            if (!dupSnap.exists) {
                summary.duplicateKeysBackfilled += 1;
                if (opts.execute) {
                    await dupRef.set({
                        key: dupKey,
                        environment: subEnv,
                        normalizedLabel: normalizeSyntheticIdentifier(label),
                        userId: String(data.userId ?? ''),
                        submissionId: subDoc.id,
                        status: dupStatus,
                        createdAt: data.createdAt instanceof Timestamp ? data.createdAt : FieldValue.serverTimestamp(),
                        updatedAt: FieldValue.serverTimestamp(),
                    });
                }
            }
        }
    }
    // 3. Backfill active: true on legacy /admins/{uid} metadata documents
    const adminsSnap = await db.collection('admins').get();
    for (const adminDoc of adminsSnap.docs) {
        const data = adminDoc.data();
        if (data.active === undefined) {
            summary.adminRecordsBackfilled += 1;
            if (opts.execute) {
                await adminDoc.ref.set({
                    active: data.disabled === true || data.revoked === true ? false : true,
                    disabled: Boolean(data.disabled ?? false),
                    revoked: Boolean(data.revoked ?? false),
                    updatedAt: FieldValue.serverTimestamp(),
                }, { merge: true });
            }
        }
    }
    if (opts.execute) {
        const auditRef = db.collection('securityAudits').doc();
        await auditRef.set({
            id: auditRef.id,
            actorUid: 'migration-cli',
            action: 'phase35_migration_executed',
            targetPath: 'platform/phase35',
            summary: `Phase 3.5 migration completed: ${JSON.stringify(summary)}`,
            environment: env.environmentMode,
            createdAt: FieldValue.serverTimestamp(),
        });
    }
    console.log('Migration summary:', JSON.stringify(summary, null, 2));
}
main().catch((err) => {
    if (isIamPermissionDeniedError(err)) {
        console.error('ERROR: PERMISSION_DENIED. Run this migration from an authorized admin GCP environment with roles/datastore.user.');
    }
    else {
        console.error('ERROR:', err instanceof Error ? err.message : err);
    }
    process.exit(1);
});
