# Synthetic Sandbox Boundaries (`SANDBOX.md`)

## 1. Strict Phase 3.5 Environment Separation
`PENNYVAULT_ENV` defaults to `sandbox`. All Phase 3.5 workflows operate strictly with synthetic test card records (`isSyntheticTest: true`).

### Strictly Prohibited Inputs
1. Real gift card numbers, barcodes, PANs, PINs, or CVVs (13–19 digit sequences are rejected by `VALIDATION_LIMITS.PAN_LIKE_PATTERN` on both frontend and Express validation middleware).
2. Live payment instruments, bank accounts, or payouts.
3. Unverified or automated bulk credential scraping.

## 2. Fail-Closed Kill Switches
Runtime configuration (`appConfig/public`) and `validateAndApplyConfigPatch()` lock safety controls throughout the Sandbox phase — attempts to set any of the three flags to `false` via `PATCH /api/v1/admin/config` are rejected with HTTP `400`:
- `sandboxOnly: true` *(LOCKED)*
- `liveVerificationKillSwitch: true` *(LOCKED — blocks live merchant balance adapters)*
- `rewardIssuanceKillSwitch: true` *(LOCKED — blocks live commercial reward fulfillment)*
- `submissionsSuspended: false` *(toggleable by `super_admin`)*
- `maintenanceMode: false` *(toggleable by `super_admin`)*

## 3. Synthetic Identifiers & Atomic Locks
Valid card identifiers must match `^[a-zA-Z0-9_-]{3,40}$` (e.g., `SYNTH-4810`, `CALC-001`). Duplicate synthetic labels are blocked within a single batch and atomically across batches/users via `/duplicateRegistry/{registryKey}` (`dup_${environment}_${sha256_24}`) while active or `reward_issued` (released automatically on `cancelled`, `rejected`, or unacquired partial-batch cards).
