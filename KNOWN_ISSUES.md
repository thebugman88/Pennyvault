# Known Issues & Architectural Limitations

1. **Starter Tier Firebase Admin SDK Limitation (Preview Sandbox)**:
   - AI Studio Starter Tier preview containers do not hold GCP IAM permissions for `firebase-admin` Firestore reads/writes or `auth.setCustomUserClaims()`.
   - *Behavior*: `/api/v1/health` checks `verifyIdToken` (`ready`) and reports `firestoreAdmin: "iam_restricted"`; protected endpoints needing Firestore Admin writes return `503 IAM_RESTRICTED` honestly rather than falling back to insecure client writes.
   - *Resolution*: Deploy the included `Dockerfile` to Cloud Run (or run with owner ADC credentials) and run `scripts/provision-admin.ts`.
2. **Firestore Emulator Requires Java JRE (`tests/firestore.emulator.test.ts`)**:
   - The `@firebase/rules-unit-testing` integration suite requires `java` for `firebase emulators:exec`, which is not pre-installed in the AI Studio workspace container. Run `npm run test:emulator` locally or in CI with Java 17+.
3. **Composite Index Deployment Required Before Admin/User Production Queries**:
   - `/firestore.indexes.json` defines 6 composite indexes. Run `firebase deploy --only firestore:indexes` against the Firebase project so server-side sorted queries succeed without `FAILED_PRECONDITION`.
4. **No Live Merchant Verification, Payment Processing, or Reward Fulfillment**:
   - By design in Phase 3, `sandboxOnly: true`, `liveVerificationKillSwitch: true`, and `rewardIssuanceKillSwitch: true` remain enforced until Phase 4 agreements and legal counsel sign-off.

## Resolved Since Phase 2
- *Resolved*: Variable-length `cards[]` validation gaps -> Now enforced across all `cards[0..N-1]` by `server/validators/submissionValidator.ts`, while `firestore.rules` locks `/submissions` against direct client writes.
- *Resolved*: Client-only submission throttling -> Now enforced server-side with rolling-window transactional `rateLimits` + edge middleware.
