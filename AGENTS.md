# AGENTS.md — Permanent Development Instructions

All future AI coding agents and engineers working on the PennyVault repository **MUST** strictly obey the rules below.

## 1. Product & Business Rules (Non-Negotiable)
1. **Brand**: Always brand consistently as **PennyVault** (*"Every Penny Deserves a Second Chance."*).
2. **Visual Identity**: Preserve the dark charcoal (`#111317`, `#181B21`), metallic copper (`#C87A4B`, `#D89060`), bronze (`#9C6B3B`), and emerald green (`#10B981`) aesthetic, plus `Plus Jakarta Sans`, `Public Sans`, and `JetBrains Mono` typography (`tabular-nums` for currency/points).
3. **Balance Cap & Math**:
   - Eligible cards must always be strictly **$0.01 to $2.00** (`1` to `200` integer USD cents).
   - Tier rates: **1–4 cards = 70%**, **5–9 cards = 75%**, **10+ cards = 80%**.
   - Valuation: **100 Penny Points = $1.00** (`1 point = $0.01`).
   - All financial math must use integer cents via `/src/lib/pennyMath.ts` (never floating-point dollar arithmetic).
   - Never claim retained platform percentages are guaranteed net profit; always state they are retained *before operating expenses*.

## 2. Phase & Sandbox Boundaries
1. **Do NOT skip phases or fabricate live financial flows**: Until authorized merchant APIs and backend compliance infrastructure are explicitly scoped and built, keep `isSyntheticTest: true` enforced in both client services and `firestore.rules`.
2. **Never collect real gift card numbers, PINs, or payment instruments** in synthetic test forms.
3. **Never fabricate merchant partnerships, corporate registrations, licenses, or regulatory approvals**.
4. **All legal pages must remain marked `DRAFT`** until reviewed by qualified legal counsel. Ownership declarations must explicitly preserve PennyVault's legal obligations and non-waivable consumer rights.

## 3. Security & Privacy Mandates
1. **Never hardcode admin email addresses, API keys, service account keys, or private secrets** in source code, `firestore.rules`, or documentation.
2. **Server-Enforced Admin Control**: Administrator privileges must rely solely on Firebase Auth custom claims (`request.auth.token.admin == true`) and restricted `/admins/{uid}` documents with `email_verified == true`.
3. **Firestore Rules Discipline**:
   - Every collection must use strict field allowlists (`keys().hasOnly(...)`) and default-deny catch-all rules (`match /{document=**} { allow read, write: if false; }`).
   - Validate all financial math invariants and `request.time` timestamps server-side in `firestore.rules`.
   - Always run `npx eslint firestore.rules` and `npx tsx --test firestore.rules.test.ts` after modifying `firestore.rules`.
4. **Private Route SEO Exclusion**: Keep `noindex, nofollow` and `robots.txt` `Disallow` on `/dashboard`, `/profile`, `/admin`, and any future authenticated account routes. Never treat `robots.txt` or `noindex` as an access control substitute.

## 4. Architecture & Code Quality
1. **Preserve Modular Structure**: Keep pure calculation logic in `/src/lib/`, Firestore access in `/src/lib/firestoreService.ts`, and shared validation bounds in `/src/lib/validationConstants.ts` and `/src/lib/appConfig.ts`.
2. **Avoid Unindexed Query Failures**: Do not chain `where(...)` + `orderBy(...)` on distinct fields unless matching composite indexes are deployed and verified in Firebase.
3. **Documentation Sync**: Update `CHANGELOG.md`, `FEATURES.md`, `DATABASE.md`, `SECURITY.md`, `PRODUCTION_READINESS.md`, and `TODO.md` after every future development phase.
4. **Verification Before Completion**: Run `npm run lint`, `npm run build`, `npx eslint firestore.rules`, and all `node:test` suites (`*.test.ts`), and inspect rendered desktop (`1440x900`) and mobile (`390x844`) layouts in a real browser.
