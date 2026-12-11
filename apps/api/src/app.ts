import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import { ProfilePatchSchema } from '@sai/shared';
import type { AppEnv } from './config/env.js';
import { BODY_LIMITS, RATE_LIMITS } from './config/limits.js';
import { createLogger } from './config/logger.js';
import { createAuthMiddleware } from './middleware/auth.js';
import { AppError, errorHandler, notFoundHandler } from './middleware/error.js';
import { createRateLimiter } from './middleware/rateLimit.js';
import { requestIdMiddleware } from './middleware/requestId.js';
import { validate } from './middleware/validate.js';
import { createHealthRouter } from './routes/health.js';

export function createApp(env: AppEnv): Express {
  const app = express();
  const logger = createLogger(env);

  const allowedOrigins = env.CORS_ORIGINS.split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  app.disable('x-powered-by');
  app.use(requestIdMiddleware);
  app.use(
    pinoHttp({
      logger,
      genReqId: (req) => req.requestId,
      customProps: (req) => ({ requestId: req.requestId }),
    })
  );
  app.use(helmet());
  app.use(
    cors({
      origin: (origin, cb) => {
        if (!origin || allowedOrigins.includes(origin)) {
          cb(null, true);
        } else {
          cb(new AppError('FORBIDDEN', 403, 'Origin not allowed by CORS policy'));
        }
      },
      credentials: true,
    })
  );
  app.use(express.json({ limit: BODY_LIMITS.default }));

  const v1 = express.Router();
  const requireAuth = createAuthMiddleware(env);
  const defaultRateLimit = createRateLimiter({
    ...RATE_LIMITS.default,
    keyPrefix: 'default',
  });

  v1.use(createHealthRouter(env));

  // Phase 1 authenticated probe & validation skeleton (expanded in Phase 2)
  v1.get('/me', requireAuth, defaultRateLimit, (req, res) => {
    res.json({
      id: req.auth!.userId,
      email: req.auth!.email ?? null,
    });
  });

  v1.patch(
    '/me',
    requireAuth,
    defaultRateLimit,
    validate({ body: ProfilePatchSchema }),
    (req, res) => {
      res.json({
        id: req.auth!.userId,
        email: req.auth!.email ?? null,
        updated: req.body,
      });
    }
  );

  app.use('/api/v1', v1);
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
