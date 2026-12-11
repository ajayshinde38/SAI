import { Router } from 'express';
import { z } from 'zod';
import { ActionPatchSchema } from '@sai/shared';
import type { AppEnv } from '../config/env.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { validate } from '../middleware/validate.js';
import { listActions, listInsights, updateActionStatus } from '../services/insightService.js';

const IdParamSchema = z.object({ id: z.string().uuid() }).strict();

export function createInsightsRouter(env: AppEnv): Router {
  const router = Router();
  router.get(
    '/',
    asyncHandler(async (req, res) => {
      const insights = await listInsights(env, req.auth!.userId, req.auth!.accessToken);
      res.json({ insights });
    })
  );
  return router;
}

export function createActionsRouter(env: AppEnv): Router {
  const router = Router();
  router.get(
    '/',
    asyncHandler(async (req, res) => {
      const actions = await listActions(env, req.auth!.userId, req.auth!.accessToken);
      res.json({ actions });
    })
  );

  router.patch(
    '/:id',
    validate({ params: IdParamSchema, body: ActionPatchSchema }),
    asyncHandler(async (req, res) => {
      const action = await updateActionStatus(
        env,
        req.auth!.userId,
        req.auth!.accessToken,
        req.params.id!,
        req.body.status
      );
      res.json({ action });
    })
  );
  return router;
}
