# PennyVault

**Tagline:** *Every Penny Deserves a Second Chance.*

PennyVault is a micro-balance gift card recovery platform designed to give people value for unwanted gift cards containing remaining balances of **$2.00 or less** instead of throwing them away.

> **Current Stage — Phase 2 (Documentation, Security, SEO & Legal Foundation)**
> PennyVault operates exclusively in **Synthetic Sandbox Mode**. Do **not** submit real gift card numbers, PINs, or payment credentials. Real card acquisition, live balance verification, merchant clearing, and live reward payouts are not yet implemented.

---

## Key Capabilities (Implemented vs. Simulated)

### Working Foundation Features
- **Public Landing Experience & Calculator (`/`, `/calculator`)**: Explains the $2.00 cap, recovery tiers (`70%` / `75%` / `80%`), and interactive unit-economics math (`100 Penny Points = $1.00`).
- **Google Authentication (`/dashboard`, `/profile`)**: Firebase Authentication via Google Sign-In with verified email enforcement.
- **User Vault Dashboard (`/dashboard`)**: Displays Available Penny Points, Pending Points, Lifetime Recovered Value, daily sandbox quota, submission history, and immutable Points Ledger records.
- **Individual & Bulk Synthetic Trade-In (`/trade-in`)**: Validates balances (`$0.01–$2.00`), enforces 1–25 card batch limits, applies cooldown/daily throttling, and persists synthetic batches to Cloud Firestore.
- **Administrator Operations Console (`/admin`)**: Restricted via Firebase Auth custom claims (`admin: true`) and `/admins/{uid}` registry; supports cursor-paginated review, atomic approval/rejection, ledger credits, and security audit logging.
- **SEO & Public Information Routes**: Dynamic titles, canonical URLs, JSON-LD, `sitemap.xml`, `robots.txt` (`noindex, nofollow` on private routes), 8 public informational pages, and 14 draft policy pages with versioned consent logging.

### Simulated / Upcoming Functionality
- **Synthetic Card Catalog (`/supported-cards`)**: Placeholder merchant names only; zero live merchant partnerships or API integrations exist.
- **Upcoming Rewards Preview (`/rewards`)**: Preview catalog of digital rewards; live redemption is disabled.
- **Draft Legal Policies (`/legal/*`)**: All 14 policies are labeled `DRAFT` pending formal review by qualified legal counsel.

---

## Quick Start (Local Development)

1. Install dependencies:
   ```bash
   npm install
   ```
2. Review `.env.example` and configure optional `VITE_SITE_URL` or `VITE_FIREBASE_APPCHECK_SITE_KEY` (never commit secrets).
3. Start the development server on port `3000`:
   ```bash
   npm run dev
   ```
4. Verify TypeScript, Firestore rules linting, and unit tests:
   ```bash
   npm run lint
   npx eslint firestore.rules
   npx tsx --test src/lib/pennyMath.test.ts src/lib/appConfig.test.ts firestore.rules.test.ts
   ```
5. Create a production bundle:
   ```bash
   npm run build
   ```

---

## Documentation Index

- [`AGENTS.md`](./AGENTS.md) — Permanent instructions for AI coding agents
- [`ARCHITECTURE.md`](./ARCHITECTURE.md) — System design, directory layout, and routing
- [`DATABASE.md`](./DATABASE.md) — Firestore collections, schemas, and index strategy
- [`SECURITY.md`](./SECURITY.md) — Security controls, rules invariants, and admin setup
- [`API.md`](./API.md) — Client-side Firestore services & planned backend boundaries
- [`BUSINESS_MODEL.md`](./BUSINESS_MODEL.md) — Tier math, points valuation, and unit economics
- [`ROADMAP.md`](./ROADMAP.md) & [`TODO.md`](./TODO.md) — Phased execution roadmap
- [`PRODUCTION_READINESS.md`](./PRODUCTION_READINESS.md) — Launch blockers and checklist
