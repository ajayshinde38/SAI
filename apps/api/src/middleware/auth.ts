import type { NextFunction, Request, Response } from 'express';
import { createRemoteJWKSet, importSPKI, jwtVerify } from 'jose';
import type { AppEnv } from '../config/env.js';
import { mockStore } from '../db/mockStore.js';
import { AppError } from './error.js';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CLERK_SUB_REGEX = /^[A-Za-z0-9._:-]{1,128}$/;

function deriveClerkJwksUrl(env: AppEnv): string | null {
  if (env.CLERK_JWKS_URL) {
    return env.CLERK_JWKS_URL;
  }
  const pubKey = (env.CLERK_PUBLISHABLE_KEY || env.VITE_CLERK_PUBLISHABLE_KEY || '').trim();
  const match = pubKey.match(/^pk_(?:test|live)_([A-Za-z0-9+/=_-]+)$/);
  if (!match?.[1]) return null;
  try {
    const decoded = Buffer.from(match[1], 'base64').toString('utf8').replace(/\$$/, '').trim();
    if (!decoded || !decoded.includes('.')) return null;
    return `https://${decoded}/.well-known/jwks.json`;
  } catch {
    return null;
  }
}

export function createAuthMiddleware(env: AppEnv) {
  const jwksUrl = deriveClerkJwksUrl(env);
  const jwks = jwksUrl ? createRemoteJWKSet(new URL(jwksUrl)) : null;

  const pemKey = (env.CLERK_JWT_KEY || '').replace(/\\n/g, '\n').trim();
  const publicKeyPromise = pemKey ? importSPKI(pemKey, 'RS256').catch(() => null) : null;

  const testHmacSecret =
    env.NODE_ENV === 'test' && env.AUTH_TEST_JWT_SECRET
      ? new TextEncoder().encode(env.AUTH_TEST_JWT_SECRET)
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

      let payload: Record<string, unknown>;
      if (testHmacSecret) {
        ({ payload } = await jwtVerify(token, testHmacSecret, { algorithms: ['HS256'] }));
      } else if (publicKeyPromise) {
        const key = await publicKeyPromise;
        if (!key) {
          throw new AppError('INTERNAL', 500, 'Invalid CLERK_JWT_KEY configuration');
        }
        ({ payload } = await jwtVerify(token, key, { algorithms: ['RS256'] }));
      } else if (jwks) {
        ({ payload } = await jwtVerify(token, jwks, { algorithms: ['RS256'] }));
      } else {
        throw new AppError('INTERNAL', 500, 'Clerk authentication verifier is not configured');
      }

      const sub = typeof payload.sub === 'string' ? payload.sub.trim() : '';
      if (!sub || !CLERK_SUB_REGEX.test(sub)) {
        throw new AppError('UNAUTHENTICATED', 401, 'Invalid token subject');
      }

      if (env.USE_MOCK_DATA && !env.SUPABASE_URL && mockStore.deletedUsers.has(sub)) {
        throw new AppError('UNAUTHENTICATED', 401, 'Account has been deleted');
      }

      const email =
        typeof payload.email === 'string'
          ? payload.email
          : typeof payload.primary_email === 'string'
            ? payload.primary_email
            : undefined;

      req.auth = {
        userId: sub,
        email,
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
