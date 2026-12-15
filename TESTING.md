# Testing & Verification Procedures

## 1. Automated Unit & Security Rule Tests
Run all automated tests using Node's native test runner via `tsx`:
```bash
npx tsx --test src/lib/pennyMath.test.ts src/lib/appConfig.test.ts firestore.rules.test.ts
```

### What Is Covered
- **`src/lib/pennyMath.test.ts`**: Verifies `$0.01–$2.00` bounds, rejection of `<= 0` and `> 200` cents, tier thresholds (`70%` for 1–4, `75%` for 5–9, `80%` for 10+), integer rounding, and `pennyPoints + platformRetainedCents === grossCents`.
- **`src/lib/appConfig.test.ts`**: Verifies `checkSubmissionThrottle` cooldown enforcement (`15s`), 24-hour cap (`10` submissions), rolling window expiration, and `metadataCache` TTL behavior.
- **`firestore.rules.test.ts`**: Static verification of `firestore.rules` (default-deny catch-all, custom claims check, zero hardcoded emails, coverage of new collections) plus simulated "Dirty Dozen" adversarial payloads including the integer rounding bypass check.

## 2. Static Checks & Build Verification
```bash
npm run lint
npm run build
npx eslint firestore.rules
```

## 3. Manual & Browser Verification Checklist
Verify on both desktop (`1440x900`) and mobile (`390x844`):
1. **Public SEO Routes**: Confirm `/`, `/about`, `/how-it-works`, `/faq`, `/contact`, `/supported-cards`, `/penny-points`, `/security-trust`, `/coming-soon`, `/calculator`, `/trade-in`, `/rewards`, and `/legal/*` update `document.title`, `<link rel="canonical">`, and `meta[name="robots"]` (`index, follow`).
2. **Private SEO Exclusion**: Confirm `/dashboard`, `/profile`, and `/admin` dynamically set `meta[name="robots"]` to `noindex, nofollow` and are listed under `Disallow:` in `/robots.txt` and excluded from `/sitemap.xml`.
3. **Interactive Calculator**: Test 1, 5, and 10+ cards at `$2.00` max and confirm rate shifts (`70%`, `75%`, `80%`) and error handling above `$2.00`.
4. **Authentication & Firestore**: Sign in with Google, submit individual and bulk synthetic cards, cancel a pending item, update profile preferences, acknowledge a draft legal policy, and submit a support request.
5. **Admin Flow (requires custom claim `admin: true` or `/admins/{uid}`)**: Open `/admin`, approve/reject a synthetic submission, confirm Points Ledger entry appears on `/dashboard`, and confirm non-admins see the access restricted screen.
