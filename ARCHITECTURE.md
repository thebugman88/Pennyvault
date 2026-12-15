# Architecture Overview

## 1. Technology Stack
- **Frontend Framework**: React 19 + TypeScript (`strict` / bundler resolution)
- **Build Tool**: Vite 8 (`vite.config.ts`) with Tailwind CSS v4 (`@tailwindcss/vite`)
- **Animation & Icons**: `motion` (`motion/react`) and `lucide-react`
- **Backend-as-a-Service**: Firebase v13 (Firebase Authentication + Cloud Firestore + optional Firebase App Check)
- **Testing & Rule Verification**: Node built-in test runner via `tsx --test` and `@firebase/eslint-plugin-security-rules`

## 2. Directory Structure
```text
/
├── public/
│   ├── favicon.svg               # Copper/charcoal SVG brand icon
│   ├── manifest.webmanifest      # Web app manifest
│   ├── robots.txt                # Default crawl directives
│   └── sitemap.xml               # Default public route sitemap
├── src/
│   ├── assets/images/            # Generated visual assets copied to dist/
│   ├── components/
│   │   ├── AdminDashboard.tsx    # Admin review queue, KPIs, user table, cursor pagination
│   │   ├── AppShell.tsx          # 3-zone desktop header, mobile bottom nav, structured footer
│   │   ├── ErrorBoundary.tsx     # Top-level React error boundary
│   │   ├── InfoPages.tsx         # 8 public informational pages + support request form
│   │   ├── LandingPage.tsx       # Public landing page with tier overview & CTAs
│   │   ├── LegalPage.tsx         # 14 draft policy views + versioned acknowledgement flow
│   │   ├── PennyVaultLogo.tsx    # Inline SVG vault-and-penny brand logo
│   │   ├── ProfileSettingsPage.tsx # Account preferences and sign-out
│   │   ├── RewardCalculator.tsx  # Interactive single/bulk recovery estimator
│   │   ├── RewardsPage.tsx       # Upcoming digital reward catalog preview
│   │   ├── TradeInPage.tsx       # Individual & bulk synthetic card submission flow
│   │   └── UserDashboard.tsx     # Points KPIs, daily quota, history, and Points Ledger
│   ├── contexts/
│   │   └── AuthContext.tsx       # Firebase Auth state, profile, submissions, transactions, admin flag
│   ├── lib/
│   │   ├── appCheck.ts           # Optional Firebase App Check (ReCaptchaV3Provider) initializer
│   │   ├── appConfig.ts          # Runtime parameters, throttling logic, page sizes
│   │   ├── appConfig.test.ts     # Unit tests for throttling & metadata cache
│   │   ├── firebase.ts           # Firebase app, auth, Firestore initialization & error mapping
│   │   ├── firestoreService.ts   # Firestore CRUD, batch commits, pagination, and subscriptions
│   │   ├── infoContent.ts        # Public info copy, FAQs, roadmap milestones
│   │   ├── legalPolicies.ts      # 14 draft legal policies with version tracking
│   │   ├── metadataCache.ts      # Client-side TTL cache for non-sensitive public metadata
│   │   ├── pennyMath.ts          # Integer-cent tier & Penny Points calculation engine
│   │   ├── pennyMath.test.ts     # Unit tests for recovery calculation invariants
│   │   ├── seo.ts                # Clean path routing, dynamic SEO meta, JSON-LD, noindex enforcement
│   │   ├── syntheticCatalog.ts   # Synthetic test gift cards and preview rewards
│   │   └── validationConstants.ts # Shared bounds, ID patterns, and enum definitions
│   ├── types/
│   │   └── pennyvault.ts         # Core TypeScript domain types
│   ├── App.tsx                   # Path-based SPA router & AnimatePresence view switcher
│   ├── index.css                 # Tailwind v4 import & custom font tokens
│   └── main.tsx                  # React root mount
├── DRAFT_firestore.rules         # Pre-deployment rules source copy
├── firestore.rules               # Active deployed Firestore security rules
├── firestore.rules.test.ts       # Automated adversarial rules invariant test suite
├── firebase-blueprint.json       # Formal Firestore entity & collection schema blueprint
├── firebase-applet-config.json   # Provisioned Firebase client config
├── security_spec.md              # Security invariants & "Dirty Dozen" threat spec
└── vite.config.ts                # Vite plugins including SEO file generation & asset bundling
```

## 3. Routing & SEO Boundary
`src/App.tsx` and `src/lib/seo.ts` implement clean path-based SPA routing using `window.history.pushState` and `popstate` (preserving backward compatibility with legacy `?view=` or `#hash` URLs).
- **Public Routes (`index, follow`)**: `/`, `/about`, `/how-it-works`, `/calculator`, `/trade-in`, `/rewards`, `/supported-cards`, `/penny-points`, `/security-trust`, `/faq`, `/coming-soon`, `/contact`, and `/legal/*`.
- **Private Routes (`noindex, nofollow`)**: `/dashboard`, `/profile`, and `/admin`.
