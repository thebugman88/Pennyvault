# PennyVault Phase 3.5 Security Audit & Remediation Report

**Status**: Complete (Sandbox Phase 3.5)  
**Scope**: Admin RBAC, Firestore Security Rules, Duplicate/Idempotency Atomicity, Proxy Rate Limiting, App Check, and Deployment Hardening.

| Finding | Remediation Applied | Verification Status |
|---|---|---|
| Admin privilege fallback via `/admins/{uid}` | Removed fallback in `server/middleware/auth.ts`, `firestore.rules`, and `AuthContext.tsx`; custom claims validated via 6-role allowlist are sole authority; `/admins/{uid}` enforces restriction flags only | Tested in `server/middleware/auth.test.ts` & `firestore.rules.test.ts`; rules deployed via `fax.DeployRules` |
| Potential concurrent/cross-user duplicate cards | Added transaction-atomic `/duplicateRegistry` read-before-write locks in `vaultEngine.ts` + lifecycle release on reject/cancel/reverse/partial skip | Tested in `server/services/vaultEngine.test.ts` |
| Idempotency key reuse with altered payload | Added canonical `payloadHash` validation raising `409 IDEMPOTENCY_KEY_CONFLICT` | Tested in `server/services/vaultEngine.test.ts` |
| Kill-switch runtime override risk | Server-locked `sandboxOnly`, `liveVerificationKillSwitch`, `rewardIssuanceKillSwitch`, `environmentMode`, and `pointsPerDollar` in `appConfigService.ts` | Tested in `server/services/vaultEngine.test.ts` |
| Proxy spoofing & unbounded rate-limit memory | Added `TRUST_PROXY`-gated IP resolution and bounded LRU counter eviction (`MAX_COUNTER_KEYS = 2000`) | Tested in `server/middleware/auth.test.ts` |
| Public health leaking DB identifiers | Sanitized `/api/v1/health` to `DiagnosticStatusLabel` and moved internal DB/index checks to admin-only `/api/v1/admin/diagnostics` | Tested in `server/services/vaultEngine.test.ts` |
| Emulator & container runtime verification | Added `tests/firestore.emulator.test.ts`, hardened non-root `Dockerfile`, and `.github/workflows/ci.yml` | Pending CI/Cloud environment (Java & Docker unavailable in container) |
