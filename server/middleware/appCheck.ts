import type { NextFunction, Request, Response } from 'express';
import { getAppCheck } from 'firebase-admin/app-check';
import { loadServerEnvironment } from '../config/env.ts';
import { getFirebaseAdminApp } from '../config/firebaseAdmin.ts';
import { AuthError } from './auth.ts';
import type { RequestWithContext } from './requestContext.ts';

export interface RequestWithAppCheck extends RequestWithContext {
  appCheckVerified?: boolean;
  appCheckAppId?: string;
}

export function verifyAppCheckIfConfigured() {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    const env = loadServerEnvironment();
    const mode = env.appCheckEnforcement;
    const ctxReq = req as RequestWithAppCheck;

    if (mode === 'off') {
      ctxReq.appCheckVerified = false;
      next();
      return;
    }

    // Health and public GET endpoints can be probed by load balancers
    if (req.method === 'GET' && req.path === '/health') {
      ctxReq.appCheckVerified = false;
      next();
      return;
    }

    const token = (req.header('x-firebase-appcheck') || '').trim();
    if (!token) {
      if (mode === 'enforce') {
        next(
          new AuthError(
            401,
            'APP_CHECK_REQUIRED',
            'Valid X-Firebase-AppCheck token is required.'
          )
        );
        return;
      }
      console.warn(
        JSON.stringify({
          level: 'warn',
          requestId: ctxReq.requestId,
          event: 'app_check_missing',
          mode,
          path: req.path,
        })
      );
      ctxReq.appCheckVerified = false;
      next();
      return;
    }

    try {
      const claims = await getAppCheck(getFirebaseAdminApp()).verifyToken(token);
      ctxReq.appCheckVerified = true;
      ctxReq.appCheckAppId = claims.appId;
      next();
    } catch (error) {
      if (mode === 'enforce') {
        next(
          new AuthError(
            401,
            'APP_CHECK_INVALID',
            'Firebase App Check token verification failed.'
          )
        );
        return;
      }
      console.warn(
        JSON.stringify({
          level: 'warn',
          requestId: ctxReq.requestId,
          event: 'app_check_invalid',
          mode,
          path: req.path,
          reason: error instanceof Error ? error.message : 'verification_failed',
        })
      );
      ctxReq.appCheckVerified = false;
      next();
    }
  };
}
