import type {
  LedgerEntryRecord,
  PointTransaction,
  RateLimitWindowSummary,
  SecurityAuditRecord,
  TradeInSubmission,
  TransactionStateHistoryRecord,
  UserProfile,
} from '../../src/types/pennyvault.ts';
import type { RateLimitCounterState, RateLimitScope } from '../services/rateLimitService.ts';
import type {
  IdempotencyRecord,
  VaultTransactionRunner,
  VaultTxContext,
} from '../services/vaultEngine.ts';

/**
 * Atomic in-memory transactional vault adapter used in automated unit,
 * concurrency, idempotency, rate-limiting, and reconciliation test suites.
 * Uses a promise mutex queue so concurrent calls serialize identically to
 * optimistic Firestore transaction retries without requiring live GCP IAM.
 */
export class InMemoryVaultAdapter implements VaultTransactionRunner {
  public readonly users = new Map<string, UserProfile>();
  public readonly submissions = new Map<string, TradeInSubmission>();
  public readonly rateLimits = new Map<
    string,
    RateLimitCounterState & RateLimitWindowSummary
  >();
  public readonly idempotencyKeys = new Map<string, IdempotencyRecord>();
  public readonly ledgerEntries: LedgerEntryRecord[] = [];
  public readonly transactions: PointTransaction[] = [];
  public readonly stateHistory: TransactionStateHistoryRecord[] = [];
  public readonly securityAudits: SecurityAuditRecord[] = [];

  private idCounter = 0;
  private mutex: Promise<void> = Promise.resolve();
  private clockFn: () => number;

  constructor(clockFn: () => number = () => Date.now()) {
    this.clockFn = clockFn;
  }

  public setClock(clockFn: () => number): void {
    this.clockFn = clockFn;
  }

  async run<T>(fn: (tx: VaultTxContext) => Promise<T>): Promise<T> {
    let release!: () => void;
    const prev = this.mutex;
    this.mutex = new Promise<void>((resolve) => {
      release = resolve;
    });
    await prev;

    // Stage snapshots so failed transactions roll back cleanly
    const usersSnapshot = new Map(
      Array.from(this.users.entries()).map(([k, v]) => [k, structuredClone(v)])
    );
    const subsSnapshot = new Map(
      Array.from(this.submissions.entries()).map(([k, v]) => [k, structuredClone(v)])
    );
    const rateSnapshot = new Map(
      Array.from(this.rateLimits.entries()).map(([k, v]) => [k, structuredClone(v)])
    );
    const idempSnapshot = new Map(
      Array.from(this.idempotencyKeys.entries()).map(([k, v]) => [k, structuredClone(v)])
    );
    const ledgerLen = this.ledgerEntries.length;
    const txLen = this.transactions.length;
    const histLen = this.stateHistory.length;
    const auditLen = this.securityAudits.length;

    try {
      const nowMs = this.clockFn();
      const ctx: VaultTxContext = {
        nowMs,
        newId: (prefix: string) => {
          this.idCounter += 1;
          return `${prefix}_${this.idCounter}`;
        },
        getUser: async (uid) => {
          const item = this.users.get(uid);
          return item ? structuredClone(item) : null;
        },
        upsertUser: async (uid, user) => {
          this.users.set(uid, structuredClone(user));
        },
        getSubmission: async (id) => {
          const item = this.submissions.get(id);
          return item ? structuredClone(item) : null;
        },
        saveSubmission: async (sub) => {
          this.submissions.set(sub.id, structuredClone(sub));
        },
        getRateLimit: async (key) => {
          const rec = this.rateLimits.get(key);
          return rec
            ? {
                count: rec.count,
                windowStartMs: rec.windowStartMs,
                lastRequestMs: rec.lastRequestMs,
                blockedCount: rec.blockedCount,
              }
            : null;
        },
        saveRateLimit: async (
          key: string,
          scope: RateLimitScope,
          identifierKey: string,
          limit: number,
          state: RateLimitCounterState
        ) => {
          this.rateLimits.set(key, {
            scope,
            identifierKey,
            limit,
            ...state,
          });
        },
        getIdempotency: async (key) => {
          const rec = this.idempotencyKeys.get(key);
          return rec ? structuredClone(rec) : null;
        },
        saveIdempotency: async (record) => {
          this.idempotencyKeys.set(record.key, structuredClone(record));
        },
        createLedgerEntry: async (entry) => {
          const id = `led_${++this.idCounter}`;
          this.ledgerEntries.push({ id, ...structuredClone(entry) });
          return id;
        },
        createTransaction: async (txItem) => {
          const id = `ptx_${++this.idCounter}`;
          this.transactions.push({ id, ...structuredClone(txItem) });
          return id;
        },
        createStateHistory: async (history) => {
          const id = `hist_${++this.idCounter}`;
          this.stateHistory.push({ id, ...structuredClone(history) });
          return id;
        },
        createSecurityAudit: async (audit) => {
          const id = `aud_${++this.idCounter}`;
          this.securityAudits.push({ id, ...structuredClone(audit) });
          return id;
        },
      };

      const result = await fn(ctx);
      return result;
    } catch (error) {
      // Roll back staged mutations on error (excluding rate-limit counter increments if desired; wait: in Firestore, throwing aborts the whole transaction unless rate-limit is committed outside; keep atomic rollback accurate)
      this.users.clear();
      usersSnapshot.forEach((v, k) => this.users.set(k, v));
      this.submissions.clear();
      subsSnapshot.forEach((v, k) => this.submissions.set(k, v));
      this.rateLimits.clear();
      rateSnapshot.forEach((v, k) => this.rateLimits.set(k, v));
      this.idempotencyKeys.clear();
      idempSnapshot.forEach((v, k) => this.idempotencyKeys.set(k, v));
      this.ledgerEntries.length = ledgerLen;
      this.transactions.length = txLen;
      this.stateHistory.length = histLen;
      this.securityAudits.length = auditLen;
      throw error;
    } finally {
      release();
    }
  }
}
