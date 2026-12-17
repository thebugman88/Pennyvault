import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { loadServerEnvironment } from './server/config/env.js';
import { getFirebaseAdminApp } from './server/config/firebaseAdmin.js';
import { apiErrorHandler } from './server/middleware/errorHandler.js';
import { apiTimeoutMiddleware, attachRequestContext, createRestrictiveCors, securityHeadersMiddleware, } from './server/middleware/requestContext.js';
import { v1Router } from './server/routes/v1/index.js';
export async function createPennyVaultApp() {
    const env = loadServerEnvironment();
    getFirebaseAdminApp();
    const app = express();
    app.set('trust proxy', env.trustProxy ? 1 : false);
    app.disable('x-powered-by');
    app.use(attachRequestContext);
    app.use(securityHeadersMiddleware(env));
    app.use(createRestrictiveCors(env));
    app.use(apiTimeoutMiddleware(env.requestTimeoutMs));
    app.use(express.json({ limit: env.maxJsonBodyBytes }));
    // Versioned API gateway
    app.use('/api/v1', v1Router);
    // Unknown /api/* routes never fall through to SPA HTML
    app.use('/api', (req, res) => {
        res.status(404).json({
            error: {
                code: 'API_VERSION_NOT_FOUND',
                message: `Use versioned /api/v1 endpoints. Route ${req.originalUrl} not found.`,
            },
        });
    });
    // Centralized structured error handler for API routes
    app.use(apiErrorHandler);
    if (env.nodeEnv !== 'production') {
        const { createServer: createViteServer } = await import('vite');
        const vite = await createViteServer({
            server: {
                middlewareMode: true,
                hmr: process.env.DISABLE_HMR !== 'true',
            },
            appType: 'spa',
        });
        app.use(vite.middlewares);
    }
    else {
        const distDir = path.resolve(process.cwd(), 'dist');
        app.use(express.static(distDir, {
            index: false,
            maxAge: '1h',
        }));
        // Explicit SPA fallback for clean public and protected routes
        app.get('*', (_req, res) => {
            const indexFile = path.join(distDir, 'index.html');
            if (fs.existsSync(indexFile)) {
                res.sendFile(indexFile);
            }
            else {
                res.status(404).send('Production build missing. Run npm run build first.');
            }
        });
    }
    return { app, env };
}
const isDirectEntry = import.meta.url === `file://${process.argv[1]}` ||
    process.argv[1]?.endsWith('/server.ts') ||
    process.argv[1]?.endsWith('\\server.ts') ||
    process.argv[1]?.endsWith('/server.js') ||
    process.argv[1]?.endsWith('\\server.js');
if (isDirectEntry) {
    createPennyVaultApp()
        .then(({ app, env }) => {
        const server = app.listen(env.port, '0.0.0.0', () => {
            console.log(JSON.stringify({
                level: 'info',
                service: 'pennyvault-api-gateway',
                mode: env.nodeEnv,
                environment: env.environmentMode,
                port: env.port,
                trustProxy: env.trustProxy,
                appCheckEnforcement: env.appCheckEnforcement,
                message: `PennyVault server listening on http://0.0.0.0:${env.port}`,
            }));
        });
        server.keepAliveTimeout = 65_000;
        server.headersTimeout = 66_000;
        server.requestTimeout = 30_000;
        const shutdown = (signal) => {
            console.log(JSON.stringify({
                level: 'info',
                service: 'pennyvault-api-gateway',
                signal,
                message: 'Gracefully shutting down HTTP server...',
            }));
            server.close((err) => {
                if (err) {
                    console.error('Error closing server:', err);
                    process.exit(1);
                }
                process.exit(0);
            });
            setTimeout(() => {
                process.exit(1);
            }, 10_000).unref();
        };
        process.on('SIGTERM', () => shutdown('SIGTERM'));
        process.on('SIGINT', () => shutdown('SIGINT'));
    })
        .catch((err) => {
        console.error('Failed to start PennyVault server:', err);
        process.exit(1);
    });
}
//# sourceMappingURL=server.js.map