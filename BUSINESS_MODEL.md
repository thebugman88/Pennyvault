# PennyVault Business Model & Unit Economics

## 1. Core Value Proposition
Consumers frequently end up with physical or digital gift cards holding **$2.00 or less**—too small to cover most purchases without split-tender friction. PennyVault provides a dedicated micro-balance recovery workflow that converts leftover balances into stackable **Penny Points**.

## 2. Card Eligibility Limits
- **Minimum Remaining Balance**: `$0.01` (`1` USD cent)
- **Maximum Remaining Balance**: `$2.00` (`200` USD cents)
- **Maximum Cards per Submission Batch**: `25` synthetic cards in Phase 2 sandbox

## 3. Tiered Recovery Rates
Bundling multiple micro-balance cards reduces per-submission overhead, allowing higher user payout rates:

| Eligible Cards in Batch | User Recovery Share | Platform Retained Share (Before Operating Expenses) |
|---|---|---|
| `1–4` cards | `70%` | `30%` |
| `5–9` cards | `75%` | `25%` |
| `10+` cards | `80%` | `20%` |

*Note: PennyVault's retained share covers payment processing, merchant clearing, fraud prevention, infrastructure, and operating expenses. Retained share does not represent guaranteed net profit.*

## 4. Penny Points Valuation
- **Conversion Rate**: `100 Penny Points = $1.00` in reward value (`1 Penny Point = $0.01`).
- **Integer-Cent Precision**:
  - `grossCents = sum(card.balanceCents)`
  - `pennyPoints = Math.round((grossCents * recoveryRatePercent) / 100)`
  - `platformRetainedCents = grossCents - pennyPoints`

### Worked Examples
1. **3 cards totaling $3.00 (`300` cents) at 70%**: `210 Penny Points` (`$2.10` reward value); `90 cents` retained before expenses.
2. **6 cards totaling $7.20 (`720` cents) at 75%**: `540 Penny Points` (`$5.40` reward value); `180 cents` retained before expenses.
3. **10 cards totaling $15.00 (`1,500` cents) at 80%**: `1,200 Penny Points` (`$12.00` reward value); `300 cents` retained before expenses.
