# Backend API Gateway (`server.ts` & `/server/*`)

## 1. Architecture Summary
PennyVault's trusted backend runs as a modular **Node.js 22 + Express + TypeScript** server (`server.ts`) designed for Google Cloud Run (via multi-stage non-root `Dockerfile`) or local unified full-stack serving on port `3000`.
- **Development Mode (`NODE_ENV !== 'production'`)**: Runs via `tsx server.ts`, handles `/api/v1/*` routes first, isolates unknown `/api/*` requests with structured JSON `404`, and mounts Vite's `middlewareMode: true` for the React SPA.
- **Production Mode (`NODE_ENV === 'production'`)**: Compiled cleanly via `bun run build:server` (`tsconfig.server.json`) into `dist-server/server.js` and started directly on Node 22 with `node dist-server/server.js` (`bun start`, without requiring Bun at runtime), serving `/api/v1/*` and compiled static `dist/` assets with graceful `SIGTERM`/`SIGINT` shutdown.

## 2. Backend Module Layout
```text
server/
├── adapters/
│   ├── firestoreVaultAdapter.ts  # Firebase Admin SDK Firestore transactional adapter (with duplicateRegistry locks)
│   └── inMemoryVaultAdapter.ts   # Mutex-serialized in-memory adapter with atomic rollback snapshots
├── config/
│   ├── env.ts                    # Environment loader (CORS_ALLOWED_ORIGINS, TRUST_PROXY, APP_CHECK_ENFORCEMENT, revocation flag)
│   ├── firebaseAdmin.ts          # Singleton ADC initializeApp + read/write/index/auth diagnostics probes
│   └── rbac.ts                   # 6-role RBAC matrix + strict custom-claims allowlist validation
├── middleware/
│   ├── appCheck.ts               # Optional / enforced Firebase App Check X-Firebase-AppCheck guard
│   ├── auth.ts                   # Strict Bearer ID token + revocation check + restriction-only /admins check
│   ├── errorHandler.ts           # Maps domain, conflict, validation & IAM PERMISSION_DENIED errors to JSON
│   ├── rateLimit.ts              # Proxy-safe bounded in-memory edge burst rate limiter
│   └── requestContext.ts         # UUID requestId, security headers, CORS, timeout, redacted logs
├── routes/v1/
│   ├── index.ts                  # /api/v1 router + App Check + general rate limiting
│   ├── healthRoutes.ts           # Public safe /health & /config
│   ├── authRoutes.ts             # POST /auth/session (revocation checked)
│   ├── submissionRoutes.ts       # Cursor-paginated GET /submissions, POST /submissions, /:id/cancel, /:id/history
│   ├── ledgerRoutes.ts           # GET /merchants, cursor-paginated GET /ledger/me, POST /support
│   └── adminRoutes.ts            # GET /admin/diagnostics, /overview, transition, ledger/adjust, config, audits, rate-limits, integrations
├── services/
│   ├── appConfigService.ts       # Runtime appConfig loader/validator with locked Phase 3.5 kill switches
│   ├── duplicateRegistryService.ts # Deterministic SHA-256 lock keys + Phase 4 keyed HMAC fingerprinting helper
│   ├── healthService.ts          # Public safe health vs privileged diagnostics probe builder
│   ├── integrationService.ts     # Phase 4 merchant/fulfillment readiness descriptors
│   ├── ledgerService.ts          # Pure integer ledger math, reservation/redemption & invariant enforcement
│   ├── rateLimitService.ts       # Rolling window + cooldown evaluator
│   ├── transactionStateMachine.ts # 14-state lifecycle transition validation
│   └── vaultEngine.ts            # Read-before-write atomic transaction orchestrator + canonical payloadHash
└── validators/
    └── submissionValidator.ts    # Full per-card bulk validation + PAN/duplicate rejection
```

## 3. Security Controls Enforced
1. **Custom Claims Only RBAC (`verifyIdTokenStrict`)**: Every protected endpoint verifies the Firebase ID token from `Authorization: Bearer <token>`, checks revocation on sensitive endpoints (`POST /api/v1/auth/session`, `/api/v1/admin/*`), validates `pvRole` against the 6-role allowlist, and checks `/admins/{uid}` strictly as restriction metadata.
2. **CORS, Proxy Trust & Security Headers**: Binds Express `trust proxy` explicitly from `TRUST_PROXY`, enforces restrictive `CORS_ALLOWED_ORIGINS` (including `X-Firebase-AppCheck`), sets `nosniff`, `SAMEORIGIN`, `Referrer-Policy`, and `COOP: same-origin-allow-popups`.
3. **Request Timeouts & Redacted Logs**: Enforces `API_REQUEST_TIMEOUT_MS` (`15000ms` default) and strips emails/tokens/card fields from structured stdout JSON logs.
4. **IAM Restriction Awareness**: If running inside a Starter Tier preview container without GCP IAM permissions for `firebase-admin` Firestore reads/writes, `apiErrorHandler` reports `503 IAM_RESTRICTED` with `X-Request-Id` instead of fabricating success.
