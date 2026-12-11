import { Router } from 'express';
import { z } from 'zod';
import { SessionListQuerySchema, SessionRenameSchema } from '@sai/shared';
import type { AppEnv } from '../config/env.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { validate } from '../middleware/validate.js';
import {
  deleteSession,
  endSession,
  getSessionWithMessages,
  listSessions,
  renameSession,
} from '../services/sessionService.js';

const IdParamSchema = z.object({ id: z.string().uuid() }).strict();

export function createSessionsRouter(env: AppEnv): Router {
  const router = Router();

  router.get(
    '/',
    validate({ query: SessionListQuerySchema }),
    asyncHandler(async (req, res) => {
      const q = req.query as unknown as {
        kind?: 'sai' | 'twin';
        cursor?: string;
        q?: string;
        limit: number;
      };
      const result = await listSessions(env, req.auth!.userId, req.auth!.accessToken, q);
      res.json(result);
    })
  );

  router.get(
    '/:id',
    validate({ params: IdParamSchema }),
    asyncHandler(async (req, res) => {
      const result = await getSessionWithMessages(
        env,
        req.auth!.userId,
        req.auth!.accessToken,
        req.params.id!
      );
      res.json(result);
    })
  );

  router.patch(
    '/:id',
    validate({ params: IdParamSchema, body: SessionRenameSchema }),
    asyncHandler(async (req, res) => {
      const session = await renameSession(
        env,
        req.auth!.userId,
        req.auth!.accessToken,
        req.params.id!,
        req.body.title
      );
      res.json({ session });
    })
  );

  router.delete(
    '/:id',
    validate({ params: IdParamSchema }),
    asyncHandler(async (req, res) => {
      await deleteSession(env, req.auth!.userId, req.auth!.accessToken, req.params.id!);
      res.status(204).end();
    })
  );

  router.post(
    '/:id/end',
    validate({ params: IdParamSchema }),
    asyncHandler(async (req, res) => {
      const result = await endSession(env, req.auth!.userId, req.auth!.accessToken, req.params.id!);
      res.json(result);
    })
  );

  return router;
}
