import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { loadServerEnvironment } from './env.js';
const serverEnv = loadServerEnvironment();
let cachedApp = null;
let cachedAuth = null;
let cachedDb = null;
export function getFirebaseAdminApp() {
    if (cachedApp)
        return cachedApp;
    cachedApp =
        getApps().length > 0
            ? getApp()
            : initializeApp({
                projectId: serverEnv.firebaseConfig.projectId,
            });
    return cachedApp;
}
export function getFirebaseAdminAuth() {
    if (cachedAuth)
        return cachedAuth;
    cachedAuth = getAuth(getFirebaseAdminApp());
    return cachedAuth;
}
export function getFirebaseAdminFirestore() {
    if (cachedDb)
        return cachedDb;
    const app = getFirebaseAdminApp();
    const dbId = serverEnv.firebaseConfig.firestoreDatabaseId;
    if (dbId && dbId !== '(default)') {
        cachedDb = getFirestore(app, dbId);
    }
    else {
        cachedDb = getFirestore(app);
    }
    return cachedDb;
}
export function isIamPermissionDeniedError(error) {
    if (!error || typeof error !== 'object')
        return false;
    const err = error;
    if (err.code === 7 || err.code === 'PERMISSION_DENIED' || err.code === 'permission-denied') {
        return true;
    }
    if (typeof err.message === 'string') {
        const msg = err.message.toUpperCase();
        return msg.includes('PERMISSION_DENIED') || msg.includes('INSUFFICIENT_PERMISSION');
    }
    return false;
}
export function isMissingIndexError(error) {
    if (!error || typeof error !== 'object')
        return false;
    const err = error;
    if (err.code === 9 || err.code === 'FAILED_PRECONDITION') {
        return true;
    }
    if (typeof err.message === 'string') {
        const msg = err.message.toUpperCase();
        return msg.includes('FAILED_PRECONDITION') || msg.includes('INDEX');
    }
    return false;
}
export async function probeFirestoreAdminConnectivity() {
    try {
        const db = getFirebaseAdminFirestore();
        await db.collection('appConfig').doc('public').get();
        return { status: 'CONNECTED' };
    }
    catch (error) {
        if (isIamPermissionDeniedError(error)) {
            return { status: 'IAM_RESTRICTED' };
        }
        return { status: 'UNAVAILABLE' };
    }
}
export async function probeFirestoreDiagnostics() {
    const detailHints = [];
    const db = getFirebaseAdminFirestore();
    let firestoreRead = 'UNAVAILABLE';
    let firestoreWrite = 'UNAVAILABLE';
    let compositeIndexes = 'UNAVAILABLE';
    try {
        await db.collection('appConfig').doc('public').get();
        firestoreRead = 'CONNECTED';
    }
    catch (error) {
        if (isIamPermissionDeniedError(error)) {
            firestoreRead = 'IAM_RESTRICTED';
            detailHints.push('Grant roles/datastore.user to the runtime service account to enable Firestore Admin reads.');
        }
        else {
            firestoreRead = 'UNAVAILABLE';
            detailHints.push('Firestore read probe failed; verify network and database ID configuration.');
        }
    }
    if (firestoreRead === 'CONNECTED') {
        try {
            await db
                .collection('appConfig')
                .doc('diagnosticsProbe')
                .set({
                id: 'diagnosticsProbe',
                checkedAt: FieldValue.serverTimestamp(),
            }, { merge: true });
            firestoreWrite = 'CONNECTED';
        }
        catch (error) {
            if (isIamPermissionDeniedError(error)) {
                firestoreWrite = 'IAM_RESTRICTED';
                detailHints.push('Firestore read succeeded, but write access requires roles/datastore.user.');
            }
            else {
                firestoreWrite = 'DEGRADED';
                detailHints.push('Firestore write probe returned a non-IAM error.');
            }
        }
        try {
            await Promise.all([
                db
                    .collection('submissions')
                    .where('userId', '==', '__diag__')
                    .orderBy('createdAt', 'desc')
                    .limit(1)
                    .get(),
                db
                    .collection('ledgerEntries')
                    .where('userId', '==', '__diag__')
                    .orderBy('createdAt', 'desc')
                    .limit(1)
                    .get(),
                db
                    .collection('policyAcceptances')
                    .where('userId', '==', '__diag__')
                    .orderBy('acceptedAt', 'desc')
                    .limit(1)
                    .get(),
            ]);
            compositeIndexes = 'CONNECTED';
        }
        catch (error) {
            if (isMissingIndexError(error)) {
                compositeIndexes = 'DEGRADED';
                detailHints.push('One or more Firestore composite indexes are missing or building. Deploy firestore.indexes.json.');
            }
            else if (isIamPermissionDeniedError(error)) {
                compositeIndexes = 'IAM_RESTRICTED';
            }
            else {
                compositeIndexes = 'UNAVAILABLE';
            }
        }
    }
    else {
        firestoreWrite = firestoreRead;
        compositeIndexes = firestoreRead;
    }
    const firestoreConnectivity = firestoreRead === 'CONNECTED' && firestoreWrite === 'CONNECTED'
        ? 'CONNECTED'
        : firestoreRead === 'IAM_RESTRICTED' || firestoreWrite === 'IAM_RESTRICTED'
            ? 'IAM_RESTRICTED'
            : firestoreRead === 'CONNECTED'
                ? 'DEGRADED'
                : firestoreRead;
    return {
        firestoreConnectivity,
        firestoreRead,
        firestoreWrite,
        compositeIndexes,
        detailHints,
    };
}
export async function probeAuthAdminReadiness() {
    try {
        await getFirebaseAdminAuth().listUsers(1);
        return { status: 'CONNECTED' };
    }
    catch (error) {
        if (isIamPermissionDeniedError(error)) {
            return {
                status: 'IAM_RESTRICTED',
                hint: 'Grant roles/firebaseauth.admin (or roles/firebaseauth.viewer) to enable token revocation checks and CLI admin provisioning.',
            };
        }
        return {
            status: 'UNAVAILABLE',
            hint: 'Firebase Auth Admin readiness probe could not reach Firebase Auth backend.',
        };
    }
}
//# sourceMappingURL=firebaseAdmin.js.map