import type { NextFunction, Request, Response } from 'express';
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
 * In-memory fast guardrail for stateless endpoint bursts (e.g. auth_session,
 * api_general) paired with atomic Firestore transaction rate limits on all
 * sensitive database mutations (submissions, bulk batches, support tickets).
 */
const processWindowCounters = new Map<string, RateLimitCounterState>();

export function enforceEdgeRateLimit(scope: RateLimitScope) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const config = await getRuntimeAppConfig();
      const policy = getRateLimitPolicy(scope, config);
      const authReq = req as AuthenticatedRequest;
      const identifier = authReq.caller?.uid || req.ip || 'anonymous';
      const key = `${scope}:${identifier}`;

      const evaluation = evaluateRateLimitWindow({
        currentState: processWindowCounters.get(key) ?? null,
        policy,
        nowMs: Date.now(),
      });

      processWindowCounters.set(key, evaluation.nextState);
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
