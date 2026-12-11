import crypto from 'node:crypto';
import type { AppEnv } from '../config/env.js';
import { mockStore, type JobKind, type MockJob } from '../db/mockStore.js';
import { getServiceClient } from '../db/supabase.js';

export interface JobRow {
  id: string;
  kind: JobKind;
  user_id: string;
  session_id: string | null;
  payload: Record<string, unknown>;
  status: 'queued' | 'running' | 'done' | 'failed';
  attempts: number;
  last_error: string | null;
  run_at: string;
  started_at: string | null;
  finished_at: string | null;
  created_at: string;
}

export interface ClaimedJob {
  id: string;
  kind: JobKind;
  userId: string;
  sessionId: string | null;
  payload: Record<string, unknown>;
  attempts: number;
}

function toClaimedJob(row: JobRow | MockJob): ClaimedJob {
  if ('user_id' in row) {
    return {
      id: row.id,
      kind: row.kind,
      userId: row.user_id,
      sessionId: row.session_id,
      payload: row.payload || {},
      attempts: row.attempts,
    };
  }
  return {
    id: row.id,
    kind: row.kind,
    userId: row.userId,
    sessionId: row.sessionId,
    payload: row.payload || {},
    attempts: row.attempts,
  };
}

export async function enqueueJob(
  env: AppEnv,
  input: {
    kind: JobKind;
    userId: string;
    sessionId?: string | null;
    payload?: Record<string, unknown>;
  }
): Promise<string | null> {
  const now = new Date().toISOString();

  if (env.USE_MOCK_DATA && !env.SUPABASE_URL) {
    const id = crypto.randomUUID();
    mockStore.jobs.push({
      id,
      kind: input.kind,
      userId: input.userId,
      sessionId: input.sessionId ?? null,
      payload: input.payload ?? {},
      status: 'queued',
      attempts: 0,
      lastError: null,
      runAt: now,
      startedAt: null,
      finishedAt: null,
      createdAt: now,
    });
    return id;
  }

  const service = getServiceClient(env);
  if (!service) return null;

  const { data, error } = await service
    .from('jobs')
    .insert({
      kind: input.kind,
      user_id: input.userId,
      session_id: input.sessionId ?? null,
      payload: input.payload ?? {},
      status: 'queued',
      run_at: now,
    })
    .select('id')
    .single();

  if (error || !data) return null;
  return (data as { id: string }).id;
}

export async function claimNextJob(env: AppEnv): Promise<ClaimedJob | null> {
  if (env.USE_MOCK_DATA && !env.SUPABASE_URL) {
    const nowIso = new Date().toISOString();
    const candidate = mockStore.jobs
      .filter((j) => j.status === 'queued' && j.runAt <= nowIso)
      .sort((a, b) => a.runAt.localeCompare(b.runAt))[0];

    if (!candidate) return null;
    candidate.status = 'running';
    candidate.attempts += 1;
    candidate.startedAt = nowIso;
    return toClaimedJob(candidate);
  }

  const service = getServiceClient(env);
  if (!service) return null;

  const { data, error } = await service.rpc('claim_job');
  if (error || !data) return null;
  const rows = Array.isArray(data) ? (data as JobRow[]) : [data as JobRow];
  const first = rows[0];
  return first ? toClaimedJob(first) : null;
}

export async function completeJob(env: AppEnv, jobId: string): Promise<void> {
  const now = new Date().toISOString();

  if (env.USE_MOCK_DATA && !env.SUPABASE_URL) {
    const job = mockStore.jobs.find((j) => j.id === jobId);
    if (job) {
      job.status = 'done';
      job.finishedAt = now;
    }
    return;
  }

  const service = getServiceClient(env);
  if (!service) return;

  await service
    .from('jobs')
    .update({ status: 'done', finished_at: now })
    .eq('id', jobId);
}

const RETRY_DELAYS_MS = [60_000, 300_000, 900_000] as const;

export async function failJob(env: AppEnv, job: ClaimedJob, errorMessage: string): Promise<void> {
  const shortError = errorMessage.slice(0, 300);
  const canRetry = job.attempts < 3;
  const delayMs = RETRY_DELAYS_MS[Math.min(job.attempts - 1, RETRY_DELAYS_MS.length - 1)] ?? 900_000;
  const nextRunAt = new Date(Date.now() + delayMs).toISOString();
  const now = new Date().toISOString();

  if (env.USE_MOCK_DATA && !env.SUPABASE_URL) {
    const target = mockStore.jobs.find((j) => j.id === job.id);
    if (target) {
      target.lastError = shortError;
      if (canRetry) {
        target.status = 'queued';
        target.runAt = nextRunAt;
      } else {
        target.status = 'failed';
        target.finishedAt = now;
      }
    }
    return;
  }

  const service = getServiceClient(env);
  if (!service) return;

  await service
    .from('jobs')
    .update(
      canRetry
        ? { status: 'queued', run_at: nextRunAt, last_error: shortError }
        : { status: 'failed', finished_at: now, last_error: shortError }
    )
    .eq('id', job.id);
}
