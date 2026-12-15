# Features Matrix (Working vs. Simulated / IAM-Dependent)

## Implemented & Working Features
| Feature | Location | Notes |
|---|---|---|
| Express `/api/v1` API Gateway | `server.ts`, `/server/routes/v1/*` | Serves `/health`, `/config`, `/merchants`, `/auth/session`, `/submissions`, `/ledger/me`, `/support`, `/admin/*` + Vite/dist SPA |
| Bulk Per-Card Validation | `server/validators/submissionValidator.ts` | Validates every element of `cards[0..N-1]`, blocks PAN-like numbers and duplicate synthetic IDs |
| Fixed-Precision Fractional Math | `src/lib/pennyMath.ts` | Pure integer hundredths calculation + remainder carry-forward (`0..99`) |
| 14-State Lifecycle & Ledger | `server/services/vaultEngine.ts`, `ledgerService.ts` | Atomic transitions, partial acquisition recalculation, append-only ledger, idempotency |
| Server-Side Rate Limiting | `server/services/rateLimitService.ts` | Rolling windows + cooldowns for submissions, bulk, support, auth, admin, and general API |
| Owner Admin Provisioning CLI | `scripts/provision-admin.ts` | Grants/revokes RBAC roles (`super_admin`..`read_only_auditor`) via custom claims & `/admins` |
| Hardened Firestore Rules & Indexes | `firestore.rules`, `firestore.indexes.json` | Locks financial, submission, ledger, rate-limit, and admin docs against direct client writes |
| Google Sign-In & Profile Settings | `AuthContext.tsx`, `/profile` | Firebase Auth popup + `/api/v1/auth/session` + preference updates |
| User Dashboard & Trade-In UI | `/dashboard`, `/trade-in` | Displays 14-state lifecycle badges, remainder carry, append-only ledger, `/api/v1` submission & cancel |
| Expanded Admin Console | `/admin` | 4-tab console: 14-state lifecycle & partial acquisition, ledger adjustments, health/rate-limits/audits, kill switches |
| SEO, 8 Info Pages & 14 Draft Policies | `src/lib/seo.ts`, `InfoPages.tsx`, `LegalPage.tsx` | Canonical tags, JSON-LD, `sitemap.xml`, `robots.txt`, `noindex` on private routes, consent logging |

## Environment-Constrained or Simulated Features
| Feature | Boundary / Constraint |
|---|---|
| Server-Side Admin SDK Firestore Writes | Works on Cloud Run / IAM-enabled GCP runtimes; returns honest `503 IAM_RESTRICTED` inside Starter Tier preview containers |
| Firestore Emulator Integration Suite | Implemented in `tests/firestore.emulator.test.ts`; requires local/CI Java JRE (`java` absent in workspace container) |
| Synthetic Card Catalog & Rewards | `/supported-cards`, `/trade-in`, `/rewards` use placeholder merchants & non-redeemable rewards only |
| Draft Legal Policies | `/legal/*` remain `DRAFT` pending formal legal counsel review |
