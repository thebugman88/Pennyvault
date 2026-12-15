# Financial Ledger, Precision Math & State Machine (`FINANCIAL_LEDGER.md`)

## 1. Fixed-Precision Fractional Remainder Math
PennyVault prevents floating-point rounding drift across any combination of eligible card balances (`$0.01` to `$2.00`) and tier percentages (`70%`, `75%`, `80%`):
- Every calculation runs strictly in **integer hundredths of a Penny Point** (`1` whole Penny Point = `100` hundredths = `$0.01`).
- Formula:
  ```text
  exactPointsHundredths = grossCents * recoveryRatePercent
  totalAvailableHundredths = exactPointsHundredths + priorRemainderHundredths
  pennyPoints = Math.floor(totalAvailableHundredths / 100)
  nextFractionalRemainderHundredths = totalAvailableHundredths % 100
  ```
- Carry-forward guarantee: Fractional hundredths (`0..99`) remain stored on `/users/{uid}.fractionalRemainderHundredths` and apply automatically on subsequent `reward_issuance` credits so **zero value is ever dropped or inflated**.

## 2. Append-Only Ledger Accounting (`/ledgerEntries/{entryId}`)
Summary fields on `/users/{uid}` (`availablePoints`, `pendingPoints`, `reservedPoints`, `redeemedPoints`, `reversedPoints`, `fractionalRemainderHundredths`) are derived strictly inside atomic transactions that append immutable `/ledgerEntries` documents.

| Entry Type | Effect |
|---|---|
| `pending_reward` | Credits `pendingPoints` when a synthetic batch enters `pending_verification`. |
| `reward_issuance` | Releases `pendingPointsReserved` from `pendingPoints`, credits `availablePoints`, and updates `fractionalRemainderHundredths`. |
| `reward_reservation` | Moves points from `availablePoints` to `reservedPoints` (Phase 4 fulfillment reserve). |
| `reward_redemption` | Moves points from `reservedPoints` to `redeemedPoints`. |
| `reward_cancellation` | Releases `pendingPointsReserved` from `pendingPoints` upon `cancelled` or `rejected`. |
| `reward_reversal` | Deducts `availablePoints` (non-negative invariant enforced) and increments `reversedPoints`. |
| `admin_adjustment` | Audited +/- available points adjustment requiring `ledger:reverse` RBAC permission and idempotency key. |

## 3. 14-State Transaction Lifecycle
Every submission progresses exclusively through validated edges in `server/services/transactionStateMachine.ts`:
1. `draft` -> `submitted`, `cancelled`
2. `submitted` -> `pending_verification`, `rejected`, `cancelled`
3. `pending_verification` -> `balance_verified`, `pending_acquisition`, `acquired`, `flagged_for_fraud`, `rejected`, `cancelled`
4. `balance_verified` -> `pending_acquisition`, `acquired`, `flagged_for_fraud`, `rejected`, `cancelled`
5. `pending_acquisition` -> `acquired`, `flagged_for_fraud`, `rejected`, `cancelled`
6. `acquired` -> `pending_liquidation`, `liquidated`, `reward_issued`, `disputed`
7. `pending_liquidation` -> `liquidated`, `reward_issued`, `disputed`
8. `liquidated` -> `reward_issued`, `disputed`
9. `reward_issued` -> `disputed`, `reversed`
10. `flagged_for_fraud` -> `pending_verification`, `rejected`
11. `disputed` -> `reward_issued`, `reversed`
12. `rejected` *(terminal)*
13. `cancelled` *(terminal)*
14. `reversed` *(terminal)*

### Partial Acquisition Tier Recalculation
If an operator acquires only a subset of cards (`acquiredCardIndices`), `vaultEngine.ts` recalculates gross cents, recovery tier (`1–4: 70%`, `5–9: 75%`, `10+: 80%`), and Penny Points **strictly from the acquired cards**, adjusting any difference against `pendingPointsReserved` so reconciled user balances remain exact.
