import { Router } from 'express';
import { AccountDeleteSchema, ProfilePatchSchema } from '@sai/shared';
import type { AppEnv } from '../config/env.js';
import { RATE_LIMITS } from '../config/limits.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { createRateLimiter } from '../middleware/rateLimit.js';
import { validate } from '../middleware/validate.js';
import { buildUserExportPayload } from '../services/exportService.js';
import { getWelcomeBack } from '../services/insightService.js';
import { getMe, requestAccountDeletion, updateMe } from '../services/meService.js';
import { z } from 'zod';
import { getProfileAvatar, uploadTwinAvatar } from '../services/twinService.js';

export function createMeRouter(env: AppEnv): Router {
  const router = Router();
  router.get('/avatar', asyncHandler(async (req, res) => {
    res.setHeader('Cache-Control', 'private, no-store');
    res.json(await getProfileAvatar(env, req.auth!.userId, req.auth!.accessToken));
  }));
  router.post('/avatar', createRateLimiter({ ...RATE_LIMITS.default, keyPrefix: 'profile-avatar' }),
    validate({ body: z.object({ mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp']), base64: z.string().min(10).max(3_200_000) }).strict() }),
    asyncHandler(async (req, res) => {
      res.status(201).json(await uploadTwinAvatar(env, req.auth!.userId, req.auth!.accessToken, req.body, 'profile'));
    }));
  const exportLimiter = createRateLimiter({
    ...RATE_LIMITS.exportData,
    keyPrefix: 'export',
  });

  router.get(
    '/',
    asyncHandler(async (req, res) => {
      const result = await getMe(
        env,
        req.auth!.userId,
        req.auth!.email ?? null,
        req.auth!.accessToken
      );
      res.json(result);
    })
  );

  router.get(
    '/welcome',
    asyncHandler(async (req, res) => {
      const result = await getWelcomeBack(env, req.auth!.userId, req.auth!.accessToken);
      res.json(result);
    })
  );

  router.patch(
    '/',
    validate({ body: ProfilePatchSchema }),
    asyncHandler(async (req, res) => {
      const result = await updateMe(
        env,
        req.auth!.userId,
        req.auth!.email ?? null,
        req.auth!.accessToken,
        req.body
      );
      res.json(result);
    })
  );

  router.post(
    '/export',
    exportLimiter,
    asyncHandler(async (req, res) => {
      const payload = await buildUserExportPayload(
        env,
        req.auth!.userId,
        req.auth!.email ?? null,
        req.auth!.accessToken
      );
      const dateStr = payload.exportedAt.slice(0, 10);
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="kaal-quant-export-${dateStr}.json"`
      );
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.status(200).json(payload);
    })
  );

  router.delete(
    '/',
    validate({ body: AccountDeleteSchema }),
    asyncHandler(async (req, res) => {
      const result = await requestAccountDeletion(env, req.auth!.userId);
      res.status(202).json(result);
    })
  );

  return router;
}
