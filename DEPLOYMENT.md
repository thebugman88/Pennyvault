# Deployment & Cloud Run Guide

## 1. Environment Variables
Review [`.env.example`](./.env.example). Never commit secrets or service account JSON files.
- `PORT` (`3000`)
- `PENNYVAULT_ENV` (`sandbox` default for Phase 3; `staging` / `production` when authorized)
- `CORS_ALLOWED_ORIGINS` (comma-separated allowed HTTPS origins)
- `TRUST_PROXY` (`true` on Cloud Run)
- `API_REQUEST_TIMEOUT_MS` (`15000`)
- `VITE_SITE_URL` & `VITE_FIREBASE_APPCHECK_SITE_KEY`

## 2. Deploy Firestore Rules & Composite Indexes
```bash
npm run lint:rules
npm test
firebase deploy --only firestore:rules,firestore:indexes
```

## 3. Deploy Full-Stack Express + SPA to Google Cloud Run
PennyVault includes a multi-stage [`Dockerfile`](./Dockerfile) and [`.dockerignore`](./.dockerignore) running `node server.ts` on Node 22:
```bash
gcloud run deploy pennyvault \
  --source . \
  --project project-90e9551b-d29a-4e8d-b86 \
  --region us-central1 \
  --port 3000 \
  --min-instances 0 \
  --allow-unauthenticated \
  --set-env-vars "NODE_ENV=production,PENNYVAULT_ENV=sandbox,TRUST_PROXY=true"
```
Ensure the Cloud Run runtime service account holds:
- `roles/datastore.user` (Cloud Firestore access)
- `roles/firebaseauth.admin` (Custom claim inspection / auth session support)

## 4. Post-Deploy Checklist
1. Grant initial `super_admin` access via `/scripts/provision-admin.ts` (see [`ADMIN_SETUP.md`](./ADMIN_SETUP.md)).
2. Add the Cloud Run / custom HTTPS domain to *Firebase Console -> Authentication -> Settings -> Authorized Domains*.
3. Register & enforce Firebase App Check (`VITE_FIREBASE_APPCHECK_SITE_KEY`) and configure GCP billing/quota alerts.
4. Probe `GET https://<service-url>/api/v1/health?strict=true` and confirm `"status": "ok"` and `"firestoreAdmin": "connected"`.
