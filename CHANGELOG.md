# Changelog

## Phase 3.5 — Security Remediation, Backend Verification & Deployment Readiness
### Added
- **Atomic Duplicate Prevention (`/duplicateRegistry`)**: Added `/server/services/duplicateRegistryService.ts` and transaction-atomic read-before-write locks preventing concurrent or cross-user duplicate synthetic card submissions (`409 DUPLICATE_SYNTHETIC_CARD`), automatically releasing locks on rejection, cancellation, reversal, or partial card non-acquisition.
- **Admin Diagnostics & App Check Middleware**: Added `/server/middleware/appCheck.ts` (`off|monitor|enforce` modes), sanitized public `/api/v1/health`, privileged `GET /api/v1/admin/diagnostics` with live Firestore/Index/Auth probes and remediation hints, and `AdminDashboard` diagnostics panel + RBAC action gating.
- **Phase 3.5 Build, Migration & CI Tooling**: Added `tsconfig.server.json` (`dist-server/server.js`), `/scripts/migrate-phase35.ts` (dry-run by default), `/.github/workflows/ci.yml`, `SECURITY_AUDIT.md`, `DEPLOYMENT_CHECKLIST.md`, and `CI_CD.md`.

### Changed
- **Claims-Only Administrator Authority**: Removed `/admins/{uid}` fallback privilege escalation in `server/middleware/auth.ts`, `firestore.rules`, and `src/contexts/AuthContext.tsx`. Custom claims validated against the 6-role allowlist are now the sole authority; `/admins/{uid}` only enforces `revoked`/`disabled`/`active`/`role` restrictions alongside token revocation checks.
- **Idempotency, Queries & Kill Switches**: Added canonical `payloadHash` conflict detection (`409 IDEMPOTENCY_KEY_CONFLICT`), ordered `submissions`/`ledgerEntries` cursor pagination matching `firestore.indexes.json`, proxy-aware rate-limit identifiers (`TRUST_PROXY`), server-locked Phase 3.5 kill switches, and non-root compiled Docker runtime (`CMD ["node", "dist-server/server.js"]`).
- **Firestore Rules Deployed**: Updated and linted `firestore.rules` (`npm run lint:rules` = 0 errors) and deployed via `fax.DeployRules`.

### Verified
- Executed `npm run lint`, `npm run lint:rules`, `npm run build:server`, and `npm test` (`26/26` tests passing across `pennyMath`, `appConfig`, `submissionValidator`, `auth`, `vaultEngine`, and `firestore.rules`).

---

## Phase 3 — Trusted Backend, Database Architecture & Security Enforcement
### Added
- **Express + TypeScript Backend Gateway (`server.ts`, `/server/*`)**:
  - Modular `/api/v1` endpoints: `/health`, `/config`, `/merchants`, `/auth/session`, `/submissions`, `/submissions/:id/cancel`, `/submissions/:id/history`, `/ledger/me`, `/support`, and `/admin/*` (`overview`, `submissions/:id/transition`, `ledger/adjust`, `config`, `audits`, `rate-limits`, `integrations`).
  - Firebase Admin SDK ADC initialization (`server/config/firebaseAdmin.ts`), 6-role RBAC permission matrix (`server/config/rbac.ts`), restrictive CORS, security headers, request timeouts, `X-Request-Id` correlation headers, redacted JSON logging, and `503 IAM_RESTRICTED` mapping.
- **Bulk Validation, Ledger, State Machine & Rate Limiting**:
  - Full per-element bulk validation (`server/validators/submissionValidator.ts`) rejecting PAN-like strings, duplicates, invalid categories, and non-integer/out-of-range cents.
  - Fixed-precision fractional remainder accounting (`src/lib/pennyMath.ts`, `server/services/ledgerService.ts`), 14-state Transaction State Machine (`server/services/transactionStateMachine.ts`), and read-before-write atomic `vaultEngine.ts` supporting partial acquisition recalculation.
  - Rolling-window + cooldown rate limiting (`server/services/rateLimitService.ts`, `server/middleware/rateLimit.ts`) and operation idempotency keys.
- **CLI, Indexes, Emulator Tests & Containerization**:
  - Owner CLI `/scripts/provision-admin.ts` for `--grant`, `--revoke`, `--inspect` with `--dry-run`.
  - Added `/firestore.indexes.json`, `/firebase.json`, `/tests/firestore.emulator.test.ts` (`@firebase/rules-unit-testing`), `/Dockerfile`, and `/.dockerignore`.
- **Frontend API Client & Phase 3 UI Integration**:
  - Added `/src/lib/apiClient.ts`; updated `TradeInPage.tsx`, `UserDashboard.tsx`, `InfoPages.tsx`, `AdminDashboard.tsx`, `AuthContext.tsx`, and `firestoreService.ts`.
- **Documentation**:
  - Created `BACKEND.md`, `ADMIN_SETUP.md`, `FINANCIAL_LEDGER.md`, `SANDBOX.md`, `MIGRATION.md`, and `COST_ANALYSIS.md`; updated all 17 existing documentation/config files.

### Changed
- Upgraded `firestore.rules` (and deployed via `fax.DeployRules`) to lock `/submissions`, `/transactions`, `/ledgerEntries`, `/transactionStateHistory`, `/rateLimits`, `/idempotencyKeys`, `/supportRequests`, `/securityAudits`, `/appConfig`, and `/admins` against direct client writes.
- Updated `package.json` scripts (`"dev": "tsx server.ts"`, `"start": "node server.ts"`, `"lint:rules"`, `"test"`, `"test:emulator"`) and verified native Node 22 TypeScript execution (`node server.ts`).

### Fixed
- Resolved Phase 2 `KNOWN_ISSUES.md` items #2 and #3 (variable-length `cards[]` element validation and client-only throttling) via authoritative Express API endpoints and server-enforced transactional counters.

---

## Phase 2 — Documentation, Security, SEO & Legal Foundation
- Removed hardcoded bootstrap admin email; added integer rounding bounds in `firestore.rules`.
- Added clean path-based SPA routing, SEO infrastructure, 8 public info pages, 14 draft policy pages, and 20 documentation files.

---

## Phase 1 — Initial Foundation
- Implemented Landing Page, Google Sign-In, User Dashboard, Synthetic Trade-In, Reward Calculator, Upcoming Rewards Preview, Profile Settings, and initial Admin Console.
