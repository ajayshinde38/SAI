import crypto from 'node:crypto';
import { SignJWT } from 'jose';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { parseEnv } from '../src/config/env.js';

const TEST_SECRET = 'test-supabase-jwt-secret-at-least-32-chars';

function makeTestEnv() {
  return parseEnv({
    NODE_ENV: 'test',
    PORT: '8080',
    LOG_LEVEL: 'silent',
    APP_ORIGIN: 'http://localhost:5173',
    CORS_ORIGINS: 'http://localhost:5173',
    AUTH_TEST_JWT_SECRET: TEST_SECRET,
    USE_MOCK_LLM: 'true',
    USE_MOCK_DATA: 'true',
  });
}

async function signTestJwt(sub: string, expiresIn = '1h') {
  return new SignJWT({ email: 'seeker@kaalquant.com', role: 'authenticated' })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(sub)
    .setIssuedAt()
    .setExpirationTime(expiresIn)
    .sign(new TextEncoder().encode(TEST_SECRET));
}

describe('Phase 1 API foundations', () => {
  it('validates env and fails fast when production enables mocks or omits secrets', () => {
    expect(() =>
      parseEnv({
        NODE_ENV: 'production',
        USE_MOCK_LLM: 'true',
      })
    ).toThrow();

    expect(() =>
      parseEnv({
        NODE_ENV: 'production',
        USE_MOCK_LLM: 'false',
      })
    ).toThrow();
  });

  it('serves GET /api/v1/health with requestId header and readiness checks', async () => {
    const app = createApp(makeTestEnv());
    const res = await request(app).get('/api/v1/health');

    expect(res.status).toBe(200);
    expect(res.headers['x-request-id']).toBeTruthy();
    expect(res.body.status).toBe('ok');
    expect(res.body.checks).toEqual({
      db: 'unconfigured',
      queue: 'unconfigured',
      deepseekConfigured: true,
      mockLlm: true,
    });
  });

  it('rejects unauthenticated, expired, and malformed JWTs on protected endpoints', async () => {
    const app = createApp(makeTestEnv());

    const noAuth = await request(app).get('/api/v1/me');
    expect(noAuth.status).toBe(401);
    expect(noAuth.body.error.code).toBe('UNAUTHENTICATED');

    const badToken = await request(app)
      .get('/api/v1/me')
      .set('Authorization', 'Bearer not-a-jwt');
    expect(badToken.status).toBe(401);
    expect(badToken.body.error.code).toBe('UNAUTHENTICATED');

    const expiredJwt = await signTestJwt(crypto.randomUUID(), '-10s');
    const expiredRes = await request(app)
      .get('/api/v1/me')
      .set('Authorization', `Bearer ${expiredJwt}`);
    expect(expiredRes.status).toBe(401);

    const invalidSubJwt = await signTestJwt('invalid sub with spaces');
    const invalidSubRes = await request(app)
      .get('/api/v1/me')
      .set('Authorization', `Bearer ${invalidSubJwt}`);
    expect(invalidSubRes.status).toBe(401);

    const clerkSub = 'user_2abc123XYZ';
    const clerkJwt = await signTestJwt(clerkSub);
    const clerkRes = await request(app)
      .get('/api/v1/me')
      .set('Authorization', `Bearer ${clerkJwt}`);
    expect(clerkRes.status).toBe(200);
    expect(clerkRes.body.profile.id).toBe(clerkSub);
  });

  it('authenticates valid JWT and validates strict Zod payloads', async () => {
    const app = createApp(makeTestEnv());
    const userId = crypto.randomUUID();
    const token = await signTestJwt(userId);

    const meRes = await request(app)
      .get('/api/v1/me')
      .set('Authorization', `Bearer ${token}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.profile.id).toBe(userId);
    expect(meRes.body.profile.email).toBe('seeker@kaalquant.com');

    // Unknown field must be rejected by .strict()
    const badPatch = await request(app)
      .patch('/api/v1/me')
      .set('Authorization', `Bearer ${token}`)
      .send({ displayName: 'Kaal', user_id: 'spoofed' });
    expect(badPatch.status).toBe(400);
    expect(badPatch.body.error.code).toBe('VALIDATION');

    const okPatch = await request(app)
      .patch('/api/v1/me')
      .set('Authorization', `Bearer ${token}`)
      .send({ displayName: 'Kaal', language: 'en', ageConfirmed18: true });
    expect(okPatch.status).toBe(200);
    expect(okPatch.body.profile.displayName).toBe('Kaal');
  });

  it('returns standard error format for unknown routes and rejects disallowed CORS origins', async () => {
    const app = createApp(makeTestEnv());

    const notFound = await request(app).get('/api/v1/does-not-exist');
    expect(notFound.status).toBe(404);
    expect(notFound.body.error.code).toBe('NOT_FOUND');
    expect(notFound.body.error.requestId).toBeTruthy();

    const badCors = await request(app)
      .get('/api/v1/health')
      .set('Origin', 'https://evil.example.com');
    expect(badCors.status).toBe(403);
    expect(badCors.body.error.code).toBe('FORBIDDEN');
  });

  it('enforces rate limit and emits Retry-After', async () => {
    const app = createApp(makeTestEnv());
    const userId = crypto.randomUUID();
    const token = await signTestJwt(userId);

    let lastStatus = 200;
    let retryAfter: string | undefined;
    for (let i = 0; i < 61; i++) {
      const res = await request(app)
        .get('/api/v1/me')
        .set('Authorization', `Bearer ${token}`);
      lastStatus = res.status;
      retryAfter = res.headers['retry-after'];
    }

    expect(lastStatus).toBe(429);
    expect(Number(retryAfter)).toBeGreaterThanOrEqual(1);
  });
});
