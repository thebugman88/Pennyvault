import crypto from 'node:crypto';
import cors from 'cors';
import type { NextFunction, Request, Response } from 'express';
import type { ServerEnvironment } from '../config/env.ts';

export interface RequestWithContext extends Request {
  requestId: string;
  requestStartMs: number;
}

const REDACTED_KEYS = new Set([
  'authorization',
  'cookie',
  'set-cookie',
  'idtoken',
  'token',
  'password',
  'secret',
  'pin',
  'cvv',
  'cardnumber',
  'x-firebase-appcheck',
]);

export function sanitizeForLog(input: unknown, depth = 0): unknown {
  if (depth > 4 || input === null || input === undefined) return input;
  if (typeof input === 'string') {
    return input.length > 240 ? `${input.slice(0, 240)}...[truncated]` : input;
  }
  if (typeof input !== 'object') return input;
  if (Array.isArray(input)) {
    return input.slice(0, 10).map((item) => sanitizeForLog(item, depth + 1));
  }
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
    if (REDACTED_KEYS.has(k.toLowerCase())) {
      out[k] = '[REDACTED]';
    } else {
      out[k] = sanitizeForLog(v, depth + 1);
    }
  }
  return out;
}

export function attachRequestContext(req: Request, res: Response, next: NextFunction): void {
  const ctxReq = req as RequestWithContext;
  const incomingId = req.header('x-request-id');
  const validIncoming =
    incomingId && /^[a-zA-Z0-9_-]{8,64}$/.test(incomingId) ? incomingId : null;

  ctxReq.requestId = validIncoming || crypto.randomUUID();
  ctxReq.requestStartMs = Date.now();
  res.setHeader('X-Request-Id', ctxReq.requestId);

  res.on('finish', () => {
    if (!req.path.startsWith('/api/')) return;
    const durationMs = Date.now() - ctxReq.requestStartMs;
    const logPayload = {
      level: res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'info',
      requestId: ctxReq.requestId,
      method: req.method,
      path: req.path,
      statusCode: res.statusCode,
      durationMs,
    };
    console.log(JSON.stringify(logPayload));
  });

  next();
}

export function securityHeadersMiddleware(
  env: ServerEnvironment
): (req: Request, res: Response, next: NextFunction) => void {
  return (_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    // Required so Firebase Google Sign-In popups work reliably across origins
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    if (env.nodeEnv === 'production') {
      res.setHeader(
        'Strict-Transport-Security',
        'max-age=31536000; includeSubDomains'
      );
    }
    next();
  };
}

export function createRestrictiveCors(env: ServerEnvironment) {
  const allowedSet = new Set(env.allowedCorsOrigins);
  return cors({
    origin(origin, callback) {
      // Allow same-origin / server-to-server requests with no Origin header
      if (!origin) {
        callback(null, true);
        return;
      }
      const normalized = origin.replace(/\/+$/, '');
      if (allowedSet.has(normalized)) {
        callback(null, true);
        return;
      }
      // Allow Cloud Run / AI Studio preview hostnames in sandbox/dev environments only
      if (
        env.environmentMode === 'sandbox' &&
        (normalized.endsWith('.run.app') || normalized.endsWith('.aistudio.google.com'))
      ) {
        callback(null, true);
        return;
      }
      callback(new Error(`CORS origin "${origin}" is not permitted.`));
    },
    methods: ['GET', 'POST', 'PATCH', 'OPTIONS'],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'X-Request-Id',
      'X-Idempotency-Key',
      'X-Firebase-AppCheck',
    ],
    exposedHeaders: ['X-Request-Id', 'Retry-After', 'X-RateLimit-Remaining', 'X-RateLimit-Limit'],
    maxAge: 600,
  });
}

export function apiTimeoutMiddleware(timeoutMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.path.startsWith('/api/')) {
      next();
      return;
    }
    res.setTimeout(timeoutMs, () => {
      if (!res.headersSent) {
        const ctxReq = req as RequestWithContext;
        res.status(504).json({
          error: {
            code: 'REQUEST_TIMEOUT',
            message: 'Backend request timed out before completion.',
            requestId: ctxReq.requestId,
          },
        });
      }
    });
    next();
  };
}
