import { Router } from 'express';
import { z } from 'zod';
import { HealingSessionCreateSchema, HealingSessionPatchSchema } from '@sai/shared';
import type { AppEnv } from '../config/env.js';
import { RATE_LIMITS } from '../config/limits.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { createRateLimiter } from '../middleware/rateLimit.js';
import { validate } from '../middleware/validate.js';
import {
  completeHealingSession,
  createHealingSession,
  getHealingStats,
} from '../services/healingService.js';

const IdParamSchema = z.object({ id: z.string().uuid() }).strict();

export function createHealingRouter(env: AppEnv): Router {
  const router = Router();
  const limiter = createRateLimiter({
    ...RATE_LIMITS.auraHealing,
    keyPrefix: 'healing',
  });

  router.post(
    '/sessions',
    limiter,
    validate({ body: HealingSessionCreateSchema }),
    asyncHandler(async (req, res) => {
      const session = await createHealingSession(
        env,
        req.auth!.userId,
        req.auth!.accessToken,
        req.body
      );
      res.status(201).json({ session });
    })
  );

  router.patch(
    '/sessions/:id',
    limiter,
    validate({ params: IdParamSchema, body: HealingSessionPatchSchema }),
    asyncHandler(async (req, res) => {
      const result = await completeHealingSession(
        env,
        req.auth!.userId,
        req.auth!.accessToken,
        req.params.id!,
        req.body
      );
      res.json(result);
    })
  );

  router.get(
    '/stats',
    asyncHandler(async (req, res) => {
      const stats = await getHealingStats(env, req.auth!.userId, req.auth!.accessToken);
      res.json(stats);
    })
  );

  return router;
}
