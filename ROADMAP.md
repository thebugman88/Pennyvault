# PennyVault Product & Engineering Roadmap

## Phase 1 — Core Foundation (Completed)
- Branded dark charcoal, copper, bronze, and emerald UI system (`AppShell`, `PennyVaultLogo`, responsive mobile bottom navigation).
- Public landing page, Firebase Authentication (Google Sign-In), integer-cent `pennyMath`, Reward Calculator, synthetic trade-in, User Dashboard, Rewards Preview, Profile Settings, and initial Admin Console.

## Phase 2 — Documentation, Security, SEO & Legal Foundation (Completed)
- Removed hardcoded admin email; added path-based SPA routing, SEO infrastructure, canonical URLs, JSON-LD, `robots.txt`, `sitemap.xml`, 8 public info pages, and 14 draft legal policy pages.

## Phase 3 — Trusted Backend, Database Architecture & Security Enforcement (Completed)
- Built modular Express + TypeScript `/api/v1` gateway, Firebase Admin SDK ADC integration, 6-role RBAC, per-card bulk validation, fixed-precision fractional remainder accounting, 14-state lifecycle machine, append-only `/ledgerEntries`, atomic rate limiting, idempotency keys, owner provisioning CLI, and hardened `firestore.rules`.

## Phase 3.5 — Security Remediation, Backend Verification & Deployment Readiness (Current Release)
- Removed `/admins/{uid}` privilege fallback across backend, `firestore.rules`, and client auth; enforced strict custom-claim role validation, token revocation checks, and restriction-only `/admins/{uid}` evaluation.
- Added atomic transactional `/duplicateRegistry` locks + canonical `payloadHash` idempotency conflict detection (`409`), fail-closed sandbox kill switches, `APP_CHECK_ENFORCEMENT` middleware, proxy-safe `TRUST_PROXY` rate limiting, cursor pagination, and privileged `GET /api/v1/admin/diagnostics`.
- Added `tsconfig.server.json` (`dist-server/server.js`), non-root multi-stage `Dockerfile`, `.github/workflows/ci.yml`, idempotent `scripts/migrate-phase35.ts`, `SECURITY_AUDIT.md`, `DEPLOYMENT_CHECKLIST.md`, `CI_CD.md`, and expanded security test coverage (`26` passing tests).

## Phase 4 — Authorized Merchant Integrations & Live Redemption (Future)
- Deploy Cloud Run production runtime with GCP IAM privileges (`roles/datastore.user`, `roles/firebaseauth.admin`), run `scripts/migrate-phase35.ts` & `scripts/provision-admin.ts --grant`, and deploy `firestore.indexes.json`.
- Obtain legal counsel sign-off on all 14 `DRAFT` policies and regulatory compliance.
- Execute authorized merchant/aggregator agreements, enable HMAC card fingerprinting, live balance verification, clearing, and live digital reward fulfillment.
