# External Integrations Status

## 1. Active Platform Services
- **Firebase Authentication**: Active for Google Sign-In (`firebase/auth`), enforcing verified email sessions.
- **Cloud Firestore**: Active for user profiles, synthetic submissions, immutable Points Ledger entries, policy acceptances, support requests, security audit records, and runtime config (`firebase/firestore`).
- **Firebase App Check (Ready / Optional)**: Implemented in `src/lib/appCheck.ts` using `ReCaptchaV3Provider`; activates automatically once `VITE_FIREBASE_APPCHECK_SITE_KEY` is provided.

## 2. Simulated / Not Yet Connected
- **Gift Card Balance Verification APIs**: **Not connected.** No live merchant or card-network balance queries exist.
- **Merchant Clearing & Gift Card Aggregators**: **Not connected.** Items in `src/lib/syntheticCatalog.ts` and `/supported-cards` are placeholder sandbox examples only.
- **Digital Reward Fulfillment Vendors**: **Not connected.** Items on `/rewards` are preview catalog placeholders.
- **Payment Processors / Payout Rails**: **Not connected.** No cash disbursement or commercial settlement occurs.
- **Generative AI APIs**: **Not active.** `@google/genai` is present in starter dependencies, and `GEMINI_API_KEY` is reserved in `.env.example`, with zero active LLM endpoints in Phase 2.
