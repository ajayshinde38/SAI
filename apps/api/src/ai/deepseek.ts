import type { ZodSchema, ZodTypeDef } from 'zod';
import type { AppEnv } from '../config/env.js';
import { LLM_TIMEOUTS_MS } from '../config/limits.js';
import { AppError } from '../middleware/error.js';

export interface ChatMessageInput {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface StreamOptions {
  messages: ChatMessageInput[];
  temperature?: number;
  maxTokens?: number;
  signal?: AbortSignal;
  thinking?: boolean;
}

export type StreamChunk =
  | { delta: string }
  | { usage: { in: number; out: number } };

export interface JsonOptions<T> {
  messages: ChatMessageInput[];
  schema: ZodSchema<T, ZodTypeDef, unknown>;
  temperature?: number;
  maxTokens?: number;
  retries?: number;
  thinking?: boolean;
  signal?: AbortSignal;
}

export class AnalysisInvalidError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AnalysisInvalidError';
  }
}

export interface DeepSeekClient {
  stream(options: StreamOptions): AsyncIterable<StreamChunk>;
  json<T>(options: JsonOptions<T>): Promise<{ data: T; usage: { in: number; out: number } }>;
}

function getMockReply(messages: ChatMessageInput[]): string {
  const lastUser = [...messages].reverse().find((m) => m.role === 'user');
  const normalized = (lastUser?.content || '')
    .toLowerCase()
    .trim()
    .replace(/[.!?]+$/g, '');

  if (normalized === 'today i feel happy') {
    return "I'm glad you're feeling happy! What made your day enjoyable?";
  }
  if (normalized === 'i am sad') {
    return "I'm sorry you're feeling sad. Would you like to tell me what's been bothering you?";
  }
  return 'Hmm… tell me a little more. What feels most important about this right now?';
}

export function stripMarkdownFences(raw: string): string {
  const trimmed = raw.trim();
  const match = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return match && match[1] ? match[1].trim() : trimmed;
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }
    const onAbort = () => {
      clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

function backoffDelayMs(attempt: number): number {
  const base = 300 * Math.pow(2, attempt);
  const jitter = Math.floor(Math.random() * 150);
  return base + jitter;
}

export function createDeepSeekClient(
  env: AppEnv,
  fetchFn: typeof fetch = globalThis.fetch
): DeepSeekClient {
  let consecutiveFailures = 0;
  let circuitOpenUntil = 0;

  function ensureCircuitClosed(): void {
    if (Date.now() < circuitOpenUntil) {
      throw new AppError('UPSTREAM_FAILED', 503, 'SAI is resting, try again soon');
    }
  }

  function recordFailure(): void {
    consecutiveFailures += 1;
    if (consecutiveFailures >= 5) {
      circuitOpenUntil = Date.now() + 30_000;
    }
  }

  function recordSuccess(): void {
    consecutiveFailures = 0;
    circuitOpenUntil = 0;
  }

  function mapHttpError(status: number): AppError {
    if (status === 401) {
      return new AppError('UPSTREAM_FAILED', 502, 'AI service authentication error');
    }
    if (status === 402) {
      return new AppError(
        'UPSTREAM_FAILED',
        503,
        'DeepSeek API balance is insufficient. Add API credits or configure a funded API key to enable chat.'
      );
    }
    if (status === 429) {
      return new AppError('UPSTREAM_FAILED', 503, 'SAI is busy right now, please try again shortly');
    }
    return new AppError('UPSTREAM_FAILED', 502, 'SAI could not respond right now, please retry');
  }

  async function postChatCompletion(
    body: Record<string, unknown>,
    totalTimeoutMs: number,
    externalSignal?: AbortSignal
  ): Promise<Response> {
    ensureCircuitClosed();
    if (!env.DEEPSEEK_API_KEY) {
      throw new AppError('UPSTREAM_FAILED', 502, 'DeepSeek API key is not configured');
    }

    const baseUrl = env.DEEPSEEK_BASE_URL.replace(/\/+$/, '');
    const maxRetries = 2;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      if (externalSignal?.aborted) {
        throw new DOMException('Aborted', 'AbortError');
      }

      const controller = new AbortController();
      const onExternalAbort = () => controller.abort();
      externalSignal?.addEventListener('abort', onExternalAbort, { once: true });

      const connectTimer = setTimeout(() => controller.abort(), LLM_TIMEOUTS_MS.connect);
      const totalTimer = setTimeout(() => controller.abort(), totalTimeoutMs);

      try {
        const res = await fetchFn(`${baseUrl}/chat/completions`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${env.DEEPSEEK_API_KEY}`,
          },
          body: JSON.stringify(body),
          signal: controller.signal,
        });
        clearTimeout(connectTimer);

        if (res.ok) {
          recordSuccess();
          clearTimeout(totalTimer);
          return res;
        }

        clearTimeout(totalTimer);
        const retryable = res.status === 429 || res.status >= 500;
        if (retryable && attempt < maxRetries) {
          await sleep(backoffDelayMs(attempt), externalSignal);
          continue;
        }

        recordFailure();
        throw mapHttpError(res.status);
      } catch (err) {
        clearTimeout(connectTimer);
        clearTimeout(totalTimer);

        if (externalSignal?.aborted) {
          throw err;
        }
        if (err instanceof AppError) {
          throw err;
        }
        if (attempt < maxRetries) {
          await sleep(backoffDelayMs(attempt), externalSignal);
          continue;
        }
        recordFailure();
        throw new AppError('UPSTREAM_FAILED', 502, 'AI service connection failed');
      } finally {
        externalSignal?.removeEventListener('abort', onExternalAbort);
      }
    }

    throw new AppError('UPSTREAM_FAILED', 502, 'AI service unavailable');
  }

  return {
    async *stream(options: StreamOptions): AsyncIterable<StreamChunk> {
      if (env.USE_MOCK_LLM) {
        const reply = getMockReply(options.messages);
        const words = reply.split(/(\s+)/);
        for (const token of words) {
          if (options.signal?.aborted) {
            throw new DOMException('Aborted', 'AbortError');
          }
          await sleep(env.NODE_ENV === 'test' ? 1 : 18, options.signal);
          yield { delta: token };
        }
        yield {
          usage: {
            in: Math.max(12, options.messages.reduce((s, m) => s + Math.ceil(m.content.length / 4), 0)),
            out: Math.ceil(reply.length / 4),
          },
        };
        return;
      }

      const thinkingEnabled =
        options.thinking ?? env.DEEPSEEK_CHAT_THINKING === 'enabled';

      const res = await postChatCompletion(
        {
          model: env.DEEPSEEK_MODEL,
          messages: options.messages,
          temperature: options.temperature ?? 0.7,
          ...(options.maxTokens !== undefined ? { max_tokens: options.maxTokens } : {}),
          stream: true,
          stream_options: { include_usage: true },
          thinking: { type: thinkingEnabled ? 'enabled' : 'disabled' },
        },
        LLM_TIMEOUTS_MS.chatTotal,
        options.signal
      );

      if (!res.body) {
        throw new AppError('UPSTREAM_FAILED', 502, 'Empty stream from AI service');
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let usage = { in: 0, out: 0 };
      let gotFirstToken = false;

      const firstTokenTimer = setTimeout(() => {
        if (!gotFirstToken) {
          void reader.cancel();
        }
      }, LLM_TIMEOUTS_MS.firstToken);

      try {
        while (true) {
          if (options.signal?.aborted) {
            await reader.cancel();
            throw new DOMException('Aborted', 'AbortError');
          }
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() ?? '';

          for (const rawLine of lines) {
            const line = rawLine.trim();
            if (!line.startsWith('data:')) continue;
            const payload = line.slice(5).trim();
            if (payload === '[DONE]') continue;

            try {
              const parsed = JSON.parse(payload) as {
                choices?: Array<{ delta?: { content?: string | null } }>;
                usage?: { prompt_tokens?: number; completion_tokens?: number };
              };
              const delta = parsed.choices?.[0]?.delta?.content;
              if (typeof delta === 'string' && delta.length > 0) {
                if (!gotFirstToken) {
                  gotFirstToken = true;
                  clearTimeout(firstTokenTimer);
                }
                yield { delta };
              }
              if (parsed.usage) {
                usage = {
                  in: parsed.usage.prompt_tokens ?? usage.in,
                  out: parsed.usage.completion_tokens ?? usage.out,
                };
              }
            } catch {
              // Ignore malformed partial SSE chunk
            }
          }
        }
      } finally {
        clearTimeout(firstTokenTimer);
      }

      yield { usage };
    },

    async json<T>(options: JsonOptions<T>): Promise<{ data: T; usage: { in: number; out: number } }> {
      const thinkingEnabled =
        options.thinking ?? env.DEEPSEEK_ANALYSIS_THINKING === 'enabled';
      const maxAttempts = (options.retries ?? 1) + 1;
      const workingMessages = [...options.messages];
      let totalIn = 0;
      let totalOut = 0;

      for (let attempt = 0; attempt < maxAttempts; attempt++) {
        const res = await postChatCompletion(
          {
            model: env.DEEPSEEK_MODEL,
            messages: workingMessages,
            temperature: options.temperature ?? 0.2,
            ...(options.maxTokens !== undefined ? { max_tokens: options.maxTokens } : {}),
            stream: false,
            response_format: { type: 'json_object' },
            thinking: { type: thinkingEnabled ? 'enabled' : 'disabled' },
          },
          LLM_TIMEOUTS_MS.analysisTotal,
          options.signal
        );

        const body = (await res.json()) as {
          choices?: Array<{ message?: { content?: string | null } }>;
          usage?: { prompt_tokens?: number; completion_tokens?: number };
        };
        totalIn += body.usage?.prompt_tokens ?? 0;
        totalOut += body.usage?.completion_tokens ?? 0;

        const content = body.choices?.[0]?.message?.content || '';
        const cleaned = stripMarkdownFences(content);

        try {
          const parsedJson: unknown = JSON.parse(cleaned);
          const validated = options.schema.parse(parsedJson);
          return { data: validated, usage: { in: totalIn, out: totalOut } };
        } catch {
          if (attempt < maxAttempts - 1) {
            workingMessages.push({
              role: 'assistant',
              content: content || '{}',
            });
            workingMessages.push({
              role: 'user',
              content:
                'Your previous output was invalid JSON/schema. Return only valid JSON matching the schema.',
            });
            continue;
          }
          throw new AnalysisInvalidError('Model output failed JSON/schema validation after retry');
        }
      }

      throw new AnalysisInvalidError('Model output failed JSON/schema validation');
    },
  };
}
