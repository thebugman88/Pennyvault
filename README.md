# PennyVault

**Tagline:** *Every Penny Deserves a Second Chance.*

PennyVault is a micro-balance gift card recovery platform designed to give people value for unwanted gift cards containing remaining balances of **$2.00 or less** instead of throwing them away.

> **Current Stage — Phase 3 (Trusted Backend, Database Architecture & Security Enforcement)**
> PennyVault operates strictly in **Synthetic Sandbox Mode** (`PENNYVAULT_ENV=sandbox`). Do **not** submit real gift card numbers, PINs, or payment credentials. Real card acquisition, live balance verification, merchant clearing, and live reward payouts remain disabled for Phase 4.

---

## Key Capabilities (Working vs. Simulated / IAM-Dependent)

### Working Application & Backend Features
- **Express + TypeScript API Gateway (`/api/v1/*`, `server.ts`)**: Serves REST API endpoints (`/health`, `/config`, `/merchants`, `/auth/session`, `/submissions`, `/ledger/me`, `/support`, `/admin/*`), verifies Firebase ID tokens, enforces CORS/security headers/timeouts, and serves the Vite dev middleware or production `dist/` SPA on port `3000`.
- **Full Per-Card Bulk Validation & Fractional Remainder Accounting**: Validates every item in variable-length synthetic card arrays (`1–25`), rejects 13–19 digit PAN-like inputs and duplicates, and carries forward exact hundredths of a Penny Point (`0..99`).
- **14-State Lifecycle Machine & Append-Only Ledger**: Enforces valid transitions (`draft` -> `submitted` -> `pending_verification` -> `balance_verified` -> `acquired` -> `reward_issued`, plus `disputed`, `flagged_for_fraud`, `reversed`, `rejected`, `cancelled`) with partial-acquisition tier recalculation and immutable `/ledgerEntries`.
- **Server-Locked `firestore.rules`**: Blocks direct client tampering with balances, `/submissions`, `/ledgerEntries`, `/transactions`, `/rateLimits`, `/idempotencyKeys`, `/admins`, and `/appConfig`.
- **Owner CLI Admin Provisioning (`/scripts/provision-admin.ts`)**: Assigns/revokes RBAC roles (`super_admin`, `admin`, `financial_operator`, `fraud_reviewer`, `customer_support`, `read_only_auditor`) via Firebase Auth custom claims + `/admins/{uid}`.

### Environment-Constrained or Simulated Items
- **Starter Tier Preview IAM Limitation**: AI Studio's preview runtime verifies Firebase ID tokens cleanly, while Admin SDK Firestore writes (`admin.firestore()`) require GCP IAM permissions active on Cloud Run / owner environments (`503 IAM_RESTRICTED` reported transparently in preview).
- **Synthetic Card Catalog & Rewards Preview (`/supported-cards`, `/rewards`)**: Placeholder merchant profiles and non-redeemable reward cards only.
- **Draft Legal Policies (`/legal/*`)**: Marked `DRAFT` pending legal counsel review.

---

## Quick Start

1. Install dependencies:
   ```bash
   npm install
   ```
2. Start the full-stack dev server (Express API gateway + Vite SPA on port `3000`):
   ```bash
   npm run dev
   ```
3. Verify TypeScript, Firestore rules linting, automated tests, and production bundle:
   ```bash
   npm run lint
   npm run lint:rules
   npm test
   npm run build
   ```
4. Run the production server natively on Node 22:
   ```bash
   NODE_ENV=production npm start
   ```

---

## Documentation Index

- [`AGENTS.md`](./AGENTS.md) — Permanent rules for AI coding agents and engineers
- [`BACKEND.md`](./BACKEND.md) — Express `/api/v1` gateway, middleware, and module architecture
- [`ADMIN_SETUP.md`](./ADMIN_SETUP.md) — RBAC roles and `/scripts/provision-admin.ts` guide
- [`FINANCIAL_LEDGER.md`](./FINANCIAL_LEDGER.md) — Fixed-precision remainder math, ledger entries, and 14-state lifecycle
- [`SANDBOX.md`](./SANDBOX.md) — Synthetic sandbox boundaries and safety kill switches
- [`API.md`](./API.md) — Versioned `/api/v1` endpoints, request/response schemas, and error codes
- [`DATABASE.md`](./DATABASE.md) — Firestore schema, collections, composite indexes, and security locks
- [`SECURITY.md`](./SECURITY.md) — Threat model, rules invariants, RBAC, and IAM boundaries
- [`TESTING.md`](./TESTING.md) — Automated unit/API/rules tests and emulator suite guide
- [`DEPLOYMENT.md`](./DEPLOYMENT.md) & [`MIGRATION.md`](./MIGRATION.md) — Cloud Run Dockerfile, Firebase deployment, and upgrade steps
- [`COST_ANALYSIS.md`](./COST_ANALYSIS.md) — Quota protection, rate limiting, and Cloud Run cost design
- [`ROADMAP.md`](./ROADMAP.md), [`PRODUCTION_READINESS.md`](./PRODUCTION_READINESS.md), [`KNOWN_ISSUES.md`](./KNOWN_ISSUES.md), [`TODO.md`](./TODO.md)
