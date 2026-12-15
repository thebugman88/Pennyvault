import { Router } from 'express';
import { getRuntimeAppConfig } from '../../services/appConfigService.ts';
import { buildBackendHealthStatus } from '../../services/healthService.ts';
import type { RequestWithContext } from '../../middleware/requestContext.ts';

export const healthRouter = Router();

healthRouter.get('/health', async (req, res, next) => {
  try {
    const requestId = (req as RequestWithContext).requestId;
    const health = await buildBackendHealthStatus(requestId);
    const strict = req.query.strict === 'true';
    const statusCode = strict && health.status !== 'ok' ? 503 : 200;
    res.status(statusCode).json(health);
  } catch (error) {
    next(error);
  }
});

healthRouter.get('/config', async (req, res, next) => {
  try {
    const config = await getRuntimeAppConfig();
    res.json({
      requestId: (req as RequestWithContext).requestId,
      config,
    });
  } catch (error) {
    next(error);
  }
});
