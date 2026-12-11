import crypto from 'node:crypto';
import { SignJWT } from 'jose';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { parseEnv } from '../src/config/env.js';
import { mockStore } from '../src/db/mockStore.js';

const TEST_SECRET = 'test-supabase-jwt-secret-at-least-32-chars';

function makeTestEnv(dailyCap = 60) {
  return parseEnv({
    NODE_ENV: 'test',
    LOG_LEVEL: 'silent',
    AUTH_TEST_JWT_SECRET: TEST_SECRET,
    USE_MOCK_LLM: 'true',
    USE_MOCK_DATA: 'true',
    DAILY_MESSAGE_CAP: String(dailyCap),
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

function parseSseFrames(raw: string): Array<{ event: string; data: unknown }> {
  const frames: Array<{ event: string; data: unknown }> = [];
  for (const block of raw.split('\n\n')) {
    const trimmed = block.trim();
    if (!trimmed || trimmed.startsWith(':')) continue;
    let event = 'message';
    let dataRaw = '';
    for (const line of trimmed.split('\n')) {
      if (line.startsWith('event:')) event = line.slice(6).trim();
      else if (line.startsWith('data:')) dataRaw += line.slice(5).trim();
    }
    if (dataRaw) {
      frames.push({ event, data: JSON.parse(dataRaw) });
    }
  }
  return frames;
}

describe('Phase 3: Chat streaming, idempotency, sessions CRUD, and daily cap', () => {
  beforeEach(() => {
    mockStore.reset();
  });

  it('streams SSE events (session, token, done), persists messages, and enforces idempotency', async () => {
    const app = createApp(makeTestEnv());
    const userId = crypto.randomUUID();
    const token = await signJwt(userId);
    const clientMsgId = crypto.randomUUID();

    const res1 = await request(app)
      .post('/api/v1/chat/stream')
      .set('Authorization', `Bearer ${token}`)
      .send({
        sessionId: null,
        kind: 'sai',
        message: 'Today I feel happy',
        clientMsgId,
      });

    expect(res1.status).toBe(200);
    expect(res1.headers['content-type']).toContain('text/event-stream');
    const frames1 = parseSseFrames(res1.text);
    const sessionEvt = frames1.find((f) => f.event === 'session');
    const doneEvt = frames1.find((f) => f.event === 'done');
    const tokens = frames1
      .filter((f) => f.event === 'token')
      .map((f) => (f.data as { t: string }).t)
      .join('');

    expect(sessionEvt).toBeTruthy();
    const sessionId = (sessionEvt!.data as { sessionId: string }).sessionId;
    expect(tokens).toBe("I'm glad you're feeling happy! What made your day enjoyable?");
    expect((doneEvt!.data as { stage: string }).stage).toBe('exploration');

    // Duplicate send with same clientMsgId must NOT duplicate messages
    const res2 = await request(app)
      .post('/api/v1/chat/stream')
      .set('Authorization', `Bearer ${token}`)
      .send({
        sessionId,
        kind: 'sai',
        message: 'Today I feel happy',
        clientMsgId,
      });
    expect(res2.status).toBe(200);

    const detail = await request(app)
      .get(`/api/v1/sessions/${sessionId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(detail.status).toBe(200);
    expect(detail.body.messages).toHaveLength(2);
    expect(detail.body.session.title).toBe('Today I feel happy');
  });

  it('supports regenerate, rename, search, delete, ownership isolation, and end session', async () => {
    const app = createApp(makeTestEnv());
    const userA = crypto.randomUUID();
    const userB = crypto.randomUUID();
    const tokenA = await signJwt(userA);
    const tokenB = await signJwt(userB);

    const stream1 = await request(app)
      .post('/api/v1/chat/stream')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        sessionId: null,
        kind: 'sai',
        message: 'I am sad',
        clientMsgId: crypto.randomUUID(),
      });
    const sessionId = (
      parseSseFrames(stream1.text).find((f) => f.event === 'session')!.data as { sessionId: string }
    ).sessionId;

    // Ownership isolation
    await request(app)
      .get(`/api/v1/sessions/${sessionId}`)
      .set('Authorization', `Bearer ${tokenB}`)
      .expect(404);

    // Regenerate replaces last assistant reply without adding extra user turn
    const regen = await request(app)
      .post('/api/v1/chat/regenerate')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ sessionId });
    expect(regen.status).toBe(200);

    const afterRegen = await request(app)
      .get(`/api/v1/sessions/${sessionId}`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(afterRegen.body.messages).toHaveLength(2);

    // Rename & search
    await request(app)
      .patch(`/api/v1/sessions/${sessionId}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ title: 'Evening Clarity' })
      .expect(200);

    const listRes = await request(app)
      .get('/api/v1/sessions?kind=sai&q=Evening')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(listRes.body.sessions).toHaveLength(1);
    expect(listRes.body.sessions[0].title).toBe('Evening Clarity');

    // End session with < 3 user messages -> insufficient_data
    const endEarly = await request(app)
      .post(`/api/v1/sessions/${sessionId}/end`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(endEarly.status).toBe(200);
    expect(endEarly.body.status).toBe('insufficient_data');

    // Delete session
    await request(app)
      .delete(`/api/v1/sessions/${sessionId}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(204);

    await request(app)
      .get(`/api/v1/sessions/${sessionId}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(404);
  });

  it('rejects >4000 char messages and enforces daily message cap', async () => {
    const app = createApp(makeTestEnv(2));
    const userId = crypto.randomUUID();
    const token = await signJwt(userId);

    const tooLong = await request(app)
      .post('/api/v1/chat/stream')
      .set('Authorization', `Bearer ${token}`)
      .send({
        sessionId: null,
        kind: 'sai',
        message: 'a'.repeat(4001),
        clientMsgId: crypto.randomUUID(),
      });
    expect(tooLong.status).toBe(400);
    expect(tooLong.body.error.code).toBe('VALIDATION');

    await request(app)
      .post('/api/v1/chat/stream')
      .set('Authorization', `Bearer ${token}`)
      .send({ sessionId: null, kind: 'sai', message: 'msg 1', clientMsgId: crypto.randomUUID() })
      .expect(200);
    await request(app)
      .post('/api/v1/chat/stream')
      .set('Authorization', `Bearer ${token}`)
      .send({ sessionId: null, kind: 'sai', message: 'msg 2', clientMsgId: crypto.randomUUID() })
      .expect(200);

    const capped = await request(app)
      .post('/api/v1/chat/stream')
      .set('Authorization', `Bearer ${token}`)
      .send({ sessionId: null, kind: 'sai', message: 'msg 3', clientMsgId: crypto.randomUUID() });
    expect(capped.status).toBe(429);
    expect(capped.body.error.code).toBe('DAILY_CAP');
    expect(capped.headers['retry-after']).toBeTruthy();
  });
});
