# Security Architecture & Enforcement Report

## 1. Defense-in-Depth Model
PennyVault enforces security across four layers:
1. **Authentication & RBAC (`server/middleware/auth.ts`, `server/config/rbac.ts`)**:
   - Protected `/api/v1` endpoints verify Firebase ID tokens via `firebase-admin/auth` (`verifyIdToken`) and require `email_verified === true`.
   - Zero hardcoded admin emails or UIDs exist in code or `firestore.rules`. Roles (`super_admin`, `admin`, `financial_operator`, `fraud_reviewer`, `customer_support`, `read_only_auditor`) are enforced through custom claims + `/admins/{uid}` + permission matrix checks.
2. **Input & Bulk Array Validation (`server/validators/submissionValidator.ts`)**:
   - Independently validates every element `cards[0..N-1]` (`category`, `merchant`, `testLabel` format, `balanceCents` integer `1..200`), rejects unexpected keys, rejects 13–19 digit PAN-like inputs (`PAN_LIKE_PATTERN`), and blocks duplicate synthetic IDs within batches and active user history.
3. **Hardened `firestore.rules` (Phase 3 Server-Authoritative Locks)**:
   - Direct client writes are **blocked** (`allow create, update, delete: if false;`) on `/submissions`, `/transactions`, `/ledgerEntries`, `/transactionStateHistory`, `/rateLimits`, `/idempotencyKeys`, `/supportRequests`, `/securityAudits`, `/appConfig`, `/admins`, `/rewardCatalog`, and `/merchantCompatibility`.
   - `/users/{userId}` enforces strict allowlists preventing users from modifying `role`, `availablePoints`, `pendingPoints`, `reservedPoints`, `redeemedPoints`, `reversedPoints`, `fractionalRemainderHundredths`, `lifetimeRecoveredCents`, or `totalSubmissions`.
   - Catch-all rule `match /{document=**} { allow read, write: if false; }` remains enforced.
4. **Transport, Logging & Abuse Controls**:
   - Restrictive `CORS_ALLOWED_ORIGINS`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy`, `COOP: same-origin-allow-popups`, `15s` request timeouts, `X-Request-Id` correlation headers, redacted JSON logging, in-memory edge rate limits, and atomic Firestore `rateLimits` + `idempotencyKeys`.

## 2. Starter Tier Preview IAM Constraint (Honest Status)
- `verifyIdToken()` works in all environments.
- On AI Studio Starter Tier preview containers without GCP IAM permissions for `firebase-admin` (`Cloud Datastore User` / `Firebase Auth Admin`), server-side Firestore Admin writes and CLI `setCustomUserClaims()` return `7 PERMISSION_DENIED`, which the API surfaces transparently as `503 IAM_RESTRICTED`.
- Deploying `Dockerfile` to Cloud Run (or running with owner ADC credentials) resolves this IAM constraint immediately with zero code changes.

## 3. Admin Assignment
See [`ADMIN_SETUP.md`](./ADMIN_SETUP.md) for the exact `/scripts/provision-admin.ts` CLI workflow.
