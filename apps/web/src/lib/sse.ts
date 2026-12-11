import { API_BASE_URL, authenticatedFetch } from './api.js';

export interface SseCallbacks {
  onEvent?: (event: string, data: Record<string, unknown>) => void;
  onSession?: (data: { sessionId: string }) => void;
  onSafety?: (data: { level: 'concern' | 'crisis' }) => void;
  onToken?: (data: { t: string }) => void;
  onDone?: (data: { messageId: string | null; stage: string; usage: { in: number; out: number } }) => void;
  onError?: (data: { code: string; message: string }) => void;
}

export function parseSseBlock(block: string): { event: string; data: unknown } | null {
  const trimmed = block.trim();
  if (!trimmed || trimmed.startsWith(':')) return null;

  let event = 'message';
  const dataLines: string[] = [];

  for (const line of trimmed.split(/\r?\n/)) {
    if (line.startsWith('event:')) {
      event = line.slice(6).trim();
    } else if (line.startsWith('data:')) {
      dataLines.push(line.slice(5).trim());
    }
  }

  if (dataLines.length === 0) return null;
  const rawData = dataLines.join('\n');
  try {
    return { event, data: JSON.parse(rawData) as unknown };
  } catch {
    return { event, data: rawData };
  }
}

export async function streamSsePost(
  path: string,
  body: Record<string, unknown>,
  callbacks: SseCallbacks,
  signal?: AbortSignal
): Promise<void> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'text/event-stream',
  };

  const normalizedPath = path.startsWith('/api/')
    ? path
    : `/api/v1${path.startsWith('/') ? path : `/${path}`}`;

  let res: Response | null = null;
  let firstTokenReceived = false;

  // Retry once before first token on transient network error
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      res = await authenticatedFetch(`${API_BASE_URL}${normalizedPath}`, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
        signal,
      });
      break;
    } catch (err) {
      if (signal?.aborted || attempt === 1) throw err;
      await new Promise((r) => setTimeout(r, 350));
    }
  }

  if (!res) {
    throw new Error('Could not connect to server.');
  }

  if (!res.ok) {
    let errMsg = `Request failed (${res.status})`;
    let errCode = 'INTERNAL';
    try {
      const json = (await res.json()) as { error?: { code?: string; message?: string } };
      if (json.error?.message) errMsg = json.error.message;
      if (json.error?.code) errCode = json.error.code;
    } catch {
      // ignore non-json error body
    }
    const retryAfter = res.headers.get('Retry-After');
    callbacks.onError?.({
      code: errCode,
      message: retryAfter ? `${errMsg} (Retry in ${retryAfter}s)` : errMsg,
    });
    return;
  }

  if (!res.body) {
    callbacks.onError?.({ code: 'UPSTREAM_FAILED', message: 'Empty response stream' });
    return;
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  try {
    while (true) {
      if (signal?.aborted) {
        await reader.cancel();
        return;
      }
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const parts = buffer.split(/\r?\n\r?\n/);
      buffer = parts.pop() ?? '';

      for (const part of parts) {
        const parsed = parseSseBlock(part);
        if (!parsed) continue;
        if (typeof parsed.data === 'object' && parsed.data !== null) {
          callbacks.onEvent?.(parsed.event, parsed.data as Record<string, unknown>);
        }
        if (parsed.event === 'session') {
          callbacks.onSession?.(parsed.data as { sessionId: string });
        } else if (parsed.event === 'safety') {
          callbacks.onSafety?.(parsed.data as { level: 'concern' | 'crisis' });
        } else if (parsed.event === 'token') {
          firstTokenReceived = true;
          callbacks.onToken?.(parsed.data as { t: string });
        } else if (parsed.event === 'done') {
          callbacks.onDone?.(
            parsed.data as {
              messageId: string | null;
              stage: string;
              usage: { in: number; out: number };
            }
          );
        } else if (parsed.event === 'error') {
          callbacks.onError?.(parsed.data as { code: string; message: string });
        }
      }
    }
  } catch (err) {
    if (signal?.aborted) return;
    if (!firstTokenReceived) {
      callbacks.onError?.({
        code: 'UPSTREAM_FAILED',
        message: err instanceof Error ? err.message : 'Stream interrupted',
      });
    } else {
      callbacks.onError?.({
        code: 'UPSTREAM_FAILED',
        message: 'Connection interrupted mid-reply.',
      });
    }
  }
}
