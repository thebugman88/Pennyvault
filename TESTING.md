# Testing & Verification Procedures

## 1. Automated Unit, API Gateway & Rules Tests
Run all automated suites using `npm test` (`tsx --test`):
```bash
npm test
```

### Suites Executed by `npm test`
1. **`src/lib/pennyMath.test.ts`**: Verifies `$0.01–$2.00` bounds, tier rates (`70%`/`75%`/`80%`), integer rounding, and deterministic fractional hundredths carry-forward across batches with zero value loss.
2. **`src/lib/appConfig.test.ts`**: Verifies submission cooldown (`15s`), 24-hour cap (`10`), and TTL metadata cache expiration.
3. **`server/validators/submissionValidator.test.ts`**: Tests individual & 25-card bulk validation, rejection of non-synthetic inputs, >25 cards, `>200` cents, float cents, PAN-like strings, duplicate IDs, and unexpected fields.
4. **`server/services/vaultEngine.test.ts`**: Tests transactional submission creation, fractional remainder reconciliation across batches, partial acquisition tier recalculation, 14-state lifecycle transition enforcement, idempotency replay, rolling-window rate limits, concurrency safety (`Promise.all`), and live Express HTTP checks (`/api/v1/health`, `/api/v1/config`, `/api/v1/merchants`, security headers, `401` on protected endpoints).
5. **`firestore.rules.test.ts`**: Static verification of `firestore.rules` ensuring direct client writes are locked (`if false;`) on `/submissions`, `/ledgerEntries`, `/transactions`, `/rateLimits`, `/idempotencyKeys`, `/supportRequests`, `/admins`, and `/appConfig`, plus strict `/users/{uid}` create invariants.

## 2. Firestore Emulator Integration Tests (`/tests/firestore.emulator.test.ts`)
Written with `@firebase/rules-unit-testing`:
```bash
npm run test:emulator
```
> **Container Environment Note**: Running the local Firebase Firestore Emulator requires a Java JRE (`java`). Because Java is not installed inside the AI Studio workspace container, `tests/firestore.emulator.test.ts` must be executed in a local developer environment or CI runner with Java 17+ and Firebase CLI installed.

## 3. Static Analysis, Rules Linting & Build Verification
```bash
npm run lint
npm run lint:rules
npm run build
```

## 4. Browser Verification Checklist (`playwright-cli`)
Inspect desktop (`1440x900`) and mobile (`390x844`) viewports against live `http://localhost:3000`:
- Verify `/api/v1/health`, `/api/v1/config`, `/api/v1/merchants` return `200` JSON with `X-Request-Id` and security headers.
- Verify `/`, `/calculator`, `/trade-in`, `/rewards`, `/admin` (access-restricted state), `/about`, `/contact`, and `/legal/terms-of-service` render cleanly with zero console errors or broken layouts.
