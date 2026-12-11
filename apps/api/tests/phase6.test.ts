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
    SUPABASE_JWT_SECRET: TEST_SECRET,
    USE_MOCK_LLM: 'true',
    USE_MOCK_DATA: 'true',
    FEATURE_HEALING: 'true',
    FEATURE_AURA: 'true',
    FEATURE_FACE_VERIFY: 'true',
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

describe('Phase 6: Healing sessions, stats, Aura scans, and 1:1 face data privacy', () => {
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

  it('enforces face_scan consent, stores non-image vector scans, supports 1:1 face verify, and deletes face data', async () => {
    const app = createApp(makeTestEnv());
    const userA = crypto.randomUUID();
    const userB = crypto.randomUUID();
    const tokenA = await signJwt(userA);
    const tokenB = await signJwt(userB);

    const scanPayload = {
      emotions: {
        happy: 0.65,
        neutral: 0.25,
        sad: 0.02,
        angry: 0.01,
        fearful: 0.02,
        disgusted: 0.01,
        surprised: 0.04,
      },
      dominantEmotion: 'happy',
      energyBand: 'high',
      archetype: 'Radiant Creator',
      chakra: 'heart',
      frequencyHz: 639,
    };

    // Without face_scan consent -> 403
    const denied = await request(app)
      .post('/api/v1/aura/scans')
      .set('Authorization', `Bearer ${tokenA}`)
      .send(scanPayload);
    expect(denied.status).toBe(403);
    expect(denied.body.error.code).toBe('CONSENT_REQUIRED');

    // Grant face_scan and face_descriptor consents
    await request(app)
      .post('/api/v1/consents')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ kind: 'face_scan', version: 'v1', granted: true })
      .expect(201);
    await request(app)
      .post('/api/v1/consents')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ kind: 'face_descriptor', version: 'v1', granted: true })
      .expect(201);

    const savedScan = await request(app)
      .post('/api/v1/aura/scans')
      .set('Authorization', `Bearer ${tokenA}`)
      .send(scanPayload);
    expect(savedScan.status).toBe(201);
    expect(savedScan.body.scan.archetype).toBe('Radiant Creator');
    expect(savedScan.body.scan.chakra).toBe('heart');
    expect(savedScan.body.scan.frequencyHz).toBe(639);

    // 1:1 face descriptor save and verify scoped strictly to userA
    const embeddingA = Array.from({ length: 128 }, (_, i) => (i % 2 === 0 ? 0.1 : 0.2));
    await request(app)
      .post('/api/v1/aura/face-descriptor')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ embedding: embeddingA })
      .expect(201);

    const verifyMatch = await request(app)
      .post('/api/v1/aura/face-verify')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ embedding: embeddingA });
    expect(verifyMatch.status).toBe(200);
    expect(verifyMatch.body.enrolled).toBe(true);
    expect(verifyMatch.body.verified).toBe(true);

    // User B granting own consent cannot verify against User A's stored descriptor (strict 1:1)
    await request(app)
      .post('/api/v1/consents')
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ kind: 'face_descriptor', version: 'v1', granted: true })
      .expect(201);
    const verifyUserB = await request(app)
      .post('/api/v1/aura/face-verify')
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ embedding: embeddingA });
    expect(verifyUserB.status).toBe(200);
    expect(verifyUserB.body.enrolled).toBe(false);
    expect(verifyUserB.body.verified).toBe(false);

    // Delete all face data removes scans + descriptors for userA
    await request(app)
      .delete('/api/v1/aura/face-data')
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(204);

    const listAfter = await request(app)
      .get('/api/v1/aura/scans')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(listAfter.body.scans).toHaveLength(0);
    expect(mockStore.faceDescriptors.filter((d) => d.userId === userA)).toHaveLength(0);
  });
});
