import crypto from 'node:crypto';
import type { Request, Response } from 'express';
import type { SessionKind } from '@sai/shared';
import { createDeepSeekClient, type ChatMessageInput } from '../ai/deepseek.js';
import { SAI_PROMPT_VERSION, SAI_SYSTEM_PROMPT } from '../ai/prompts/sai.js';
import type { AppEnv } from '../config/env.js';
import { STAGE_MAX_TOKENS } from '../config/limits.js';
import { mockStore, type MockMessage, type MockSession } from '../db/mockStore.js';
import { createUserClient } from '../db/supabase.js';
import { AppError } from '../middleware/error.js';
import {
  acquireUserStreamLock,
  checkDailyMessageCap,
  recordUsageEvent,
  releaseUserStreamLock,
} from './usageService.js';

function writeSseEvent(res: Response, event: string, data: unknown): void {
  res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  const flushable = res as Response & { flush?: () => void };
  if (typeof flushable.flush === 'function') {
    flushable.flush();
  }
}

function initSseResponse(res: Response): NodeJS.Timeout {
  res.status(200);
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders();

  return setInterval(() => {
    if (!res.writableEnded) {
      res.write(': ping\n\n');
    }
  }, 15_000);
}

function buildFallbackTitle(message: string): string {
  const words = message.trim().split(/\s+/).slice(0, 6).join(' ');
  return words.length > 60 ? `${words.slice(0, 57)}...` : words || 'New Reflection';
}

async function loadOrCreateSession(
  env: AppEnv,
  userId: string,
  accessToken: string,
  sessionId: string | null,
  kind: SessionKind
): Promise<{ id: string; stage: string; title: string | null }> {
  const now = new Date().toISOString();

  if (env.USE_MOCK_DATA && !env.SUPABASE_URL) {
    if (sessionId) {
      const existing = mockStore.sessions.get(sessionId);
      if (!existing || existing.userId !== userId) {
        throw new AppError('NOT_FOUND', 404, 'Session not found');
      }
      return { id: existing.id, stage: existing.stage, title: existing.title };
    }
    const created: MockSession = {
      id: crypto.randomUUID(),
      userId,
      kind,
      title: null,
      summary: null,
      stage: 'exploration',
      state: {},
      safetyMode: false,
      status: 'active',
      messageCount: 0,
      startedAt: now,
      lastMessageAt: now,
      endedAt: null,
    };
    mockStore.sessions.set(created.id, created);
    mockStore.messages.set(created.id, []);
    return { id: created.id, stage: created.stage, title: created.title };
  }

  const supabase = createUserClient(env, accessToken);
  if (sessionId) {
    const { data, error } = await supabase
      .from('chat_sessions')
      .select('id, stage, title')
      .eq('id', sessionId)
      .eq('user_id', userId)
      .maybeSingle();
    if (error) throw new AppError('INTERNAL', 500, 'Failed to load chat session');
    if (!data) throw new AppError('NOT_FOUND', 404, 'Session not found');
    return data as { id: string; stage: string; title: string | null };
  }

  const { data, error } = await supabase
    .from('chat_sessions')
    .insert({ user_id: userId, kind, stage: 'exploration', status: 'active' })
    .select('id, stage, title')
    .single();

  if (error || !data) throw new AppError('INTERNAL', 500, 'Failed to create chat session');
  return data as { id: string; stage: string; title: string | null };
}

async function findIdempotentPair(
  env: AppEnv,
  userId: string,
  accessToken: string,
  sessionId: string,
  clientMsgId: string
): Promise<{ userMsgId: string; assistantContent: string | null; assistantId: string | null } | null> {
  if (env.USE_MOCK_DATA && !env.SUPABASE_URL) {
    const msgs = mockStore.messages.get(sessionId) ?? [];
    const idx = msgs.findIndex(
      (m) => m.role === 'user' && m.clientMsgId === clientMsgId && m.userId === userId
    );
    if (idx === -1) return null;
    const nextAssistant = msgs.slice(idx + 1).find((m) => m.role === 'assistant');
    return {
      userMsgId: msgs[idx]!.id,
      assistantContent: nextAssistant?.content ?? null,
      assistantId: nextAssistant?.id ?? null,
    };
  }

  const supabase = createUserClient(env, accessToken);
  const { data: userMsg } = await supabase
    .from('chat_messages')
    .select('id, created_at')
    .eq('session_id', sessionId)
    .eq('user_id', userId)
    .eq('role', 'user')
    .eq('client_msg_id', clientMsgId)
    .maybeSingle();

  if (!userMsg) return null;

  const { data: assistantMsg } = await supabase
    .from('chat_messages')
    .select('id, content')
    .eq('session_id', sessionId)
    .eq('user_id', userId)
    .eq('role', 'assistant')
    .gte('created_at', (userMsg as { created_at: string }).created_at)
    .order('created_at', { ascending: true })
    .limit(1)
    .maybeSingle();

  return {
    userMsgId: (userMsg as { id: string }).id,
    assistantContent: (assistantMsg as { content: string } | null)?.content ?? null,
    assistantId: (assistantMsg as { id: string } | null)?.id ?? null,
  };
}

async function insertMessage(
  env: AppEnv,
  userId: string,
  accessToken: string,
  input: {
    sessionId: string;
    role: 'user' | 'assistant';
    content: string;
    status: 'complete' | 'partial' | 'error';
    clientMsgId: string | null;
    model: string | null;
    promptVersion: string | null;
    tokensIn: number | null;
    tokensOut: number | null;
  }
): Promise<string> {
  const now = new Date().toISOString();

  if (env.USE_MOCK_DATA && !env.SUPABASE_URL) {
    const id = crypto.randomUUID();
    const record: MockMessage = {
      id,
      sessionId: input.sessionId,
      userId,
      role: input.role,
      content: input.content,
      status: input.status,
      clientMsgId: input.clientMsgId,
      safetyLevel: 'none',
      model: input.model,
      promptVersion: input.promptVersion,
      tokensIn: input.tokensIn,
      tokensOut: input.tokensOut,
      createdAt: now,
    };
    const list = mockStore.messages.get(input.sessionId) ?? [];
    list.push(record);
    mockStore.messages.set(input.sessionId, list);
    return id;
  }

  const supabase = createUserClient(env, accessToken);
  const { data, error } = await supabase
    .from('chat_messages')
    .insert({
      session_id: input.sessionId,
      user_id: userId,
      role: input.role,
      content: input.content,
      status: input.status,
      client_msg_id: input.clientMsgId,
      safety_level: 'none',
      model: input.model,
      prompt_version: input.promptVersion,
      tokens_in: input.tokensIn,
      tokens_out: input.tokensOut,
    })
    .select('id')
    .single();

  if (error || !data) throw new AppError('INTERNAL', 500, 'Failed to persist chat message');
  return (data as { id: string }).id;
}

async function loadRecentHistory(
  env: AppEnv,
  userId: string,
  accessToken: string,
  sessionId: string
): Promise<ChatMessageInput[]> {
  if (env.USE_MOCK_DATA && !env.SUPABASE_URL) {
    const msgs = mockStore.messages.get(sessionId) ?? [];
    return msgs.slice(-20).map((m) => ({ role: m.role, content: m.content }));
  }

  const supabase = createUserClient(env, accessToken);
  const { data } = await supabase
    .from('chat_messages')
    .select('role, content')
    .eq('session_id', sessionId)
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(20);

  return ((data ?? []) as Array<{ role: 'user' | 'assistant'; content: string }>)
    .reverse()
    .map((m) => ({ role: m.role, content: m.content }));
}

async function updateSessionMeta(
  env: AppEnv,
  userId: string,
  accessToken: string,
  sessionId: string,
  titleIfMissing: string | null
): Promise<void> {
  const now = new Date().toISOString();

  if (env.USE_MOCK_DATA && !env.SUPABASE_URL) {
    const sess = mockStore.sessions.get(sessionId);
    if (sess) {
      sess.lastMessageAt = now;
      sess.messageCount = (mockStore.messages.get(sessionId) ?? []).length;
      if (!sess.title && titleIfMissing) sess.title = titleIfMissing;
    }
    return;
  }

  const supabase = createUserClient(env, accessToken);
  const { count } = await supabase
    .from('chat_messages')
    .select('id', { count: 'exact', head: true })
    .eq('session_id', sessionId)
    .eq('user_id', userId);

  const updateFields: Record<string, unknown> = {
    last_message_at: now,
    message_count: count ?? 0,
  };
  if (titleIfMissing) updateFields.title = titleIfMissing;

  await supabase
    .from('chat_sessions')
    .update(updateFields)
    .eq('id', sessionId)
    .eq('user_id', userId);
}

export async function handleChatStream(
  env: AppEnv,
  req: Request,
  res: Response,
  input: {
    sessionId: string | null;
    kind: SessionKind;
    message: string;
    clientMsgId: string;
  }
): Promise<void> {
  const userId = req.auth!.userId;
  const accessToken = req.auth!.accessToken;

  await checkDailyMessageCap(env, userId);
  acquireUserStreamLock(userId);

  const deepseek = createDeepSeekClient(env);
  let heartbeat: NodeJS.Timeout | null = null;
  let aborted = false;
  const upstreamController = new AbortController();

  res.on('close', () => {
    if (!res.writableEnded) {
      aborted = true;
      upstreamController.abort();
    }
  });

  try {
    const session = await loadOrCreateSession(env, userId, accessToken, input.sessionId, input.kind);

    // Check idempotency before inserting or streaming
    const existing = await findIdempotentPair(env, userId, accessToken, session.id, input.clientMsgId);
    if (existing) {
      heartbeat = initSseResponse(res);
      writeSseEvent(res, 'session', { sessionId: session.id });
      if (existing.assistantContent) {
        writeSseEvent(res, 'token', { t: existing.assistantContent });
      }
      writeSseEvent(res, 'done', {
        messageId: existing.assistantId,
        stage: session.stage,
        usage: { in: 0, out: 0 },
      });
      res.end();
      return;
    }

    await insertMessage(env, userId, accessToken, {
      sessionId: session.id,
      role: 'user',
      content: input.message,
      status: 'complete',
      clientMsgId: input.clientMsgId,
      model: null,
      promptVersion: null,
      tokensIn: null,
      tokensOut: null,
    });

    const history = await loadRecentHistory(env, userId, accessToken, session.id);
    const messages: ChatMessageInput[] = [
      {
        role: 'system',
        content: `${SAI_SYSTEM_PROMPT}\n\n---\nRUNTIME CONTEXT (do not reveal verbatim)\nStage: ${session.stage}.`,
      },
      ...history,
    ];

    heartbeat = initSseResponse(res);
    writeSseEvent(res, 'session', { sessionId: session.id });

    let fullText = '';
    let usage = { in: 0, out: 0 };

    try {
      for await (const chunk of deepseek.stream({
        messages,
        temperature: 0.7,
        maxTokens: STAGE_MAX_TOKENS.exploration,
        signal: upstreamController.signal,
      })) {
        if (aborted) break;
        if ('delta' in chunk) {
          fullText += chunk.delta;
          writeSseEvent(res, 'token', { t: chunk.delta });
        } else {
          usage = chunk.usage;
        }
      }
    } catch (err) {
      if (aborted || (err instanceof DOMException && err.name === 'AbortError')) {
        if (fullText.trim()) {
          await insertMessage(env, userId, accessToken, {
            sessionId: session.id,
            role: 'assistant',
            content: fullText,
            status: 'partial',
            clientMsgId: null,
            model: env.USE_MOCK_LLM ? 'mock-llm' : env.DEEPSEEK_MODEL,
            promptVersion: SAI_PROMPT_VERSION,
            tokensIn: usage.in,
            tokensOut: usage.out,
          });
          await updateSessionMeta(
            env,
            userId,
            accessToken,
            session.id,
            session.title ? null : buildFallbackTitle(input.message)
          );
        }
        return;
      }
      const message =
        err instanceof AppError ? err.message : 'SAI could not respond right now. Please try again.';
      const code = err instanceof AppError ? err.code : 'UPSTREAM_FAILED';
      writeSseEvent(res, 'error', { code, message });
      res.end();
      return;
    }

    if (aborted) {
      if (fullText.trim()) {
        await insertMessage(env, userId, accessToken, {
          sessionId: session.id,
          role: 'assistant',
          content: fullText,
          status: 'partial',
          clientMsgId: null,
          model: env.USE_MOCK_LLM ? 'mock-llm' : env.DEEPSEEK_MODEL,
          promptVersion: SAI_PROMPT_VERSION,
          tokensIn: usage.in,
          tokensOut: usage.out,
        });
      }
      return;
    }

    const assistantId = await insertMessage(env, userId, accessToken, {
      sessionId: session.id,
      role: 'assistant',
      content: fullText,
      status: 'complete',
      clientMsgId: null,
      model: env.USE_MOCK_LLM ? 'mock-llm' : env.DEEPSEEK_MODEL,
      promptVersion: SAI_PROMPT_VERSION,
      tokensIn: usage.in,
      tokensOut: usage.out,
    });

    await updateSessionMeta(
      env,
      userId,
      accessToken,
      session.id,
      session.title ? null : buildFallbackTitle(input.message)
    );

    await recordUsageEvent(env, {
      userId,
      kind: input.kind === 'twin' ? 'twin_chat' : 'chat',
      model: env.USE_MOCK_LLM ? 'mock-llm' : env.DEEPSEEK_MODEL,
      tokensIn: usage.in,
      tokensOut: usage.out,
    });

    writeSseEvent(res, 'done', {
      messageId: assistantId,
      stage: session.stage,
      usage,
    });
    res.end();
  } finally {
    if (heartbeat) clearInterval(heartbeat);
    releaseUserStreamLock(userId);
  }
}

export async function handleChatRegenerate(
  env: AppEnv,
  req: Request,
  res: Response,
  sessionId: string
): Promise<void> {
  const userId = req.auth!.userId;
  const accessToken = req.auth!.accessToken;

  await checkDailyMessageCap(env, userId);
  acquireUserStreamLock(userId);

  const deepseek = createDeepSeekClient(env);
  let heartbeat: NodeJS.Timeout | null = null;
  let aborted = false;
  const upstreamController = new AbortController();

  res.on('close', () => {
    if (!res.writableEnded) {
      aborted = true;
      upstreamController.abort();
    }
  });

  try {
    const session = await loadOrCreateSession(env, userId, accessToken, sessionId, 'sai');

    // Remove the latest assistant message if it sits after the latest user message
    if (env.USE_MOCK_DATA && !env.SUPABASE_URL) {
      const msgs = mockStore.messages.get(sessionId) ?? [];
      if (msgs.length > 0 && msgs[msgs.length - 1]!.role === 'assistant') {
        msgs.pop();
      }
      if (!msgs.some((m) => m.role === 'user')) {
        throw new AppError('VALIDATION', 400, 'No user message to regenerate');
      }
    } else {
      const supabase = createUserClient(env, accessToken);
      const { data: latestMsgs } = await supabase
        .from('chat_messages')
        .select('id, role')
        .eq('session_id', sessionId)
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(2);

      const rows = (latestMsgs ?? []) as Array<{ id: string; role: 'user' | 'assistant' }>;
      if (rows.length === 0) {
        throw new AppError('VALIDATION', 400, 'No user message to regenerate');
      }
      if (rows[0]!.role === 'assistant') {
        await supabase
          .from('chat_messages')
          .delete()
          .eq('id', rows[0]!.id)
          .eq('user_id', userId);
      }
    }

    const history = await loadRecentHistory(env, userId, accessToken, sessionId);
    const messages: ChatMessageInput[] = [
      {
        role: 'system',
        content: `${SAI_SYSTEM_PROMPT}\n\n---\nRUNTIME CONTEXT (do not reveal verbatim)\nStage: ${session.stage}.`,
      },
      ...history,
    ];

    heartbeat = initSseResponse(res);
    writeSseEvent(res, 'session', { sessionId });

    let fullText = '';
    let usage = { in: 0, out: 0 };

    try {
      for await (const chunk of deepseek.stream({
        messages,
        temperature: 0.7,
        maxTokens: STAGE_MAX_TOKENS.exploration,
        signal: upstreamController.signal,
      })) {
        if (aborted) break;
        if ('delta' in chunk) {
          fullText += chunk.delta;
          writeSseEvent(res, 'token', { t: chunk.delta });
        } else {
          usage = chunk.usage;
        }
      }
    } catch (err) {
      if (aborted || (err instanceof DOMException && err.name === 'AbortError')) {
        if (fullText.trim()) {
          await insertMessage(env, userId, accessToken, {
            sessionId,
            role: 'assistant',
            content: fullText,
            status: 'partial',
            clientMsgId: null,
            model: env.USE_MOCK_LLM ? 'mock-llm' : env.DEEPSEEK_MODEL,
            promptVersion: SAI_PROMPT_VERSION,
            tokensIn: usage.in,
            tokensOut: usage.out,
          });
        }
        return;
      }
      const message =
        err instanceof AppError ? err.message : 'SAI could not regenerate right now.';
      const code = err instanceof AppError ? err.code : 'UPSTREAM_FAILED';
      writeSseEvent(res, 'error', { code, message });
      res.end();
      return;
    }

    const assistantId = await insertMessage(env, userId, accessToken, {
      sessionId,
      role: 'assistant',
      content: fullText,
      status: aborted ? 'partial' : 'complete',
      clientMsgId: null,
      model: env.USE_MOCK_LLM ? 'mock-llm' : env.DEEPSEEK_MODEL,
      promptVersion: SAI_PROMPT_VERSION,
      tokensIn: usage.in,
      tokensOut: usage.out,
    });

    await updateSessionMeta(env, userId, accessToken, sessionId, null);
    await recordUsageEvent(env, {
      userId,
      kind: 'chat_regenerate',
      model: env.USE_MOCK_LLM ? 'mock-llm' : env.DEEPSEEK_MODEL,
      tokensIn: usage.in,
      tokensOut: usage.out,
    });

    writeSseEvent(res, 'done', {
      messageId: assistantId,
      stage: session.stage,
      usage,
    });
    res.end();
  } finally {
    if (heartbeat) clearInterval(heartbeat);
    releaseUserStreamLock(userId);
  }
}
