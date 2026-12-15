# API & Service Specification (`/api/v1`)

All backend HTTP endpoints live under `/api/v1`. Every response includes a correlation `requestId` (`X-Request-Id` header). Structured error payloads follow:
```json
{
  "error": {
    "code": "RATE_LIMIT_EXCEEDED | VALIDATION_ERROR | IAM_RESTRICTED | ...",
    "message": "Human-readable description",
    "requestId": "uuid",
    "retryAfterSeconds": 15
  }
}
```

## 1. Public Endpoints
| Method & Path | Purpose |
|---|---|
| `GET /api/v1/health` | Returns service status (`ok` / `degraded`), environment mode, uptime, and Firebase Admin Auth + Firestore IAM connectivity checks. Optional `?strict=true` returns `503` when degraded. |
| `GET /api/v1/config` | Returns runtime configuration and kill switches (`sandboxOnly`, `maintenanceMode`, `submissionsSuspended`, `liveVerificationKillSwitch`, `rewardIssuanceKillSwitch`, limits). |
| `GET /api/v1/merchants` | Returns synthetic merchant catalog, presets, and Phase 4 connector readiness metadata. |

## 2. Authenticated Member Endpoints (`Bearer <Firebase ID Token>`, `email_verified: true`)
| Method & Path | Rate Limit Scope | Purpose |
|---|---|---|
| `POST /api/v1/auth/session` | `auth_session` | Verifies ID token, resolves RBAC role/permissions, and ensures user profile initialization. |
| `GET /api/v1/submissions` | `api_general` | Lists up to 25 submissions owned by caller. |
| `POST /api/v1/submissions` | `submission_create`, `bulk_submission` | Validates top-level fields + every element of `cards[]` (`1..25`), rejects duplicates & PAN-like strings, enforces idempotency (`X-Idempotency-Key`), creates `pending_verification` submission + `pending_reward` ledger entry. |
| `POST /api/v1/submissions/:id/cancel` | `api_general` | Transitions owner's non-acquired submission to `cancelled` and releases `pendingPoints`. |
| `GET /api/v1/submissions/:id/history` | `api_general` | Returns chronological 14-state lifecycle history for a submission (owner or admin). |
| `GET /api/v1/ledger/me` | `api_general` | Returns caller's append-only `/ledgerEntries` plus reconciled balance verification (`summaryMatchesLedger`). |
| `POST /api/v1/support` | `support_request` | Server-rate-limited creation of `/supportRequests` tickets (blocks PAN-like strings). |

## 3. Administrator RBAC Endpoints (`/api/v1/admin/*`)
Protected by `requireAuthenticatedUser`, `requireVerifiedEmail`, `enforceEdgeRateLimit('admin_operation')`, and granular RBAC permissions:
| Method & Path | Required Permission | Purpose |
|---|---|---|
| `GET /api/v1/admin/overview` | `health:read` | Returns health, config, integrations, users, submissions, ledger entries, audits, rate limits, and liability totals. |
| `POST /api/v1/admin/submissions/:id/transition` | `submissions:transition` / `submissions:fraud_flag` / `disputes:resolve` | Advances submission across the 14-state machine; supports `acquiredCardIndices` partial acquisition recalculation and atomic ledger updates. |
| `POST /api/v1/admin/ledger/adjust` | `ledger:reverse` | Posts audited, idempotent `admin_adjustment` ledger entries enforcing non-negative user balances. |
| `PATCH /api/v1/admin/config` | `config:update` (`super_admin`) | Updates runtime caps, environment flags, and kill switches in `appConfig/public`. |
| `GET /api/v1/admin/audits` | `audits:read` | Lists recent `securityAudits`. |
| `GET /api/v1/admin/rate-limits` | `rate_limits:read` | Lists persisted `rateLimits` window records. |
| `GET /api/v1/admin/integrations` | `integrations:read` | Returns integration readiness and active kill-switch flags. |

## 4. Client Firestore Read Layer (`src/lib/firestoreService.ts`)
Client code retains real-time read listeners (`subscribeUserProfile`, `subscribeUserSubmissions`, `subscribeUserTransactions`, `subscribeUserLedgerEntries`) and non-financial profile/consent updates (`ensureUserProfile`, `updateUserPreferences`, `recordPolicyAcceptance`).
