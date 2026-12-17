import { Router } from 'express';
import { getRuntimeAppConfig } from '../../services/appConfigService.js';
import { buildBackendHealthStatus } from '../../services/healthService.js';
export const healthRouter = Router();
healthRouter.get('/health', async (req, res, next) => {
    try {
        const requestId = req.requestId;
        const health = await buildBackendHealthStatus(requestId);
        const strict = req.query.strict === 'true';
        const statusCode = strict && health.status !== 'ok' ? 503 : 200;
        res.status(statusCode).json(health);
    }
    catch (error) {
        next(error);
    }
});
healthRouter.get('/config', async (req, res, next) => {
    try {
        const config = await getRuntimeAppConfig();
        res.json({
            requestId: req.requestId,
            config,
        });
    }
    catch (error) {
        next(error);
    }
});
//# sourceMappingURL=healthRoutes.js.map