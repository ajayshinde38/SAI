import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { parseEnv } from '../src/config/env.js';
import { startLocalPersistence } from '../src/db/localPersistence.js';
import { mockStore } from '../src/db/mockStore.js';
import { startWorker } from '../src/jobs/worker.js';
import { enqueueJob } from '../src/jobs/queue.js';

const env = parseEnv({
  NODE_ENV: 'development', LOG_LEVEL: 'silent', USE_MOCK_DATA: 'true', USE_MOCK_LLM: 'true',
});
let stopWorker: (() => Promise<void>) | null = null;

beforeEach(() => mockStore.reset());
afterEach(async () => { await stopWorker?.(); stopWorker = null; mockStore.reset(); });

describe('Local Soul Matrix pipeline', () => {
  it('automatically analyzes eligible chats with consent, refreshes scores, and avoids counting repeated evidence twice', async () => {
    const app = createApp(env);
    const userId = crypto.randomUUID();
    const auth = `Bearer dev-mock:${userId}`;
    let sessionId: string | null = null;
    const send = async (message: string) => {
      await request(app).post('/api/v1/chat/stream').set('Authorization', auth)
        .send({ sessionId, kind: 'sai', message, clientMsgId: crypto.randomUUID() }).expect(200);
      sessionId = [...mockStore.sessions.values()][0]!.id;
    };
    await send('I feel work pressure and worry about my deadlines.');
    await send('I doubt my confidence when my boss gives me more work.');
    await send('I feel lonely and unheard at home.');
    expect(mockStore.jobs.some((j) => j.kind === 'session_analysis')).toBe(false);

    await request(app).post('/api/v1/consents').set('Authorization', auth)
      .send({ kind: 'chat_analysis', version: 'v1', granted: true }).expect(201);
    stopWorker = startWorker(env, 5);
    for (const message of ['I am finding clarity.', 'Today I feel calm and focused.', 'I am grateful for my friends.']) {
      await send(message);
    }
    await vi.waitFor(() => expect(mockStore.telemetrySnapshots).toHaveLength(1), { timeout: 8_000 });
    const first = await request(app).get('/api/v1/telemetry/latest').set('Authorization', auth);
    expect(first.body.empty).toBe(false);
    expect(first.body.snapshot.sessionsAnalyzed).toBe(1);
    expect(first.body.snapshot.karma.truth.score).toBeGreaterThan(0);

    await vi.waitFor(() => expect(mockStore.jobs.some((j) => j.status === 'running')).toBe(false));
    const instant = await request(app).post('/api/v1/analysis/instant').set('Authorization', auth).send({});
    expect(instant.status).toBe(202);
    await vi.waitFor(() => expect(mockStore.jobs.find((j) => j.id === instant.body.jobId)?.status).toBe('done'));
    const latest = await request(app).get('/api/v1/telemetry/latest').set('Authorization', auth);
    expect(latest.body.snapshot.sessionsAnalyzed).toBe(1);
    expect(latest.body.snapshot.overallConfidence).toBe(first.body.snapshot.overallConfidence);
    const history = await request(app).get('/api/v1/telemetry/history').set('Authorization', auth);
    expect(history.body.points).toHaveLength(1);
    expect(history.body.points[0].lifeScore).toBe(latest.body.snapshot.lifeScore);
  }, 15_000);

  it('restores local account data and requeues jobs interrupted by a restart', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sai-dashboard-'));
    const file = path.join(dir, 'data.json');
    let stop: (() => void) | null = null;
    try {
      stop = startLocalPersistence(file);
      const userId = crypto.randomUUID();
      mockStore.getOrCreateProfile(userId).displayName = 'Persistence test';
      const jobId = await enqueueJob(env, { kind: 'session_analysis', userId });
      mockStore.jobs.find((j) => j.id === jobId)!.status = 'running';
      mockStore.deletedUsers.add('deleted-test-user');
      stop(); stop = null;
      mockStore.reset();
      stop = startLocalPersistence(file);
      expect(mockStore.profiles.get(userId)?.displayName).toBe('Persistence test');
      expect(mockStore.jobs.find((j) => j.id === jobId)?.status).toBe('queued');
      expect(mockStore.deletedUsers.has('deleted-test-user')).toBe(true);
    } finally {
      stop?.();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
