# Privacy Architecture & Data Handling

## 1. Data Minimization Principles
PennyVault collects only the minimum information required to operate authenticated sandbox accounts:
- **Account Identity**: Firebase Auth `uid`, `displayName`, verified `email`, and optional `photoURL`.
- **User Preferences**: `preferredRewardCategory` (`retail`, `dining`, `digital`, `charity`) and `emailNotifications`.
- **Sandbox Activity**: Synthetic submission metadata (`mode`, synthetic merchant labels, balance cents up to `$2.00`), ledger entries, draft policy acceptance timestamps, and voluntary support tickets.

## 2. Explicit Prohibited Data (Phase 2)
PennyVault **must never** collect, store, or transmit:
- Real gift card numbers, barcodes, PINs, or security codes.
- Credit card, debit card, bank account, or government identification numbers.
- Unrelated third-party tracking profiles or advertising cookies.

## 3. Access Isolation & Consent Tracking
- **Firestore Ownership Rules**: User profiles, submissions, ledger transactions, policy acceptances, and support tickets are readable only by the owning UID or verified administrators.
- **Draft Policy Consent Logging**: Signed-in users testing `/legal/*` pages can log timestamped records in `/policyAcceptances` bound to `policyKey` and `policyVersion`.
- **Account Deletion & Retention**: Draft procedures are documented in `/legal/account-deletion` and `/legal/data-retention`, pending formal counsel review before launch.
