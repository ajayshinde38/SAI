import { Router } from 'express';
import { z } from 'zod';
import type { AppEnv } from '../config/env.js';
import { RATE_LIMITS } from '../config/limits.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { createRateLimiter } from '../middleware/rateLimit.js';
import { validate } from '../middleware/validate.js';
import {
  getLatestTelemetry,
  getTelemetryHistory,
  getTelemetryStatus,
  triggerInstantAnalysis,
} from '../services/telemetryService.js';

const InstantAnalysisBodySchema = z
  .object({
    sessionId: z.string().uuid().optional(),
  })
  .strict();

const HistoryQuerySchema = z
  .object({
    range: z.enum(['7d', '30d', '90d']).default('30d'),
  })
  .strict();

export function createAnalysisRouter(env: AppEnv): Router {
  const router = Router();
  const analysisLimiter = createRateLimiter({
    ...RATE_LIMITS.analysis,
    keyPrefix: 'analysis',
  });

  router.post(
    '/instant',
    analysisLimiter,
    validate({ body: InstantAnalysisBodySchema }),
    asyncHandler(async (req, res) => {
      const result = await triggerInstantAnalysis(
        env,
        req.auth!.userId,
        req.auth!.accessToken,
        req.body.sessionId
      );
      res.status(result.status === 'queued' ? 202 : 200).json(result);
    })
  );

  return router;
}

export function createTelemetryRouter(env: AppEnv): Router {
  const router = Router();

  router.get(
    '/status',
    asyncHandler(async (req, res) => {
      const status = await getTelemetryStatus(env, req.auth!.userId);
      res.json(status);
    })
  );

  router.get(
    '/latest',
    asyncHandler(async (req, res) => {
      const snapshot = await getLatestTelemetry(env, req.auth!.userId, req.auth!.accessToken);
      res.json({ empty: snapshot === null, snapshot });
    })
  );

  router.get(
    '/history',
    validate({ query: HistoryQuerySchema }),
    asyncHandler(async (req, res) => {
      const range = (req.query as z.infer<typeof HistoryQuerySchema>).range;
      const points = await getTelemetryHistory(
        env,
        req.auth!.userId,
        req.auth!.accessToken,
        range
      );
      res.json({ range, points });
    })
  );

  return router;
}
