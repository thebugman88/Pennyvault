import { FirebaseApp } from 'firebase/app';
import {
  AppCheck,
  getToken,
  initializeAppCheck,
  ReCaptchaV3Provider,
} from 'firebase/app-check';

let appCheckInstance: AppCheck | null = null;

export function prepareAppCheck(app: FirebaseApp): boolean {
  if (appCheckInstance) return true;
  if (typeof window === 'undefined') return false;

  const siteKey = import.meta.env.VITE_FIREBASE_APPCHECK_SITE_KEY;
  if (typeof siteKey !== 'string' || siteKey.trim().length === 0) {
    return false;
  }

  try {
    appCheckInstance = initializeAppCheck(app, {
      provider: new ReCaptchaV3Provider(siteKey.trim()),
      isTokenAutoRefreshEnabled: true,
    });
    return true;
  } catch (error) {
    console.warn('App Check initialization skipped:', error);
    return false;
  }
}

export async function getAppCheckTokenValue(): Promise<string | null> {
  if (!appCheckInstance) return null;
  try {
    const result = await getToken(appCheckInstance, false);
    return result.token || null;
  } catch {
    return null;
  }
}
