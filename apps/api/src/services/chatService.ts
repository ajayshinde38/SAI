import crypto from 'node:crypto';
import type { Request, Response } from 'express';
import type { Language, SessionKind } from '@sai/shared';
import { buildChatContext, type ContextMemoryItem } from '../ai/context/builder.js';
import { createDeepSeekClient, type ChatMessageInput } from '../ai/deepseek.js';
import { SAFETY_PROMPT_VERSION } from '../ai/prompts/safety.js';
import { SAI_PROMPT_VERSION } from '../ai/prompts/sai.js';
import { buildTwinPersonaPrompt, TWIN_PROMPT_VERSION } from '../ai/prompts/twin.js';
import { crisisReply, precheckSafety, type SafetyLevel } from '../ai/safety/precheck.js';
import {
  createInitialSessionState,
  detectForceDepth,
  selectNextStage,
  SessionStateSchema,
  type SaiStage,
} from '../ai/stage/stateMachine.js';
import type { AppEnv } from '../config/env.js';
import { BODY_LIMITS } from '../config/limits.js';
import { mockStore, type MockMessage, type MockSession } from '../db/mockStore.js';
import { createUserClient, getServiceClient } from '../db/supabase.js';
import { enqueueJob } from '../jobs/queue.js';
import { AppError } from '../middleware/error.js';
import { hasConsent } from './consentService.js';
import { triggerInstantAnalysis } from './telemetryService.js';
import { isPresentationRequest, runTwinTask } from './twinTaskService.js';
import { listActions, listInsights } from './insightService.js';
import { getMe } from './meService.js';
import { listMemory } from './memoryService.js';
import { getTwinState } from './twinService.js';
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

function formatLocalTimeLabel(timezone: string): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      timeZone: timezone || 'Asia/Kolkata',
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(new Date());
  } catch {
    return new Date().toISOString();
  }
}

function buildFallbackTitle(message: string): string {
  const words = message.trim().split(/\s+/).slice(0, 6).join(' ');
  return words.length > 60 ? `${words.slice(0, 57)}...` : words || 'New Reflection';
}

interface SessionDetail {
  id: string;
  kind: SessionKind;
  stage: SaiStage;
  title: string | null;
  summary: string | null;
  summarizedUntil: string | null;
  state: ReturnType<typeof createInitialSessionState>;
  safetyMode: boolean;
  messageCount: number;
}

async function resolveTwinPromptConfig(
  env: AppEnv,
  userId: string,
  accessToken: string,
  userName: string
): Promise<{
  promptVersion: string;
  systemPromptOverride: string;
  extraContextLines: string[];
}> {
  if (!env.FEATURE_TWIN) {
    throw new AppError('NOT_FOUND', 404, 'Digital Twin feature is disabled');
  }
  const consented = await hasConsent(env, userId, 'twin', accessToken);
  if (!consented) {
    throw new AppError('CONSENT_REQUIRED', 403, 'Digital Twin consent is required.');
  }

  const [twinState, insights] = await Promise.all([
    getTwinState(env, userId, accessToken),
    listInsights(env, userId, accessToken),
  ]);

  const twinName = twinState.profile?.twinName || `${userName} 2.0`;
  const extraContextLines: string[] = [];

  if (insights.length > 0) {
    extraContextLines.push(
      `Recent SAI insights:\n${insights
        .slice(0, 6)
        .map((i) => `- ${i.insight}`)
        .join('\n')}`
    );
  }

  if (twinState.soulCard.unlocked) {
    extraContextLines.push(
      `Soul Card snapshot: Life Score ${twinState.soulCard.lifeScore ?? 50}/100, Intuitive Alignment ${twinState.soulCard.intuitiveAlignment ?? 50}%, Neural Focus ${twinState.soulCard.neuralFocus ?? 50}%, Top Chakra: ${twinState.soulCard.topChakra ?? 'Heart Chakra'}.`
    );
  } else {
    extraContextLines.push('Soul Card status: Telemetry not yet unlocked.');
  }

  return {
    promptVersion: TWIN_PROMPT_VERSION,
    systemPromptOverride: buildTwinPersonaPrompt(twinName, userName),
    extraContextLines,
  };
}

async function loadOrCreateSession(
  env: AppEnv,
  userId: string,
  accessToken: string,
  sessionId: string | null,
  kind: SessionKind
): Promise<SessionDetail> {
  const now = new Date().toISOString();

  if (env.USE_MOCK_DATA && !env.DATABASE_URL) {
    if (sessionId) {
      const existing = mockStore.sessions.get(sessionId);
      if (!existing || existing.userId !== userId) {
        throw new AppError('NOT_FOUND', 404, 'Session not found');
      }
      return {
        id: existing.id,
        kind: existing.kind,
        stage: (existing.stage as SaiStage) || 'exploration',
        title: existing.title,
        summary: existing.summary,
        summarizedUntil: existing.summarizedUntil,
        state: SessionStateSchema.parse(existing.state || {}),
        safetyMode: existing.safetyMode,
        messageCount: existing.messageCount,
      };
    }
    const created: MockSession = {
      id: crypto.randomUUID(),
      userId,
      kind,
      title: null,
      summary: null,
      summarizedUntil: null,
      stage: 'exploration',
      state: createInitialSessionState() as unknown as Record<string, unknown>,
      safetyMode: false,
      status: 'active',
      messageCount: 0,
      startedAt: now,
      lastMessageAt: now,
      endedAt: null,
      analyzedAt: null,
    };
    mockStore.sessions.set(created.id, created);
    mockStore.messages.set(created.id, []);
    return {
      id: created.id,
      kind: created.kind,
      stage: 'exploration',
      title: null,
      summary: null,
      summarizedUntil: null,
      state: createInitialSessionState(),
      safetyMode: false,
      messageCount: 0,
    };
  }

  const supabase = createUserClient(env, accessToken);
  if (sessionId) {
    const { data, error } = await supabase
      .from('chat_sessions')
      .select('id, kind, stage, title, summary, summarized_until, state, safety_mode, message_count')
      .eq('id', sessionId)
      .eq('user_id', userId)
      .maybeSingle();
    if (error) throw new AppError('INTERNAL', 500, 'Failed to load chat session');
    if (!data) throw new AppError('NOT_FOUND', 404, 'Session not found');
    const row = data as {
      id: string;
      kind: SessionKind;
      stage: SaiStage;
      title: string | null;
      summary: string | null;
      summarized_until: string | null;
      state: unknown;
      safety_mode: boolean;
      message_count: number;
    };
    return {
      id: row.id,
      kind: row.kind || kind,
      stage: row.stage || 'exploration',
      title: row.title,
      summary: row.summary,
      summarizedUntil: row.summarized_until,
      state: SessionStateSchema.parse(row.state || {}),
      safetyMode: Boolean(row.safety_mode),
      messageCount: row.message_count ?? 0,
    };
  }

  const { data, error } = await supabase
    .from('chat_sessions')
    .insert({ user_id: userId, kind, stage: 'exploration', status: 'active' })
    .select('id, stage, title, summary, summarized_until, state, safety_mode, message_count')
    .single();

  if (error || !data) throw new AppError('INTERNAL', 500, 'Failed to create chat session');
  const row = data as { id: string };
  return {
    id: row.id,
    kind,
    stage: 'exploration',
    title: null,
    summary: null,
    summarizedUntil: null,
    state: createInitialSessionState(),
    safetyMode: false,
    messageCount: 0,
  };
}

async function findIdempotentPair(
  env: AppEnv,
  userId: string,
  accessToken: string,
  sessionId: string,
  clientMsgId: string
): Promise<{ userMsgId: string; assistantContent: string | null; assistantId: string | null } | null> {
  if (env.USE_MOCK_DATA && !env.DATABASE_URL) {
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
    safetyLevel: SafetyLevel;
    model: string | null;
    promptVersion: string | null;
    tokensIn: number | null;
    tokensOut: number | null;
  }
): Promise<string> {
  const now = new Date().toISOString();

  if (env.USE_MOCK_DATA && !env.DATABASE_URL) {
    const id = crypto.randomUUID();
    const record: MockMessage = {
      id,
      sessionId: input.sessionId,
      userId,
      role: input.role,
      content: input.content,
      status: input.status,
      clientMsgId: input.clientMsgId,
      safetyLevel: input.safetyLevel,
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
      safety_level: input.safetyLevel,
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
  sessionId: string,
  summarizedUntil: string | null
): Promise<ChatMessageInput[]> {
  if (env.USE_MOCK_DATA && !env.DATABASE_URL) {
    const msgs = mockStore.messages.get(sessionId) ?? [];
    const filtered = summarizedUntil ? msgs.filter((m) => m.createdAt > summarizedUntil) : msgs;
    return filtered.slice(-40).map((m) => ({ role: m.role, content: m.content }));
  }

  const supabase = createUserClient(env, accessToken);
  let query = supabase
    .from('chat_messages')
    .select('role, content')
    .eq('session_id', sessionId)
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(40);

  if (summarizedUntil) {
    query = query.gt('created_at', summarizedUntil);
  }

  const { data } = await query;
  return ((data ?? []) as Array<{ role: 'user' | 'assistant'; content: string }>)
    .reverse()
    .map((m) => ({ role: m.role, content: m.content }));
}

async function updateSessionPostTurn(
  env: AppEnv,
  userId: string,
  accessToken: string,
  sessionId: string,
  opts: {
    stage: SaiStage;
    safetyMode?: boolean;
    titleIfMissing: string | null;
  }
): Promise<number> {
  const now = new Date().toISOString();

  if (env.USE_MOCK_DATA && !env.DATABASE_URL) {
    const sess = mockStore.sessions.get(sessionId);
    if (sess) {
      sess.lastMessageAt = now;
      sess.stage = opts.stage;
      if (opts.safetyMode !== undefined) sess.safetyMode = opts.safetyMode;
      sess.messageCount = (mockStore.messages.get(sessionId) ?? []).length;
      if (!sess.title && opts.titleIfMissing) sess.title = opts.titleIfMissing;
      return sess.messageCount;
    }
    return 0;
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
    stage: opts.stage,
  };
  if (opts.safetyMode !== undefined) updateFields.safety_mode = opts.safetyMode;
  if (opts.titleIfMissing) updateFields.title = opts.titleIfMissing;

  await supabase
    .from('chat_sessions')
    .update(updateFields)
    .eq('id', sessionId)
    .eq('user_id', userId);

  return count ?? 0;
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
    mode?: 'reflect' | 'task';
    attachment?: { name: string; content: string };
    attachments?: Array<{ name: string; content: string }>;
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
    const hasAttachments = Boolean(input.attachment || (input.attachments && input.attachments.length > 0));
    if ((input.mode === 'task' || hasAttachments) && input.kind !== 'twin') {
      throw new AppError('VALIDATION', 400, 'Task mode and attachments are available only in Digital Twin.');
    }
    if (hasAttachments && input.mode !== 'task') {
      throw new AppError('VALIDATION', 400, 'Use task mode to analyze attached files.');
    }
    if (input.kind === 'twin') {
      if (!env.FEATURE_TWIN) {
        throw new AppError('NOT_FOUND', 404, 'Digital Twin feature is disabled');
      }
      const allowed = await hasConsent(env, userId, 'twin', accessToken);
      if (!allowed) {
        throw new AppError('CONSENT_REQUIRED', 403, 'Digital Twin consent is required.');
      }
    }

    // Load context in parallel with safety pre-check (Part 4.2 step 5)
    const [safety, meData, session, memories, openActions] = await Promise.all([
      precheckSafety(env, input.message, deepseek),
      getMe(env, userId, req.auth!.email ?? null, accessToken),
      loadOrCreateSession(env, userId, accessToken, input.sessionId, input.kind),
      listMemory(env, userId, accessToken),
      listActions(env, userId, accessToken, 'open'),
    ]);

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

    const priorHistory = await loadRecentHistory(
      env,
      userId,
      accessToken,
      session.id,
      session.summarizedUntil
    );

    await insertMessage(env, userId, accessToken, {
      sessionId: session.id,
      role: 'user',
      content: input.message,
      status: 'complete',
      clientMsgId: input.clientMsgId,
      safetyLevel: safety.level,
      model: null,
      promptVersion: null,
      tokensIn: null,
      tokensOut: null,
    });

    heartbeat = initSseResponse(res);
    writeSseEvent(res, 'session', { sessionId: session.id });

    // Crisis path: stream fixed safety reply, skip SAI prompt & stage updates
    if (safety.level === 'crisis') {
      writeSseEvent(res, 'safety', { level: 'crisis' });
      const reply = crisisReply((meData.profile.language || 'en') as Language);
      writeSseEvent(res, 'token', { t: reply });

      const assistantId = await insertMessage(env, userId, accessToken, {
        sessionId: session.id,
        role: 'assistant',
        content: reply,
        status: 'complete',
        clientMsgId: null,
        safetyLevel: 'crisis',
        model: 'safety-fixed',
        promptVersion: SAFETY_PROMPT_VERSION,
        tokensIn: 0,
        tokensOut: 0,
      });

      await updateSessionPostTurn(env, userId, accessToken, session.id, {
        stage: session.stage,
        safetyMode: true,
        titleIfMissing: session.title ? null : 'Support Check-In',
      });

      await recordUsageEvent(env, {
        userId,
        kind: 'safety_crisis',
        model: 'safety-fixed',
        tokensIn: 0,
        tokensOut: 0,
      });

      writeSseEvent(res, 'done', {
        messageId: assistantId,
        stage: session.stage,
        usage: { in: 0, out: 0 },
      });
      res.end();
      return;
    }

    if (safety.level === 'concern') {
      writeSseEvent(res, 'safety', { level: 'concern' });
    }

    const userTurnCount = priorHistory.filter((m) => m.role === 'user').length + 1;
    const forceDepth = detectForceDepth(input.message);
    const activeStage = selectNextStage({
      currentStage: session.stage,
      state: session.state,
      userTurnCount,
      safetyMode: session.safetyMode,
      hasOpenActions: openActions.length > 0,
      forceDepth,
    });

    const contextMemory: ContextMemoryItem[] = memories.map((m) => ({
      kind: m.kind,
      content: m.content,
      confidence: m.confidence,
      updatedAt: m.updatedAt,
    }));

    const messages = buildChatContext({
      userName: meData.profile.displayName || 'Seeker',
      language: meData.profile.language || 'en',
      localTimeLabel: formatLocalTimeLabel(meData.profile.timezone),
      summary: session.summary,
      memory: contextMemory,
      openActions: openActions.map((a) => ({ description: a.description, status: a.status })),
      stage: activeStage,
      safetyMode: session.safetyMode,
      safetyLevel: safety.level,
      history: priorHistory,
      latestUserMessage: input.message,
      maxHistoryTokens: env.MAX_HISTORY_TOKENS,
      ...(session.kind === 'twin'
        ? await resolveTwinPromptConfig(
            env,
            userId,
            accessToken,
            meData.profile.displayName || 'Seeker'
          )
        : {}),
    });

    const activePromptVersion = session.kind === 'twin' ? TWIN_PROMPT_VERSION : SAI_PROMPT_VERSION;

    let fullText = '';
    let usage = { in: 0, out: 0 };

    try {
      if (input.kind === 'twin' && (input.mode === 'task' || isPresentationRequest(input.message))) {
        const result = await runTwinTask({
          messages,
          client: deepseek,
          env,
          latestUserMessage: input.message,
          attachment: input.attachment,
          attachments: input.attachments,
          signal: upstreamController.signal,
          progress: (event) => writeSseEvent(res, 'progress', event),
        });
        if (aborted) return;
        fullText = result.content;
        usage = result.usage;
        writeSseEvent(res, 'token', { t: fullText });
      } else for await (const chunk of deepseek.stream({
        messages,
        temperature: 0.7,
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
            safetyLevel: safety.level,
            model: env.USE_MOCK_LLM ? 'mock-llm' : env.DEEPSEEK_MODEL,
            promptVersion: activePromptVersion,
            tokensIn: usage.in,
            tokensOut: usage.out,
          });
          await updateSessionPostTurn(env, userId, accessToken, session.id, {
            stage: activeStage,
            titleIfMissing: session.title ? null : buildFallbackTitle(input.message),
          });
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

    const assistantId = await insertMessage(env, userId, accessToken, {
      sessionId: session.id,
      role: 'assistant',
      content: fullText,
      status: aborted ? 'partial' : 'complete',
      clientMsgId: null,
      safetyLevel: safety.level,
      model: env.USE_MOCK_LLM ? 'mock-llm' : env.DEEPSEEK_MODEL,
      promptVersion: activePromptVersion,
      tokensIn: usage.in,
      tokensOut: usage.out,
    });

    const totalMsgCount = await updateSessionPostTurn(env, userId, accessToken, session.id, {
      stage: activeStage,
      titleIfMissing: session.title ? null : buildFallbackTitle(input.message),
    });

    await recordUsageEvent(env, {
      userId,
      kind: input.kind === 'twin' ? 'twin_chat' : 'chat',
      model: env.USE_MOCK_LLM ? 'mock-llm' : env.DEEPSEEK_MODEL,
      tokensIn: usage.in,
      tokensOut: usage.out,
    });

    // Enqueue non-blocking post-turn jobs
    if (!aborted) {
      const stageChanged = activeStage !== session.stage;
      const jobs: Array<Promise<unknown>> = [];
      if (userTurnCount >= 3 && userTurnCount % 3 === 0 &&
          await hasConsent(env, userId, 'chat_analysis', accessToken)) {
        jobs.push(triggerInstantAnalysis(env, userId, accessToken, session.id));
      }
      if (!session.safetyMode) {
        jobs.push(enqueueJob(env, { kind: 'update_state', userId, sessionId: session.id }));
      }
      if (userTurnCount % 4 === 0 || stageChanged) {
        jobs.push(enqueueJob(env, { kind: 'extract_memory', userId, sessionId: session.id }));
      }
      if (!session.title) {
        jobs.push(enqueueJob(env, { kind: 'title', userId, sessionId: session.id }));
      }
      if (totalMsgCount >= 24 && priorHistory.length >= 12) {
        jobs.push(enqueueJob(env, { kind: 'summarize', userId, sessionId: session.id }));
      }
      void Promise.all(jobs).catch(() => {});
    }

    if (!aborted) {
      writeSseEvent(res, 'done', {
        messageId: assistantId,
        stage: activeStage,
        usage,
      });
      res.end();
    }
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
    const [meData, session, memories, openActions] = await Promise.all([
      getMe(env, userId, req.auth!.email ?? null, accessToken),
      loadOrCreateSession(env, userId, accessToken, sessionId, 'sai'),
      listMemory(env, userId, accessToken),
      listActions(env, userId, accessToken, 'open'),
    ]);

    if (env.USE_MOCK_DATA && !env.DATABASE_URL) {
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

    const history = await loadRecentHistory(
      env,
      userId,
      accessToken,
      sessionId,
      session.summarizedUntil
    );
    const lastUser = [...history].reverse().find((m) => m.role === 'user');
    const priorWithoutLast = history.slice(0, -1);

    const regenTwinConfig =
      session.kind === 'twin'
        ? await resolveTwinPromptConfig(
            env,
            userId,
            accessToken,
            meData.profile.displayName || 'Seeker'
          )
        : null;
    const regenPromptVersion = regenTwinConfig?.promptVersion ?? SAI_PROMPT_VERSION;

    const messages = buildChatContext({
      userName: meData.profile.displayName || 'Seeker',
      language: meData.profile.language || 'en',
      localTimeLabel: formatLocalTimeLabel(meData.profile.timezone),
      summary: session.summary,
      memory: memories.map((m) => ({
        kind: m.kind,
        content: m.content,
        confidence: m.confidence,
        updatedAt: m.updatedAt,
      })),
      openActions: openActions.map((a) => ({ description: a.description, status: a.status })),
      stage: session.stage,
      safetyMode: session.safetyMode,
      safetyLevel: 'none',
      history: priorWithoutLast,
      latestUserMessage: lastUser?.content || '',
      maxHistoryTokens: env.MAX_HISTORY_TOKENS,
      ...(regenTwinConfig ?? {}),
    });

    heartbeat = initSseResponse(res);
    writeSseEvent(res, 'session', { sessionId });

    let fullText = '';
    let usage = { in: 0, out: 0 };

    try {
      for await (const chunk of deepseek.stream({
        messages,
        temperature: 0.7,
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
            safetyLevel: 'none',
            model: env.USE_MOCK_LLM ? 'mock-llm' : env.DEEPSEEK_MODEL,
            promptVersion: regenPromptVersion,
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
      safetyLevel: 'none',
      model: env.USE_MOCK_LLM ? 'mock-llm' : env.DEEPSEEK_MODEL,
      promptVersion: regenPromptVersion,
      tokensIn: usage.in,
      tokensOut: usage.out,
    });

    await updateSessionPostTurn(env, userId, accessToken, sessionId, {
      stage: session.stage,
      titleIfMissing: null,
    });
    await recordUsageEvent(env, {
      userId,
      kind: 'chat_regenerate',
      model: env.USE_MOCK_LLM ? 'mock-llm' : env.DEEPSEEK_MODEL,
      tokensIn: usage.in,
      tokensOut: usage.out,
    });

    if (!aborted) {
      writeSseEvent(res, 'done', {
        messageId: assistantId,
        stage: session.stage,
        usage,
      });
      res.end();
    }
  } finally {
    if (heartbeat) clearInterval(heartbeat);
    releaseUserStreamLock(userId);
  }
}

export { getServiceClient };
