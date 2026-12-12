import crypto from 'node:crypto';
import type { TelemetryLatestResponse, TelemetryOutput } from '@sai/shared';
import { computeDerivedMetrics } from '../../ai/analysis/compute.js';
import { mergeTelemetrySnapshots } from '../../ai/analysis/merge.js';
import type { AppEnv } from '../../config/env.js';
import { mockStore } from '../../db/mockStore.js';
import { getServiceClient } from '../../db/supabase.js';
import type { ClaimedJob } from '../queue.js';
import { formatSnapshotDate } from './sessionAnalysis.js';

// Re-running analysis of a conversation must not count the same evidence twice.
export function latestDailyAnalyses<T extends { sessionId: string; createdAt: string }>(
  rows: T[], timezone: string
): T[] {
  const latest = new Map<string, T>();
  for (const row of [...rows].sort((a, b) => a.createdAt.localeCompare(b.createdAt))) {
    latest.set(`${row.sessionId}:${formatSnapshotDate(row.createdAt, timezone)}`, row);
  }
  return [...latest.values()].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export async function handleRecomputeSnapshotsJob(env: AppEnv, job: ClaimedJob): Promise<void> {
  const userId = job.userId;

  if (env.USE_MOCK_DATA && !env.DATABASE_URL) {
    const profile = mockStore.getOrCreateProfile(userId);
    const analyses = latestDailyAnalyses(
      mockStore.sessionAnalyses.filter((a) => a.userId === userId), profile.timezone
    );

    mockStore.telemetrySnapshots = mockStore.telemetrySnapshots.filter((s) => s.userId !== userId);

    let running: TelemetryLatestResponse | null = null;
    const byDate = new Map<string, { data: TelemetryLatestResponse; updatedAt: string }>();

    for (const row of analyses) {
      const incoming = computeDerivedMetrics(row.result, env, row.createdAt, 1);
      running = mergeTelemetrySnapshots(running, incoming, env);
      const snapshotDate = formatSnapshotDate(row.createdAt, profile.timezone);
      byDate.set(snapshotDate, { data: running, updatedAt: row.createdAt });
    }

    for (const [snapshotDate, entry] of byDate.entries()) {
      mockStore.telemetrySnapshots.push({
        id: crypto.randomUUID(),
        userId,
        snapshotDate,
        data: entry.data,
        lifeScore: entry.data.lifeScore,
        updatedAt: entry.updatedAt,
      });
    }
    return;
  }

  const service = getServiceClient(env);
  if (!service) return;

  const { data: profileRow } = await service
    .from('profiles')
    .select('timezone')
    .eq('id', userId)
    .maybeSingle();
  const timezone = (profileRow as { timezone?: string } | null)?.timezone ?? 'Asia/Kolkata';

  const { data: analyses, error } = await service
    .from('session_analysis')
    .select('session_id, result, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: true });

  if (error) {
    throw new Error(`Failed to fetch analyses for recompute: ${error.message}`);
  }

  await service.from('telemetry_snapshots').delete().eq('user_id', userId);

  const stored = (analyses ?? []) as Array<{ session_id: string; result: TelemetryOutput; created_at: string }>;
  const rows = latestDailyAnalyses(stored.map((row) => ({
    sessionId: row.session_id, createdAt: row.created_at, result: row.result,
  })), timezone);
  if (rows.length === 0) return;

  let running: TelemetryLatestResponse | null = null;
  const byDate = new Map<string, { data: TelemetryLatestResponse; updatedAt: string }>();

  for (const row of rows) {
    const incoming = computeDerivedMetrics(row.result, env, row.createdAt, 1);
    running = mergeTelemetrySnapshots(running, incoming, env);
    const snapshotDate = formatSnapshotDate(row.createdAt, timezone);
    byDate.set(snapshotDate, { data: running, updatedAt: row.createdAt });
  }

  const upsertRows = [...byDate.entries()].map(([snapshotDate, entry]) => ({
    user_id: userId,
    snapshot_date: snapshotDate,
    data: entry.data,
    life_score: entry.data.lifeScore,
    updated_at: entry.updatedAt,
  }));

  await service.from('telemetry_snapshots').upsert(upsertRows, {
    onConflict: 'user_id,snapshot_date',
  });
}
