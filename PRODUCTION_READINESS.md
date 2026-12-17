# Production Readiness Assessment

**Current Verdict: PHASE 3.5 SECURITY REMEDIATION COMPLETE — READY FOR CLOUD RUN STAGING DEPLOYMENT, NOT YET COMMERCIAL LAUNCH**

PennyVault includes a hardened, compiled Express `/api/v1` backend gateway (`dist-server/server.js`), custom-claims-only RBAC with token revocation checks, atomic `/duplicateRegistry` + canonical `payloadHash` idempotency, fail-closed sandbox kill switches, App Check middleware, privileged diagnostics (`GET /api/v1/admin/diagnostics`), hardened `firestore.rules`, 7 composite indexes, idempotent Phase 3.5 migration CLI, multi-stage non-root `Dockerfile`, and GitHub Actions CI. Commercial launch remains gated on the operational, legal, and Phase 4 requirements below.

## Production Readiness Checklist
- [x] Express + TypeScript `/api/v1` API gateway compiled cleanly to `dist-server/server.js` (`npm run build:server`)
- [x] Custom-claims-only 6-role RBAC (`admin: true`, validated `pvRole`, `email_verified === true`), restriction-only `/admins/{uid}`, and token revocation checks
- [x] Full per-card bulk validation, PAN-like input rejection, and atomic `/duplicateRegistry` cross-user/cross-batch protection
- [x] Canonical SHA-256 `payloadHash` idempotency conflict protection (`409`) and fail-closed sandbox kill switches
- [x] Fixed-precision fractional remainder carry-forward math (`1/100` pt precision), 14-state lifecycle machine, and append-only `/ledgerEntries`
- [x] Proxy-safe rolling-window rate limiting (`TRUST_PROXY`), App Check guard, and privileged `/api/v1/admin/diagnostics`
- [x] Hardened `firestore.rules` (deployed via `fax.DeployRules`), 7 composite indexes, `scripts/provision-admin.ts`, and `scripts/migrate-phase35.ts`
- [ ] **Deploy Cloud Run container with GCP IAM** (`roles/datastore.user`, `roles/firebaseauth.admin`) so diagnostics report `CONNECTED`
- [ ] **Execute `scripts/provision-admin.ts --grant` & `scripts/migrate-phase35.ts`** from an owner-authenticated session
- [ ] **Run `npm run test:emulator` & `docker build`** in Java/Docker CI (`.github/workflows/ci.yml`) and deploy `firestore.indexes.json`
- [ ] **Legal Counsel Sign-Off** on all 14 `DRAFT` policy pages and money-transmitter / stored-value compliance
- [ ] **Authorized Merchant Agreements & Phase 4 Integrations** (live balance checks, HMAC card fingerprinting, clearing, and reward fulfillment)
- [ ] **GCP Billing Budgets, `APP_CHECK_ENFORCEMENT=enforce`, and Custom Domain (`VITE_SITE_URL`)**
