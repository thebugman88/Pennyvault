# External Integrations Status

## 1. Active Platform Services
- **Firebase Authentication (`firebase/auth` & `firebase-admin/auth`)**: Active for Google Sign-In (`email_verified === true`), ID token verification (`/api/v1/*`), and custom-claim RBAC.
- **Cloud Firestore (`firebase/firestore` & `firebase-admin/firestore`)**: Client real-time listeners + server-authoritative transactional adapters (`/api/v1/*`, IAM-dependent in preview).
- **Firebase App Check (Ready / Optional)**: `ReCaptchaV3Provider` integration in `src/lib/appCheck.ts` activated when `VITE_FIREBASE_APPCHECK_SITE_KEY` is set.

## 2. Phase 4 Integration Readiness Descriptors (`server/services/integrationService.ts`)
Exposed via `GET /api/v1/merchants` and `GET /api/v1/admin/integrations`:
- **Authorized Merchant Balance Adapter (`merchant-balance-gateway`)**: `awaiting_merchant_agreement`, `liveEnabled: false`, `killSwitchEngaged: true`.
- **Micro-Balance Clearing & Acquisition (`card-liquidation-clearing`)**: `awaiting_merchant_agreement`, `liveEnabled: false`, `killSwitchEngaged: true`.
- **Digital Reward Catalog Fulfillment (`digital-reward-fulfillment`)**: `architecture_ready_sandbox_only`, `liveEnabled: false`, `killSwitchEngaged: true`.
- **Synthetic Test Merchant Directory (`synthetic-catalog-compatibility`)**: Active sandbox catalog (`8` synthetic placeholder profiles).
- **Generative AI APIs**: **Not active.** `@google/genai` is unused; no LLM API calls exist in Phases 1–3.
