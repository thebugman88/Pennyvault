# Phase 2 Security & Verification Walkthrough

# Security Summary

- **Remediation of Hardcoded Admin Email**: Removed the Phase 1 bootstrap admin email from `firestore.rules` and `src/lib/firestoreService.ts`. `isAdmin()` in `firestore.rules` now enforces `request.auth != null && request.auth.token.email_verified == true && (request.auth.token.admin == true || exists(/databases/$(database)/documents/admins/$(request.auth.uid)))`.
- **Remediation of Financial Math Split/Rounding Bypass**: Strengthened `isValidSubmission()` in `firestore.rules` with integer bounds `(data.pennyPoints * 100) >= (data.grossCents * data.recoveryRatePercent - 50) && (data.pennyPoints * 100) <= (data.grossCents * data.recoveryRatePercent + 50)` so direct API callers cannot inflate `pennyPoints` to `100%` of `grossCents`.
- **Expanded Schema & Rule Isolation**: Added least-privilege rules and `keys().hasOnly(...)` allowlists for `/transactions`, `/rewardCatalog`, `/merchantCompatibility`, `/policyAcceptances`, `/supportRequests`, `/securityAudits`, and `/appConfig`, backed by a strict default-deny catch-all.
- **Cost & Abuse Protections**: Added configurable daily caps (`10/24h`) and cooldown (`15s`) in `src/lib/appConfig.ts`, TTL caching in `src/lib/metadataCache.ts`, cursor pagination (`startAfter`) in `adminFetchPlatformData`, and optional Firebase App Check initialization in `src/lib/appCheck.ts`.
- **Remaining Starter Tier Limitation**: AI Studio Starter Tier preview containers lack GCP IAM access to run `firebase-admin` (`setCustomUserClaims`), so the project owner must run the documented CLI claim assignment command before an admin signs in.

## PoC Verification

- **Adversarial & Unit Test Suite (`node:test` via `tsx`)**:
  - `src/lib/pennyMath.test.ts`: Verifies `$0.01–$2.00` bounds, 70%/75%/80% tier calculations, and integer zero-sum invariants.
  - `src/lib/appConfig.test.ts`: Verifies cooldown blocking, 24-hour cap blocking, window expiration, and TTL metadata caching.
  - `firestore.rules.test.ts`: Confirms `firestore.rules` contains zero hardcoded emails, enforces `request.auth.token.admin == true`, enforces default-deny, and rejects simulated "Dirty Dozen" payloads including a `pennyPoints: 250, platformRetainedCents: 0` rounding-bypass spoof on a 70% batch.
- **Rules Static Linting & Deployment**:
  - Validated with `npx eslint firestore.rules` (`@firebase/eslint-plugin-security-rules`) and deployed live to database `ai-studio-pennyvault-f914fc28-fe5e-4bb8-b5e5-57358aa23884` via `DeployRules`.
