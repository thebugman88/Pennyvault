# Testing & Verification Procedures

## 1. Automated Unit, API Gateway & Security Tests (`bun run test`)
Run all 6 automated test files via locally installed `tsx --test`:
```bash
bun run test
```

### Suites Executed by `bun run test`
1. **`src/lib/pennyMath.test.ts`**: Verifies `$0.01–$2.00` bounds, tier rates (`70%`/`75%`/`80%`), integer rounding, and 100-iteration fractional hundredths carry-forward conservation with zero value loss.
2. **`src/lib/appConfig.test.ts`**: Verifies submission cooldown (`15s`), 24-hour cap (`10`), and TTL metadata cache expiration.
3. **`server/validators/submissionValidator.test.ts`**: Tests individual & 25-card bulk validation, rejection of non-synthetic inputs, >25 cards, `>200` cents, float cents, PAN-like strings, duplicate IDs, and unexpected fields.
4. **`server/middleware/auth.test.ts`**: Tests custom-claim RBAC boundaries across all 6 admin roles + `member`, unknown/malformed/conflicting `pvRole` rejection, `/admins/{uid}` restriction-only evaluation (proving zero fallback escalation), unverified email denial, fail-closed `validateAndApplyConfigPatch()` sandbox kill switches, and `TRUST_PROXY` client IP resolution.
5. **`server/services/vaultEngine.test.ts`**: Tests fractional remainder reconciliation, partial acquisition tier recalculation, 14-state transitions, `409 IDEMPOTENCY_KEY_CONFLICT` on payload swaps, atomic `/duplicateRegistry` cross-user blocking + cancellation/partial-acquisition release + permanent lock after `reward_issued`, reward reservation/redemption conservation, rate limits, concurrency (`Promise.all`), and live Express HTTP checks (`/api/v1/health` safe fields without DB IDs, `401` on `/api/v1/submissions`, `/api/v1/admin/overview`, `/api/v1/admin/diagnostics`).
6. **`firestore.rules.test.ts`**: Verifies removal of `/admins` grant fallback, lock on `/duplicateRegistry` & `/idempotencyKeys`, default-deny catch-all, and strict `/users/{uid}` invariants.

## 2. Firestore Emulator Integration Tests (`/tests/firestore.emulator.test.ts`)
Written with `@firebase/rules-unit-testing`:
```bash
bun run test:emulator
```
Verifies cross-user PII isolation, direct client write locks, `/duplicateRegistry` isolation, `/admins/{uid}` non-fallback enforcement, and revoked registry denial when admin claims are present.
> **Container Environment Note**: Running the local Firebase Firestore Emulator requires Java 21 and `firebase-tools@16.0.0`. Because `java` is not installed inside the AI Studio workspace container, `bun run test:emulator` is configured in `.github/workflows/ci.yml` (invoking `./node_modules/.bin/tsx` rather than unpinned `npx`) for GitHub Actions and local developer execution.

## 3. Static Analysis, Rules Linting & Builds
```bash
bun run lint
bun run lint:rules
bun run build
bun run build:server
```

## 4. Browser Verification Checklist (`playwright-cli`)
Inspect desktop (`1440x900`) and mobile (`390x844`) viewports against live `http://localhost:3000`:
- Verify `/api/v1/health`, `/api/v1/config`, `/api/v1/merchants` return `200` JSON with `X-Request-Id` and security headers, and `/api/v1/admin/diagnostics` returns `401` unauthenticated.
- Verify `/`, `/calculator`, `/trade-in`, `/rewards`, `/admin` (access-restricted state), `/about`, `/contact`, and `/legal/terms-of-service` render cleanly with zero console errors or broken layouts.
