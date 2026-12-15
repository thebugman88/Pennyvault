import { DEFAULT_APP_CONFIG, type PennyVaultRuntimeConfig } from '../../src/lib/appConfig.ts';

export type RateLimitScope =
  | 'submission_create'
  | 'bulk_submission'
  | 'support_request'
  | 'auth_session'
  | 'api_general'
  | 'admin_operation';

export interface RateLimitPolicy {
  scope: RateLimitScope;
  maxRequests: number;
  windowMs: number;
  cooldownMs: number;
}

export interface RateLimitCounterState {
  count: number;
  windowStartMs: number;
  lastRequestMs: number;
  blockedCount: number;
}

export interface RateLimitEvaluation {
  allowed: boolean;
  scope: RateLimitScope;
  limit: number;
  remaining: number;
  retryAfterSeconds: number;
  resetAtMs: number;
  reason: string | null;
  nextState: RateLimitCounterState;
}

export class RateLimitExceededError extends Error {
  public readonly statusCode = 429;
  public readonly code = 'RATE_LIMIT_EXCEEDED';
  public readonly retryAfterSeconds: number;
  public readonly scope: RateLimitScope;

  constructor(evaluation: RateLimitEvaluation) {
    super(evaluation.reason || 'Rate limit exceeded. Please wait before retrying.');
    this.name = 'RateLimitExceededError';
    this.retryAfterSeconds = Math.max(1, evaluation.retryAfterSeconds);
    this.scope = evaluation.scope;
  }
}

export function getRateLimitPolicy(
  scope: RateLimitScope,
  config: PennyVaultRuntimeConfig = DEFAULT_APP_CONFIG
): RateLimitPolicy {
  switch (scope) {
    case 'submission_create':
      return {
        scope,
        maxRequests: config.dailySubmissionLimit,
        windowMs: 24 * 60 * 60 * 1000,
        cooldownMs: config.submissionCooldownSeconds * 1000,
      };
    case 'bulk_submission':
      return {
        scope,
        maxRequests: config.bulkHourlyLimit,
        windowMs: 60 * 60 * 1000,
        cooldownMs: config.submissionCooldownSeconds * 1000,
      };
    case 'support_request':
      return {
        scope,
        maxRequests: config.supportDailyLimit,
        windowMs: 24 * 60 * 60 * 1000,
        cooldownMs: config.supportCooldownSeconds * 1000,
      };
    case 'auth_session':
      return {
        scope,
        maxRequests: 30,
        windowMs: 15 * 60 * 1000,
        cooldownMs: 0,
      };
    case 'admin_operation':
      return {
        scope,
        maxRequests: 60,
        windowMs: 60 * 1000,
        cooldownMs: 0,
      };
    case 'api_general':
    default:
      return {
        scope: 'api_general',
        maxRequests: config.apiRequestsPerMinute,
        windowMs: 60 * 1000,
        cooldownMs: 0,
      };
  }
}

export function evaluateRateLimitWindow(params: {
  currentState: RateLimitCounterState | null;
  policy: RateLimitPolicy;
  nowMs?: number;
}): RateLimitEvaluation {
  const nowMs = params.nowMs ?? Date.now();
  const { policy, currentState } = params;

  const isWindowExpired =
    !currentState || nowMs - currentState.windowStartMs >= policy.windowMs;

  const activeWindowStart = isWindowExpired ? nowMs : currentState.windowStartMs;
  const activeCount = isWindowExpired ? 0 : currentState.count;
  const lastRequestMs = isWindowExpired ? 0 : currentState.lastRequestMs;
  const blockedCount = currentState?.blockedCount ?? 0;
  const resetAtMs = activeWindowStart + policy.windowMs;

  if (policy.cooldownMs > 0 && lastRequestMs > 0) {
    const elapsedSinceLast = nowMs - lastRequestMs;
    if (elapsedSinceLast < policy.cooldownMs) {
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((policy.cooldownMs - elapsedSinceLast) / 1000)
      );
      return {
        allowed: false,
        scope: policy.scope,
        limit: policy.maxRequests,
        remaining: Math.max(0, policy.maxRequests - activeCount),
        retryAfterSeconds,
        resetAtMs,
        reason: `Cooldown active for ${policy.scope}. Retry in ${retryAfterSeconds}s.`,
        nextState: {
          count: activeCount,
          windowStartMs: activeWindowStart,
          lastRequestMs,
          blockedCount: blockedCount + 1,
        },
      };
    }
  }

  if (activeCount >= policy.maxRequests) {
    const retryAfterSeconds = Math.max(1, Math.ceil((resetAtMs - nowMs) / 1000));
    return {
      allowed: false,
      scope: policy.scope,
      limit: policy.maxRequests,
      remaining: 0,
      retryAfterSeconds,
      resetAtMs,
      reason: `Rate limit exceeded for ${policy.scope} (${policy.maxRequests} allowed per window).`,
      nextState: {
        count: activeCount,
        windowStartMs: activeWindowStart,
        lastRequestMs,
        blockedCount: blockedCount + 1,
      },
    };
  }

  const nextCount = activeCount + 1;
  return {
    allowed: true,
    scope: policy.scope,
    limit: policy.maxRequests,
    remaining: Math.max(0, policy.maxRequests - nextCount),
    retryAfterSeconds: 0,
    resetAtMs,
    reason: null,
    nextState: {
      count: nextCount,
      windowStartMs: activeWindowStart,
      lastRequestMs: nowMs,
      blockedCount,
    },
  };
}
