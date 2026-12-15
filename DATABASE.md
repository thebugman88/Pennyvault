# Database Architecture (`Cloud Firestore`)

All entity schemas are formally defined in `/firebase-blueprint.json` and enforced by `/firestore.rules`.

## 1. Provisioned Database
- **Engine**: Google Cloud Firestore (Native Mode)
- **Named Database ID**: `ai-studio-pennyvault-f914fc28-fe5e-4bb8-b5e5-57358aa23884` (configured via `/firebase-applet-config.json`)

## 2. Collections Overview

| Collection | Purpose | Read Access | Write Access |
|---|---|---|---|
| `/users/{userId}` | Profile, preferences, policy version, summary point balances | Owner or Admin | Owner creates/updates preferences only; Admin updates balances |
| `/submissions/{submissionId}` | Individual & bulk synthetic card submissions (`mode: individual \| bulk`) | Owner or Admin | Owner creates `pending` (`isSyntheticTest: true`) & deletes `pending`; Admin approves/rejects |
| `/transactions/{txId}` | Immutable Penny Points credit/reversal ledger | Owner or Admin | Admin only |
| `/rewardCatalog/{rewardId}` | Upcoming digital reward preview catalog | Public | Admin only |
| `/merchantCompatibility/{merchantId}` | Synthetic merchant compatibility directory | Public | Admin only |
| `/policyAcceptances/{accId}` | Timestamped user acknowledgements of versioned policies | Owner or Admin | Owner creates (immutable thereafter) |
| `/supportRequests/{reqId}` | Contact & support tickets tied to verified UID | Owner or Admin | Verified User creates `open` ticket; Admin updates/deletes |
| `/securityAudits/{auditId}` | Privileged operations & review audit trail | Admin only | Admin creates (immutable) |
| `/appConfig/{configId}` | Configurable recovery tiers, balance caps, throttling limits | Public | Admin only |
| `/admins/{userId}` | Restricted administrator registry | Admin or own UID check | Restricted (existing Admin or CLI Admin SDK) |

## 3. Query & Index Strategy
1. **Composite Index Avoidance on User Listeners**: `subscribeUserSubmissions`, `subscribeUserTransactions`, and `fetchUserPolicyAcceptances` filter by `where('userId', '==', uid)` + `limit(...)` and sort by `createdAtMs` in memory to prevent `FAILED_PRECONDITION` errors on freshly provisioned Firestore databases.
2. **Cursor Pagination on Admin Queue**: `adminFetchPlatformData` uses single-field `orderBy('createdAt', 'desc')` + `startAfter(lastSubmissionSnap)` + `limit(pageSize + 1)` to keep admin reads bounded (`25` per page).

## 4. Cost Protection Rules
- Bounded queries (`limit(20)`, `limit(25)`, `limit(30)`, `limit(100)`).
- Client-side TTL cache (`src/lib/metadataCache.ts`) for `/appConfig/public` (`5` minutes TTL).
- Client submission throttling (`10` submissions per `24h`, `15s` cooldown).
