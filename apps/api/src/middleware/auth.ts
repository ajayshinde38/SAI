import type { NextFunction, Request, Response } from 'express';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import type { AppEnv } from '../config/env.js';
import { mockStore } from '../db/mockStore.js';
import { AppError } from './error.js';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function createAuthMiddleware(env: AppEnv) {
  const jwks = env.SUPABASE_URL
    ? createRemoteJWKSet(new URL(`${env.SUPABASE_URL.replace(/\/+$/, '')}/auth/v1/.well-known/jwks.json`))
    : null;
  const hmacSecret = env.SUPABASE_JWT_SECRET
    ? new TextEncoder().encode(env.SUPABASE_JWT_SECRET)
    : null;

  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      const authHeader = req.header('authorization');
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        throw new AppError('UNAUTHENTICATED', 401, 'Missing or invalid Authorization header');
      }

      const token = authHeader.slice(7).trim();
      if (!token) {
        throw new AppError('UNAUTHENTICATED', 401, 'Missing access token');
      }

      // Dev-only local mock token support strictly when running local mock mode without Supabase
      if (
        env.NODE_ENV === 'development' &&
        env.USE_MOCK_DATA &&
        !env.SUPABASE_URL &&
        token.startsWith('dev-mock:')
      ) {
        const mockSub = token.slice('dev-mock:'.length).trim();
        if (!UUID_REGEX.test(mockSub)) {
          throw new AppError('UNAUTHENTICATED', 401, 'Invalid dev mock subject');
        }
        if (mockStore.deletedUsers.has(mockSub)) {
          throw new AppError('UNAUTHENTICATED', 401, 'Account has been deleted');
        }
        req.auth = {
          userId: mockSub,
          email: 'dev@kaalquant.local',
          accessToken: token,
        };
        next();
        return;
      }

      if (!hmacSecret && !jwks) {
        throw new AppError('INTERNAL', 500, 'Authentication verifier is not configured');
      }

      const { payload } = hmacSecret
        ? await jwtVerify(token, hmacSecret, { algorithms: ['HS256'] })
        : await jwtVerify(token, jwks!);

      const sub = typeof payload.sub === 'string' ? payload.sub : '';
      if (!sub || !UUID_REGEX.test(sub)) {
        throw new AppError('UNAUTHENTICATED', 401, 'Invalid token subject');
      }

      if (env.USE_MOCK_DATA && !env.SUPABASE_URL && mockStore.deletedUsers.has(sub)) {
        throw new AppError('UNAUTHENTICATED', 401, 'Account has been deleted');
      }

      req.auth = {
        userId: sub,
        email: typeof payload.email === 'string' ? payload.email : undefined,
        accessToken: token,
      };
      next();
    } catch (err) {
      if (err instanceof AppError) {
        next(err);
        return;
      }
      next(new AppError('UNAUTHENTICATED', 401, 'Invalid or expired access token'));
    }
  };
}
