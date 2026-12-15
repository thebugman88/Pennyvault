# Migration & Deployment Upgrade Notes (`MIGRATION.md`)

## 1. Upgrading from Phase 2 to Phase 3
### Schema Additions (Backward-Compatible)
- **`/users/{uid}`**: Adds `reservedPoints`, `redeemedPoints`, `reversedPoints`, and `fractionalRemainderHundredths` (default `0`). Existing Phase 2 user documents without these fields are normalized to `0` by `mapUserProfile`, `mapFirestoreUser`, and `normalizeUserBalances`.
- **`/submissions/{id}`**: Adds `lifecycleState` (mapped cleanly from legacy `status` when absent), `environment`, `idempotencyKey`, `acquiredCardCount`, `acquiredCardIndices`, `pendingPointsReserved`, `exactPointsHundredths`, `fractionalRemainderHundredths`, and per-card `category`.
- **New Collections**: `/ledgerEntries`, `/transactionStateHistory`, `/rateLimits`, `/idempotencyKeys`.

## 2. Deployment Order
1. Deploy updated Firestore Security Rules and Composite Indexes:
   ```bash
   npx eslint firestore.rules
   firebase deploy --only firestore:rules,firestore:indexes
   ```
2. Build production frontend assets:
   ```bash
   npm run build
   ```
3. Build and deploy the Cloud Run container (or Firebase Cloud Functions) with ADC IAM permissions enabled for the target project (`project-90e9551b-d29a-4e8d-b86`).
4. Run `scripts/provision-admin.ts --grant` from a trusted owner environment to assign `super_admin` custom claims and `/admins/{uid}`.

## 3. Reconciling Legacy Phase 2 Submissions
Legacy Phase 2 submissions (`status: 'pending'` or `'approved'` created before `/api/v1`) remain readable in `/dashboard` and `/admin`. When an administrator transitions a legacy submission through `/api/v1/admin/submissions/:id/transition`, `vaultEngine.ts` normalizes `pendingPointsReserved` and writes a clean Phase 3 audit + ledger entry.
