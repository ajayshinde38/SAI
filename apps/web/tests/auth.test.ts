import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  apiFetch,
  getAccessToken,
  registerAuthTokenGetter,
  registerMockTokenGetter,
  registerUnauthorizedHandler,
} from '../src/lib/api.js';
import { streamSsePost } from '../src/lib/sse.js';

afterEach(() => {
  registerAuthTokenGetter(null);
  registerMockTokenGetter(null);
  registerUnauthorizedHandler(null);
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('Clerk session renewal', () => {
  it('renews a rejected token once and preserves the original request', async () => {
    const getter = vi.fn().mockResolvedValueOnce('old').mockResolvedValueOnce('fresh');
    registerAuthTokenGetter(getter);
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response('{}', { status: 401 }))
      .mockResolvedValueOnce(Response.json({ saved: true }));
    vi.stubGlobal('fetch', fetchMock);
    const body = JSON.stringify({ displayName: 'Test' });

    await expect(apiFetch('/me', { method: 'PATCH', body })).resolves.toEqual({ saved: true });
    expect(getter.mock.calls).toEqual([[undefined], [{ skipCache: true }]]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[1][1].headers.get('Authorization')).toBe('Bearer fresh');
    expect(fetchMock.mock.calls[1][1].body).toBe(body);
    expect(fetchMock.mock.calls[1][1].method).toBe('PATCH');
  });

  it('returns a persistent API rejection without looping or revoking the Clerk session', async () => {
    registerAuthTokenGetter(vi.fn().mockResolvedValue('fresh').mockResolvedValueOnce('old'));
    const fetchMock = vi.fn().mockImplementation(async () => Response.json({
      error: { code: 'UNAUTHENTICATED', message: 'Rejected by API' },
    }, { status: 401 }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(apiFetch('/me')).rejects.toMatchObject({ status: 401 });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(await getAccessToken()).toBe('fresh');
  });

  it('uses the same renewal flow for chat streams', async () => {
    registerAuthTokenGetter(vi.fn().mockResolvedValueOnce('old').mockResolvedValueOnce('fresh'));
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response('{}', { status: 401 }))
      .mockResolvedValueOnce(new Response('event: token\ndata: {"t":"Hello"}\n\n'));
    vi.stubGlobal('fetch', fetchMock);
    const onToken = vi.fn();

    await streamSsePost('/chat/stream', { message: 'Hi' }, { onToken });
    expect(onToken).toHaveBeenCalledWith({ t: 'Hello' });
    expect(fetchMock.mock.calls[1][1].headers.get('Authorization')).toBe('Bearer fresh');
  });

  it('delivers Twin progress, streamed text, and completion to the generic event callback', async () => {
    registerAuthTokenGetter(() => 'current');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(
      'event: progress\ndata: {"label":"Creating files"}\n\nevent: token\ndata: {"t":"Hello"}\n\nevent: done\ndata: {"messageId":"saved"}\n\n'
    )));
    const onEvent = vi.fn();
    await streamSsePost('/chat/stream', {}, { onEvent });
    expect(onEvent.mock.calls).toEqual([
      ['progress', { label: 'Creating files' }], ['token', { t: 'Hello' }], ['done', { messageId: 'saved' }],
    ]);
  });

  it('does not fall back to a mock identity when Clerk has no active session', async () => {
    vi.stubEnv('VITE_USE_MOCK_DATA', 'true');
    registerMockTokenGetter(() => 'dev-mock:another-user');
    registerAuthTokenGetter(() => null);
    expect(await getAccessToken()).toBeNull();
  });

  it('does not retry successful requests or server failures', async () => {
    const getter = vi.fn().mockResolvedValue('current');
    registerAuthTokenGetter(getter);
    const fetchMock = vi.fn().mockResolvedValueOnce(Response.json({ ok: true }))
      .mockResolvedValueOnce(new Response('{}', { status: 500 }));
    vi.stubGlobal('fetch', fetchMock);

    await apiFetch('/me');
    await expect(apiFetch('/me')).rejects.toMatchObject({ status: 500 });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(getter).toHaveBeenCalledTimes(2);
  });
});
