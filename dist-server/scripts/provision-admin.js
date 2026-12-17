import { FieldValue } from 'firebase-admin/firestore';
import { getFirebaseAdminAuth, getFirebaseAdminFirestore, isIamPermissionDeniedError, } from '../server/config/firebaseAdmin.js';
import { isAdminRole } from '../server/config/rbac.js';
import { VALIDATION_LIMITS } from '../src/lib/validationConstants.js';
function parseArgs(argv) {
    let action = null;
    let uid = '';
    let role = 'admin';
    let actor = 'owner-cli';
    let reason = '';
    let dryRun = false;
    for (let i = 0; i < argv.length; i += 1) {
        const arg = argv[i];
        if (arg === '--grant')
            action = 'grant';
        else if (arg === '--revoke')
            action = 'revoke';
        else if (arg === '--inspect')
            action = 'inspect';
        else if (arg === '--dry-run')
            dryRun = true;
        else if (arg === '--uid' && argv[i + 1])
            uid = argv[++i].trim();
        else if (arg === '--role' && argv[i + 1]) {
            const candidate = argv[++i].trim();
            if (!isAdminRole(candidate)) {
                throw new Error(`Invalid --role "${candidate}". Allowed: ${VALIDATION_LIMITS.ADMIN_ROLES.join(', ')}`);
            }
            role = candidate;
        }
        else if (arg === '--actor' && argv[i + 1]) {
            actor = argv[++i].trim().slice(0, 80);
        }
        else if (arg === '--reason' && argv[i + 1]) {
            reason = argv[++i].trim().slice(0, 280);
        }
    }
    if (!action) {
        throw new Error('Specify one of: --grant, --revoke, or --inspect.');
    }
    if (!uid || !VALIDATION_LIMITS.ID_PATTERN.test(uid)) {
        throw new Error('Provide a valid Firebase Auth UID via --uid <UID>.');
    }
    return {
        action,
        uid,
        role,
        actor,
        reason: reason || `Owner CLI ${action} (${role})`,
        dryRun,
    };
}
async function main() {
    const opts = parseArgs(process.argv.slice(2));
    const auth = getFirebaseAdminAuth();
    const db = getFirebaseAdminFirestore();
    console.log(`Looking up Firebase Auth user ${opts.uid}...`);
    const userRecord = await auth.getUser(opts.uid);
    if (opts.action === 'inspect') {
        const adminSnap = await db.collection('admins').doc(opts.uid).get();
        console.log(JSON.stringify({
            uid: userRecord.uid,
            email: userRecord.email,
            emailVerified: userRecord.emailVerified,
            disabled: userRecord.disabled,
            customClaims: userRecord.customClaims ?? {},
            adminsDocExists: adminSnap.exists,
            adminsDocData: adminSnap.exists ? adminSnap.data() : null,
        }, null, 2));
        return;
    }
    if (opts.action === 'grant') {
        if (!userRecord.emailVerified || !userRecord.email) {
            throw new Error(`Refusing to grant admin privileges: user ${opts.uid} does not have a verified email address.`);
        }
        if (userRecord.disabled) {
            throw new Error(`Refusing to grant admin privileges: user ${opts.uid} is disabled.`);
        }
        console.log(`Ready to GRANT role "${opts.role}" to ${userRecord.email} (uid=${opts.uid})${opts.dryRun ? ' [DRY RUN]' : ''}.`);
        if (opts.dryRun)
            return;
        const existingClaims = userRecord.customClaims ?? {};
        await auth.setCustomUserClaims(opts.uid, {
            ...existingClaims,
            admin: true,
            pvRole: opts.role,
        });
        const batch = db.batch();
        batch.set(db.collection('admins').doc(opts.uid), {
            uid: opts.uid,
            email: userRecord.email.slice(0, 160),
            role: opts.role,
            active: true,
            disabled: false,
            revoked: false,
            grantedBy: opts.actor,
            createdAt: FieldValue.serverTimestamp(),
            updatedAt: FieldValue.serverTimestamp(),
        });
        const userDocRef = db.collection('users').doc(opts.uid);
        const userDocSnap = await userDocRef.get();
        if (userDocSnap.exists) {
            batch.update(userDocRef, {
                role: opts.role,
                updatedAt: FieldValue.serverTimestamp(),
            });
        }
        const auditRef = db.collection('securityAudits').doc();
        batch.set(auditRef, {
            id: auditRef.id,
            actorUid: opts.actor,
            action: 'admin_role_granted',
            targetPath: `admins/${opts.uid}`,
            summary: `Granted role "${opts.role}" to verified UID ${opts.uid}. Reason: ${opts.reason}`,
            createdAt: FieldValue.serverTimestamp(),
        });
        await batch.commit();
        console.log(`Successfully granted "${opts.role}" to ${opts.uid}. The user MUST sign out and back in (or call user.getIdToken(true)) to refresh their Firebase ID token.`);
        return;
    }
    if (opts.action === 'revoke') {
        console.log(`Ready to REVOKE admin privileges from uid=${opts.uid}${opts.dryRun ? ' [DRY RUN]' : ''}.`);
        if (opts.dryRun)
            return;
        const existingClaims = userRecord.customClaims ?? {};
        const nextClaims = { ...existingClaims };
        delete nextClaims.admin;
        delete nextClaims.pvRole;
        await auth.setCustomUserClaims(opts.uid, nextClaims);
        const batch = db.batch();
        batch.set(db.collection('admins').doc(opts.uid), {
            uid: opts.uid,
            email: (userRecord.email || '').slice(0, 160),
            role: 'revoked',
            active: false,
            disabled: true,
            revoked: true,
            revokedBy: opts.actor,
            reason: opts.reason,
            revokedAt: FieldValue.serverTimestamp(),
            updatedAt: FieldValue.serverTimestamp(),
        }, { merge: true });
        const userDocRef = db.collection('users').doc(opts.uid);
        const userDocSnap = await userDocRef.get();
        if (userDocSnap.exists) {
            batch.update(userDocRef, {
                role: 'member',
                updatedAt: FieldValue.serverTimestamp(),
            });
        }
        const auditRef = db.collection('securityAudits').doc();
        batch.set(auditRef, {
            id: auditRef.id,
            actorUid: opts.actor,
            action: 'admin_role_revoked',
            targetPath: `admins/${opts.uid}`,
            summary: `Revoked admin privileges from UID ${opts.uid}. Reason: ${opts.reason}`,
            createdAt: FieldValue.serverTimestamp(),
        });
        await batch.commit();
        await auth.revokeRefreshTokens(opts.uid);
        console.log(`Successfully revoked admin privileges, marked /admins/${opts.uid} inactive, and revoked refresh tokens for ${opts.uid}.`);
    }
}
main().catch((err) => {
    if (isIamPermissionDeniedError(err)) {
        console.error('ERROR: PERMISSION_DENIED. Run this CLI from an owner-authenticated GCP/Firebase environment with roles/firebaseauth.admin and roles/datastore.user.');
    }
    else {
        console.error('ERROR:', err instanceof Error ? err.message : err);
    }
    process.exit(1);
});
