# PennyVault Engineering TODO Backlog

## Phase 2 (Completed)
- [x] Remove hardcoded admin email; add rounding bounds in `firestore.rules`
- [x] Add clean path routing, SEO infrastructure, 8 info pages, and 14 draft legal policy pages

## Phase 3 (Completed in Repository — Pending Cloud Run IAM Deploy & Java CI)
- [x] Build modular Express + TypeScript `/api/v1` backend gateway (`server.ts`, `/server/*`)
- [x] Implement full per-card bulk validation, PAN-like blocking, and duplicate ID guards
- [x] Build fixed-precision fractional remainder math, 14-state lifecycle machine, and append-only `/ledgerEntries`
- [x] Implement atomic server-side rate limiting, idempotency keys, and 6-role RBAC
- [x] Create owner CLI `/scripts/provision-admin.ts`
- [x] Harden & deploy server-locked `firestore.rules`, add `firestore.indexes.json`, `Dockerfile`, and `/tests/firestore.emulator.test.ts`
- [x] Integrate frontend UI (`/trade-in`, `/dashboard`, `/contact`, `/admin`) with `/api/v1/*`

## Operational & Phase 4 Next Steps (Owner / Commercial Phase)
- [ ] Deploy `Dockerfile` to Cloud Run with ADC IAM roles (`roles/datastore.user`, `roles/firebaseauth.admin`)
- [ ] Deploy composite indexes (`firebase deploy --only firestore:indexes`) and run `npm run test:emulator` with Java 17+
- [ ] Run `scripts/provision-admin.ts --grant` to provision initial `super_admin`
- [ ] Configure GCP billing budget alerts, App Check enforcement, and final `VITE_SITE_URL`
- [ ] Obtain legal counsel review of all 14 `DRAFT` policies
- [ ] Execute authorized merchant/aggregator contracts and enable Phase 4 live verification & fulfillment
