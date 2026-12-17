# PennyVault

**Tagline:** *Every Penny Deserves a Second Chance.*

PennyVault is a micro-balance gift card recovery platform designed to give people value for unwanted gift cards containing remaining balances of **$2.00 or less** instead of throwing them away.

> **Current Stage — Phase 3.5 (Security Remediation, Backend Verification & Deployment Readiness)**
> PennyVault operates strictly in **Synthetic Sandbox Mode** (`PENNYVAULT_ENV=sandbox`). Do **not** submit real gift card numbers, PINs, or payment credentials. Real card acquisition, live balance verification, merchant clearing, and live reward payouts remain locked behind Phase 3.5 kill switches until Phase 4.

---

## Key Capabilities (Working vs. Simulated / IAM-Dependent)

### Working Application & Hardened Backend Features
- **Compiled Express + TypeScript API Gateway (`/api/v1/*`, `server.ts`, `dist-server/server.js`)**: Serves versioned endpoints (`/health`, `/config`, `/merchants`, `/auth/session`, `/submissions`, `/ledger/me`, `/support`, `/admin/diagnostics`, `/admin/*`) and Vite/dist SPA on port `3000`.
- **Custom-Claims-Only RBAC & Token Revocation (`server/middleware/auth.ts`)**: Enforces 6 allowlisted admin roles strictly from verified Firebase Auth custom claims + `email_verified === true` + token revocation checks (`verifyIdTokenStrict`), using `/admins/{uid}` solely for restriction/revocation metadata.
- **Atomic Duplicate Card Lock & Canonical Idempotency**: Locks active/issued synthetic card identifiers transactionally in `/duplicateRegistry` and detects reused idempotency keys with mismatched payloads (`409 IDEMPOTENCY_KEY_CONFLICT`).
- **Fixed-Precision Fractional Remainder Math & 14-State Lifecycle**: Validates every element of `cards[0..N-1]` (`$0.01–$2.00`), rejects PAN-like strings, carries forward hundredths (`0..99`), supports partial acquisition tier recalculation, and appends immutable `/ledgerEntries`.
- **Fail-Closed Kill Switches, App Check & Diagnostics**: Locks sandbox kill switches (`sandboxOnly`, `liveVerificationKillSwitch`, `rewardIssuanceKillSwitch`), enforces proxy-safe rate limits (`TRUST_PROXY`), supports Firebase App Check (`APP_CHECK_ENFORCEMENT`), and exposes privileged `/api/v1/admin/diagnostics` cleanly separated from public `/api/v1/health`.

### Environment-Constrained or Simulated Items
- **Starter Tier Preview IAM Limitation**: AI Studio's preview runtime verifies Firebase ID tokens cleanly, while Admin SDK Firestore writes and revocation lookups require GCP IAM permissions active on Cloud Run / owner environments (`IAM_RESTRICTED` reported transparently).
- **CI/Local-Only Docker & Firestore Emulator Suite**: `.github/workflows/ci.yml` configures Bun `1.4.5`, Node `22`, pinned `firebase-tools@16.0.0`, and Java `21` for `bun run test:emulator` (`tests/firestore.emulator.test.ts`); Docker/Java are absent in the workspace container.
- **Synthetic Card Catalog & Draft Policies**: `/supported-cards`, `/trade-in`, `/rewards` use placeholder synthetic data, and `/legal/*` remain `DRAFT` pending legal counsel review.

---

## Quick Start

1. Install dependencies from the committed `bun.lock` (using Bun `1.4.5`):
   ```bash
   bun install --frozen-lockfile
   ```
2. Start the full-stack dev server (Express API gateway + Vite SPA on port `3000`):
   ```bash
   bun run dev
   ```
3. Verify TypeScript, Firestore rules linting, tests, frontend build, and server build:
   ```bash
   bun run lint && bun run lint:rules && bun run test && bun run build && bun run build:server
   ```
4. Run the compiled production server natively on Node 22 (no Bun required at runtime):
   ```bash
   NODE_ENV=production node dist-server/server.js
   ```

---

## Documentation Index

- [`AGENTS.md`](./AGENTS.md) — Permanent rules for AI coding agents and engineers
- [`SECURITY_AUDIT.md`](./SECURITY_AUDIT.md) — Phase 3.5 security audit findings and remediation matrix
- [`DEPLOYMENT_CHECKLIST.md`](./DEPLOYMENT_CHECKLIST.md) & [`CI_CD.md`](./CI_CD.md) — Pre-deploy gates, container build, and GitHub Actions CI
- [`BACKEND.md`](./BACKEND.md) — Express `/api/v1` gateway, middleware, and compiled server architecture
- [`ADMIN_SETUP.md`](./ADMIN_SETUP.md) — RBAC roles, token refresh, and `/scripts/provision-admin.ts` guide
- [`FINANCIAL_LEDGER.md`](./FINANCIAL_LEDGER.md) — Fixed-precision remainder math, ledger entries, and 14-state lifecycle
- [`SANDBOX.md`](./SANDBOX.md) — Synthetic sandbox boundaries and fail-closed kill switches
- [`API.md`](./API.md), [`DATABASE.md`](./DATABASE.md), [`SECURITY.md`](./SECURITY.md) — Endpoints, Firestore schema/indexes, and threat model
- [`TESTING.md`](./TESTING.md), [`DEPLOYMENT.md`](./DEPLOYMENT.md), [`MIGRATION.md`](./MIGRATION.md) — Test suites, Cloud Run deployment, and Phase 3.5 migration CLI
- [`ROADMAP.md`](./ROADMAP.md), [`PRODUCTION_READINESS.md`](./PRODUCTION_READINESS.md), [`KNOWN_ISSUES.md`](./KNOWN_ISSUES.md), [`TODO.md`](./TODO.md)
