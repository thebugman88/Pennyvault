import { type App, getApp, getApps, initializeApp } from 'firebase-admin/app';
import { type Auth, getAuth } from 'firebase-admin/auth';
import { type Firestore, getFirestore } from 'firebase-admin/firestore';
import { loadServerEnvironment } from './env.ts';

const serverEnv = loadServerEnvironment();

let cachedApp: App | null = null;
let cachedAuth: Auth | null = null;
let cachedDb: Firestore | null = null;

export function getFirebaseAdminApp(): App {
  if (cachedApp) return cachedApp;
  cachedApp =
    getApps().length > 0
      ? getApp()
      : initializeApp({
          projectId: serverEnv.firebaseConfig.projectId,
        });
  return cachedApp;
}

export function getFirebaseAdminAuth(): Auth {
  if (cachedAuth) return cachedAuth;
  cachedAuth = getAuth(getFirebaseAdminApp());
  return cachedAuth;
}

export function getFirebaseAdminFirestore(): Firestore {
  if (cachedDb) return cachedDb;
  const app = getFirebaseAdminApp();
  const dbId = serverEnv.firebaseConfig.firestoreDatabaseId;
  if (dbId && dbId !== '(default)') {
    cachedDb = getFirestore(app, dbId);
  } else {
    cachedDb = getFirestore(app);
  }
  return cachedDb;
}

export function isIamPermissionDeniedError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const err = error as { code?: unknown; message?: unknown };
  if (err.code === 7 || err.code === 'PERMISSION_DENIED' || err.code === 'permission-denied') {
    return true;
  }
  if (typeof err.message === 'string') {
    const msg = err.message.toUpperCase();
    return msg.includes('PERMISSION_DENIED') || msg.includes('INSUFFICIENT_PERMISSION');
  }
  return false;
}

export async function probeFirestoreAdminConnectivity(): Promise<{
  status: 'connected' | 'iam_restricted' | 'error';
  detail?: string;
}> {
  try {
    const db = getFirebaseAdminFirestore();
    await db.collection('appConfig').doc('public').get();
    return { status: 'connected' };
  } catch (error) {
    if (isIamPermissionDeniedError(error)) {
      return {
        status: 'iam_restricted',
        detail:
          'Firebase Admin SDK lacks GCP IAM permissions in this environment (Starter Tier preview). Deploy to Cloud Run or grant roles/datastore.user to enable server Firestore writes.',
      };
    }
    return {
      status: 'error',
      detail: error instanceof Error ? error.message : 'Unknown Firestore Admin error.',
    };
  }
}
