import crypto from 'node:crypto';
import type { ConsentKind } from '@sai/shared';
import type { AppEnv } from '../config/env.js';
import { mockStore } from '../db/mockStore.js';
import { createUserClient } from '../db/supabase.js';
import { AppError } from '../middleware/error.js';

export interface ConsentRecord {
  id: string;
  userId: string;
  kind: ConsentKind;
  version: string;
  granted: boolean;
  createdAt: string;
}

interface ConsentRow {
  id: string;
  user_id: string;
  kind: ConsentKind;
  version: string;
  granted: boolean;
  created_at: string;
}

function mapConsentRow(row: ConsentRow): ConsentRecord {
  return {
    id: row.id,
    userId: row.user_id,
    kind: row.kind,
    version: row.version,
    granted: row.granted,
    createdAt: row.created_at,
  };
}

export function summarizeLatestConsents(records: ConsentRecord[]): Partial<Record<ConsentKind, ConsentRecord>> {
  const latest: Partial<Record<ConsentKind, ConsentRecord>> = {};
  for (const r of records) {
    const prev = latest[r.kind];
    if (!prev || r.createdAt > prev.createdAt) {
      latest[r.kind] = r;
    }
  }
  return latest;
}

export async function listConsents(
  env: AppEnv,
  userId: string,
  accessToken: string
): Promise<ConsentRecord[]> {
  if (env.USE_MOCK_DATA && !env.SUPABASE_URL) {
    return [...(mockStore.consents.get(userId) ?? [])].sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );
  }

  const supabase = createUserClient(env, accessToken);
  const { data, error } = await supabase
    .from('consents')
    .select('id, user_id, kind, version, granted, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) {
    throw new AppError('INTERNAL', 500, 'Failed to fetch consent records');
  }
  return ((data ?? []) as ConsentRow[]).map(mapConsentRow);
}

export async function recordConsent(
  env: AppEnv,
  userId: string,
  accessToken: string,
  input: { kind: ConsentKind; version: string; granted: boolean }
): Promise<ConsentRecord> {
  if (env.USE_MOCK_DATA && !env.SUPABASE_URL) {
    mockStore.getOrCreateProfile(userId);
    const created: ConsentRecord = {
      id: crypto.randomUUID(),
      userId,
      kind: input.kind,
      version: input.version,
      granted: input.granted,
      createdAt: new Date().toISOString(),
    };
    const existing = mockStore.consents.get(userId) ?? [];
    mockStore.consents.set(userId, [created, ...existing]);
    return created;
  }

  const supabase = createUserClient(env, accessToken);
  const { data, error } = await supabase
    .from('consents')
    .insert({
      user_id: userId,
      kind: input.kind,
      version: input.version,
      granted: input.granted,
    })
    .select('id, user_id, kind, version, granted, created_at')
    .single();

  if (error || !data) {
    throw new AppError('INTERNAL', 500, 'Failed to record consent');
  }

  return mapConsentRow(data as ConsentRow);
}
