import type { NextFunction, Request, Response } from 'express';
import { loadServerEnvironment } from '../config/env.ts';
import { getRuntimeAppConfig } from '../services/appConfigService.ts';
import {
  evaluateRateLimitWindow,
  getRateLimitPolicy,
  type RateLimitCounterState,
  RateLimitExceededError,
  type RateLimitScope,
} from '../services/rateLimitService.ts';
import type { AuthenticatedRequest } from './auth.ts';

/**
 * Bounded in-memory fast guardrail for stateless endpoint bursts (e.g. auth_session,
 * api_general) paired with atomic Firestore transaction rate limits on all
 * sensitive database mutations (submissions, bulk batches, support tickets).
 */
const MAX_COUNTER_KEYS = 2000;
const processWindowCounters = new Map<string, RateLimitCounterState>();

export function resolveRateLimitClientIdentifier(
  req: Pick<Request, 'ip' | 'socket'> & { caller?: { uid?: string } },
  trustProxy: boolean
): string {
  if (req.caller?.uid) {
    return req.caller.uid;
  }
  if (trustProxy && req.ip) {
    return req.ip;
  }
  return req.socket?.remoteAddress || req.ip || 'anonymous';
}

function setBoundedCounter(key: string, state: RateLimitCounterState): void {
  if (processWindowCounters.has(key)) {
    processWindowCounters.delete(key);
  } else if (processWindowCounters.size >= MAX_COUNTER_KEYS) {
    const oldestKey = processWindowCounters.keys().next().value;
    if (oldestKey !== undefined) {
      processWindowCounters.delete(oldestKey);
    }
  }
  processWindowCounters.set(key, state);
}

export function enforceEdgeRateLimit(scope: RateLimitScope) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const env = loadServerEnvironment();
      const config = await getRuntimeAppConfig();
      const policy = getRateLimitPolicy(scope, config);
      const authReq = req as AuthenticatedRequest;
      const identifier = resolveRateLimitClientIdentifier(authReq, env.trustProxy);
      const key = `${scope}:${identifier}`;

      const evaluation = evaluateRateLimitWindow({
        currentState: processWindowCounters.get(key) ?? null,
        policy,
        nowMs: Date.now(),
      });

      setBoundedCounter(key, evaluation.nextState);
      res.setHeader('X-RateLimit-Limit', String(evaluation.limit));
      res.setHeader('X-RateLimit-Remaining', String(evaluation.remaining));

      if (!evaluation.allowed) {
        next(new RateLimitExceededError(evaluation));
        return;
      }

      next();
    } catch (error) {
      next(error);
    }
  };
}
