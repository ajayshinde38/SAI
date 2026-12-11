import crypto from 'node:crypto';
import { SignJWT } from 'jose';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { parseEnv } from '../src/config/env.js';
import { mockStore } from '../src/db/mockStore.js';

const TEST_SECRET = 'test-supabase-jwt-secret-at-least-32-chars';

function makeTestEnv() {
  return parseEnv({
    NODE_ENV: 'test',
    LOG_LEVEL: 'silent',
    AUTH_TEST_JWT_SECRET: TEST_SECRET,
    USE_MOCK_LLM: 'true',
    USE_MOCK_DATA: 'true',
  });
}

async function signJwt(sub: string, email = 'seeker@kaalquant.com') {
  return new SignJWT({ email, role: 'authenticated' })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(sub)
    .setIssuedAt()
    .setExpirationTime('1h')
    .sign(new TextEncoder().encode(TEST_SECRET));
}

describe('Phase 2: /me, /consents, /memory, and account delete', () => {
  beforeEach(() => {
    mockStore.reset();
  });

  it('enforces 18+ age and required consents before completing onboarding', async () => {
    const app = createApp(makeTestEnv());
    const userId = crypto.randomUUID();
    const token = await signJwt(userId);

    // Attempt onboarding completion without 18+ confirmation -> 400 VALIDATION
    const noAge = await request(app)
      .patch('/api/v1/me')
      .set('Authorization', `Bearer ${token}`)
      .send({ displayName: 'Aarav', onboardingCompleted: true });
    expect(noAge.status).toBe(400);
    expect(noAge.body.error.code).toBe('VALIDATION');

    // Confirm 18+ but no terms/privacy consent -> 403 CONSENT_REQUIRED
    const noConsents = await request(app)
      .patch('/api/v1/me')
      .set('Authorization', `Bearer ${token}`)
      .send({ displayName: 'Aarav', ageConfirmed18: true, onboardingCompleted: true });
    expect(noConsents.status).toBe(403);
    expect(noConsents.body.error.code).toBe('CONSENT_REQUIRED');

    // Grant required consents
    await request(app)
      .post('/api/v1/consents')
      .set('Authorization', `Bearer ${token}`)
      .send({ kind: 'terms', version: '2026-12', granted: true })
      .expect(201);
    await request(app)
      .post('/api/v1/consents')
      .set('Authorization', `Bearer ${token}`)
      .send({ kind: 'privacy', version: '2026-12', granted: true })
      .expect(201);
    await request(app)
      .post('/api/v1/consents')
      .set('Authorization', `Bearer ${token}`)
      .send({ kind: 'chat_analysis', version: '2026-12', granted: true })
      .expect(201);

    const completed = await request(app)
      .patch('/api/v1/me')
      .set('Authorization', `Bearer ${token}`)
      .send({
        displayName: 'Aarav',
        timezone: 'Asia/Kolkata',
        language: 'hinglish',
        ageConfirmed18: true,
        onboardingCompleted: true,
      });

    expect(completed.status).toBe(200);
    expect(completed.body.profile.onboardingCompletedAt).toBeTruthy();
    expect(completed.body.profile.language).toBe('hinglish');
    expect(completed.body.consents.chat_analysis.granted).toBe(true);

    // Revoke chat_analysis consent and verify latest reflects false while history keeps both
    await request(app)
      .post('/api/v1/consents')
      .set('Authorization', `Bearer ${token}`)
      .send({ kind: 'chat_analysis', version: '2026-12', granted: false })
      .expect(201);

    const consentsRes = await request(app)
      .get('/api/v1/consents')
      .set('Authorization', `Bearer ${token}`);
    expect(consentsRes.status).toBe(200);
    expect(consentsRes.body.latest.chat_analysis.granted).toBe(false);
    expect(consentsRes.body.history.length).toBe(4);
  });

  it('supports listing, editing, deleting single items, and forgetting all memory', async () => {
    const app = createApp(makeTestEnv());
    const userId = crypto.randomUUID();
    const otherUserId = crypto.randomUUID();
    const token = await signJwt(userId);
    const otherToken = await signJwt(otherUserId, 'other@kaalquant.com');

    const mem1 = {
      id: crypto.randomUUID(),
      userId,
      kind: 'goal' as const,
      content: 'Wants calmer mornings',
      confidence: 0.9,
      active: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    const mem2 = {
      id: crypto.randomUUID(),
      userId,
      kind: 'value' as const,
      content: 'Values family honesty',
      confidence: 0.85,
      active: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    mockStore.memory.set(userId, [mem1, mem2]);

    const listRes = await request(app)
      .get('/api/v1/memory')
      .set('Authorization', `Bearer ${token}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.items).toHaveLength(2);

    // Ownership isolation: another user cannot edit or delete userId's memory
    await request(app)
      .patch(`/api/v1/memory/${mem1.id}`)
      .set('Authorization', `Bearer ${otherToken}`)
      .send({ content: 'Hacked' })
      .expect(404);

    const patchRes = await request(app)
      .patch(`/api/v1/memory/${mem1.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ content: 'Wants mindful mornings' });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.item.content).toBe('Wants mindful mornings');

    await request(app)
      .delete(`/api/v1/memory/${mem1.id}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(204);

    const afterOne = await request(app)
      .get('/api/v1/memory')
      .set('Authorization', `Bearer ${token}`);
    expect(afterOne.body.items).toHaveLength(1);

    await request(app)
      .delete('/api/v1/memory')
      .set('Authorization', `Bearer ${token}`)
      .expect(204);

    const afterForgetAll = await request(app)
      .get('/api/v1/memory')
      .set('Authorization', `Bearer ${token}`);
    expect(afterForgetAll.body.items).toHaveLength(0);
  });

  it('requires typed DELETE confirmation for DELETE /api/v1/me', async () => {
    const app = createApp(makeTestEnv());
    const userId = crypto.randomUUID();
    const token = await signJwt(userId);

    await request(app)
      .delete('/api/v1/me')
      .set('Authorization', `Bearer ${token}`)
      .send({ confirm: 'nope' })
      .expect(400);

    const delRes = await request(app)
      .delete('/api/v1/me')
      .set('Authorization', `Bearer ${token}`)
      .send({ confirm: 'DELETE' });
    expect(delRes.status).toBe(202);
    expect(delRes.body.jobId).toBeTruthy();
    expect(mockStore.deletedUsers.has(userId)).toBe(true);
  });
});
