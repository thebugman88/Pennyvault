# Compliance & Legal Readiness Overview

> **Important Notice**: PennyVault is in **Phase 2 Pre-Launch Development**. Nothing in this repository constitutes legal advice, regulatory licensing, or a live commercial financial service.

## 1. Draft Policy Suite (14 Policies)
All 14 draft policy views are accessible under `/legal/*` (`src/lib/legalPolicies.ts` and `src/components/LegalPage.tsx`):
1. Terms of Service (`/legal/terms-of-service`)
2. Privacy Policy (`/legal/privacy-policy`)
3. Cookie Policy (`/legal/cookie-policy`)
4. Acceptable Use Policy (`/legal/acceptable-use`)
5. Gift Card Submission Policy (`/legal/gift-card-submission`)
6. Ownership Declaration (`/legal/ownership-declaration`) — explicitly states it **does not waive consumer rights or eliminate PennyVault's legal obligations**
7. Fraud Prevention Policy (`/legal/fraud-prevention`)
8. Rewards and Redemption Policy (`/legal/rewards-redemption`)
9. Refund and Reversal Policy (`/legal/refund-reversal`)
10. Dispute Resolution Policy (`/legal/dispute-resolution`)
11. Account Deletion Policy (`/legal/account-deletion`)
12. Data Retention Policy (`/legal/data-retention`)
13. Electronic Signature Agreement (`/legal/electronic-signature`)
14. Accessibility Statement (`/legal/accessibility`)

## 2. Pre-Launch Compliance Milestones (Required Before Phase 4)
- **Legal Counsel Review**: Replace all `DRAFT` notices after qualified legal counsel finalizes jurisdiction, arbitration/dispute clauses, gift card escheatment rules, and consumer disclosures.
- **Stored-Value & Money Transmitter Assessment**: Obtain legal determination regarding closed-loop vs. open-loop stored value, state gift card regulations, and FinCEN/AML applicability.
- **Merchant Terms Review**: Ensure any future merchant clearing integration operates strictly under written authorization rather than unauthorized scraping or resale.
- **PCI / Credential Handling**: Do not ingest real payment instruments until encrypted server-side tokenization and appropriate security audits are completed.
