import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { AnalysisInvalidError, createDeepSeekClient } from '../src/ai/deepseek.js';
import { parseEnv } from '../src/config/env.js';

function makeEnv(overrides: Record<string, string> = {}) {
  return parseEnv({
    NODE_ENV: 'test',
    LOG_LEVEL: 'silent',
    DEEPSEEK_API_KEY: 'sk-test-key',
    USE_MOCK_LLM: 'false',
    ...overrides,
  });
}

describe('DeepSeek client', () => {
  it('streams Appendix J canned responses when USE_MOCK_LLM=true', async () => {
    const client = createDeepSeekClient(makeEnv({ USE_MOCK_LLM: 'true' }));
    let out = '';
    for await (const chunk of client.stream({
      messages: [{ role: 'user', content: 'Today I feel happy!' }],
      maxTokens: 100,
    })) {
      if ('delta' in chunk) out += chunk.delta;
    }
    expect(out).toBe("I'm glad you're feeling happy! What made your day enjoyable?");
  });

  it('parses SSE stream chunks, drops reasoning, and emits usage', async () => {
    const encoder = new TextEncoder();
    const body = new ReadableStream({
      start(controller) {
        controller.enqueue(
          encoder.encode(
            'data: {"choices":[{"delta":{"content":"Hello ","reasoning_content":"secret"}}]}\n\n'
          )
        );
        controller.enqueue(
          encoder.encode('data: {"choices":[{"delta":{"content":"seeker"}}]}\n\n')
        );
        controller.enqueue(
          encoder.encode('data: {"choices":[],"usage":{"prompt_tokens":15,"completion_tokens":4}}\n\n')
        );
        controller.enqueue(encoder.encode('data: [DONE]\n\n'));
        controller.close();
      },
    });

    const mockFetch: typeof fetch = async () =>
      new Response(body, { status: 200, headers: { 'Content-Type': 'text/event-stream' } });

    const client = createDeepSeekClient(makeEnv(), mockFetch);
    let text = '';
    let usage = { in: 0, out: 0 };
    for await (const chunk of client.stream({
      messages: [{ role: 'user', content: 'hi' }],
      maxTokens: 100,
    })) {
      if ('delta' in chunk) text += chunk.delta;
      else usage = chunk.usage;
    }

    expect(text).toBe('Hello seeker');
    expect(text).not.toContain('secret');
    expect(usage).toEqual({ in: 15, out: 4 });
  });

  it('maps 402 insufficient balance to friendly message', async () => {
    const mockFetch: typeof fetch = async () => new Response('Payment Required', { status: 402 });
    const client = createDeepSeekClient(makeEnv(), mockFetch);

    const collected: unknown[] = [];
    await expect(async () => {
      for await (const chunk of client.stream({
        messages: [{ role: 'user', content: 'hi' }],
        maxTokens: 100,
      })) {
        collected.push(chunk);
      }
    }).rejects.toThrow('DeepSeek API balance is insufficient');
    expect(collected).toHaveLength(0);
  });

  it('strips markdown fences and retries once with repair prompt on invalid JSON', async () => {
    let calls = 0;
    const mockFetch: typeof fetch = async () => {
      calls += 1;
      const content =
        calls === 1 ? 'not json at all' : '```json\n{"ok":true,"score":88}\n```';
      return new Response(
        JSON.stringify({
          choices: [{ message: { content } }],
          usage: { prompt_tokens: 10, completion_tokens: 5 },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    };

    const client = createDeepSeekClient(makeEnv(), mockFetch);
    const schema = z.object({ ok: z.boolean(), score: z.number() }).strict();
    const res = await client.json({
      messages: [{ role: 'user', content: 'analyze' }],
      schema,
      maxTokens: 200,
    });

    expect(calls).toBe(2);
    expect(res.data).toEqual({ ok: true, score: 88 });
    expect(res.usage).toEqual({ in: 20, out: 10 });
  });

  it('throws AnalysisInvalidError after failing JSON repair retry', async () => {
    const mockFetch: typeof fetch = async () =>
      new Response(
        JSON.stringify({ choices: [{ message: { content: '{"wrong":1}' } }] }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );

    const client = createDeepSeekClient(makeEnv(), mockFetch);
    const schema = z.object({ ok: z.boolean() }).strict();

    await expect(
      client.json({
        messages: [{ role: 'user', content: 'analyze' }],
        schema,
        maxTokens: 200,
        retries: 1,
      })
    ).rejects.toBeInstanceOf(AnalysisInvalidError);
  });
});
