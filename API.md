# API & Service Interface Specification

## 1. Current Architecture (Phase 2)
PennyVault currently runs as a Vite + React SPA communicating directly with Firebase Authentication and Cloud Firestore through the client data layer in `src/lib/firestoreService.ts`, guarded server-side by `firestore.rules`. No custom Express/Cloud Run API routes are exposed yet in Phase 2.

## 2. Client Data Service Functions (`src/lib/firestoreService.ts`)

| Function | Access Level | Description |
|---|---|---|
| `getPublicAppConfig()` | Public (cached 5m TTL) | Reads `/appConfig/public` or falls back to `DEFAULT_APP_CONFIG`. |
| `ensureUserProfile(user)` | Verified Owner | Creates initial `/users/{uid}` profile with zero balances and `role: 'member'`. |
| `checkAdminAccess(user)` | Verified User | Inspects `user.getIdTokenResult().claims.admin === true` or `/admins/{uid}` existence. |
| `subscribeUserProfile(uid, cb)` | Verified Owner | Real-time listener on `/users/{uid}`. |
| `subscribeUserSubmissions(uid, cb)` | Verified Owner | Real-time listener on `/submissions` scoped by `userId == uid`, bounded by `dashboardPageSize` (20). |
| `subscribeUserTransactions(uid, cb)` | Verified Owner | Real-time listener on `/transactions` scoped by `userId == uid` (limit 25). |
| `createSyntheticSubmission(params)` | Verified Owner | Validates throttle (`15s` cooldown, `10/24h` cap), `$0.01–$2.00` bounds, integer math, and writes `pending` submission. |
| `cancelPendingSubmission(id)` | Verified Owner | Deletes user's own `pending` submission. |
| `updateUserPreferences(uid, updates)` | Verified Owner | Updates `displayName`, `preferredRewardCategory`, and `emailNotifications`. |
| `recordPolicyAcceptance(params)` | Verified Owner | Batch-writes `/policyAcceptances/{id}` and updates `acceptedPolicyVersion` on `/users/{uid}`. |
| `fetchUserPolicyAcceptances(uid)` | Verified Owner | Lists user's recorded draft policy acknowledgements (limit 30). |
| `submitSupportRequest(params)` | Verified User | Writes support ticket to `/supportRequests/{id}`. |
| `adminFetchPlatformData(params)` | Admin Only | Fetches bounded user list and cursor-paginated submissions (`orderBy('createdAt', 'desc')`, `startAfter`). |
| `adminReviewSubmission(params)` | Admin Only | Atomically updates submission status, recalculates user point totals, inserts `/transactions` credit (on approval), and logs `/securityAudits`. |

## 3. Planned Server API Endpoints (Phase 3+)
When an IAM-enabled Express / Cloud Run or Cloud Functions backend is added:
- `POST /api/submissions` — Server-side validation of all `cards[]` array elements and server-enforced rate limits.
- `POST /api/admin/claims` — Privileged endpoint using `firebase-admin` to manage admin roles.
- `POST /api/integrations/verify-balance` — Authorized merchant balance check gateway (never exposed directly to client).
- `POST /api/rewards/redeem` — Transactional Penny Points debit and fulfillment trigger.
