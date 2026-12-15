import { FirebaseApp } from 'firebase/app';
import { initializeAppCheck, ReCaptchaV3Provider } from 'firebase/app-check';

let appCheckInitialized = false;

export function prepareAppCheck(app: FirebaseApp): boolean {
  if (appCheckInitialized) return true;
  if (typeof window === 'undefined') return false;

  const siteKey = import.meta.env.VITE_FIREBASE_APPCHECK_SITE_KEY;
  if (typeof siteKey !== 'string' || siteKey.trim().length === 0) {
    return false;
  }

  try {
    initializeAppCheck(app, {
      provider: new ReCaptchaV3Provider(siteKey.trim()),
      isTokenAutoRefreshEnabled: true,
    });
    appCheckInitialized = true;
    return true;
  } catch (error) {
    console.warn('App Check initialization skipped:', error);
    return false;
  }
}
