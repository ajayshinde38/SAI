import { Router } from 'express';
import { ConsentCreateSchema } from '@sai/shared';
import type { AppEnv } from '../config/env.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { validate } from '../middleware/validate.js';
import {
  listConsents,
  recordConsent,
  summarizeLatestConsents,
} from '../services/consentService.js';

export function createConsentsRouter(env: AppEnv): Router {
  const router = Router();

  router.get(
    '/',
    asyncHandler(async (req, res) => {
      const records = await listConsents(env, req.auth!.userId, req.auth!.accessToken);
      res.json({
        latest: summarizeLatestConsents(records),
        history: records,
      });
    })
  );

  router.post(
    '/',
    validate({ body: ConsentCreateSchema }),
    asyncHandler(async (req, res) => {
      const created = await recordConsent(
        env,
        req.auth!.userId,
        req.auth!.accessToken,
        req.body
      );
      res.status(201).json({ consent: created });
    })
  );

  return router;
}
