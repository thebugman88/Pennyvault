# Synthetic Sandbox Boundaries (`SANDBOX.md`)

## 1. Strict Phase 3 Environment Separation
`PENNYVAULT_ENV` defaults to `sandbox`. All Phase 3 workflows operate strictly with synthetic test card records (`isSyntheticTest: true`).

### Strictly Prohibited Inputs
1. Real gift card numbers, barcodes, PANs, PINs, or CVVs (13–19 digit sequences are rejected by `VALIDATION_LIMITS.PAN_LIKE_PATTERN` on both frontend and Express validation middleware).
2. Live payment instruments, bank accounts, or payouts.
3. Unverified or automated bulk credential scraping.

## 2. Safeguard Controls & Kill Switches
Runtime configuration (`appConfig/public`) enforces explicit safety defaults:
- `sandboxOnly: true`
- `liveVerificationKillSwitch: true` (blocks live merchant balance adapters)
- `rewardIssuanceKillSwitch: true` (blocks live commercial reward fulfillment)
- `submissionsSuspended: false` (emergency operational circuit breaker)
- `maintenanceMode: false`

## 3. Synthetic Identifiers
Valid card identifiers must match `^[a-zA-Z0-9_-]{3,40}$` (e.g., `SYNTH-4810`, `CALC-001`). Duplicate synthetic labels within a single batch or across active user submissions are rejected by `/api/v1/submissions`.
