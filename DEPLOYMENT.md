# Deployment & Environment Guide

## 1. Environment Configuration
Review `.env.example` for supported variables (never commit real secrets):
- `VITE_SITE_URL` — Public HTTPS origin (e.g. `https://pennyvault.example`) used for `<link rel="canonical">`, `og:url`, `robots.txt` `Sitemap:` line, and `sitemap.xml` absolute URLs.
- `APP_URL` — Fallback runtime origin injected by hosting environments.
- `VITE_FIREBASE_APPCHECK_SITE_KEY` — Optional Google reCAPTCHA v3 site key to enable Firebase App Check on client Firestore/Auth requests.

## 2. Build & SEO Asset Generation
Running `npm run build`:
1. Bundles the React SPA into `dist/`.
2. Runs the `pennyvault-seo-files` Vite plugin to emit `dist/robots.txt` and `dist/sitemap.xml` using `VITE_SITE_URL` or `APP_URL` if configured.
3. Copies `src/assets/` into `dist/src/assets/` via `copy-unbundled-src-assets`.

## 3. Deploying Firestore Security Rules
Validate and deploy `firestore.rules` before publishing application updates:
```bash
npx eslint firestore.rules
npx tsx --test firestore.rules.test.ts
firebase deploy --only firestore:rules
```

## 4. Post-Deploy Owner Steps
1. **Assign Admin Custom Claims**: Run the Firebase Admin SDK script documented in [`SECURITY.md`](./SECURITY.md) from a trusted owner-authenticated environment.
2. **Verify Google OAuth Authorized Domains**: Add your production hostname in *Firebase Console → Authentication → Settings → Authorized Domains*.
3. **Configure App Check**: Register the web app with reCAPTCHA v3 in *Firebase Console → App Check*, set `VITE_FIREBASE_APPCHECK_SITE_KEY`, rebuild, and optionally enforce App Check after testing.
4. **Set Budget Alerts**: Configure Google Cloud Billing budgets & Firestore daily quota alerts in Cloud Console (see [`PRODUCTION_READINESS.md`](./PRODUCTION_READINESS.md)).
5. **Configure SPA Fallback Routing**: Ensure your static host or CDN rewrites unknown paths (such as `/about`, `/faq`, `/legal/terms-of-service`) to `/index.html` while preserving `/robots.txt`, `/sitemap.xml`, `/favicon.svg`, and `/manifest.webmanifest`.
