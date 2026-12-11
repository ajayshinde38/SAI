import crypto from 'node:crypto';
import { SignJWT } from 'jose';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { parseEnv } from '../src/config/env.js';
import { mockStore } from '../src/db/mockStore.js';

const TEST_SECRET = 'test-supabase-jwt-secret-at-least-32-chars';

function makeTestEnv(overrides: Record<string, string> = {}) {
  return parseEnv({
    NODE_ENV: 'test',
    LOG_LEVEL: 'silent',
    AUTH_TEST_JWT_SECRET: TEST_SECRET,
    USE_MOCK_LLM: 'true',
    USE_MOCK_DATA: 'true',
    FEATURE_HEALING: 'true',
    ...overrides,
  });
}

async function signJwt(sub: string) {
  return new SignJWT({ email: 'seeker@kaalquant.com', role: 'authenticated' })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(sub)
    .setIssuedAt()
    .setExpirationTime('1h')
    .sign(new TextEncoder().encode(TEST_SECRET));
}

describe('Phase 6: Healing sessions, stats, and discontinued face-scan routes', () => {
  beforeEach(() => {
    mockStore.reset();
  });

  it('tracks healing sessions, updates open practice actions on completion, and computes stats', async () => {
    const app = createApp(makeTestEnv());
    const userId = crypto.randomUUID();
    const token = await signJwt(userId);

    const actionId = crypto.randomUUID();
    mockStore.actions.set(userId, [
      {
        id: actionId,
        userId,
        insightId: null,
        description: 'Practice 5 minutes of Heart Chakra breathing',
        status: 'open',
        createdAt: new Date().toISOString(),
        checkedInAt: null,
      },
    ]);

    const startRes = await request(app)
      .post('/api/v1/healing/sessions')
      .set('Authorization', `Bearer ${token}`)
      .send({ chakra: 'heart', frequencyHz: 639 });

    expect(startRes.status).toBe(201);
    const sessionId = startRes.body.session.id as string;
    expect(startRes.body.session.completed).toBe(false);

    const endRes = await request(app)
      .patch(`/api/v1/healing/sessions/${sessionId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ durationSeconds: 300, completed: true });

    expect(endRes.status).toBe(200);
    expect(endRes.body.session.completed).toBe(true);
    expect(endRes.body.completedActionId).toBe(actionId);
    expect(mockStore.actions.get(userId)?.[0]?.status).toBe('done');

    const statsRes = await request(app)
      .get('/api/v1/healing/stats')
      .set('Authorization', `Bearer ${token}`);

    expect(statsRes.status).toBe(200);
    expect(statsRes.body.completedSessions).toBe(1);
    expect(statsRes.body.totalMinutes).toBe(5);
    expect(statsRes.body.streakDays).toBe(1);
    expect(statsRes.body.minutesByChakra.heart).toBe(5);
  });

  it('returns 404 for removed /aura endpoints and rejects face_scan/face_descriptor consents', async () => {
    const app = createApp(makeTestEnv());
    const userId = crypto.randomUUID();
    const token = await signJwt(userId);

    await request(app)
      .get('/api/v1/aura/scans')
      .set('Authorization', `Bearer ${token}`)
      .expect(404);

    await request(app)
      .post('/api/v1/aura/scans')
      .set('Authorization', `Bearer ${token}`)
      .send({})
      .expect(404);

    await request(app)
      .post('/api/v1/aura/face-descriptor')
      .set('Authorization', `Bearer ${token}`)
      .send({})
      .expect(404);

    await request(app)
      .post('/api/v1/aura/face-verify')
      .set('Authorization', `Bearer ${token}`)
      .send({})
      .expect(404);

    await request(app)
      .delete('/api/v1/aura/face-data')
      .set('Authorization', `Bearer ${token}`)
      .expect(404);

    const badScanConsent = await request(app)
      .post('/api/v1/consents')
      .set('Authorization', `Bearer ${token}`)
      .send({ kind: 'face_scan', version: 'v1', granted: true });
    expect(badScanConsent.status).toBe(400);
    expect(badScanConsent.body.error.code).toBe('VALIDATION');

    const badDescConsent = await request(app)
      .post('/api/v1/consents')
      .set('Authorization', `Bearer ${token}`)
      .send({ kind: 'face_descriptor', version: 'v1', granted: true });
    expect(badDescConsent.status).toBe(400);
    expect(badDescConsent.body.error.code).toBe('VALIDATION');
  });
});
