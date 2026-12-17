import { Router } from 'express';
import { verifyAppCheckIfConfigured } from '../../middleware/appCheck.ts';
import { enforceEdgeRateLimit } from '../../middleware/rateLimit.ts';
import type { RequestWithContext } from '../../middleware/requestContext.ts';
import { adminRouter } from './adminRoutes.ts';
import { authRouter } from './authRoutes.ts';
import { healthRouter } from './healthRoutes.ts';
import { ledgerAndCatalogRouter } from './ledgerRoutes.ts';
import { submissionRouter } from './submissionRoutes.ts';

export const v1Router = Router();

v1Router.use(enforceEdgeRateLimit('api_general'));
v1Router.use(verifyAppCheckIfConfigured());
v1Router.use('/', healthRouter);
v1Router.use('/auth', authRouter);
v1Router.use('/submissions', submissionRouter);
v1Router.use('/', ledgerAndCatalogRouter);
v1Router.use('/admin', adminRouter);

v1Router.use((req, res) => {
  res.status(404).json({
    error: {
      code: 'ENDPOINT_NOT_FOUND',
      message: `API endpoint ${req.method} ${req.originalUrl} does not exist.`,
      requestId: (req as RequestWithContext).requestId,
    },
  });
});
