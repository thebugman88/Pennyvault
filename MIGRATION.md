# Migration & Deployment Upgrade Notes (`MIGRATION.md`)

## 1. Upgrading to Phase 3.5
### Schema & Security Additions (Backward-Compatible)
- **`/admins/{uid}`**: Adds `active`, `disabled`, and `revoked` metadata flags. `/admins/{uid}` **never** grants administrator privileges on its own; custom claims (`admin: true`, `pvRole`) + `email_verified === true` are mandatory. Run `scripts/provision-admin.ts --grant` for any legacy registry-only administrator so custom claims are synchronized.
- **`/duplicateRegistry/{registryKey}` (New)**: Server-only deterministic SHA-256 lock documents (`dup_${environment}_${sha256_24}`) populated automatically for new submissions and backfilled safely for historical active/issued submissions by `scripts/migrate-phase35.ts`.
- **`/idempotencyKeys/{key}`**: Adds `environment` and canonical SHA-256 `payloadHash`.
- **Composite Indexes**: Adds `(userId ASC, acceptedAt DESC)` on `/policyAcceptances`.

## 2. Phase 3.5 Safe Migration CLI (`/scripts/migrate-phase35.ts`)
Dry-run is enabled by default and production requires an explicit `--allow-production` flag:
```bash
# Dry-run inspection (safe; writes nothing)
bun run migrate:phase35

# Apply idempotent backfills (normalized user balances, appConfig kill switches, /duplicateRegistry locks)
./node_modules/.bin/tsx scripts/migrate-phase35.ts --execute
```

## 3. Deployment Order
1. Deploy updated Firestore Security Rules and Composite Indexes:
   ```bash
   bun run lint:rules
   firebase deploy --only firestore:rules,firestore:indexes
   ```
2. Build production frontend and compiled server bundles:
   ```bash
   bun run build && bun run build:server
   ```
3. Build and deploy the Cloud Run multi-stage container (`node dist-server/server.js`) with ADC IAM permissions (`roles/datastore.user`, `roles/firebaseauth.admin`).
4. Execute `./node_modules/.bin/tsx scripts/migrate-phase35.ts --execute` and verify `scripts/provision-admin.ts --inspect --uid <UID>` confirms custom claims match `/admins/{uid}` (and have affected admins refresh tokens via re-login / `getIdToken(true)`).
