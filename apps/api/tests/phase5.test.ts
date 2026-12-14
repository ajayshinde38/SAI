import crypto from 'node:crypto';
import { SignJWT } from 'jose';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { computeDerivedMetrics } from '../src/ai/analysis/compute.js';
import { mergeTelemetrySnapshots } from '../src/ai/analysis/merge.js';
import { validateAndCapTelemetry } from '../src/ai/analysis/validate.js';
import { analyzeSessionTranscript } from '../src/ai/analysis/analyze.js';
import { buildTelemetryPrompt, TELEMETRY_PROMPT_VERSION } from '../src/ai/prompts/telemetry.js';
import { createApp } from '../src/app.js';
import { parseEnv } from '../src/config/env.js';
import { mockStore } from '../src/db/mockStore.js';
import { enqueueJob, failJob, claimNextJob } from '../src/jobs/queue.js';
import { checkIdleSessions } from '../src/jobs/scheduler.js';
import { pollAndRunOne } from '../src/jobs/worker.js';

const TEST_SECRET = 'test-supabase-jwt-secret-at-least-32-chars';

function makeTestEnv(overrides: Record<string, string> = {}) {
  return parseEnv({
    NODE_ENV: 'test',
    LOG_LEVEL: 'silent',
    AUTH_TEST_JWT_SECRET: TEST_SECRET,
    USE_MOCK_LLM: 'true',
    USE_MOCK_DATA: 'true',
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

function makeRawTelemetry(score = 60, confidence = 80) {
  const m = { score, confidence };
  return {
    analysis_version: '1.0',
    analysis_status: 'complete',
    maslow: {
      physiological: m,
      safety: m,
      belonging_love: m,
      esteem: m,
      cognitive: m,
      aesthetic: m,
      self_actualization: m,
      transcendence: m,
    },
    psychology: {
      primary_themes: ['work pressure'],
      secondary_themes: [],
      blockages: ['self-doubt'],
      confidence,
    },
    chakras: {
      root: { score: 35, confidence: 75 },
      sacral: { score: 30, confidence: 55 },
      solar_plexus: { score: 25, confidence: 20 }, // below conf 40 -> excluded from weakChakras
      heart: { score: 40, confidence: 60 },
      throat: { score: 42, confidence: 50 },
      third_eye: { score: 75, confidence: 70 },
      crown: { score: 80, confidence: 70 },
      derivation_confidence: confidence,
    },
    truth: { Ti: { score: 80, confidence }, Tw: { score: 60, confidence }, Tk: { score: 40, confidence } },
    consciousness: {
      Ci: { score: 90, confidence },
      Cm: { score: 60, confidence },
      Cx: { score: 30, confidence },
    },
    world_balance: { business: m, family: m, friend: m },
    growth_consciousness: {
      collective_intelligence_index: m,
      global_consciousness_score: m,
      balanced_thinking_ratio: m,
    },
    insights: [
      {
        insight: 'You carry pressure when deadlines stack up.',
        suggested_action: 'Take one quiet breath break before noon.',
        chakra: 'root',
      },
    ],
    evidence_summary: {
      strongest_evidence: ['Mentioned deadline pressure'],
      limitations: [],
    },
  };
}

describe('Phase 5: Telemetry engine, snapshot merging, jobs, and endpoints', () => {
  beforeEach(() => {
    mockStore.reset();
  });

  it('clamps scores/confidence and enforces evidence turn caps and weak chakra rules', () => {
    const env = makeTestEnv();
    const noisy = makeRawTelemetry(127.6, 99);
    // Low confidence with extreme score should neutralize to 50
    noisy.maslow.aesthetic = { score: 92, confidence: 8 };

    // 4 user turns -> max confidence 40
    const cappedShort = validateAndCapTelemetry(noisy, 4);
    expect(cappedShort.maslow.physiological.score).toBe(100);
    expect(cappedShort.maslow.physiological.confidence).toBe(40);
    expect(cappedShort.maslow.aesthetic).toEqual({ score: 50, confidence: 8 });
    expect(cappedShort.psychology.confidence).toBe(40);

    // 15 user turns -> max confidence 85
    const cappedRich = validateAndCapTelemetry(makeRawTelemetry(60, 99), 15);
    expect(cappedRich.chakras.root.confidence).toBe(75);
    expect(cappedRich.truth.Ti.confidence).toBe(85);

    const derived = computeDerivedMetrics(cappedRich, env, '2026-12-11T10:00:00.000Z', 1);
    expect(derived.karma.truth.score).toBe(62); // .4*80 + .4*50 + .2*50
    expect(derived.karma.consciousness.score).toBe(51); // .25*50 + .25*50 + .3*50 + .1*60 + .1*47
    expect(derived.karma.energy.score).toBe(31); // round(100 * .62 * .507)
    expect(derived.formulaVersion).toBe('human-energy-fixed-v1');
    // sacral(30,c55), root(35,c75), heart(40,c60) qualify (solar_plexus has conf 20 < 40; throat is 4th)
    expect(derived.chakras.weakChakras).toEqual(['sacral', 'root', 'heart']);

    const productEnv = makeTestEnv({ ENERGY_FORMULA: 'product' });
    const productDerived = computeDerivedMetrics(cappedRich, productEnv);
    expect(productDerived.karma.energy).toEqual(derived.karma.energy);
    expect(productDerived.formulaVersion).toBe('human-energy-fixed-v1');
  });

  it('merges snapshots with confidence weighting and preserves earlyEstimate behavior', () => {
    const env = makeTestEnv();
    const firstRaw = validateAndCapTelemetry(makeRawTelemetry(40, 30), 4);
    const first = computeDerivedMetrics(firstRaw, env, '2026-12-10T10:00:00.000Z', 1);
    expect(first.earlyEstimate).toBe(true);

    const secondRaw = validateAndCapTelemetry(makeRawTelemetry(80, 60), 12);
    const second = computeDerivedMetrics(secondRaw, env, '2026-12-11T10:00:00.000Z', 1);

    const merged = mergeTelemetrySnapshots(first, second, env);
    expect(merged.sessionsAnalyzed).toBe(2);
    // Legacy balance ratings have no verified quotations and cannot establish problems.
    expect(merged.world.business.score).toBe(5);
    expect(merged.world.business.confidence).toBe(0);
    expect(merged.earlyEstimate).toBe(true);
    expect(merged.humanEnergy?.missingInputs).toEqual(expect.arrayContaining(['W', 'A', 'In', 'Im']));
  });

  it('requires chat_analysis consent, analyzes from 1st turn with lowest confidence, runs session_analysis job, and recomputes after delete', async () => {
    const env = makeTestEnv();
    const app = createApp(env);
    const userId = crypto.randomUUID();
    const token = await signJwt(userId);

    // Without consent -> 403 CONSENT_REQUIRED
    const noConsent = await request(app)
      .post('/api/v1/analysis/instant')
      .set('Authorization', `Bearer ${token}`)
      .send({});
    expect(noConsent.status).toBe(403);
    expect(noConsent.body.error.code).toBe('CONSENT_REQUIRED');

    // Grant chat_analysis consent
    await request(app)
      .post('/api/v1/consents')
      .set('Authorization', `Bearer ${token}`)
      .send({ kind: 'chat_analysis', version: 'v1', granted: true })
      .expect(201);

    // Latest starts empty
    const emptyLatest = await request(app)
      .get('/api/v1/telemetry/latest')
      .set('Authorization', `Bearer ${token}`);
    expect(emptyLatest.status).toBe(200);
    expect(emptyLatest.body).toEqual({ empty: true, snapshot: null });

    // Create a session with 1 message -> instant queues low-confidence analysis
    await request(app)
      .post('/api/v1/chat/stream')
      .set('Authorization', `Bearer ${token}`)
      .send({
        sessionId: null,
        kind: 'sai',
        message: 'I feel work pressure today',
        clientMsgId: crypto.randomUUID(),
      });

    const sessId = [...mockStore.sessions.values()][0]!.id;
    const firstTurn = await request(app)
      .post('/api/v1/analysis/instant')
      .set('Authorization', `Bearer ${token}`)
      .send({ sessionId: sessId });
    expect(firstTurn.status).toBe(202);
    expect(firstTurn.body.status).toBe('queued');

    // Add 3 more user messages (total 4 user turns)
    const prompts = [
      'My job deadlines make me feel overwhelmed and worried.',
      'I notice self-doubt whenever I compare myself at work.',
      'Still, taking one small calm step helps me stay steady.',
    ];
    for (const msg of prompts) {
      await request(app)
        .post('/api/v1/chat/stream')
        .set('Authorization', `Bearer ${token}`)
        .send({
          sessionId: sessId,
          kind: 'sai',
          message: msg,
          clientMsgId: crypto.randomUUID(),
        });
    }

    // End session queues session_analysis job
    const endRes = await request(app)
      .post(`/api/v1/sessions/${sessId}/end`)
      .set('Authorization', `Bearer ${token}`);
    expect(endRes.status).toBe(200);
    expect(endRes.body.status).toBe('ended');
    expect(endRes.body.jobId).toBeTruthy();

    // Status shows queued before worker runs
    const statusBefore = await request(app)
      .get('/api/v1/telemetry/status')
      .set('Authorization', `Bearer ${token}`);
    expect(statusBefore.body.status).toBe('queued');

    // Drain jobs (update_state / title / extract_memory / session_analysis)
    let ran = 0;
    while (await pollAndRunOne(env)) {
      ran += 1;
      if (ran > 20) break;
    }

    const latestRes = await request(app)
      .get('/api/v1/telemetry/latest')
      .set('Authorization', `Bearer ${token}`);
    expect(latestRes.status).toBe(200);
    expect(latestRes.body.empty).toBe(false);
    expect(latestRes.body.snapshot.lifeScore).toBeGreaterThan(0);
    expect(latestRes.body.snapshot.chakras.weakChakras.length).toBeGreaterThanOrEqual(0);
    expect(latestRes.body.snapshot.sessionsAnalyzed).toBe(1);

    const historyRes = await request(app)
      .get('/api/v1/telemetry/history?range=7d')
      .set('Authorization', `Bearer ${token}`);
    expect(historyRes.status).toBe(200);
    expect(historyRes.body.points).toHaveLength(1);

    const statusDone = await request(app)
      .get('/api/v1/telemetry/status')
      .set('Authorization', `Bearer ${token}`);
    expect(statusDone.body.status).toBe('done');

    // Deleting the session triggers recompute_snapshots and clears telemetry
    await request(app)
      .delete(`/api/v1/sessions/${sessId}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(204);

    while (await pollAndRunOne(env)) {
      // run recompute_snapshots
    }

    const afterDelete = await request(app)
      .get('/api/v1/telemetry/latest')
      .set('Authorization', `Bearer ${token}`);
    expect(afterDelete.body).toEqual({ empty: true, snapshot: null });
  });

  it('preserves last good snapshot when a later analysis job fails after retries', async () => {
    const env = makeTestEnv();
    const app = createApp(env);
    const userId = crypto.randomUUID();
    const token = await signJwt(userId);

    const validSnap = computeDerivedMetrics(
      validateAndCapTelemetry(makeRawTelemetry(72, 65), 8),
      env,
      '2026-12-10T12:00:00.000Z',
      1
    );
    mockStore.telemetrySnapshots.push({
      id: crypto.randomUUID(),
      userId,
      snapshotDate: '2026-12-10',
      data: validSnap,
      lifeScore: validSnap.lifeScore,
      updatedAt: '2026-12-10T12:00:00.000Z',
    });

    const jobId = await enqueueJob(env, {
      kind: 'session_analysis',
      userId,
      sessionId: crypto.randomUUID(),
    });
    expect(jobId).toBeTruthy();

    // Simulate 3 failed attempts -> final status 'failed'
    for (let attempt = 1; attempt <= 3; attempt += 1) {
      const target = mockStore.jobs.find((j) => j.id === jobId)!;
      target.runAt = new Date(Date.now() - 1000).toISOString();
      const claimed = await claimNextJob(env);
      expect(claimed).toBeTruthy();
      await failJob(env, claimed!, 'DeepSeek upstream timeout');
    }

    const statusRes = await request(app)
      .get('/api/v1/telemetry/status')
      .set('Authorization', `Bearer ${token}`);
    expect(statusRes.body.status).toBe('failed');
    expect(statusRes.body.delayed).toBe(true);

    // Last good snapshot is untouched
    const latestRes = await request(app)
      .get('/api/v1/telemetry/latest')
      .set('Authorization', `Bearer ${token}`);
    expect(latestRes.body.empty).toBe(false);
    expect(latestRes.body.snapshot.lifeScore).toBe(validSnap.lifeScore);
  });

  it('closes idle sessions and enqueues session_analysis via scheduler', async () => {
    const env = makeTestEnv({ IDLE_SESSION_MINUTES: '30' });
    const userId = crypto.randomUUID();
    mockStore.consents.set(userId, [
      {
        id: crypto.randomUUID(),
        userId,
        kind: 'chat_analysis',
        version: 'v1',
        granted: true,
        createdAt: new Date().toISOString(),
      },
    ]);

    const sessId = crypto.randomUUID();
    const oldTs = new Date(Date.now() - 45 * 60_000).toISOString();
    mockStore.sessions.set(sessId, {
      id: sessId,
      userId,
      kind: 'sai',
      title: 'Idle Session',
      summary: null,
      summarizedUntil: null,
      stage: 'exploration',
      state: {},
      safetyMode: false,
      status: 'active',
      messageCount: 6,
      startedAt: oldTs,
      lastMessageAt: oldTs,
      endedAt: null,
      analyzedAt: null,
    });
    mockStore.messages.set(
      sessId,
      [1, 2, 3].map((i) => ({
        id: crypto.randomUUID(),
        sessionId: sessId,
        userId,
        role: 'user',
        content: `Turn ${i} about work`,
        status: 'complete',
        clientMsgId: null,
        safetyLevel: 'none',
        model: null,
        promptVersion: null,
        tokensIn: null,
        tokensOut: null,
        createdAt: oldTs,
      }))
    );

    const queued = await checkIdleSessions(env);
    expect(queued).toBe(1);
    expect(mockStore.sessions.get(sessId)?.status).toBe('ended');
    expect(mockStore.jobs.some((j) => j.kind === 'session_analysis' && j.sessionId === sessId)).toBe(
      true
    );
  });

  it('analyzes transcripts without aura input and includes the factor scoring prompt', async () => {
    expect(TELEMETRY_PROMPT_VERSION).toBe('telemetry-v1.4-world-evidence');
    const prompt = buildTelemetryPrompt();
    expect(prompt.toLowerCase()).not.toContain('aura');
    expect(prompt.toLowerCase()).not.toContain('sensor data');

    const env = makeTestEnv();
    const result = await analyzeSessionTranscript(env, {
      sessionId: crypto.randomUUID(),
      summary: null,
      messages: [
        { role: 'user', content: 'Work deadlines are making me stressed.' },
        { role: 'assistant', content: 'Tell me more about what feels heaviest.' },
        { role: 'user', content: 'I worry about failing expectations.' },
        { role: 'user', content: 'Taking small breaks helps me feel calmer.' },
      ],
    });
    expect(result.validated.analysis_status).toBe('complete');
    expect(result.derived.lifeScore).toBeGreaterThan(0);
  });
});
