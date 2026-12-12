import type { NeonDbClient } from '../db/neon.js';

export async function getHealingDataSafe(
  client: NeonDbClient,
  userId: string
): Promise<unknown[]> {
  const { data } = await client
    .from('healing_sessions')
    .select('id, chakra, frequency_hz, duration_seconds, completed, started_at')
    .eq('user_id', userId)
    .order('started_at', { ascending: true });
  return data ?? [];
}

export async function getTwinExportMetadataSafe(
  client: NeonDbClient,
  userId: string
): Promise<unknown> {
  const { data } = await client
    .from('twin_profiles')
    .select('twin_name, avatar_path, filter, aura_intensity, soul_card, created_at, updated_at')
    .eq('user_id', userId)
    .maybeSingle();
  return data ?? null;
}
