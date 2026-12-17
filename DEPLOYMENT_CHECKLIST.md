# PennyVault Cloud Run & Firebase Deployment Checklist

## 1. Pre-Deployment Verification
- [ ] Run `bun install --frozen-lockfile` using Bun `1.4.5`.
- [ ] Run `bun run lint` (`0` TypeScript errors).
- [ ] Run `bun run lint:rules` (`0` Firestore security rules lint errors).
- [ ] Run `bun run build` and `bun run build:server`.
- [ ] Run `bun run test` (`26/26` unit and security tests pass).
- [ ] Run `bun run test:emulator` with Java 21 + `firebase-tools@16.0.0` installed.

## 2. Firebase Configuration & Indexes
- [ ] Confirm `firebase-applet-config.json` matches target Firebase project (`project-90e9551b-d29a-4e8d-b86`).
- [ ] Deploy security rules: `firebase deploy --only firestore:rules`.
- [ ] Deploy composite indexes: `firebase deploy --only firestore:indexes`.
- [ ] Provision initial `super_admin` from trusted ADC workstation:
  `./node_modules/.bin/tsx scripts/provision-admin.ts --grant --uid <UID> --role super_admin --actor owner-cli --reason "Initial bootstrap"`
- [ ] Preview Phase 3.5 backfill migration in dry-run mode before execution:
  `bun run migrate:phase35`

## 3. Cloud Run Environment Variables
- [ ] `PENNYVAULT_ENV="sandbox"` (keep sandbox kill switches locked until Phase 4).
- [ ] `PORT="3000"`, `TRUST_PROXY="true"`.
- [ ] `CORS_ALLOWED_ORIGINS="https://<your-cloud-run-domain>"`.
- [ ] `REQUIRE_TOKEN_REVOCATION_CHECK="true"`.
- [ ] `APP_CHECK_ENFORCEMENT="monitor"` (promote to `"enforce"` after verifying `VITE_FIREBASE_APPCHECK_SITE_KEY`).
- [ ] Grant Cloud Run runtime service account `roles/datastore.user` and `roles/firebaseauth.admin`.
- [ ] Verify `/api/v1/health` returns `200` and `/api/v1/admin/diagnostics` shows `CONNECTED` for reads, writes, indexes, and Admin Auth.
