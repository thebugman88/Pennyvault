# Database Architecture (`Cloud Firestore`)

All entity schemas are defined in `/firebase-blueprint.json`, indexes in `/firestore.indexes.json`, and security enforcement in `/firestore.rules`.

## 1. Provisioned Database
- **Engine**: Google Cloud Firestore (Native Mode)
- **Named Database ID**: `ai-studio-pennyvault-f914fc28-fe5e-4bb8-b5e5-57358aa23884`

## 2. Collections & Access Boundaries
| Collection | Purpose | Client Read | Client Write | Backend Write |
|---|---|---|---|---|
| `/users/{userId}` | Profile, role, preferences, summary point balances & remainder hundredths | Owner or Admin | Create initial `0`-balance member; update profile prefs + `acceptedPolicyVersion` only | Atomic balance, remainder & submission count updates |
| `/submissions/{id}` | Individual & bulk synthetic card batches + 14-state lifecycle | Owner or Admin | **Denied** (`if false;`) | Full validation, creation, transitions |
| `/ledgerEntries/{id}` | Append-only immutable point accounting ledger (`7` entry types) | Owner or Admin | **Denied** (`if false;`) | Atomic append only |
| `/transactions/{id}` | Summary point credit/reversal/adjustment records | Owner or Admin | **Denied** (`if false;`) | Atomic append only |
| `/transactionStateHistory/{id}` | Chronological 14-state lifecycle transition audit log | Owner or Admin | **Denied** (`if false;`) | Atomic append only |
| `/rateLimits/{key}` | Rolling-window & cooldown counters | Admin only | **Denied** (`if false;`) | Transactional read/write |
| `/idempotencyKeys/{key}` | Operation deduplication tokens & `payloadHash` conflict checks | **Denied** | **Denied** (`if false;`) | Transactional read/write |
| `/duplicateRegistry/{id}` | Atomic SHA-256 card fingerprint uniqueness locks (`dup_{env}_{hash}`) | **Denied** | **Denied** (`if false;`) | Transactional read-before-write |
| `/supportRequests/{id}` | Verified user support & security tickets | Owner or Admin | **Denied** (`if false;`) | Transactional create with rate limit |
| `/policyAcceptances/{id}` | Timestamped draft legal policy acknowledgements | Owner or Admin | Owner creates (immutable) | Supported |
| `/securityAudits/{id}` | Privileged operations & review audit trail | Admin only | **Denied** (`if false;`) | Atomic append only |
| `/appConfig/{configId}` | Runtime tiers, caps, rate limits, environment & sandbox kill switches | Public | **Denied** (`if false;`) | `super_admin` updates |
| `/admins/{userId}` | Restriction & revocation metadata (`revoked`, `disabled`, `active`, `role`) — **never grants privileges** | Admin or own UID check | **Denied** (`if false;`) | `/scripts/provision-admin.ts` CLI |
| `/rewardCatalog/{id}` | Preview digital reward catalog | Public | **Denied** | Admin SDK seed/manage |
| `/merchantCompatibility/{id}` | Synthetic merchant compatibility directory | Public | **Denied** | Admin SDK seed/manage |

## 3. Composite Indexes (`/firestore.indexes.json`)
Six composite indexes support server-side filtered + chronological queries across `submissions`, `ledgerEntries`, `transactions`, `transactionStateHistory`, `policyAcceptances`, and `supportRequests`. Deploy via `firebase deploy --only firestore:indexes`.

