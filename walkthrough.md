# Phase 3.5 Security Remediation & Verification Walkthrough

## 1. Remediations Implemented
- **Claims-Only Administrator Authorization**: Eliminated `/admins/{uid}` privilege fallback in `server/middleware/auth.ts`, `firestore.rules`, and `src/contexts/AuthContext.tsx`. Administrator roles must come from verified Firebase Auth custom claims validated against the 6-role allowlist; `/admins/{uid}` acts solely as a restriction/revocation check (`revoked`, `disabled`, `active`, role match).
- **Atomic Duplicate Card Protection**: Created `/duplicateRegistry` keyed deterministically (`dup_{environment}_{sha256}`) inside `vaultEngine.ts` transactions (with rollback snapshots in `inMemoryVaultAdapter.ts` and transactional reads/writes in `firestoreVaultAdapter.ts`), preventing concurrent or cross-user duplicate submissions while releasing locks when submissions are rejected, cancelled, reversed, or partially skipped.
- **Idempotency Payload Hash & Ledger Integrity**: Enforced canonical `payloadHash` comparison (`409 IDEMPOTENCY_KEY_CONFLICT`), reservation/redemption point-conservation helpers, full-history ledger reconciliation, and index-aligned `.orderBy` pagination queries.
- **Sanitized Health & Admin Diagnostics**: Stripped internal project/database IDs from public `/api/v1/health` (`DiagnosticStatusLabel`) and added admin-only `/api/v1/admin/diagnostics` probing Firestore read/write, composite indexes, Auth readiness, App Check mode, and token revocation config.
- **Container & CI Readiness**: Added `tsconfig.server.json` (`dist-server/server.js`), non-root hardened `Dockerfile`, `.github/workflows/ci.yml`, and dry-run-by-default `scripts/migrate-phase35.ts`.

## 2. Verified Checks (Local Container)
- `npm run lint` (`tsc --noEmit`): passed (`0` errors).
- `npm run lint:rules` (`eslint firestore.rules`): passed (`0` errors).
- `npm run build:server` (`tsc -p tsconfig.server.json`): compiled cleanly into `dist-server/`.
- `npm test`: `26/26` tests passed across `pennyMath`, `appConfig`, `submissionValidator`, `auth`, `vaultEngine`, and `firestore.rules`.
- `fax.DeployRules`: deployed updated `firestore.rules` to database `ai-studio-pennyvault-f914fc28-fe5e-4bb8-b5e5-57358aa23884`.

## 3. Environment Checks Requiring Cloud/CI
- `npm run test:emulator`: configured in `package.json` and `.github/workflows/ci.yml`; not executed locally because Java is not installed in the AI Studio preview container.
- `docker build`: multi-stage `Dockerfile` validated by static inspection; not executed locally because Docker daemon is not installed in the preview container.
