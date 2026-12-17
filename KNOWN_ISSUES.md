# Known Issues & Architectural Limitations

1. **Starter Tier Firebase Admin SDK Limitation (Preview Sandbox)**:
   - AI Studio Starter Tier preview containers do not hold GCP IAM permissions for `firebase-admin` Firestore reads/writes, `verifyIdToken(token, true)` revocation checks, or `auth.setCustomUserClaims()`.
   - *Behavior*: Public `/api/v1/health` reports `firestoreAdmin: "IAM_RESTRICTED"`; privileged `GET /api/v1/admin/diagnostics` details read/write/index/auth-admin readiness and remediation hints; protected endpoints needing Firestore Admin writes return `503 IAM_RESTRICTED` honestly rather than falling back to insecure client writes.
   - *Resolution*: Deploy the multi-stage `Dockerfile` (`node dist-server/server.js`) to Cloud Run (or run with owner ADC credentials holding `roles/datastore.user` and `roles/firebaseauth.admin`) and run `scripts/provision-admin.ts`.
2. **Firestore Emulator & Docker Builds Require Java / Docker (`tests/firestore.emulator.test.ts`, `Dockerfile`)**:
   - The `@firebase/rules-unit-testing` integration suite requires Java 17+ for `firebase emulators:exec`, and container builds require Docker; neither `java` nor `docker` is installed inside the AI Studio workspace container. Both are configured in `.github/workflows/ci.yml` for GitHub Actions and local developer verification.
3. **Composite Index Deployment Required Before Admin/User Production Queries**:
   - `/firestore.indexes.json` defines 7 composite indexes (including `policyAcceptances`). Run `firebase deploy --only firestore:indexes` against the Firebase project so server-side and client-side sorted queries succeed without `FAILED_PRECONDITION`.
4. **No Live Merchant Verification, Payment Processing, or Reward Fulfillment**:
   - By design in Phase 3.5, `sandboxOnly: true`, `liveVerificationKillSwitch: true`, and `rewardIssuanceKillSwitch: true` remain enforced and locked until Phase 4 agreements and legal counsel sign-off.

## Resolved Since Phase 3
- *Resolved*: `/admins/{uid}` privilege fallback & permissive unknown `pvRole` claims -> Removed `/admins` privilege fallback everywhere; enforced strict custom-claim allowlist, verified email, token revocation checks, and restriction-only `/admins/{uid}` checks.
- *Resolved*: Non-transactional `.limit(25)` duplicate card scan & idempotency payload swaps -> Replaced with atomic transactional `/duplicateRegistry` locks and canonical SHA-256 `payloadHash` conflict checking (`409`).
- *Resolved*: Runtime kill-switch tampering & public `/api/v1/health` DB ID exposure -> Locked sandbox kill switches fail-closed and separated deep probes into `GET /api/v1/admin/diagnostics`.
- *Resolved*: `TRUST_PROXY` proxy header trust & uncompiled production `node server.ts` -> Fixed `app.set('trust proxy', ...)` + rate-limit client IP extraction and added compiled `dist-server/server.js` (`npm run build:server`).
