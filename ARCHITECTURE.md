# Architecture Overview

## 1. Technology Stack
- **Frontend**: React 19, TypeScript, Vite 8, Tailwind CSS v4, `motion`, `lucide-react`
- **Backend API Gateway**: Node.js 22 native TypeScript execution (`server.ts`), Express 4, `cors`, `firebase-admin` (ADC)
- **Database & Identity**: Firebase Authentication (Google Sign-In + Custom Claims RBAC) & Cloud Firestore (Named Enterprise/Native database + composite indexes)
- **Testing & Rules Validation**: `tsx --test` (`node:test`), `@firebase/eslint-plugin-security-rules`, `@firebase/rules-unit-testing`
- **Containerization**: Multi-stage Node 22 Cloud Run `Dockerfile`

## 2. Repository Directory Structure
```text
/
├── server.ts                       # Unified Express API gateway + Vite dev / prod static server (port 3000)
├── server/
│   ├── adapters/                   # FirestoreVaultAdapter & InMemoryVaultAdapter
│   ├── config/                     # env.ts, firebaseAdmin.ts (ADC), rbac.ts
│   ├── middleware/                 # requestContext.ts, auth.ts, rateLimit.ts, errorHandler.ts
│   ├── routes/v1/                  # healthRoutes, authRoutes, submissionRoutes, ledgerRoutes, adminRoutes
│   ├── services/                   # vaultEngine, ledgerService, transactionStateMachine, rateLimitService, appConfigService, integrationService, healthService
│   └── validators/                 # submissionValidator.ts + unit tests
├── scripts/
│   └── provision-admin.ts          # Owner-operated CLI for RBAC custom claims & /admins/{uid}
├── src/
│   ├── components/                 # LandingPage, TradeInPage, UserDashboard, AdminDashboard, RewardCalculator, RewardsPage, ProfileSettingsPage, InfoPages, LegalPage, AppShell, ErrorBoundary, PennyVaultLogo
│   ├── contexts/AuthContext.tsx    # Auth, profile, submissions, transactions, ledgerEntries, backendSession
│   ├── lib/                        # apiClient.ts, firestoreService.ts, pennyMath.ts, appConfig.ts, validationConstants.ts, seo.ts, syntheticCatalog.ts, infoContent.ts, legalPolicies.ts, metadataCache.ts, appCheck.ts
│   └── types/pennyvault.ts         # Shared frontend/backend TypeScript domain interfaces
├── tests/
│   └── firestore.emulator.test.ts  # @firebase/rules-unit-testing integration suite (requires Java)
├── firestore.rules                 # Server-authoritative hardened Firestore security rules
├── firestore.indexes.json          # Composite Firestore indexes
├── firebase.json                   # Rules, indexes, and emulator configuration
├── firebase-blueprint.json         # Formal entity & collection schema definitions
├── Dockerfile & .dockerignore      # Cloud Run container build
└── vite.config.ts                  # Vite SPA build + SEO robots.txt/sitemap.xml generation
```

## 3. Request & Data Authority Flow
1. Public discovery (`/`, `/about`, `/calculator`, `/rewards`, `/legal/*`) renders immediately with route-specific SEO metadata and `index, follow` directives; private views (`/dashboard`, `/profile`, `/admin`) enforce `noindex, nofollow`.
2. Authenticated members obtain a Firebase ID token via Google Sign-In (`email_verified === true`), attach it via `src/lib/apiClient.ts` (`Authorization: Bearer <token>`), and submit batches to `POST /api/v1/submissions`.
3. `server.ts` validates every card in `cards[]`, checks rolling-window rate limits + idempotency keys, executes atomic Firestore transactions through `vaultEngine.ts`, and updates `/submissions`, `/ledgerEntries`, `/transactionStateHistory`, `/securityAudits`, and `/users/{uid}`.
4. Direct client writes to financial, submission, rate-limit, ledger, and governance collections are blocked (`if false;`) by `firestore.rules`.
