import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import { parseEnv, type AppEnv } from './config/env.js';
import { BODY_LIMITS, RATE_LIMITS } from './config/limits.js';
import { createLogger } from './config/logger.js';
import { createAuthMiddleware } from './middleware/auth.js';
import { AppError, errorHandler, notFoundHandler } from './middleware/error.js';
import { createRateLimiter } from './middleware/rateLimit.js';
import { requestIdMiddleware } from './middleware/requestId.js';
import { createConsentsRouter } from './routes/consents.js';
import { createChatRouter } from './routes/chat.js';
import { createHealingRouter } from './routes/healing.js';
import { createHealthRouter } from './routes/health.js';
import { createActionsRouter, createInsightsRouter } from './routes/insights.js';
import { createMeRouter } from './routes/me.js';
import { createMemoryRouter } from './routes/memory.js';
import { createPresentationsRouter } from './routes/presentations.js';
import { createSessionsRouter } from './routes/sessions.js';
import { createAnalysisRouter, createTelemetryRouter } from './routes/telemetry.js';
import { createTwinRouter } from './routes/twin.js';
import { createConsciousnessMapRouter } from './routes/consciousnessMap.js';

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
  app.use(
    helmet({
      referrerPolicy: { policy: 'no-referrer' },
      crossOriginResourcePolicy: { policy: 'same-origin' },
    })
  );
  const vercelOrigins = [process.env.VERCEL_URL, process.env.VERCEL_PROJECT_PRODUCTION_URL]
    .filter((host): host is string => Boolean(host))
    .map((host) => `https://${host}`);

  app.use((req, res, next) => {
    const requestHost = req.get('x-forwarded-host') ?? req.get('host');
    cors({
      origin: (origin, cb) => {
        if (!origin || allowedOrigins.includes(origin) || vercelOrigins.includes(origin)) {
          cb(null, true);
          return;
        }
        try {
          if (requestHost && new URL(origin).host === requestHost) {
            cb(null, true);
            return;
          }
        } catch {
          // Invalid origin URL falls through to forbidden.
        }
        cb(new AppError('FORBIDDEN', 403, 'Origin not allowed by CORS policy'));
      },
      credentials: true,
    })(req, res, next);
  });
  app.use((req, res, next) => {
    const parser = express.json({
      limit: ['/api/v1/twin/avatar', '/api/v1/me/avatar'].includes(req.path) ? '3mb' : BODY_LIMITS.default,
    });
    parser(req, res, next);
  });

  const v1 = express.Router();
  const requireAuth = createAuthMiddleware(env);
  const defaultRateLimit = createRateLimiter({
    ...RATE_LIMITS.default,
    keyPrefix: 'default',
  });

  v1.use(createHealthRouter(env));
  v1.use('/me', requireAuth, defaultRateLimit, createMeRouter(env));
  v1.use('/consents', requireAuth, defaultRateLimit, createConsentsRouter(env));
  v1.use('/memory', requireAuth, defaultRateLimit, createMemoryRouter(env));
  v1.use('/insights', requireAuth, defaultRateLimit, createInsightsRouter(env));
  v1.use('/actions', requireAuth, defaultRateLimit, createActionsRouter(env));
  v1.use('/sessions', requireAuth, defaultRateLimit, createSessionsRouter(env));
  v1.use('/chat', requireAuth, createChatRouter(env));
  v1.use('/analysis', requireAuth, createAnalysisRouter(env));
  v1.use('/telemetry', requireAuth, defaultRateLimit, createTelemetryRouter(env));
  v1.use('/healing', requireAuth, defaultRateLimit, createHealingRouter(env));
  v1.use('/twin', requireAuth, createTwinRouter(env));
  v1.use('/presentations', requireAuth, defaultRateLimit, createPresentationsRouter(env));
  v1.use('/cm', defaultRateLimit, createConsciousnessMapRouter(env));

  app.use('/api/v1', v1);
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

let cachedApp: Express | null = null;

export default function handler(req: express.Request, res: express.Response): void {
  if (!cachedApp) {
    cachedApp = createApp(parseEnv());
  }
  cachedApp(req, res);
}
