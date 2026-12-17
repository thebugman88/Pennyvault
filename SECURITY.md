# Security Architecture & Enforcement Report

## 1. Defense-in-Depth Model (Phase 3.5)
PennyVault enforces security across four layers:
1. **Authentication, Claims-Only Admin & RBAC (`server/middleware/auth.ts`, `server/config/rbac.ts`)**:
   - Protected `/api/v1` endpoints verify Firebase ID tokens via `firebase-admin/auth` (`verifyIdToken`) and require `email_verified === true`.
   - Zero hardcoded admin emails or UIDs exist in code or `firestore.rules`. Administrative privileges across the 6-role hierarchy (`super_admin`, `admin`, `financial_operator`, `fraud_reviewer`, `customer_support`, `read_only_auditor`) are derived **exclusively** from Firebase Auth custom claims validated against an explicit role allowlist.
   - `/admins/{uid}` is evaluated strictly for restriction metadata (`revoked`, `disabled`, `active`, role consistency) and never elevates privileges. Sensitive endpoints support token revocation checks (`REQUIRE_TOKEN_REVOCATION_CHECK`) and optional Firebase App Check verification (`APP_CHECK_ENFORCEMENT`).
2. **Input, Bulk Validation & Atomic Duplicate Locks (`server/validators/submissionValidator.ts`, `server/services/duplicateRegistryService.ts`)**:
   - Independently validates every element `cards[0..N-1]` (`category`, `merchant`, `testLabel` format, `balanceCents` integer `1..200`), rejects unexpected keys, rejects 13–19 digit PAN-like inputs (`PAN_LIKE_PATTERN`), and acquires transaction-atomic `/duplicateRegistry` locks blocking concurrent or cross-user duplicate submissions.
3. **Hardened `firestore.rules` (Phase 3.5 Server-Authoritative Locks)**:
   - Direct client writes are **blocked** (`allow create, update, delete: if false;`) on `/submissions`, `/transactions`, `/ledgerEntries`, `/transactionStateHistory`, `/rateLimits`, `/idempotencyKeys`, `/duplicateRegistry`, `/supportRequests`, `/securityAudits`, `/appConfig`, `/admins`, `/rewardCatalog`, and `/merchantCompatibility`.
   - `/users/{userId}` enforces strict allowlists preventing users from modifying `role`, `availablePoints`, `pendingPoints`, `reservedPoints`, `redeemedPoints`, `reversedPoints`, `fractionalRemainderHundredths`, `lifetimeRecoveredCents`, or `totalSubmissions`.
   - Catch-all rule `match /{document=**} { allow read, write: if false; }` remains enforced.
4. **Transport, Proxy Trust, Logging & Abuse Controls**:
   - Restrictive `CORS_ALLOWED_ORIGINS`, `TRUST_PROXY`-aware client IP resolution for rate limiting, `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy`, `COOP: same-origin-allow-popups`, `15s` request timeouts, `X-Request-Id` correlation headers, redacted JSON logging, sanitized public `/api/v1/health`, bounded in-memory edge rate limits, and atomic Firestore `rateLimits` + `idempotencyKeys` (with `payloadHash` conflict detection).

## 2. Starter Tier Preview IAM Constraint (Honest Status)
- `verifyIdToken()` works in all environments.
- On AI Studio Starter Tier preview containers without GCP IAM permissions for `firebase-admin` (`Cloud Datastore User` / `Firebase Auth Admin`), server-side Firestore Admin writes and CLI `setCustomUserClaims()` return `7 PERMISSION_DENIED`, which the API surfaces transparently via `GET /api/v1/admin/diagnostics` and `503 IAM_RESTRICTED`.
- Deploying `Dockerfile` (`CMD ["node", "dist-server/server.js"]`) to Cloud Run with a project service account (or running with owner ADC credentials) resolves this IAM constraint immediately with zero code changes.

## 3. Admin Assignment & Audit References
- Admin provisioning & revocation workflow: [`ADMIN_SETUP.md`](./ADMIN_SETUP.md)
- Phase 3.5 security audit remediation log: [`SECURITY_AUDIT.md`](./SECURITY_AUDIT.md)
