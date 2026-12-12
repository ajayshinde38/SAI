import type { MemoryKind } from '@sai/shared';
import type { AppEnv } from '../config/env.js';
import { mockStore } from '../db/mockStore.js';
import { createUserClient } from '../db/supabase.js';
import { AppError } from '../middleware/error.js';

export interface MemoryItemDto {
  id: string;
  kind: MemoryKind;
  content: string;
  confidence: number;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

interface MemoryRow {
  id: string;
  user_id: string;
  kind: MemoryKind;
  content: string;
  confidence: number;
  active: boolean;
  created_at: string;
  updated_at: string;
}

function mapMemoryRow(row: MemoryRow): MemoryItemDto {
  return {
    id: row.id,
    kind: row.kind,
    content: row.content,
    confidence: row.confidence,
    active: row.active,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function listMemory(
  env: AppEnv,
  userId: string,
  accessToken: string
): Promise<MemoryItemDto[]> {
  if (env.USE_MOCK_DATA && !env.DATABASE_URL) {
    return (mockStore.memory.get(userId) ?? [])
      .filter((m) => m.active)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  const supabase = createUserClient(env, accessToken);
  const { data, error } = await supabase
    .from('user_memory')
    .select('id, user_id, kind, content, confidence, active, created_at, updated_at')
    .eq('user_id', userId)
    .eq('active', true)
    .order('updated_at', { ascending: false })
    .limit(100);

  if (error) {
    throw new AppError('INTERNAL', 500, 'Failed to load memory items');
  }
  return ((data ?? []) as MemoryRow[]).map(mapMemoryRow);
}

export async function updateMemoryItem(
  env: AppEnv,
  userId: string,
  accessToken: string,
  memoryId: string,
  patch: { content?: string; kind?: MemoryKind; active?: boolean }
): Promise<MemoryItemDto> {
  if (env.USE_MOCK_DATA && !env.DATABASE_URL) {
    const items = mockStore.memory.get(userId) ?? [];
    const target = items.find((m) => m.id === memoryId);
    if (!target) {
      throw new AppError('NOT_FOUND', 404, 'Memory item not found');
    }
    if (patch.content !== undefined) target.content = patch.content;
    if (patch.kind !== undefined) target.kind = patch.kind;
    if (patch.active !== undefined) target.active = patch.active;
    target.updatedAt = new Date().toISOString();
    return target;
  }

  const supabase = createUserClient(env, accessToken);
  const { data, error } = await supabase
    .from('user_memory')
    .update(patch)
    .eq('id', memoryId)
    .eq('user_id', userId)
    .select('id, user_id, kind, content, confidence, active, created_at, updated_at')
    .maybeSingle();

  if (error) {
    throw new AppError('INTERNAL', 500, 'Failed to update memory item');
  }
  if (!data) {
    throw new AppError('NOT_FOUND', 404, 'Memory item not found');
  }
  return mapMemoryRow(data as MemoryRow);
}

export async function deleteMemoryItem(
  env: AppEnv,
  userId: string,
  accessToken: string,
  memoryId: string
): Promise<void> {
  if (env.USE_MOCK_DATA && !env.DATABASE_URL) {
    const items = mockStore.memory.get(userId) ?? [];
    const next = items.filter((m) => m.id !== memoryId);
    if (next.length === items.length) {
      throw new AppError('NOT_FOUND', 404, 'Memory item not found');
    }
    mockStore.memory.set(userId, next);
    return;
  }

  const supabase = createUserClient(env, accessToken);
  const { data, error } = await supabase
    .from('user_memory')
    .delete()
    .eq('id', memoryId)
    .eq('user_id', userId)
    .select('id')
    .maybeSingle();

  if (error) {
    throw new AppError('INTERNAL', 500, 'Failed to delete memory item');
  }
  if (!data) {
    throw new AppError('NOT_FOUND', 404, 'Memory item not found');
  }
}

export async function forgetAllMemory(
  env: AppEnv,
  userId: string,
  accessToken: string
): Promise<void> {
  if (env.USE_MOCK_DATA && !env.DATABASE_URL) {
    mockStore.memory.set(userId, []);
    return;
  }

  const supabase = createUserClient(env, accessToken);
  const [memRes, insRes, sessRes] = await Promise.all([
    supabase.from('user_memory').delete().eq('user_id', userId),
    supabase.from('user_insights').delete().eq('user_id', userId),
    supabase.from('chat_sessions').update({ summary: null }).eq('user_id', userId),
  ]);

  if (memRes.error || insRes.error || sessRes.error) {
    throw new AppError('INTERNAL', 500, 'Failed to clear memory and summaries');
  }
}
