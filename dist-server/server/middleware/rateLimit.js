import { loadServerEnvironment } from '../config/env.js';
import { getRuntimeAppConfig } from '../services/appConfigService.js';
import { evaluateRateLimitWindow, getRateLimitPolicy, RateLimitExceededError, } from '../services/rateLimitService.js';
/**
 * Bounded in-memory fast guardrail for stateless endpoint bursts (e.g. auth_session,
 * api_general) paired with atomic Firestore transaction rate limits on all
 * sensitive database mutations (submissions, bulk batches, support tickets).
 */
const MAX_COUNTER_KEYS = 2000;
const processWindowCounters = new Map();
export function resolveRateLimitClientIdentifier(req, trustProxy) {
    if (req.caller?.uid) {
        return req.caller.uid;
    }
    if (trustProxy && req.ip) {
        return req.ip;
    }
    return req.socket?.remoteAddress || req.ip || 'anonymous';
}
function setBoundedCounter(key, state) {
    if (processWindowCounters.has(key)) {
        processWindowCounters.delete(key);
    }
    else if (processWindowCounters.size >= MAX_COUNTER_KEYS) {
        const oldestKey = processWindowCounters.keys().next().value;
        if (oldestKey !== undefined) {
            processWindowCounters.delete(oldestKey);
        }
    }
    processWindowCounters.set(key, state);
}
export function enforceEdgeRateLimit(scope) {
    return async (req, res, next) => {
        try {
            const env = loadServerEnvironment();
            const config = await getRuntimeAppConfig();
            const policy = getRateLimitPolicy(scope, config);
            const authReq = req;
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
        }
        catch (error) {
            next(error);
        }
    };
}
//# sourceMappingURL=rateLimit.js.map