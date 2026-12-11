import { Router } from 'express';
import { z } from 'zod';
import { MemoryPatchSchema } from '@sai/shared';
import type { AppEnv } from '../config/env.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { validate } from '../middleware/validate.js';
import {
  deleteMemoryItem,
  forgetAllMemory,
  listMemory,
  updateMemoryItem,
} from '../services/memoryService.js';

const IdParamSchema = z.object({ id: z.string().uuid() }).strict();

export function createMemoryRouter(env: AppEnv): Router {
  const router = Router();

  router.get(
    '/',
    asyncHandler(async (req, res) => {
      const items = await listMemory(env, req.auth!.userId, req.auth!.accessToken);
      res.json({ items });
    })
  );

  router.patch(
    '/:id',
    validate({ params: IdParamSchema, body: MemoryPatchSchema }),
    asyncHandler(async (req, res) => {
      const item = await updateMemoryItem(
        env,
        req.auth!.userId,
        req.auth!.accessToken,
        req.params.id!,
        req.body
      );
      res.json({ item });
    })
  );

  router.delete(
    '/:id',
    validate({ params: IdParamSchema }),
    asyncHandler(async (req, res) => {
      await deleteMemoryItem(env, req.auth!.userId, req.auth!.accessToken, req.params.id!);
      res.status(204).end();
    })
  );

  router.delete(
    '/',
    asyncHandler(async (req, res) => {
      await forgetAllMemory(env, req.auth!.userId, req.auth!.accessToken);
      res.status(204).end();
    })
  );

  return router;
}
