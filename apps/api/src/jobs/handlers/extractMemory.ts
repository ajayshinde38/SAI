import crypto from 'node:crypto';
import { z } from 'zod';
import { MemoryKindSchema } from '@sai/shared';
import { createDeepSeekClient } from '../../ai/deepseek.js';
import { MEMORY_EXTRACT_PROMPT } from '../../ai/prompts/memoryExtract.js';
import type { AppEnv } from '../../config/env.js';
import { mockStore } from '../../db/mockStore.js';
import { getServiceClient } from '../../db/supabase.js';
import type { ClaimedJob } from '../queue.js';

const ExtractOutputSchema = z.object({
  items: z
    .array(
      z.object({
        kind: MemoryKindSchema,
        content: z.string().min(3).max(400),
        confidence: z.number().min(0).max(1),
      })
    )
    .max(5),
});

function normalizeText(s: string): string {
  return s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

export async function handleExtractMemoryJob(env: AppEnv, job: ClaimedJob): Promise<void> {
  if (!job.sessionId || env.USE_MOCK_LLM) return;

  let existingContents: string[] = [];
  let recentMessages: Array<{ role: string; content: string }> = [];

  if (env.USE_MOCK_DATA && !env.SUPABASE_URL) {
    existingContents = (mockStore.memory.get(job.userId) ?? [])
      .filter((m) => m.active)
      .map((m) => m.content);
    recentMessages = (mockStore.messages.get(job.sessionId) ?? [])
      .slice(-8)
      .map((m) => ({ role: m.role, content: m.content }));
  } else {
    const service = getServiceClient(env);
    if (!service) return;

    const { data: memRows } = await service
      .from('user_memory')
      .select('content')
      .eq('user_id', job.userId)
      .eq('active', true);
    existingContents = ((memRows ?? []) as Array<{ content: string }>).map((r) => r.content);

    const { data: msgRows } = await service
      .from('chat_messages')
      .select('role, content')
      .eq('session_id', job.sessionId)
      .order('created_at', { ascending: false })
      .limit(8);
    recentMessages = ((msgRows ?? []) as Array<{ role: string; content: string }>).reverse();
  }

  const deepseek = createDeepSeekClient(env);
  const res = await deepseek.json({
    messages: [
      { role: 'system', content: MEMORY_EXTRACT_PROMPT },
      {
        role: 'user',
        content: `Existing memory:\n${existingContents.join('\n')}\n\nRecent conversation:\n${recentMessages
          .map((m) => `${m.role.toUpperCase()}: ${m.content}`)
          .join('\n')}`,
      },
    ],
    schema: ExtractOutputSchema,
    temperature: 0.1,
    maxTokens: 350,
    retries: 1,
  });

  const existingNorm = new Set(existingContents.map(normalizeText));
  const fresh = res.data.items.filter((item) => {
    const norm = normalizeText(item.content);
    if (!norm || existingNorm.has(norm)) return false;
    existingNorm.add(norm);
    return true;
  });

  if (fresh.length === 0) return;

  if (env.USE_MOCK_DATA && !env.SUPABASE_URL) {
    const now = new Date().toISOString();
    const list = mockStore.memory.get(job.userId) ?? [];
    for (const item of fresh) {
      list.unshift({
        id: crypto.randomUUID(),
        userId: job.userId,
        kind: item.kind,
        content: item.content,
        confidence: item.confidence,
        active: true,
        createdAt: now,
        updatedAt: now,
      });
    }
    mockStore.memory.set(job.userId, list);
    return;
  }

  const service = getServiceClient(env);
  if (!service) return;
  await service.from('user_memory').insert(
    fresh.map((item) => ({
      user_id: job.userId,
      kind: item.kind,
      content: item.content,
      confidence: item.confidence,
      source_session_id: job.sessionId,
      active: true,
    }))
  );
}
