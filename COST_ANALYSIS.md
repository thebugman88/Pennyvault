# Infrastructure & Firestore Cost Analysis (`COST_ANALYSIS.md`)

## 1. Primary Cost Drivers
1. **Cloud Firestore Reads/Writes (Enterprise/Native Free Tier Caps)**:
   - Daily limits reset midnight Pacific (`50k` read units, `40k` write units, `50k` real-time push units on free tier).
2. **Cloud Run Requests & CPU/Memory Allocation**:
   - Stateless Node.js 22 container scales to zero when idle (`min-instances=0`) to keep sandbox hosting costs minimal.

## 2. Implemented Cost Controls
1. **Bounded Queries & Cursor Pagination**:
   - User submission/ledger listeners are capped (`limit(20)`–`limit(35)`).
   - Admin queues paginate with `limit(25)` / `limit(50)` and cursor pagination (`startAfter`).
2. **TTL Metadata Cache (`src/lib/metadataCache.ts` & `server/services/appConfigService.ts`)**:
   - `/appConfig/public` is cached with a `5`-minute TTL on both client and server (`30s` server TTL) to avoid per-request Firestore document reads.
3. **In-Memory Burst Edge Rate Limiter + Transactional Firestore Rate Windows**:
   - `enforceEdgeRateLimit` rejects noisy IP/UID bursts (`api_general`, `auth_session`, `admin_operation`) before incurring any Firestore transaction reads/writes.
   - `submission_create`, `bulk_submission`, and `support_request` enforce rolling 1h/24h caps and cooldowns inside atomic transactions (`rateLimits/{key}`), preventing unbounded collection growth.
4. **No Background Polling**:
   - Neither client nor server polls Firestore on timers (`setInterval`); health checks probe on demand.
