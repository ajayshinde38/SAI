import type { SupabaseClient } from '@supabase/supabase-js';

export async function getHealingDataSafe(
  client: SupabaseClient,
  userId: string
): Promise<unknown[]> {
  const { data } = await client
    .from('healing_sessions')
    .select('id, chakra, frequency_hz, duration_seconds, completed, started_at')
    .eq('user_id', userId)
    .order('started_at', { ascending: true });
  return data ?? [];
}

export async function getAuraScansSafe(
  client: SupabaseClient,
  userId: string
): Promise<unknown[]> {
  const { data } = await client
    .from('aura_scans')
    .select('id, emotions, dominant_emotion, energy_band, archetype, chakra, frequency_hz, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: true });
  return data ?? [];
}

export async function getTwinExportMetadataSafe(
  client: SupabaseClient,
  userId: string
): Promise<unknown> {
  const { data } = await client
    .from('twin_profiles')
    .select('twin_name, avatar_path, filter, aura_intensity, soul_card, created_at, updated_at')
    .eq('user_id', userId)
    .maybeSingle();
  return data ?? null;
}
