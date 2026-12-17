# Deployment & Cloud Run Guide

## 1. Environment Variables
Review [`.env.example`](./.env.example). Never commit secrets or service account JSON files.
- `PORT` (`3000`)
- `PENNYVAULT_ENV` (`sandbox` default for Phase 3.5; `staging` / `production` when authorized)
- `CORS_ALLOWED_ORIGINS` (comma-separated allowed HTTPS origins)
- `TRUST_PROXY` (`true` on Cloud Run)
- `APP_CHECK_ENFORCEMENT` (`off` | `monitor` | `enforce`)
- `REQUIRE_TOKEN_REVOCATION_CHECK` (`false` in sandbox preview, auto-defaults `true` when `PENNYVAULT_ENV=production`)
- `API_REQUEST_TIMEOUT_MS` (`15000`)
- `VITE_SITE_URL` & `VITE_FIREBASE_APPCHECK_SITE_KEY`

## 2. Deploy Firestore Rules & Composite Indexes
```bash
bun run lint:rules
bun run test
firebase deploy --only firestore:rules,firestore:indexes
```

## 3. Deploy Full-Stack Express + SPA to Google Cloud Run
PennyVault includes a multi-stage [`Dockerfile`](./Dockerfile) and [`.dockerignore`](./.dockerignore) that install build and production dependencies from `bun.lock` using pinned Bun `1.4.5` (`--frozen-lockfile`) and run compiled `node dist-server/server.js` as non-root `USER node` on port `3000` (without Bun in the final runtime stage):
```bash
gcloud run deploy pennyvault \
  --source . \
  --project project-90e9551b-d29a-4e8d-b86 \
  --region us-central1 \
  --port 3000 \
  --min-instances 0 \
  --allow-unauthenticated \
  --set-env-vars "NODE_ENV=production,PENNYVAULT_ENV=sandbox,TRUST_PROXY=true,APP_CHECK_ENFORCEMENT=monitor"
```
Ensure the Cloud Run runtime service account holds:
- `roles/datastore.user` (Cloud Firestore access)
- `roles/firebaseauth.admin` (Custom claim / token revocation verification)

## 4. Post-Deploy Checklist
See [`DEPLOYMENT_CHECKLIST.md`](./DEPLOYMENT_CHECKLIST.md) for the complete verification walkthrough, including `/api/v1/health?strict=true`, `/api/v1/admin/diagnostics`, `scripts/migrate-phase35.ts`, and `scripts/provision-admin.ts`.
