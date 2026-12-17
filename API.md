# API & Service Specification (`/api/v1`)

All backend HTTP endpoints live under `/api/v1`. Every response includes a correlation `requestId` (`X-Request-Id` header) and optional `X-Firebase-AppCheck` enforcement (`APP_CHECK_ENFORCEMENT=off|monitor|enforce`). Structured error payloads follow:
```json
{
  "error": {
    "code": "RATE_LIMIT_EXCEEDED | VALIDATION_ERROR | IDEMPOTENCY_KEY_CONFLICT | DUPLICATE_SYNTHETIC_CARD | IAM_RESTRICTED | ...",
    "message": "Human-readable description",
    "requestId": "uuid",
    "retryAfterSeconds": 15
  }
}
```

## 1. Public Endpoints
| Method & Path | Purpose |
|---|---|
| `GET /api/v1/health` | Returns safe public gateway status (`ok` / `degraded`), `environment`, `uptimeSeconds`, standardized check labels (`CONNECTED`, `IAM_RESTRICTED`, `UNAVAILABLE`), and active sandbox flags (no internal DB IDs or stack traces). Optional `?strict=true` returns `503` when degraded. |
| `GET /api/v1/config` | Returns runtime configuration and kill switches (`sandboxOnly`, `maintenanceMode`, `submissionsSuspended`, `liveVerificationKillSwitch`, `rewardIssuanceKillSwitch`, limits). |
| `GET /api/v1/merchants` | Returns synthetic merchant catalog, presets, and Phase 4 connector readiness metadata. |

## 2. Authenticated Member Endpoints (`Bearer <Firebase ID Token>`, `email_verified: true`)
| Method & Path | Rate Limit Scope | Purpose |
|---|---|---|
| `POST /api/v1/auth/session` | `auth_session` | Verifies ID token with revocation checking (`checkRevoked: true`), resolves validated custom-claim RBAC role/permissions + restriction-only `/admins/{uid}` check, and ensures user profile initialization. |
| `GET /api/v1/submissions` | `api_general` | Cursor-paginated (`.orderBy('createdAt', 'desc')`, `?limit=&cursor=`) list of submissions owned by caller. |
| `POST /api/v1/submissions` | `submission_create`, `bulk_submission` | Validates top-level fields + every element of `cards[]` (`1..25`), rejects PAN-like strings, enforces canonical `payloadHash` idempotency (`409 IDEMPOTENCY_KEY_CONFLICT`), acquires atomic `/duplicateRegistry` locks (`409 DUPLICATE_SYNTHETIC_CARD`), and creates `pending_verification` submission + `pending_reward` ledger entry. |
| `POST /api/v1/submissions/:id/cancel` | `api_general` | Transitions owner's non-acquired submission to `cancelled`, releases `pendingPoints`, and releases `/duplicateRegistry` locks. |
| `GET /api/v1/submissions/:id/history` | `api_general` | Returns chronological `.orderBy('createdAt', 'asc')` 14-state lifecycle history for a submission (owner or admin). |
| `GET /api/v1/ledger/me` | `api_general` | Cursor-paginated (`.orderBy('createdAt', 'desc')`, `?limit=&cursor=`) `/ledgerEntries` plus full-history reconciled balance verification (`summaryMatchesLedger`). |
| `POST /api/v1/support` | `support_request` | Server-rate-limited creation of `/supportRequests` tickets (blocks PAN-like strings). |

## 3. Administrator RBAC Endpoints (`/api/v1/admin/*`)
Protected by `requireSensitiveAuthenticatedUser` (revocation check), `requireVerifiedEmail`, `requireAdminAccess` (validated custom claims + restriction-only `/admins/{uid}` check), `enforceEdgeRateLimit('admin_operation')`, and granular RBAC permissions:
| Method & Path | Required Permission | Purpose |
|---|---|---|
| `GET /api/v1/admin/diagnostics` | `health:read` | Detailed non-public diagnostics probing Express, token revocation mode, App Check, Firestore read/write/composite indexes, Auth Admin readiness, and remediation hints. |
| `GET /api/v1/admin/overview` | `health:read` | Permission-filtered admin dashboard snapshot: diagnostics, health, config, integrations, users, submissions, ledger entries, audits, rate limits, and liability totals. |
| `POST /api/v1/admin/submissions/:id/transition` | `submissions:verify_synthetic` / `submissions:transition` / `submissions:fraud_flag` / `disputes:resolve` | Advances submission across the 14-state machine; supports `acquiredCardIndices` partial acquisition recalculation, marks issued cards permanent in `/duplicateRegistry`, releases rejected/unacquired cards, and posts atomic ledger updates. |
| `POST /api/v1/admin/ledger/adjust` | `ledger:reverse` | Posts audited, `payloadHash`-verified idempotent `admin_adjustment` ledger entries enforcing non-negative user balances. |
| `PATCH /api/v1/admin/config` | `config:update` (`super_admin`) | Updates safe runtime operational flags/limits while keeping `sandboxOnly`, `liveVerificationKillSwitch`, `rewardIssuanceKillSwitch`, `environmentMode`, and `pointsPerDollar` locked. |
| `GET /api/v1/admin/audits` | `audits:read` | Lists recent `.orderBy('createdAt', 'desc')` `securityAudits`. |
| `GET /api/v1/admin/rate-limits` | `rate_limits:read` | Lists persisted `.orderBy('updatedAt', 'desc')` `rateLimits` window records. |
| `GET /api/v1/admin/integrations` | `integrations:read` | Returns integration readiness and active kill-switch flags. |

## 4. Client Firestore Read Layer (`src/lib/firestoreService.ts`)
Client code retains ordered real-time read listeners (`subscribeUserProfile`, `subscribeUserSubmissions`, `subscribeUserTransactions`, `subscribeUserLedgerEntries`) and non-financial profile/consent updates (`ensureUserProfile`, `updateUserPreferences`, `recordPolicyAcceptance`).
