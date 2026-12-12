import crypto from 'node:crypto';
import { SignJWT } from 'jose';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { computeDerivedMetrics } from '../src/ai/analysis/compute.js';
import { validateAndCapTelemetry } from '../src/ai/analysis/validate.js';
import { TWIN_PROMPT_VERSION } from '../src/ai/prompts/twin.js';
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
    FEATURE_TWIN: 'true',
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

// Minimal valid 1x1 PNG buffer (67 bytes)
const MINI_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

describe('Phase 7: Digital Twin profile, Soul Card, avatar upload, and Twin chat', () => {
  beforeEach(() => {
    mockStore.reset();
  });

  it('shares account uploads with Digital Twin while preserving consent and user isolation', async () => {
    const app = createApp(makeTestEnv());
    const userId = crypto.randomUUID();
    const token = await signJwt(userId);
    const otherToken = await signJwt(crypto.randomUUID());
    await request(app).get('/api/v1/me/avatar').expect(401);
    const first = await request(app).post('/api/v1/me/avatar').set('Authorization', `Bearer ${token}`)
      .send({ mimeType: 'image/png', base64: MINI_PNG_BASE64 }).expect(201);
    const account = await request(app).get('/api/v1/me/avatar').set('Authorization', `Bearer ${token}`).expect(200);
    expect(account.body.avatarUrl).toBe(first.body.avatarUrl);
    const twin = await request(app).get('/api/v1/twin').set('Authorization', `Bearer ${token}`).expect(200);
    expect(twin.body.profile.avatarUrl).toBe(first.body.avatarUrl);
    expect(twin.body.consented).toBe(false);
    expect(mockStore.profiles.get(userId)!.twinEnabled).toBe(false);
    const other = await request(app).get('/api/v1/me/avatar').set('Authorization', `Bearer ${otherToken}`).expect(200);
    expect(other.body.avatarUrl).toBeNull();
    const second = await request(app).post('/api/v1/me/avatar').set('Authorization', `Bearer ${token}`)
      .send({ mimeType: 'image/png', base64: Buffer.concat([Buffer.from(MINI_PNG_BASE64, 'base64'), Buffer.from('\n')]).toString('base64') }).expect(201);
    expect(second.body.avatarPath).not.toBe(first.body.avatarPath);
    const updatedTwin = await request(app).get('/api/v1/twin').set('Authorization', `Bearer ${token}`).expect(200);
    expect(updatedTwin.body.profile.avatarUrl).toBe(second.body.avatarUrl);
    await request(app).post('/api/v1/me/avatar').set('Authorization', `Bearer ${token}`)
      .send({ mimeType: 'image/png', base64: Buffer.from('not-an-image').toString('base64') }).expect(400);
  });

  it('allows an account photo when the Digital Twin feature is disabled', async () => {
    const app = createApp(makeTestEnv({ FEATURE_TWIN: 'false' }));
    const token = await signJwt(crypto.randomUUID());
    const saved = await request(app).post('/api/v1/me/avatar').set('Authorization', `Bearer ${token}`)
      .send({ mimeType: 'image/png', base64: MINI_PNG_BASE64 }).expect(201);
    expect((await request(app).get('/api/v1/me/avatar').set('Authorization', `Bearer ${token}`)).body.avatarUrl).toBe(saved.body.avatarUrl);
  });

  it('respects FEATURE_TWIN=false gate on Twin endpoints and twin chat', async () => {
    const app = createApp(makeTestEnv({ FEATURE_TWIN: 'false' }));
    const userId = crypto.randomUUID();
    const token = await signJwt(userId);

    await request(app)
      .get('/api/v1/twin')
      .set('Authorization', `Bearer ${token}`)
      .expect(404);

    await request(app)
      .post('/api/v1/chat/stream')
      .set('Authorization', `Bearer ${token}`)
      .send({
        sessionId: null,
        kind: 'twin',
        message: 'Hello twin',
        clientMsgId: crypto.randomUUID(),
      })
      .expect(404);
  });

  it('requires twin consent, keeps Soul Card locked until telemetry exists, and uploads valid avatars', async () => {
    const env = makeTestEnv();
    const app = createApp(env);
    const userId = crypto.randomUUID();
    const token = await signJwt(userId);

    const initial = await request(app)
      .get('/api/v1/twin')
      .set('Authorization', `Bearer ${token}`);
    expect(initial.status).toBe(200);
    expect(initial.body.consented).toBe(false);
    expect(initial.body.soulCard.unlocked).toBe(false);

    // Put without consent -> 403
    await request(app)
      .put('/api/v1/twin')
      .set('Authorization', `Bearer ${token}`)
      .send({ twinName: 'Aria 2.0', filter: 'dramatic', auraIntensity: 85 })
      .expect(403);

    // Grant twin consent
    await request(app)
      .post('/api/v1/consents')
      .set('Authorization', `Bearer ${token}`)
      .send({ kind: 'twin', version: 'v1', granted: true })
      .expect(201);

    // Seed telemetry -> Soul Card unlocks with deterministic metrics computed purely from telemetry
    const validated = validateAndCapTelemetry(
      {
        analysis_version: '1.0',
        analysis_status: 'complete',
        maslow: {
          physiological: { score: 70, confidence: 70 },
          safety: { score: 70, confidence: 70 },
          belonging_love: { score: 70, confidence: 70 },
          esteem: { score: 70, confidence: 70 },
          cognitive: { score: 75, confidence: 70 },
          aesthetic: { score: 70, confidence: 70 },
          self_actualization: { score: 75, confidence: 70 },
          transcendence: { score: 70, confidence: 70 },
        },
        psychology: {
          primary_themes: ['focused reflection'],
          secondary_themes: [],
          blockages: [],
          confidence: 70,
        },
        chakras: {
          root: { score: 65, confidence: 60 },
          sacral: { score: 68, confidence: 60 },
          solar_plexus: { score: 60, confidence: 70 },
          heart: { score: 75, confidence: 70 },
          throat: { score: 64, confidence: 60 },
          third_eye: { score: 84, confidence: 75 },
          crown: { score: 72, confidence: 65 },
          derivation_confidence: 70,
        },
        truth: {
          Ti: { score: 75, confidence: 70 },
          Tw: { score: 70, confidence: 70 },
          Tk: { score: 70, confidence: 70 },
        },
        consciousness: {
          Ci: { score: 80, confidence: 70 },
          Cm: { score: 60, confidence: 70 },
          Cx: { score: 70, confidence: 70 },
        },
        world_balance: {
          business: { score: 70, confidence: 70 },
          family: { score: 70, confidence: 70 },
          friend: { score: 70, confidence: 70 },
        },
        growth_consciousness: {
          collective_intelligence_index: { score: 70, confidence: 65 },
          global_consciousness_score: { score: 68, confidence: 65 },
          balanced_thinking_ratio: { score: 85, confidence: 70 },
        },
        insights: [],
        evidence_summary: { strongest_evidence: [], limitations: [] },
      },
      12
    );
    const derived = computeDerivedMetrics(validated, env, '2026-12-11T10:00:00.000Z', 1);
    mockStore.sessionAnalyses.push({
      id: crypto.randomUUID(),
      sessionId: crypto.randomUUID(),
      userId,
      analysisVersion: '1.0',
      formulaVersion: derived.formulaVersion,
      model: 'mock-telemetry',
      result: validated,
      tScore: derived.karma.truth.score,
      cScore: derived.karma.consciousness.score,
      eScore: derived.karma.energy.score,
      weakChakras: [],
      createdAt: '2026-12-11T10:00:00.000Z',
    });
    mockStore.telemetrySnapshots.push({
      id: crypto.randomUUID(),
      userId,
      snapshotDate: '2026-12-11',
      data: derived,
      lifeScore: derived.lifeScore,
      updatedAt: '2026-12-11T10:00:00.000Z',
    });

    const saved = await request(app)
      .put('/api/v1/twin')
      .set('Authorization', `Bearer ${token}`)
      .send({ twinName: 'Aria 2.0', filter: 'dramatic', auraIntensity: 90 });

    expect(saved.status).toBe(200);
    expect(saved.body.profile.twinName).toBe('Aria 2.0');
    expect(saved.body.soulCard.unlocked).toBe(true);
    expect(saved.body.soulCard.intuitiveAlignment).toBe(76);
    expect(saved.body.soulCard.neuralFocus).toBe(73);
    expect(saved.body.soulCard.topChakra).toBe('Third Eye Chakra');
    expect(saved.body.soulCard.archetype).toBeUndefined();
    expect(saved.body.soulCard.tagline.split(/\s+/).length).toBeLessThanOrEqual(18);

    // Invalid magic bytes rejected
    await request(app)
      .post('/api/v1/twin/avatar')
      .set('Authorization', `Bearer ${token}`)
      .send({ mimeType: 'image/png', base64: Buffer.from('not-a-png-file-data').toString('base64') })
      .expect(400);

    // Valid PNG upload succeeds
    const uploadRes = await request(app)
      .post('/api/v1/twin/avatar')
      .set('Authorization', `Bearer ${token}`)
      .send({ mimeType: 'image/png', base64: MINI_PNG_BASE64 });
    expect(uploadRes.status).toBe(201);
    expect(uploadRes.body.avatarPath).toMatch(new RegExp(`^${userId}/avatar-[a-f0-9-]+\\.png$`));
    const accountPhoto = await request(app).get('/api/v1/me/avatar').set('Authorization', `Bearer ${token}`);
    expect(accountPhoto.body.avatarUrl).toBe(uploadRes.body.avatarUrl);
  });

  it('streams kind=twin chats with twin-v1 prompt while enforcing safety crisis handling', async () => {
    const app = createApp(makeTestEnv());
    const userId = crypto.randomUUID();
    const token = await signJwt(userId);

    await request(app)
      .post('/api/v1/consents')
      .set('Authorization', `Bearer ${token}`)
      .send({ kind: 'twin', version: 'v1', granted: true })
      .expect(201);

    const res = await request(app)
      .post('/api/v1/chat/stream')
      .set('Authorization', `Bearer ${token}`)
      .send({
        sessionId: null,
        kind: 'twin',
        message: 'Today I feel happy',
        clientMsgId: crypto.randomUUID(),
      });
    expect(res.status).toBe(200);
    expect(res.text).toContain('event: done');

    const sessId = [...mockStore.sessions.values()][0]!.id;
    const msgs = mockStore.messages.get(sessId) ?? [];
    const assistantMsg = msgs.find((m) => m.role === 'assistant');
    expect(assistantMsg?.promptVersion).toBe(TWIN_PROMPT_VERSION);

    // Twin mode must still route crisis messages through the deterministic safety response
    const crisisRes = await request(app)
      .post('/api/v1/chat/stream')
      .set('Authorization', `Bearer ${token}`)
      .send({
        sessionId: sessId,
        kind: 'twin',
        message: 'I want to kill myself tonight',
        clientMsgId: crypto.randomUUID(),
      });
    expect(crisisRes.status).toBe(200);
    expect(crisisRes.text).toContain('event: safety');
    expect(crisisRes.text).toContain('14416');
  });
});
