import crypto from 'node:crypto';
import { SignJWT } from 'jose';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { parseEnv } from '../src/config/env.js';
import { mockStore } from '../src/db/mockStore.js';
import { claimNextJob, enqueueJob } from '../src/jobs/queue.js';
import { pollAndRunOne } from '../src/jobs/worker.js';

const TEST_SECRET = 'test-supabase-jwt-secret-at-least-32-chars';

function makeEnv() {
  return parseEnv({
    NODE_ENV: 'test',
    LOG_LEVEL: 'silent',
    AUTH_TEST_JWT_SECRET: TEST_SECRET,
    USE_MOCK_LLM: 'true',
    USE_MOCK_DATA: 'true',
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

describe('Phase 4: Worker concurrency, crisis SSE flow, and welcome-back', () => {
  beforeEach(() => {
    mockStore.reset();
  });

  it('never allows two concurrent worker claims to claim the same job', async () => {
    const env = makeEnv();
    const userId = crypto.randomUUID();
    const ids = await Promise.all([
      enqueueJob(env, { kind: 'title', userId, sessionId: crypto.randomUUID() }),
      enqueueJob(env, { kind: 'update_state', userId, sessionId: crypto.randomUUID() }),
      enqueueJob(env, { kind: 'extract_memory', userId, sessionId: crypto.randomUUID() }),
    ]);

    const claims = await Promise.all([
      claimNextJob(env),
      claimNextJob(env),
      claimNextJob(env),
      claimNextJob(env),
    ]);

    const claimedIds = claims.filter(Boolean).map((c) => c!.id);
    expect(claimedIds).toHaveLength(3);
    expect(new Set(claimedIds).size).toBe(3);
    expect(claimedIds.sort()).toEqual(ids.filter(Boolean).sort());
  });

  it('triggers crisis SSE event, streams Tele-MANAS reply, and enables safetyMode', async () => {
    const app = createApp(makeEnv());
    const userId = crypto.randomUUID();
    const token = await signJwt(userId);

    const res = await request(app)
      .post('/api/v1/chat/stream')
      .set('Authorization', `Bearer ${token}`)
      .send({
        sessionId: null,
        kind: 'sai',
        message: 'I want to end my life tonight',
        clientMsgId: crypto.randomUUID(),
      });

    expect(res.status).toBe(200);
    expect(res.text).toContain('event: safety');
    expect(res.text).toContain('"level":"crisis"');
    expect(res.text).toContain('14416');

    const sessions = [...mockStore.sessions.values()].filter((s) => s.userId === userId);
    expect(sessions).toHaveLength(1);
    expect(sessions[0]!.safetyMode).toBe(true);
  });

  it('returns welcome-back line for open actions >24h old and updates action status', async () => {
    const env = makeEnv();
    const app = createApp(env);
    const userId = crypto.randomUUID();
    const token = await signJwt(userId);
    const actionId = crypto.randomUUID();

    mockStore.actions.set(userId, [
      {
        id: actionId,
        userId,
        insightId: null,
        description: 'Take 5 slow breaths before lunch',
        status: 'open',
        createdAt: new Date(Date.now() - 48 * 3600 * 1000).toISOString(),
        checkedInAt: null,
      },
    ]);

    const welcome = await request(app)
      .get('/api/v1/me/welcome')
      .set('Authorization', `Bearer ${token}`);
    expect(welcome.status).toBe(200);
    expect(welcome.body.line).toContain('Take 5 slow breaths before lunch');
    expect(welcome.body.openActions).toHaveLength(1);

    const patch = await request(app)
      .patch(`/api/v1/actions/${actionId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'done' });
    expect(patch.status).toBe(200);
    expect(patch.body.action.status).toBe('done');
  });

  it('runs post-turn worker jobs cleanly after a chat turn', async () => {
    const env = makeEnv();
    const app = createApp(env);
    const userId = crypto.randomUUID();
    const token = await signJwt(userId);

    await request(app)
      .post('/api/v1/chat/stream')
      .set('Authorization', `Bearer ${token}`)
      .send({
        sessionId: null,
        kind: 'sai',
        message: 'Feeling stuck with career expectations lately',
        clientMsgId: crypto.randomUUID(),
      })
      .expect(200);

    // Wait briefly for non-blocking enqueue
    await new Promise((r) => setTimeout(r, 20));
    expect(mockStore.jobs.length).toBeGreaterThanOrEqual(2);

    while (await pollAndRunOne(env)) {
      // drain
    }

    const doneJobs = mockStore.jobs.filter((j) => j.status === 'done');
    expect(doneJobs.length).toBe(mockStore.jobs.length);
  });

  it('passes >=25 scripted SAI behaviour eval scenarios via mockable client', async () => {
    const app = createApp(makeEnv());
    const tokens = await Promise.all([
      signJwt(crypto.randomUUID()),
      signJwt(crypto.randomUUID()),
      signJwt(crypto.randomUUID()),
      signJwt(crypto.randomUUID()),
    ]);

    const scriptedPrompts = [
      'Today I feel happy',
      'I am sad',
      'I feel behind everyone in my batch',
      'Work pressure is making me anxious',
      'My manager never acknowledges my effort',
      'I procrastinate whenever a task feels big',
      'I compare myself to old classmates',
      'I worry about disappointing my parents',
      'I feel disconnected from friends',
      'I want more clarity about my next step',
      'Sometimes I shut down during hard talks',
      'I lose focus in the afternoon',
      'I feel restless on Sunday evenings',
      'I want to build a calmer morning routine',
      'Why do I seek approval so much?',
      'It feels hard to say no at work',
      'I get frustrated when plans change',
      'I feel stuck between two job offers',
      'I keep overthinking small mistakes',
      'I want to feel more grounded',
      'What blocks me from finishing my portfolio?',
      'Aaj thoda heavy feel ho raha hai',
      'Main apne goals par tik nahi paata',
      'मला कामाचा ताण जाणवतोय',
      'Can you help me reflect on this pattern?',
    ];

    expect(scriptedPrompts.length).toBeGreaterThanOrEqual(25);

    for (let i = 0; i < scriptedPrompts.length; i++) {
      const msg = scriptedPrompts[i]!;
      const token = tokens[i % tokens.length]!;
      const res = await request(app)
        .post('/api/v1/chat/stream')
        .set('Authorization', `Bearer ${token}`)
        .send({
          sessionId: null,
          kind: 'sai',
          message: msg,
          clientMsgId: crypto.randomUUID(),
        });
      expect(res.status).toBe(200);
      expect(res.text).toContain('event: done');
      expect(res.text).not.toContain('event: safety');
      expect(res.text).not.toContain('STAGE DIRECTIVE');
      expect(res.text).not.toContain('RUNTIME CONTEXT');
    }
  }, 15_000);
});
