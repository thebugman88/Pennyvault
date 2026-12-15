# PennyVault Product & Engineering Roadmap

## Phase 1 — Core Foundation (Completed)
- Branded dark charcoal, copper, bronze, and emerald UI system (`AppShell`, `PennyVaultLogo`, responsive mobile bottom navigation).
- Public landing page explaining micro-balance gift card recovery (`$0.01–$2.00` balances, `70%`/`75%`/`80%` tiers, `100 pts = $1.00`).
- Firebase Authentication (Google Sign-In) and Firestore user profile provisioning.
- Integer-cent `pennyMath` engine, interactive Reward Calculator, synthetic trade-in workflows, User Dashboard, Rewards Preview, Profile Settings, and initial Admin Console.

## Phase 2 — Documentation, Security, SEO & Legal Foundation (Completed)
- Removed hardcoded bootstrap admin email; introduced Firebase Auth custom claims + `/admins/{uid}` check and integer rounding bounds in `firestore.rules`.
- Implemented cost-protection controls (throttling config, TTL metadata cache, cursor pagination, App Check hook).
- Built clean path-based SPA routing, dynamic per-route metadata, canonical URLs, JSON-LD, favicon, manifest, `robots.txt`, `sitemap.xml`, `noindex` private route exclusion, 8 public info pages, and 14 draft legal policies with consent logging.

## Phase 3 — Trusted Backend, Database Architecture & Security Enforcement (Current Release)
- Implemented modular Express + TypeScript backend gateway (`/api/v1/*`, `server.ts`) running natively on Node 22 and containerized for Google Cloud Run (`Dockerfile`).
- Added Firebase Admin SDK ADC integration, RBAC role-permission matrix (`6` admin roles), and owner-operated admin provisioning CLI (`/scripts/provision-admin.ts`).
- Fixed bulk `cards[]` validation completely server-side (per-element checks, category enforcement, PAN-like rejection, intra-batch & active-history duplicate guards).
- Built fixed-precision fractional remainder carry-forward math (`1/100` Penny Point precision), 14-state Transaction State Machine with partial-acquisition tier recalculation, atomic append-only `/ledgerEntries`, idempotency keys, and rolling-window server rate limiting.
- Locked financial, submission, rate-limit, ledger, and admin collections against direct client writes in `firestore.rules` (deployed via Firebase RPC) and added `/firestore.indexes.json` + `/tests/firestore.emulator.test.ts`.
- Upgraded frontend UI (`/trade-in`, `/dashboard`, `/contact`, `/admin`) to route mutations through `/api/v1/*` and expose Phase 3 operations governance.

## Phase 4 — Authorized Merchant Integrations & Live Redemption (Future)
- Deploy Cloud Run production runtime with GCP IAM privileges and execute owner admin provisioning.
- Obtain legal counsel sign-off on all 14 `DRAFT` policies and regulatory compliance.
- Execute authorized merchant/aggregator agreements for live balance verification and clearing, and enable live digital reward catalog fulfillment.
