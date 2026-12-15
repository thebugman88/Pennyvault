# PennyVault Business Model & Unit Economics

## 1. Core Value Proposition
Consumers frequently hold gift cards with **$2.00 or less** remaining—too small for single-tender checkout. PennyVault aggregates these micro-balances into stackable **Penny Points**.

## 2. Card Eligibility Limits
- **Minimum Remaining Balance**: `$0.01` (`1` USD cent)
- **Maximum Remaining Balance**: `$2.00` (`200` USD cents)
- **Maximum Cards per Submission Batch**: `25` synthetic cards in Phase 3 sandbox

## 3. Tiered Recovery Rates
| Eligible Cards in Batch | User Recovery Share | Platform Retained Share (Before Operating Expenses) |
|---|---|---|
| `1–4` cards | `70%` | `30%` |
| `5–9` cards | `75%` | `25%` |
| `10+` cards | `80%` | `20%` |

*Note: PennyVault's retained share covers payment processing, merchant clearing, fraud prevention, infrastructure, and operating expenses. Retained share does not represent guaranteed net profit.*

## 4. Fixed-Precision Penny Points Valuation (`src/lib/pennyMath.ts`)
- **Conversion Rate**: `100 Penny Points = $1.00` (`1` whole Penny Point = `$0.01` = `100` hundredths).
- **Integer-Hundredths Carry-Forward Math**:
  - `exactPointsHundredths = grossCents * recoveryRatePercent`
  - `totalAvailableHundredths = exactPointsHundredths + priorRemainderHundredths`
  - `pennyPoints = Math.floor(totalAvailableHundredths / 100)`
  - `fractionalRemainderHundredths = totalAvailableHundredths % 100`
  - Remainders (`0..99` hundredths) carry forward deterministically across `reward_issuance` ledger entries so fractional sub-cent value is never lost or inflated.

### Worked Examples (With Zero Prior Remainder)
1. **3 cards totaling $3.00 (`300` cents) at 70%**: `210` Penny Points (`$2.10` value), `0/100` remainder; `90` cents retained before expenses.
2. **1 card at `$0.01` (`1` cent) at 70%**: `0` whole Penny Points issued now + `70/100` remainder carried forward (`exactPointsHundredths = 70`). Submitting a second `$0.01` card adds `70/100 + 70/100 = 140/100` -> `1` Penny Point issued + `40/100` remainder carried forward.
3. **10 cards totaling $15.00 (`1,500` cents) at 80%**: `1,200` Penny Points (`$12.00` value), `0/100` remainder; `300` cents retained before expenses.
