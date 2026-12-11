import express, { Router } from 'express';
import { ChatRegenerateRequestSchema, ChatStreamRequestSchema } from '@sai/shared';
import type { AppEnv } from '../config/env.js';
import { BODY_LIMITS, RATE_LIMITS } from '../config/limits.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { createRateLimiter } from '../middleware/rateLimit.js';
import { validate } from '../middleware/validate.js';
import { handleChatRegenerate, handleChatStream } from '../services/chatService.js';

export function createChatRouter(env: AppEnv): Router {
  const router = Router();
  const chatRateLimit = createRateLimiter({
    ...RATE_LIMITS.chat,
    keyPrefix: 'chat',
  });

  router.use(express.json({ limit: BODY_LIMITS.chat }));

  router.post(
    '/stream',
    chatRateLimit,
    validate({ body: ChatStreamRequestSchema }),
    asyncHandler(async (req, res) => {
      await handleChatStream(env, req, res, req.body);
    })
  );

  router.post(
    '/regenerate',
    chatRateLimit,
    validate({ body: ChatRegenerateRequestSchema }),
    asyncHandler(async (req, res) => {
      await handleChatRegenerate(env, req, res, req.body.sessionId);
    })
  );

  return router;
}
