import type { SessionKind } from '@sai/shared';
import type { AppEnv } from '../config/env.js';
import { mockStore, type MockMessage, type MockSession } from '../db/mockStore.js';
import { createUserClient, getServiceClient } from '../db/supabase.js';
import { enqueueJob } from '../jobs/queue.js';
import { AppError } from '../middleware/error.js';
import { hasConsent } from './consentService.js';

export interface SessionDto {
  id: string;
  kind: SessionKind;
  title: string | null;
  stage: string;
  status: 'active' | 'ended';
  messageCount: number;
  startedAt: string;
  lastMessageAt: string;
  endedAt: string | null;
}

export interface MessageDto {
  id: string;
  sessionId: string;
  role: 'user' | 'assistant';
  content: string;
  status: 'complete' | 'partial' | 'error';
  clientMsgId: string | null;
  safetyLevel: 'none' | 'concern' | 'crisis';
  createdAt: string;
}

interface SessionRow {
  id: string;
  user_id: string;
  kind: SessionKind;
  title: string | null;
  stage: string;
  status: 'active' | 'ended';
  message_count: number;
  started_at: string;
  last_message_at: string;
  ended_at: string | null;
}

interface MessageRow {
  id: string;
  session_id: string;
  role: 'user' | 'assistant';
  content: string;
  status: 'complete' | 'partial' | 'error';
  client_msg_id: string | null;
  safety_level: 'none' | 'concern' | 'crisis';
  created_at: string;
}

function mapSession(row: SessionRow | MockSession): SessionDto {
  if ('last_message_at' in row) {
    return {
      id: row.id,
      kind: row.kind,
      title: row.title,
      stage: row.stage,
      status: row.status,
      messageCount: row.message_count,
      startedAt: row.started_at,
      lastMessageAt: row.last_message_at,
      endedAt: row.ended_at,
    };
  }
  return {
    id: row.id,
    kind: row.kind,
    title: row.title,
    stage: row.stage,
    status: row.status,
    messageCount: row.messageCount,
    startedAt: row.startedAt,
    lastMessageAt: row.lastMessageAt,
    endedAt: row.endedAt,
  };
}

function mapMessage(row: MessageRow | MockMessage): MessageDto {
  if ('created_at' in row) {
    return {
      id: row.id,
      sessionId: row.session_id,
      role: row.role,
      content: row.content,
      status: row.status,
      clientMsgId: row.client_msg_id,
      safetyLevel: row.safety_level,
      createdAt: row.created_at,
    };
  }
  return {
    id: row.id,
    sessionId: row.sessionId,
    role: row.role,
    content: row.content,
    status: row.status,
    clientMsgId: row.clientMsgId,
    safetyLevel: row.safetyLevel,
    createdAt: row.createdAt,
  };
}

export async function listSessions(
  env: AppEnv,
  userId: string,
  accessToken: string,
  opts: { kind?: SessionKind; cursor?: string; q?: string; limit: number }
): Promise<{ sessions: SessionDto[]; nextCursor: string | null }> {
  if (env.USE_MOCK_DATA && !env.SUPABASE_URL) {
    let items = [...mockStore.sessions.values()].filter((s) => s.userId === userId);
    if (opts.kind) items = items.filter((s) => s.kind === opts.kind);
    if (opts.q) {
      const needle = opts.q.toLowerCase();
      items = items.filter((s) => (s.title || '').toLowerCase().includes(needle));
    }
    if (opts.cursor) {
      items = items.filter((s) => s.lastMessageAt < opts.cursor!);
    }
    items.sort((a, b) => b.lastMessageAt.localeCompare(a.lastMessageAt));
    const page = items.slice(0, opts.limit);
    const nextCursor = items.length > opts.limit ? page[page.length - 1]!.lastMessageAt : null;
    return { sessions: page.map(mapSession), nextCursor };
  }

  const supabase = createUserClient(env, accessToken);
  let query = supabase
    .from('chat_sessions')
    .select('id, user_id, kind, title, stage, status, message_count, started_at, last_message_at, ended_at')
    .eq('user_id', userId)
    .order('last_message_at', { ascending: false })
    .limit(opts.limit + 1);

  if (opts.kind) query = query.eq('kind', opts.kind);
  if (opts.cursor) query = query.lt('last_message_at', opts.cursor);
  if (opts.q) query = query.ilike('title', `%${opts.q}%`);

  const { data, error } = await query;
  if (error) throw new AppError('INTERNAL', 500, 'Failed to list chat sessions');

  const rows = (data ?? []) as SessionRow[];
  const hasMore = rows.length > opts.limit;
  const page = hasMore ? rows.slice(0, opts.limit) : rows;
  const nextCursor = hasMore ? page[page.length - 1]!.last_message_at : null;
  return { sessions: page.map(mapSession), nextCursor };
}

export async function getSessionWithMessages(
  env: AppEnv,
  userId: string,
  accessToken: string,
  sessionId: string
): Promise<{ session: SessionDto; messages: MessageDto[] }> {
  if (env.USE_MOCK_DATA && !env.SUPABASE_URL) {
    const sess = mockStore.sessions.get(sessionId);
    if (!sess || sess.userId !== userId) {
      throw new AppError('NOT_FOUND', 404, 'Session not found');
    }
    const msgs = [...(mockStore.messages.get(sessionId) ?? [])].sort((a, b) =>
      a.createdAt.localeCompare(b.createdAt)
    );
    return { session: mapSession(sess), messages: msgs.map(mapMessage) };
  }

  const supabase = createUserClient(env, accessToken);
  const { data: sess, error: sessErr } = await supabase
    .from('chat_sessions')
    .select('id, user_id, kind, title, stage, status, message_count, started_at, last_message_at, ended_at')
    .eq('id', sessionId)
    .eq('user_id', userId)
    .maybeSingle();

  if (sessErr) throw new AppError('INTERNAL', 500, 'Failed to load session');
  if (!sess) throw new AppError('NOT_FOUND', 404, 'Session not found');

  const { data: msgs, error: msgErr } = await supabase
    .from('chat_messages')
    .select('id, session_id, role, content, status, client_msg_id, safety_level, created_at')
    .eq('session_id', sessionId)
    .eq('user_id', userId)
    .order('created_at', { ascending: true })
    .limit(200);

  if (msgErr) throw new AppError('INTERNAL', 500, 'Failed to load session messages');

  return {
    session: mapSession(sess as SessionRow),
    messages: ((msgs ?? []) as MessageRow[]).map(mapMessage),
  };
}

export async function renameSession(
  env: AppEnv,
  userId: string,
  accessToken: string,
  sessionId: string,
  title: string
): Promise<SessionDto> {
  if (env.USE_MOCK_DATA && !env.SUPABASE_URL) {
    const sess = mockStore.sessions.get(sessionId);
    if (!sess || sess.userId !== userId) {
      throw new AppError('NOT_FOUND', 404, 'Session not found');
    }
    sess.title = title;
    return mapSession(sess);
  }

  const supabase = createUserClient(env, accessToken);
  const { data, error } = await supabase
    .from('chat_sessions')
    .update({ title })
    .eq('id', sessionId)
    .eq('user_id', userId)
    .select('id, user_id, kind, title, stage, status, message_count, started_at, last_message_at, ended_at')
    .maybeSingle();

  if (error) throw new AppError('INTERNAL', 500, 'Failed to rename session');
  if (!data) throw new AppError('NOT_FOUND', 404, 'Session not found');
  return mapSession(data as SessionRow);
}

export async function deleteSession(
  env: AppEnv,
  userId: string,
  accessToken: string,
  sessionId: string
): Promise<void> {
  if (env.USE_MOCK_DATA && !env.SUPABASE_URL) {
    const sess = mockStore.sessions.get(sessionId);
    if (!sess || sess.userId !== userId) {
      throw new AppError('NOT_FOUND', 404, 'Session not found');
    }
    mockStore.sessions.delete(sessionId);
    mockStore.messages.delete(sessionId);
    mockStore.sessionAnalyses = mockStore.sessionAnalyses.filter(
      (a) => !(a.sessionId === sessionId && a.userId === userId)
    );
    await enqueueJob(env, {
      kind: 'recompute_snapshots',
      userId,
      payload: { deletedSessionId: sessionId },
    });
    return;
  }

  const supabase = createUserClient(env, accessToken);
  const { data, error } = await supabase
    .from('chat_sessions')
    .delete()
    .eq('id', sessionId)
    .eq('user_id', userId)
    .select('id')
    .maybeSingle();

  if (error) throw new AppError('INTERNAL', 500, 'Failed to delete session');
  if (!data) throw new AppError('NOT_FOUND', 404, 'Session not found');

  const service = getServiceClient(env);
  if (service) {
    await service.from('jobs').insert({
      kind: 'recompute_snapshots',
      user_id: userId,
      payload: { deletedSessionId: sessionId },
    });
  }
}

export async function endSession(
  env: AppEnv,
  userId: string,
  accessToken: string,
  sessionId: string
): Promise<{ status: 'ended' | 'insufficient_data'; jobId: string | null }> {
  const { session, messages } = await getSessionWithMessages(env, userId, accessToken, sessionId);
  const userTurnCount = messages.filter((m) => m.role === 'user').length;
  const now = new Date().toISOString();

  if (env.USE_MOCK_DATA && !env.SUPABASE_URL) {
    const mock = mockStore.sessions.get(session.id);
    if (mock) {
      mock.status = 'ended';
      mock.endedAt = now;
    }
    if (userTurnCount < 3) {
      return { status: 'insufficient_data', jobId: null };
    }
    const allowed = await hasConsent(env, userId, 'chat_analysis', accessToken);
    if (!allowed) {
      return { status: 'ended', jobId: null };
    }
    const jobId = await enqueueJob(env, {
      kind: 'session_analysis',
      userId,
      sessionId: session.id,
      payload: { trigger: 'session_end' },
    });
    return { status: 'ended', jobId };
  }

  const supabase = createUserClient(env, accessToken);
  const { error } = await supabase
    .from('chat_sessions')
    .update({ status: 'ended', ended_at: now })
    .eq('id', sessionId)
    .eq('user_id', userId);

  if (error) throw new AppError('INTERNAL', 500, 'Failed to end session');

  if (userTurnCount < 3) {
    return { status: 'insufficient_data', jobId: null };
  }

  const allowed = await hasConsent(env, userId, 'chat_analysis', accessToken);
  if (!allowed) {
    return { status: 'ended', jobId: null };
  }

  const jobId = await enqueueJob(env, {
    kind: 'session_analysis',
    userId,
    sessionId,
    payload: { trigger: 'session_end' },
  });

  return { status: 'ended', jobId };
}
