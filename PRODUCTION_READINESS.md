# Production Readiness Assessment

**Current Verdict: PHASE 3 BACKEND & SECURITY FOUNDATION COMPLETE — NOT READY FOR COMMERCIAL LAUNCH**

PennyVault now includes a modular Express `/api/v1` backend gateway, full bulk validation, fixed-precision fractional remainder ledger accounting, a 14-state transaction state machine, RBAC governance, owner CLI admin provisioning, hardened server-locked `firestore.rules`, composite indexes, and Cloud Run containerization (`Dockerfile`). Commercial launch remains gated on the operational, legal, and Phase 4 requirements below.

## Production Readiness Checklist
- [x] Express + TypeScript `/api/v1` API gateway (`server.ts`, `/server/*`) running natively on Node 22
- [x] Full per-card bulk validation, PAN-like input rejection, and duplicate ID protection
- [x] Fixed-precision fractional remainder carry-forward math (`1/100` pt precision)
- [x] 14-state lifecycle machine, partial acquisition tier recalculation, and append-only `/ledgerEntries`
- [x] Rolling-window server rate limiting & operation idempotency keys
- [x] Server-authoritative `firestore.rules` locking direct client writes (deployed via Firebase RPC)
- [x] `/firestore.indexes.json` & `/scripts/provision-admin.ts` CLI
- [ ] **Deploy Cloud Run container with GCP IAM** (`roles/datastore.user`, `roles/firebaseauth.admin`) so `firestoreAdmin === "connected"`
- [ ] **Execute `scripts/provision-admin.ts --grant`** from an owner-authenticated session for initial `super_admin` access
- [ ] **Run `npm run test:emulator`** in a Java-enabled CI/local environment and deploy `/firestore.indexes.json`
- [ ] **Legal Counsel Sign-Off** on all 14 `DRAFT` policy pages and money-transmitter / stored-value compliance
- [ ] **Authorized Merchant Agreements & Phase 4 Integrations** (live balance checks, clearing, and reward fulfillment)
- [ ] **GCP Billing Budgets, App Check Enforcement, and Custom Domain (`VITE_SITE_URL`)**
