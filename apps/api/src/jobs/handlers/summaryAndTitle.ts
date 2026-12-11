import { createDeepSeekClient } from '../../ai/deepseek.js';
import { ROLLING_SUMMARY_PROMPT } from '../../ai/prompts/summary.js';
import { TITLE_PROMPT } from '../../ai/prompts/title.js';
import type { AppEnv } from '../../config/env.js';
import { mockStore } from '../../db/mockStore.js';
import { getServiceClient } from '../../db/supabase.js';
import type { ClaimedJob } from '../queue.js';

export async function handleTitleJob(env: AppEnv, job: ClaimedJob): Promise<void> {
  if (!job.sessionId) return;

  let messages: Array<{ role: string; content: string }> = [];
  if (env.USE_MOCK_DATA && !env.SUPABASE_URL) {
    messages = (mockStore.messages.get(job.sessionId) ?? []).slice(0, 4);
  } else {
    const service = getServiceClient(env);
    if (!service) return;
    const { data } = await service
      .from('chat_messages')
      .select('role, content')
      .eq('session_id', job.sessionId)
      .order('created_at', { ascending: true })
      .limit(4);
    messages = (data ?? []) as Array<{ role: string; content: string }>;
  }

  if (messages.length === 0) return;

  let title = '';
  if (env.USE_MOCK_LLM) {
    const firstUser = messages.find((m) => m.role === 'user')?.content || 'Reflection';
    title = firstUser.trim().split(/\s+/).slice(0, 6).join(' ');
  } else {
    const deepseek = createDeepSeekClient(env);
    let collected = '';
    for await (const chunk of deepseek.stream({
      messages: [
        { role: 'system', content: TITLE_PROMPT },
        {
          role: 'user',
          content: messages.map((m) => `${m.role}: ${m.content}`).join('\n'),
        },
      ],
      temperature: 0.3,
      maxTokens: 32,
      thinking: false,
    })) {
      if ('delta' in chunk) collected += chunk.delta;
    }
    title = collected.replace(/["']/g, '').trim().split(/\s+/).slice(0, 6).join(' ');
  }

  if (!title) return;

  if (env.USE_MOCK_DATA && !env.SUPABASE_URL) {
    const sess = mockStore.sessions.get(job.sessionId);
    if (sess) sess.title = title;
    return;
  }

  const service = getServiceClient(env);
  if (!service) return;
  await service.from('chat_sessions').update({ title }).eq('id', job.sessionId);
}

export async function handleSummarizeJob(env: AppEnv, job: ClaimedJob): Promise<void> {
  if (!job.sessionId || env.USE_MOCK_LLM) return;

  const service = getServiceClient(env);
  if (!service && !env.USE_MOCK_DATA) return;

  let currentSummary = '';
  let messages: Array<{ role: string; content: string; createdAt: string }> = [];

  if (env.USE_MOCK_DATA && !env.SUPABASE_URL) {
    const sess = mockStore.sessions.get(job.sessionId);
    if (!sess) return;
    currentSummary = sess.summary || '';
    messages = (mockStore.messages.get(job.sessionId) ?? []).map((m) => ({
      role: m.role,
      content: m.content,
      createdAt: m.createdAt,
    }));
  } else if (service) {
    const { data: sess } = await service
      .from('chat_sessions')
      .select('summary')
      .eq('id', job.sessionId)
      .maybeSingle();
    currentSummary = (sess as { summary: string | null } | null)?.summary || '';

    const { data: msgs } = await service
      .from('chat_messages')
      .select('role, content, created_at')
      .eq('session_id', job.sessionId)
      .order('created_at', { ascending: true })
      .limit(60);
    messages = ((msgs ?? []) as Array<{ role: string; content: string; created_at: string }>).map(
      (m) => ({ role: m.role, content: m.content, createdAt: m.created_at })
    );
  }

  if (messages.length === 0) return;

  const deepseek = createDeepSeekClient(env);
  let summary = '';
  for await (const chunk of deepseek.stream({
    messages: [
      { role: 'system', content: ROLLING_SUMMARY_PROMPT },
      {
        role: 'user',
        content: `${currentSummary ? `Previous summary:\n${currentSummary}\n\n` : ''}Messages:\n${messages
          .map((m) => `${m.role.toUpperCase()}: ${m.content}`)
          .join('\n')}`,
      },
    ],
    temperature: 0.2,
    maxTokens: 280,
    thinking: false,
  })) {
    if ('delta' in chunk) summary += chunk.delta;
  }

  const trimmed = summary.trim();
  if (!trimmed) return;
  const lastTimestamp = messages[messages.length - 1]!.createdAt;

  if (env.USE_MOCK_DATA && !env.SUPABASE_URL) {
    const sess = mockStore.sessions.get(job.sessionId);
    if (sess) {
      sess.summary = trimmed;
      sess.summarizedUntil = lastTimestamp;
    }
    return;
  }

  if (service) {
    await service
      .from('chat_sessions')
      .update({ summary: trimmed, summarized_until: lastTimestamp })
      .eq('id', job.sessionId);
  }
}
