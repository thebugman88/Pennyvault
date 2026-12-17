# Features Matrix (Working vs. Simulated / IAM-Dependent)

## Implemented & Working Features
| Feature | Location | Notes |
|---|---|---|
| Express `/api/v1` API Gateway | `server.ts`, `/server/routes/v1/*` | Serves `/health`, `/config`, `/merchants`, `/auth/session`, `/submissions`, `/ledger/me`, `/support`, `/admin/*` + Vite/dist SPA |
| Compiled Server Runtime (`build:server`) | `tsconfig.server.json`, `dist-server/server.js` | Native Node 22 production entry (`npm start`) alongside `tsx` dev server |
| Custom-Claims-Only RBAC & Token Revocation | `server/middleware/auth.ts`, `server/config/rbac.ts` | Validates 6 admin roles strictly from claims + verified email; `/admins/{uid}` is restriction-only; revocations checked |
| Bulk Validation & Atomic Duplicate Locks | `submissionValidator.ts`, `duplicateRegistryService.ts` | Per-card checks (`$0.01–$2.00`), PAN rejection, SHA-256 `/duplicateRegistry` locks, `payloadHash` idempotency (`409`) |
| Fixed-Precision Fractional Math & Ledger | `src/lib/pennyMath.ts`, `server/services/ledgerService.ts` | Integer hundredths + `0..99` carry-forward remainder, reservation/redemption accounting, reconciliation |
| 14-State Lifecycle & Cursor Pagination | `server/services/vaultEngine.ts`, `routes/v1/*` | Atomic transitions, partial acquisition recalculation, `.orderBy` + `?limit=&cursor=` pagination |
| Proxy-Safe Rate Limiting & App Check | `server/middleware/rateLimit.ts`, `appCheck.ts` | Honors `TRUST_PROXY`, bounds memory counters, validates optional `X-Firebase-AppCheck` header |
| Fail-Closed Kill Switches & Diagnostics | `appConfigService.ts`, `healthService.ts`, `AdminDashboard.tsx` | Locks `sandboxOnly` & live kill switches `true`; splits public `/health` from `GET /api/v1/admin/diagnostics` |
| Owner Admin & Migration CLIs | `scripts/provision-admin.ts`, `scripts/migrate-phase35.ts` | Claims provisioning/revocation + dry-run-by-default backfill script |
| Hardened Firestore Rules & 7 Indexes | `firestore.rules`, `firestore.indexes.json` | Custom-claim `isAdmin()`, locks `/duplicateRegistry` + all server collections |
| SEO, 8 Info Pages & 14 Draft Policies | `src/lib/seo.ts`, `InfoPages.tsx`, `LegalPage.tsx` | Canonical tags, JSON-LD, `sitemap.xml`, `robots.txt`, `noindex` on private routes, consent logging |

## Environment-Constrained or Simulated Features
| Feature | Boundary / Constraint |
|---|---|
| Server-Side Admin SDK Firestore & Auth Writes | Works on Cloud Run / IAM-enabled GCP runtimes; returns honest `503 IAM_RESTRICTED` inside Starter Tier preview containers |
| Firestore Emulator & Docker Image Builds | Configured in `.github/workflows/ci.yml`; requires Java 17+ / Docker (not pre-installed in workspace container) |
| Synthetic Card Catalog & Rewards | `/supported-cards`, `/trade-in`, `/rewards` use placeholder merchants & non-redeemable rewards only |
| Draft Legal Policies | `/legal/*` remain `DRAFT` pending formal legal counsel review |
