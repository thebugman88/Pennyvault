# PennyVault Engineering TODO Backlog

## Phase 2 & Phase 3 (Completed)
- [x] Remove hardcoded admin email, add SEO/legal foundation, build Express `/api/v1` gateway, 14-state lifecycle, fractional remainder math, atomic rate limiting, and owner CLI `/scripts/provision-admin.ts`

## Phase 3.5 — Security Remediation & Deployment Readiness (Completed in Repository)
- [x] Remove `/admins/{uid}` privilege fallback across backend middleware, `firestore.rules`, and frontend auth; enforce strict RBAC claim allowlists + token revocation checks
- [x] Replace `.limit(25)` duplicate scan with atomic transactional `/duplicateRegistry` locks and canonical SHA-256 `payloadHash` idempotency conflict checks
- [x] Lock sandbox kill switches fail-closed (`sandboxOnly`, `liveVerificationKillSwitch`, `rewardIssuanceKillSwitch`) and separate public `/api/v1/health` from `GET /api/v1/admin/diagnostics`
- [x] Add `server/middleware/appCheck.ts`, fix `TRUST_PROXY` client IP resolution, add cursor pagination + `policyAcceptances` composite index
- [x] Add compiled server build (`tsconfig.server.json` -> `dist-server/server.js`), non-root `Dockerfile`, `.github/workflows/ci.yml`, `scripts/migrate-phase35.ts`, and expanded security tests (`26` passing)

## Operational & Phase 4 Next Steps (Owner / Commercial Phase)
- [ ] Deploy `Dockerfile` to Cloud Run with ADC IAM roles (`roles/datastore.user`, `roles/firebaseauth.admin`)
- [ ] Deploy composite indexes (`firebase deploy --only firestore:indexes`) and run `npm run test:emulator` in Java CI
- [ ] Run `scripts/migrate-phase35.ts --execute` (after dry-run review) and `scripts/provision-admin.ts --grant` for initial `super_admin`
- [ ] Configure GCP billing budget alerts, `APP_CHECK_ENFORCEMENT=enforce`, `REQUIRE_TOKEN_REVOCATION_CHECK=true`, and final `VITE_SITE_URL`
- [ ] Obtain legal counsel review of all 14 `DRAFT` policies
- [ ] Execute authorized merchant/aggregator contracts and enable Phase 4 live verification, HMAC card fingerprinting, & fulfillment
