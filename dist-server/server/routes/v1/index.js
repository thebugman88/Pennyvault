import { Router } from 'express';
import { verifyAppCheckIfConfigured } from '../../middleware/appCheck.js';
import { enforceEdgeRateLimit } from '../../middleware/rateLimit.js';
import { adminRouter } from './adminRoutes.js';
import { authRouter } from './authRoutes.js';
import { healthRouter } from './healthRoutes.js';
import { ledgerAndCatalogRouter } from './ledgerRoutes.js';
import { submissionRouter } from './submissionRoutes.js';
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
            requestId: req.requestId,
        },
    });
});
//# sourceMappingURL=index.js.map