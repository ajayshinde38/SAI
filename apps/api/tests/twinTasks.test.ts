import crypto from 'node:crypto';
import request from 'supertest';
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { TWIN_TASK_PREFIX, parseTwinTask, TwinTaskOutputSchema } from '@sai/shared';
import { createApp } from '../src/app.js';
import { parseEnv } from '../src/config/env.js';
import { mockStore } from '../src/db/mockStore.js';
import { runTwinTask, summarizeCsv } from '../src/services/twinTaskService.js';
import type { DeepSeekClient } from '../src/ai/deepseek.js';

const env = parseEnv({ NODE_ENV: 'development', LOG_LEVEL: 'silent', USE_MOCK_DATA: 'true', USE_MOCK_LLM: 'true', DEEPSEEK_API_KEY: 'test' });
beforeEach(() => mockStore.reset());
afterEach(() => vi.unstubAllGlobals());

describe('Digital Twin tasks', () => {
  it('reports real generation heartbeats without advancing stages and clears its timer on completion', async () => {
    vi.useFakeTimers();
    try {
      const events: Array<{ stage: string; status: string; label: string; elapsedMs: number }> = [];
      let finish!: (value: unknown) => void;
      const json = vi.fn(() => new Promise((resolve) => { finish = resolve; }));
      const pending = runTwinTask({ client: { json } as unknown as DeepSeekClient, messages: [], progress: (event) => events.push(event) });
      await vi.advanceTimersByTimeAsync(45_000);
      expect(events.at(-1)).toMatchObject({ stage: 'generation', status: 'running', elapsedMs: 45_000 });
      expect(events.some((event) => event.stage === 'validation')).toBe(false);
      finish({ data: { message: 'Your answer is ready.', files: [] }, usage: { in: 1, out: 1 } });
      await pending;
      expect(events.at(-1)).toMatchObject({ stage: 'ready', status: 'completed' });
      expect(vi.getTimerCount()).toBe(0);
    } finally { vi.useRealTimers(); }
  });

  it('calculates CSV statistics from quoted cells, blanks, and CRLF without executing input', () => {
    const result = summarizeCsv('name,value,notes\r\n"A, one",10,"first\nline"\r\nB,20,"quoted ""word"""\r\nC,,none');
    expect(result.rowCount).toBe(3);
    expect(result.columns[1]).toMatchObject({ name: 'value', missing: 1, numeric: true, sum: 30, mean: 15, min: 10, max: 20 });
    expect(() => summarizeCsv('a,b\n1')).toThrow('same number');
    expect(() => summarizeCsv('a,b\n"unclosed,2')).toThrow('unclosed');
    expect(summarizeCsv('code,value\n__import__(os),1').columns[0]!.numeric).toBe(false);
  });

  it('rejects unsafe file paths and persists validated structured task output', async () => {
    expect(TwinTaskOutputSchema.safeParse({ message: 'file', files: [{ name: '../secret.txt', content: 'x' }] }).success).toBe(false);
    const progress: Array<{ label: string; stage: string; status: string; elapsedMs: number }> = [];
    const output = { message: 'The total is 30. Created a summary.', files: [{ name: 'summary.json', content: '{"sum":30}' }] };
    const json = vi.fn().mockResolvedValue({ data: output, usage: { in: 20, out: 30 } });
    const result = await runTwinTask({ client: { json } as unknown as DeepSeekClient,
      messages: [{ role: 'user', content: 'Summarize' }], attachment: { name: 'data.csv', content: 'value\n10\n20' }, progress: (label) => progress.push(label) });
    expect(parseTwinTask(result.content)?.files[0]?.name).toBe('summary.json');
    expect(parseTwinTask(result.content)?.steps).toHaveLength(4);
    expect(json.mock.calls[0]![0].messages.some((message: { content: string }) => message.content.includes('"sum":30'))).toBe(true);
    expect(progress.some((event) => event.label === 'Calculating CSV statistics' && event.stage === 'attachment')).toBe(true);
    expect(progress.at(-1)).toMatchObject({ stage: 'ready', status: 'completed' });
    expect(parseTwinTask(TWIN_TASK_PREFIX + '{broken')).toBeNull();
  });

  it('streams and saves a task with progress, downloadable files, ownership and idempotency', async () => {
    const app = createApp(env);
    const userId = crypto.randomUUID();
    const auth = `Bearer dev-mock:${userId}`;
    const payload = { sessionId: null as string | null, kind: 'twin', mode: 'task', message: 'Create a study checklist file.', clientMsgId: crypto.randomUUID() };
    const denied = await request(app).post('/api/v1/chat/stream').set('Authorization', auth).send(payload);
    expect(denied.status).toBe(403);
    await request(app).post('/api/v1/consents').set('Authorization', auth).send({ kind: 'twin', version: 'v1', granted: true }).expect(201);
    mockStore.memory.set(userId, [{
      id: crypto.randomUUID(), userId, kind: 'goal', content: 'Prefers short study blocks with practical exercises',
      confidence: 0.9, active: true, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
    }]);
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ choices: [{ message: { content: JSON.stringify({ message: 'Created your checklist.', files: [{ name: 'checklist.md', content: '- Review notes\n- Practice a problem' }] }) } }], usage: { prompt_tokens: 10, completion_tokens: 20 } }));
    vi.stubGlobal('fetch', fetchMock);
    const response = await request(app).post('/api/v1/chat/stream').set('Authorization', auth).send(payload);
    expect(response.status).toBe(200);
    expect(response.text).toContain('event: progress');
    expect(response.text).toContain('event: done');
    expect(response.text).toContain('"stage":"generation"');
    expect(response.text).toContain('"stage":"validation"');
    const session = [...mockStore.sessions.values()][0]!;
    const assistant = mockStore.messages.get(session.id)!.find((message) => message.role === 'assistant')!;
    expect(parseTwinTask(assistant.content)?.files[0]!.name).toBe('checklist.md');
    const sentMessages = JSON.parse(fetchMock.mock.calls[0]![1].body).messages;
    expect(sentMessages.some((message: { content: string }) => message.content.includes('Prefers short study blocks with practical exercises'))).toBe(true);
    const detail = await request(app).get(`/api/v1/sessions/${session.id}`).set('Authorization', auth);
    expect(detail.body.messages.some((message: { content: string }) => parseTwinTask(message.content))).toBe(true);
    payload.sessionId = session.id;
    await request(app).post('/api/v1/chat/stream').set('Authorization', auth).send(payload);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await request(app).get(`/api/v1/sessions/${session.id}`).set('Authorization', `Bearer dev-mock:${crypto.randomUUID()}`).expect(404);
  });
});
