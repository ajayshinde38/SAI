import { Router } from 'express';
import { z } from 'zod';
import { TwinUpdateSchema } from '@sai/shared';
import type { AppEnv } from '../config/env.js';
import { RATE_LIMITS } from '../config/limits.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { createRateLimiter } from '../middleware/rateLimit.js';
import { validate } from '../middleware/validate.js';
import { getTwinState, uploadTwinAvatar, upsertTwinProfile } from '../services/twinService.js';

const AvatarUploadSchema = z
  .object({
    mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
    base64: z.string().min(10).max(3_200_000),
  })
  .strict();

export function createTwinRouter(env: AppEnv): Router {
  const router = Router();
  const limiter = createRateLimiter({
    ...RATE_LIMITS.default,
    keyPrefix: 'twin',
  });

  router.get(
    '/',
    limiter,
    asyncHandler(async (req, res) => {
      const state = await getTwinState(env, req.auth!.userId, req.auth!.accessToken);
      res.json(state);
    })
  );

  router.put(
    '/',
    limiter,
    validate({ body: TwinUpdateSchema }),
    asyncHandler(async (req, res) => {
      const state = await upsertTwinProfile(env, req.auth!.userId, req.auth!.accessToken, req.body);
      res.json(state);
    })
  );

  router.post(
    '/avatar',
    limiter,
    validate({ body: AvatarUploadSchema }),
    asyncHandler(async (req, res) => {
      const result = await uploadTwinAvatar(env, req.auth!.userId, req.auth!.accessToken, req.body);
      res.status(201).json(result);
    })
  );

  return router;
}
