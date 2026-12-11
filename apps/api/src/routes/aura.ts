import { Router } from 'express';
import { AuraScanCreateSchema, FaceDescriptorSchema } from '@sai/shared';
import type { AppEnv } from '../config/env.js';
import { RATE_LIMITS } from '../config/limits.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { createRateLimiter } from '../middleware/rateLimit.js';
import { validate } from '../middleware/validate.js';
import {
  createAuraScan,
  deleteAllFaceData,
  listAuraScans,
  saveFaceDescriptor,
  verifyOwnFaceDescriptor,
} from '../services/auraService.js';

export function createAuraRouter(env: AppEnv): Router {
  const router = Router();
  const limiter = createRateLimiter({
    ...RATE_LIMITS.auraHealing,
    keyPrefix: 'aura',
  });

  router.post(
    '/scans',
    limiter,
    validate({ body: AuraScanCreateSchema }),
    asyncHandler(async (req, res) => {
      const scan = await createAuraScan(env, req.auth!.userId, req.auth!.accessToken, req.body);
      res.status(201).json({ scan });
    })
  );

  router.get(
    '/scans',
    asyncHandler(async (req, res) => {
      const scans = await listAuraScans(env, req.auth!.userId, req.auth!.accessToken);
      res.json({ scans });
    })
  );

  router.post(
    '/face-descriptor',
    limiter,
    validate({ body: FaceDescriptorSchema }),
    asyncHandler(async (req, res) => {
      const descriptor = await saveFaceDescriptor(
        env,
        req.auth!.userId,
        req.auth!.accessToken,
        req.body.embedding
      );
      res.status(201).json({ descriptor });
    })
  );

  router.post(
    '/face-verify',
    limiter,
    validate({ body: FaceDescriptorSchema }),
    asyncHandler(async (req, res) => {
      const result = await verifyOwnFaceDescriptor(
        env,
        req.auth!.userId,
        req.auth!.accessToken,
        req.body.embedding
      );
      res.json(result);
    })
  );

  router.delete(
    '/face-data',
    asyncHandler(async (req, res) => {
      await deleteAllFaceData(env, req.auth!.userId, req.auth!.accessToken);
      res.status(204).send();
    })
  );

  return router;
}
