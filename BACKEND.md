# Backend API Gateway (`server.ts` & `/server/*`)

## 1. Architecture Summary
PennyVault's trusted backend runs as a modular **Node.js 22 + Express + TypeScript** server (`server.ts`) designed for Google Cloud Run (via `Dockerfile`) or local unified full-stack serving on port `3000`.
- **Development Mode (`NODE_ENV !== 'production'`)**: Express handles `/api/v1/*` routes first, isolates unknown `/api/*` requests with structured JSON `404`, and mounts Vite's `middlewareMode: true` for the React SPA.
- **Production Mode (`NODE_ENV === 'production'`)**: Runs directly via `node server.ts` (Node 22 native TypeScript type stripping), serving `/api/v1/*` and compiled static `dist/` assets with clean SPA fallback routing.

## 2. Backend Module Layout
```text
server/
├── adapters/
│   ├── firestoreVaultAdapter.ts  # Firebase Admin SDK Firestore transactional adapter
│   └── inMemoryVaultAdapter.ts   # Mutex-serialized in-memory adapter for unit/HTTP tests
├── config/
│   ├── env.ts                    # Environment loader + firebase-applet-config.json fallback
│   ├── firebaseAdmin.ts          # Singleton ADC initializeApp + named Firestore DB instance
│   └── rbac.ts                   # 6-role RBAC permission matrix + member defaults
├── middleware/
│   ├── auth.ts                   # Bearer ID token verification + RBAC permission enforcement
│   ├── errorHandler.ts           # Maps domain & IAM PERMISSION_DENIED errors to structured JSON
│   ├── rateLimit.ts              # Fast in-memory edge burst rate limiter
│   └── requestContext.ts         # UUID requestId, security headers, CORS, timeout, redacted logs
├── routes/v1/
│   ├── index.ts                  # /api/v1 router + general rate limiting
│   ├── healthRoutes.ts           # /health & /config
│   ├── authRoutes.ts             # POST /auth/session
│   ├── submissionRoutes.ts       # GET/POST /submissions, POST /:id/cancel, GET /:id/history
│   ├── ledgerRoutes.ts           # GET /merchants, GET /ledger/me, POST /support
│   └── adminRoutes.ts            # GET /admin/overview, transition, ledger/adjust, config, audits, rate-limits, integrations
├── services/
│   ├── appConfigService.ts       # Runtime appConfig loader/updater with kill switches
│   ├── healthService.ts          # Firebase Admin Auth + Firestore IAM connectivity probe
│   ├── integrationService.ts     # Phase 4 merchant/fulfillment readiness descriptors
│   ├── ledgerService.ts          # Pure integer ledger math & invariant enforcement
│   ├── rateLimitService.ts       # Rolling window + cooldown evaluator
│   ├── transactionStateMachine.ts # 14-state lifecycle transition validation
│   └── vaultEngine.ts            # Authoritative read-before-write transactional orchestrator
└── validators/
    └── submissionValidator.ts    # Full per-card bulk validation + PAN/duplicate rejection
```

## 3. Security Controls Enforced
1. **Authentication (`verifyIdToken`)**: Every protected endpoint verifies the Firebase ID token from `Authorization: Bearer <token>` and requires `email_verified === true` on mutating/privileged endpoints.
2. **CORS & Security Headers**: Restrictive `CORS_ALLOWED_ORIGINS` handling (same-origin allowed in dev/preview), `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Cross-Origin-Opener-Policy: same-origin-allow-popups` (preserving Google Sign-In popups).
3. **Request Timeouts & Redacted Logs**: Enforces `API_REQUEST_TIMEOUT_MS` (`15000ms` default) and strips emails/tokens/card fields from structured stdout JSON request logs.
4. **IAM Restriction Awareness**: If running inside a Starter Tier preview container without GCP IAM permissions for `firebase-admin` Firestore reads/writes, `apiErrorHandler` cleanly reports `503 IAM_RESTRICTED` with `X-Request-Id` instead of fabricating success or leaking stack traces.
