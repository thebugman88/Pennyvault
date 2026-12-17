# AGENTS.md — Permanent Development Instructions

All future AI coding agents and engineers working on the PennyVault repository **MUST** strictly obey the rules below.

## 1. Product & Business Rules (Non-Negotiable)
1. **Brand**: Always brand consistently as **PennyVault** (*"Every Penny Deserves a Second Chance."*).
2. **Visual Identity**: Preserve the dark charcoal (`#111317`, `#181B21`), metallic copper (`#C87A4B`, `#D89060`), bronze (`#9C6B3B`), and emerald green (`#10B981`) aesthetic, plus `Plus Jakarta Sans`, `Public Sans`, and `JetBrains Mono` typography (`tabular-nums` for currency/points).
3. **Balance Cap & Math**:
   - Eligible cards must always be strictly **$0.01 to $2.00** (`1` to `200` integer USD cents).
   - Tier rates: **1–4 cards = 70%**, **5–9 cards = 75%**, **10+ cards = 80%**.
   - Valuation: **100 Penny Points = $1.00** (`1 point = $0.01`).
   - All financial math must use fixed-precision integer hundredths via `/src/lib/pennyMath.ts` (never floating-point dollar arithmetic) and carry forward fractional remainders (`0..99` hundredths) in `/server/services/ledgerService.ts`.
   - Never claim retained platform percentages are guaranteed net profit; always state they are retained *before operating expenses*.

## 2. Phase & Sandbox Boundaries
1. **Do NOT skip phases or fabricate live financial flows**: Keep `isSyntheticTest: true`, `sandboxOnly: true`, and `liveVerificationKillSwitch: true` / `rewardIssuanceKillSwitch: true` enforced until authorized merchant contracts and compliance sign-offs are completed in Phase 4.
2. **Never collect real gift card numbers, PINs, or payment instruments** in synthetic test forms (`PAN_LIKE_PATTERN` must remain enforced on both frontend and Express validators).
3. **Never fabricate merchant partnerships, corporate registrations, deployments, IAM grants, or test passes**.
4. **All legal pages must remain marked `DRAFT`** until reviewed by qualified legal counsel.

## 3. Security & Privacy Mandates
1. **Never hardcode admin email addresses, UIDs, API keys, service account keys, or private secrets** in source code, `firestore.rules`, or documentation.
2. **Server-Enforced Admin & Financial Authority**:
   - All mutations to `/submissions`, `/transactions`, `/ledgerEntries`, `/transactionStateHistory`, `/rateLimits`, `/idempotencyKeys`, `/duplicateRegistry`, `/supportRequests`, `/securityAudits`, `/appConfig`, and `/admins` must execute through the trusted `/api/v1` Express gateway (`server.ts` / `/server/*`) and remain locked (`if false;`) against direct client writes in `firestore.rules`.
   - Administrator roles (`super_admin`, `admin`, `financial_operator`, `fraud_reviewer`, `customer_support`, `read_only_auditor`) must be assigned solely via `/scripts/provision-admin.ts` using Firebase Auth custom claims (`admin: true`, `pvRole`) + `email_verified === true`. `/admins/{uid}` is strictly restriction/metadata state and must **never** be used as a privilege fallback.
3. **Firestore Rules Discipline**:
   - Maintain strict field allowlists (`keys().hasOnly(...)`) and default-deny catch-all rules (`match /{document=**} { allow read, write: if false; }`).
   - Always run `bun run lint:rules` and `bun run test` after modifying `firestore.rules`.
4. **Private Route SEO Exclusion**: Keep `noindex, nofollow` and `robots.txt` `Disallow` on `/dashboard`, `/profile`, `/admin`, and any authenticated account routes.

## 4. Architecture & Code Quality
1. **Node 22 Compatibility & Modular Layout**: Keep pure calculation logic in `/src/lib/`, Express backend modules in `/server/`, explicit `.ts` relative imports with `import type` for types on server-shared modules so `tsx server.ts` and compiled `bun run build:server` (`dist-server/server.js`) execute cleanly in Node 22.
2. **Composite Indexes**: Keep `/firestore.indexes.json` synchronized whenever queries combine equality filters with `orderBy` sorting.
3. **Documentation Sync**: Update `CHANGELOG.md`, `FEATURES.md`, `DATABASE.md`, `SECURITY.md`, `PRODUCTION_READINESS.md`, and `TODO.md` after every future phase.
4. **Verification Before Completion**: Run `bun run lint`, `bun run lint:rules`, `bun run build`, `bun run build:server`, and `bun run test`, and inspect desktop (`1440x900`) and mobile (`390x844`) views in a real browser.

