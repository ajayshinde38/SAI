import crypto from 'node:crypto';
import { SignJWT } from 'jose';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { computeDerivedMetrics } from '../src/ai/analysis/compute.js';
import { validateAndCapTelemetry } from '../src/ai/analysis/validate.js';
import { createApp } from '../src/app.js';
import { parseEnv } from '../src/config/env.js';
import { mockStore } from '../src/db/mockStore.js';
import { pollAndRunOne } from '../src/jobs/worker.js';
import { checkMonthlySpendAlert } from '../src/services/usageService.js';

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

describe('Phase 8: Data export, hard deletion verification, and spend monitoring', () => {
  beforeEach(() => {
    mockStore.reset();
  });

  it('exports complete user data across all domains without exposing biometric embeddings', async () => {
    const env = makeTestEnv();
    const app = createApp(env);
    const userId = crypto.randomUUID();
    const token = await signJwt(userId);

    // Seed profile, consent, chat, memory, healing, aura, face descriptor, twin, telemetry
    await request(app)
      .post('/api/v1/consents')
      .set('Authorization', `Bearer ${token}`)
      .send({ kind: 'twin', version: 'v1', granted: true })
      .expect(201);

    await request(app)
      .post('/api/v1/chat/stream')
      .set('Authorization', `Bearer ${token}`)
      .send({
        sessionId: null,
        kind: 'sai',
        message: 'Today I feel happy',
        clientMsgId: crypto.randomUUID(),
      })
      .expect(200);

    await request(app)
      .post('/api/v1/healing/sessions')
      .set('Authorization', `Bearer ${token}`)
      .send({ chakra: 'heart', frequencyHz: 639 })
      .expect(201);

    await request(app)
      .put('/api/v1/twin')
      .set('Authorization', `Bearer ${token}`)
      .send({ twinName: 'Seeker 2.0', filter: 'dramatic', auraIntensity: 80 })
      .expect(200);

    mockStore.faceDescriptors.push({
      id: crypto.randomUUID(),
      userId,
      embedding: Array.from({ length: 128 }, () => 0.1),
      createdAt: new Date().toISOString(),
    });

    const exportRes = await request(app)
      .post('/api/v1/me/export')
      .set('Authorization', `Bearer ${token}`);

    expect(exportRes.status).toBe(200);
    expect(exportRes.headers['content-disposition']).toContain('kaal-quant-export-');
    expect(exportRes.body.userId).toBe(userId);
    expect(exportRes.body.consents).toHaveLength(1);
    expect(exportRes.body.sessions).toHaveLength(1);
    expect(exportRes.body.messages.length).toBeGreaterThanOrEqual(2);
    expect(exportRes.body.healingSessions).toHaveLength(1);
    expect(exportRes.body.twinProfile.twinName).toBe('Seeker 2.0');
    expect(exportRes.body.faceDescriptors).toBeUndefined();
  });

  it('hard deletes account via DELETE /me and proves nothing remains across any store', async () => {
    const env = makeTestEnv();
    const app = createApp(env);
    const userId = crypto.randomUUID();
    const token = await signJwt(userId);

    // Populate user data in every domain
    mockStore.getOrCreateProfile(userId);
    mockStore.consents.set(userId, [
      {
        id: crypto.randomUUID(),
        userId,
        kind: 'terms',
        version: 'v1',
        granted: true,
        createdAt: new Date().toISOString(),
      },
    ]);
    mockStore.memory.set(userId, [
      {
        id: crypto.randomUUID(),
        userId,
        kind: 'goal',
        content: 'Build mindfulness habit',
        confidence: 0.9,
        active: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    ]);
    const sessId = crypto.randomUUID();
    mockStore.sessions.set(sessId, {
      id: sessId,
      userId,
      kind: 'sai',
      title: 'Test',
      summary: null,
      summarizedUntil: null,
      stage: 'exploration',
      state: {},
      safetyMode: false,
      status: 'active',
      messageCount: 1,
      startedAt: new Date().toISOString(),
      lastMessageAt: new Date().toISOString(),
      endedAt: null,
      analyzedAt: null,
    });
    mockStore.messages.set(sessId, [
      {
        id: crypto.randomUUID(),
        sessionId: sessId,
        userId,
        role: 'user',
        content: 'hello',
        status: 'complete',
        clientMsgId: null,
        safetyLevel: 'none',
        model: null,
        promptVersion: null,
        tokensIn: null,
        tokensOut: null,
        createdAt: new Date().toISOString(),
      },
    ]);
    const validated = validateAndCapTelemetry(
      {
        analysis_version: '1.0',
        analysis_status: 'complete',
        maslow: {
          physiological: { score: 60, confidence: 50 },
          safety: { score: 60, confidence: 50 },
          belonging_love: { score: 60, confidence: 50 },
          esteem: { score: 60, confidence: 50 },
          cognitive: { score: 60, confidence: 50 },
          aesthetic: { score: 60, confidence: 50 },
          self_actualization: { score: 60, confidence: 50 },
          transcendence: { score: 60, confidence: 50 },
        },
        psychology: { primary_themes: [], secondary_themes: [], blockages: [], confidence: 50 },
        chakras: {
          root: { score: 60, confidence: 50 },
          sacral: { score: 60, confidence: 50 },
          solar_plexus: { score: 60, confidence: 50 },
          heart: { score: 60, confidence: 50 },
          throat: { score: 60, confidence: 50 },
          third_eye: { score: 60, confidence: 50 },
          crown: { score: 60, confidence: 50 },
          derivation_confidence: 50,
        },
        truth: { Ti: { score: 60, confidence: 50 }, Tw: { score: 60, confidence: 50 }, Tk: { score: 60, confidence: 50 } },
        consciousness: { Ci: { score: 60, confidence: 50 }, Cm: { score: 60, confidence: 50 }, Cx: { score: 60, confidence: 50 } },
        world_balance: { business: { score: 60, confidence: 50 }, family: { score: 60, confidence: 50 }, friend: { score: 60, confidence: 50 } },
        growth_consciousness: {
          collective_intelligence_index: { score: 60, confidence: 50 },
          global_consciousness_score: { score: 60, confidence: 50 },
          balanced_thinking_ratio: { score: 60, confidence: 50 },
        },
        insights: [],
        evidence_summary: { strongest_evidence: [], limitations: [] },
      },
      6
    );
    const derived = computeDerivedMetrics(validated, env);
    mockStore.sessionAnalyses.push({
      id: crypto.randomUUID(),
      sessionId: sessId,
      userId,
      analysisVersion: '1.0',
      formulaVersion: derived.formulaVersion,
      model: 'mock',
      result: validated,
      tScore: 60,
      cScore: 60,
      eScore: 60,
      weakChakras: [],
      createdAt: new Date().toISOString(),
    });
    mockStore.telemetrySnapshots.push({
      id: crypto.randomUUID(),
      userId,
      snapshotDate: '2026-12-11',
      data: derived,
      lifeScore: derived.lifeScore,
      updatedAt: new Date().toISOString(),
    });
    mockStore.healingSessions.push({
      id: crypto.randomUUID(),
      userId,
      chakra: 'heart',
      frequencyHz: 639,
      durationSeconds: 300,
      completed: true,
      startedAt: new Date().toISOString(),
    });
    mockStore.auraScans.push({
      id: crypto.randomUUID(),
      userId,
      emotions: { happy: 1, neutral: 0, sad: 0, angry: 0, fearful: 0, disgusted: 0, surprised: 0 },
      dominantEmotion: 'happy',
      energyBand: 'high',
      archetype: 'Radiant Creator',
      chakra: 'heart',
      frequencyHz: 639,
      createdAt: new Date().toISOString(),
    });
    mockStore.faceDescriptors.push({
      id: crypto.randomUUID(),
      userId,
      embedding: Array.from({ length: 128 }, () => 0.25),
      createdAt: new Date().toISOString(),
    });
    mockStore.twinProfiles.set(userId, {
      userId,
      twinName: 'Seeker 2.0',
      avatarPath: `${userId}/avatar.png`,
      avatarDataUrl: 'data:image/png;base64,AA==',
      filter: 'dramatic',
      auraIntensity: 85,
      soulCard: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    // Wrong confirmation rejected
    await request(app)
      .delete('/api/v1/me')
      .set('Authorization', `Bearer ${token}`)
      .send({ confirm: 'NOPE' })
      .expect(400);

    // Confirm DELETE -> 202 queued -> worker purges everything
    await request(app)
      .delete('/api/v1/me')
      .set('Authorization', `Bearer ${token}`)
      .send({ confirm: 'DELETE' })
      .expect(202);

    while (await pollAndRunOne(env)) {
      // drain delete_account
    }

    expect(mockStore.deletedUsers.has(userId)).toBe(true);
    expect(mockStore.profiles.has(userId)).toBe(false);
    expect(mockStore.consents.has(userId)).toBe(false);
    expect(mockStore.memory.has(userId)).toBe(false);
    expect(mockStore.sessions.has(sessId)).toBe(false);
    expect(mockStore.messages.has(sessId)).toBe(false);
    expect(mockStore.sessionAnalyses.filter((a) => a.userId === userId)).toHaveLength(0);
    expect(mockStore.telemetrySnapshots.filter((s) => s.userId === userId)).toHaveLength(0);
    expect(mockStore.healingSessions.filter((h) => h.userId === userId)).toHaveLength(0);
    expect(mockStore.auraScans.filter((a) => a.userId === userId)).toHaveLength(0);
    expect(mockStore.faceDescriptors.filter((d) => d.userId === userId)).toHaveLength(0);
    expect(mockStore.twinProfiles.has(userId)).toBe(false);

    // Subsequent authenticated request sees account rejected (401/403)
    await request(app)
      .get('/api/v1/me')
      .set('Authorization', `Bearer ${token}`)
      .expect(401);
  });

  it('triggers monthly spend alert warning when token spend exceeds configured USD threshold', async () => {
    const env = makeTestEnv({ MONTHLY_SPEND_ALERT_USD: '1' });
    const warnSpy = vi.fn();

    mockStore.usageEvents.push({
      id: '1',
      userId: crypto.randomUUID(),
      kind: 'chat',
      model: 'deepseek-flash',
      tokensIn: 100_000,
      tokensOut: 50_000,
      createdAt: new Date().toISOString(),
    });

    const under = await checkMonthlySpendAlert(env, { warn: warnSpy });
    expect(under.thresholdExceeded).toBe(false);
    expect(warnSpy).not.toHaveBeenCalled();

    mockStore.usageEvents.push({
      id: '2',
      userId: crypto.randomUUID(),
      kind: 'chat',
      model: 'deepseek-flash',
      tokensIn: 4_000_000,
      tokensOut: 1_000_000,
      createdAt: new Date().toISOString(),
    });

    const over = await checkMonthlySpendAlert(env, { warn: warnSpy });
    expect(over.thresholdExceeded).toBe(true);
    expect(over.estimatedUsd).toBeGreaterThanOrEqual(1);
    expect(warnSpy).toHaveBeenCalledTimes(1);
  });
});
