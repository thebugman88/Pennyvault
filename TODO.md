# PennyVault Engineering TODO Backlog

## Phase 2 (Completed)
- [x] Remove hardcoded admin email from `firestore.rules` and `firestoreService.ts`
- [x] Add integer rounding bounds to `isValidSubmission` in `firestore.rules`
- [x] Expand `firebase-blueprint.json` and deploy updated `firestore.rules`
- [x] Add App Check hook, throttling config, TTL metadata cache, and cursor pagination
- [x] Implement clean path routing, dynamic SEO, `robots.txt`, `sitemap.xml`, favicon, and manifest
- [x] Build 8 public informational pages + authenticated support request flow
- [x] Build 14 draft legal policy views + Firestore consent acknowledgement logging
- [x] Write 20 project documentation files

## Phase 3 (Next Up)
- [ ] Stand up IAM-enabled backend API (`server.ts` / Cloud Run / Cloud Functions) with `firebase-admin`
- [ ] Move submission validation and rate limiting into authenticated server endpoints
- [ ] Add Firebase Emulator Suite integration tests in CI
- [ ] Configure GCP billing budget alerts and App Check enforcement
- [ ] Obtain legal counsel review of all 14 draft policies

## Phase 4 (Future Commercial Release)
- [ ] Integrate authorized merchant balance verification APIs
- [ ] Implement live digital reward catalog fulfillment and ledger debit transactions
- [ ] Complete security penetration test before removing `isSyntheticTest: true` guardrails
