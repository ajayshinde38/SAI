import { applyLifeScoreModel, LIFE_SCORE_VERSION, HUMAN_ENERGY_VERSION, normalizeHumanWeights, type TelemetryLatestResponse, type TelemetryOutput } from '@sai/shared';
import { buildTelemetryTimeline, type AnalysisReading } from '../ai/analysis/history.js';
import type { AppEnv } from '../config/env.js';
import { mockStore } from '../db/mockStore.js';
import { createUserClient, getServiceClient } from '../db/supabase.js';
import { enqueueJob, completeJob, failJob } from '../jobs/queue.js';
import { handleSessionAnalysisJob } from '../jobs/handlers/sessionAnalysis.js';
import { AppError } from '../middleware/error.js';
import { hasConsent } from './consentService.js';

export type TelemetryRange = '7d' | '30d' | '90d';

function isCurrentFormula(snapshot: TelemetryLatestResponse, env: AppEnv): boolean {
  return snapshot.lifeScoreVersion === LIFE_SCORE_VERSION && snapshot.worldScoreMeaning === 'problem_severity' &&
    snapshot.formulaVersion === HUMAN_ENERGY_VERSION &&
    JSON.stringify(snapshot.humanEnergy?.truthWeights) === JSON.stringify(normalizeHumanWeights(env.HUMAN_TRUTH_WEIGHTS)) &&
    JSON.stringify(snapshot.humanEnergy?.consciousnessWeights) === JSON.stringify(normalizeHumanWeights(env.HUMAN_CONSCIOUSNESS_WEIGHTS));
}

async function storedTimeline(env: AppEnv, userId: string, accessToken: string) {
  const supabase = createUserClient(env, accessToken);
  const rows: AnalysisReading[] = [];
  for (let offset = 0; ; offset += 500) {
    const { data, error } = await supabase.from('session_analysis')
      .select('session_id, created_at, result').eq('user_id', userId)
      .order('created_at', { ascending: true }).order('id', { ascending: true }).range(offset, offset + 499);
    if (error) throw new AppError('INTERNAL', 500, 'Failed to load analysis history');
    const batch = (data ?? []) as Array<{ session_id: string; created_at: string; result: TelemetryOutput }>;
    rows.push(...batch.map((row) => ({ sessionId: row.session_id, createdAt: row.created_at, result: row.result })));
    if (batch.length < 500) break;
  }
  const { data: profile } = await supabase.from('profiles').select('timezone').eq('id', userId).maybeSingle();
  return buildTelemetryTimeline(rows, env, (profile as { timezone?: string } | null)?.timezone || 'Asia/Kolkata');
}

export interface TelemetryStatusDto {
  status: 'idle' | 'queued' | 'running' | 'done' | 'failed';
  jobId: string | null;
  delayed: boolean;
  error: string | null;
  updatedAt: string | null;
}

export interface TelemetryHistoryPoint {
  date: string;
  lifeScore: number;
  energy: number;
  truth: number;
  consciousness: number;
  confidence: number;
}

export interface InstantAnalysisResult {
  status: 'queued' | 'insufficient_data';
  jobId: string | null;
  sessionId: string | null;
}

function rangeDays(range: TelemetryRange): number {
  if (range === '7d') return 7;
  if (range === '90d') return 90;
  return 30;
}

export async function triggerInstantAnalysis(
  env: AppEnv,
  userId: string,
  accessToken: string,
  requestedSessionId?: string
): Promise<InstantAnalysisResult> {
  const allowed = await hasConsent(env, userId, 'chat_analysis', accessToken);
  if (!allowed) {
    throw new AppError(
      'CONSENT_REQUIRED',
      403,
      'Chat analysis consent is required before running telemetry analysis.'
    );
  }

  if (env.USE_MOCK_DATA && !env.DATABASE_URL) {
    const targetSession = requestedSessionId
      ? mockStore.sessions.get(requestedSessionId)
      : [...mockStore.sessions.values()]
          .filter((s) => s.userId === userId)
          .sort((a, b) => b.lastMessageAt.localeCompare(a.lastMessageAt))[0];

    if (!targetSession || targetSession.userId !== userId) {
      return { status: 'insufficient_data', jobId: null, sessionId: null };
    }

    const userTurns = (mockStore.messages.get(targetSession.id) ?? []).filter(
      (m) => m.role === 'user'
    ).length;

    if (userTurns < 1) {
      return { status: 'insufficient_data', jobId: null, sessionId: targetSession.id };
    }

    const activeJob = mockStore.jobs.find(
      (j) =>
        j.userId === userId &&
        j.kind === 'session_analysis' &&
        j.sessionId === targetSession.id &&
        (j.status === 'queued' || j.status === 'running')
    );

    if (activeJob) {
      return { status: 'queued', jobId: activeJob.id, sessionId: targetSession.id };
    }

    const jobId = await enqueueJob(env, {
      kind: 'session_analysis',
      userId,
      sessionId: targetSession.id,
      payload: { trigger: 'instant' },
    });

    return { status: 'queued', jobId, sessionId: targetSession.id };
  }

  const supabase = createUserClient(env, accessToken);
  let targetSessionId: string | null = requestedSessionId ?? null;

  if (targetSessionId) {
    const { data } = await supabase
      .from('chat_sessions')
      .select('id')
      .eq('id', targetSessionId)
      .eq('user_id', userId)
      .maybeSingle();
    if (!data) {
      throw new AppError('NOT_FOUND', 404, 'Session not found');
    }
  } else {
    const { data } = await supabase
      .from('chat_sessions')
      .select('id')
      .eq('user_id', userId)
      .order('last_message_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    targetSessionId = (data as { id: string } | null)?.id ?? null;
  }

  if (!targetSessionId) {
    return { status: 'insufficient_data', jobId: null, sessionId: null };
  }

  const { count } = await supabase
    .from('chat_messages')
    .select('id', { count: 'exact', head: true })
    .eq('session_id', targetSessionId)
    .eq('user_id', userId)
    .eq('role', 'user');

  if ((count ?? 0) < 1) {
    return { status: 'insufficient_data', jobId: null, sessionId: targetSessionId };
  }

  const service = getServiceClient(env);
  if (service) {
    const { data: activeJob } = await service
      .from('jobs')
      .select('id')
      .eq('user_id', userId)
      .eq('kind', 'session_analysis')
      .eq('session_id', targetSessionId)
      .in('status', ['queued', 'running'])
      .limit(1)
      .maybeSingle();

    if (activeJob) {
      return {
        status: 'queued',
        jobId: (activeJob as { id: string }).id,
        sessionId: targetSessionId,
      };
    }
  }

  const jobId = await enqueueJob(env, {
    kind: 'session_analysis',
    userId,
    sessionId: targetSessionId,
    payload: { trigger: 'instant' },
  });

  if (jobId) {
    const inlineJob = {
      id: jobId,
      kind: 'session_analysis' as const,
      userId,
      sessionId: targetSessionId,
      payload: { trigger: 'instant' },
      attempts: 1,
    };
    try {
      await handleSessionAnalysisJob(env, inlineJob);
      await completeJob(env, jobId);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Inline analysis failed';
      await failJob(env, inlineJob, msg);
    }
  }

  return { status: 'queued', jobId, sessionId: targetSessionId };
}

export async function getTelemetryStatus(env: AppEnv, userId: string): Promise<TelemetryStatusDto> {
  if (env.USE_MOCK_DATA && !env.DATABASE_URL) {
    const latest = [...mockStore.jobs]
      .filter(
        (j) =>
          j.userId === userId &&
          (j.kind === 'session_analysis' || j.kind === 'recompute_snapshots')
      )
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];

    if (!latest) {
      return { status: 'idle', jobId: null, delayed: false, error: null, updatedAt: null };
    }

    return {
      status: latest.status,
      jobId: latest.id,
      delayed: latest.status === 'failed' || (latest.status === 'queued' && latest.attempts > 0),
      error: latest.status === 'failed' ? 'analysis delayed' : null,
      updatedAt: latest.finishedAt ?? latest.startedAt ?? latest.createdAt,
    };
  }

  const service = getServiceClient(env);
  if (!service) {
    return { status: 'idle', jobId: null, delayed: false, error: null, updatedAt: null };
  }

  const { data } = await service
    .from('jobs')
    .select('id, status, attempts, last_error, created_at, started_at, finished_at')
    .eq('user_id', userId)
    .in('kind', ['session_analysis', 'recompute_snapshots'])
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!data) {
    return { status: 'idle', jobId: null, delayed: false, error: null, updatedAt: null };
  }

  const row = data as {
    id: string;
    status: 'queued' | 'running' | 'done' | 'failed';
    attempts: number;
    last_error: string | null;
    created_at: string;
    started_at: string | null;
    finished_at: string | null;
  };

  return {
    status: row.status,
    jobId: row.id,
    delayed: row.status === 'failed' || (row.status === 'queued' && row.attempts > 0),
    error: row.status === 'failed' ? 'analysis delayed' : null,
    updatedAt: row.finished_at ?? row.started_at ?? row.created_at,
  };
}

export async function getLatestTelemetry(
  env: AppEnv,
  userId: string,
  accessToken: string
): Promise<TelemetryLatestResponse | null> {
  if (env.USE_MOCK_DATA && !env.DATABASE_URL) {
    const latest = [...mockStore.telemetrySnapshots]
      .filter((s) => s.userId === userId)
      .sort((a, b) => b.snapshotDate.localeCompare(a.snapshotDate))[0];
    if (latest && !isCurrentFormula(latest.data, env)) {
      const readings = mockStore.sessionAnalyses.filter((row) => row.userId === userId);
      const updated = buildTelemetryTimeline(readings, env, mockStore.profiles.get(userId)?.timezone || 'Asia/Kolkata').at(-1)?.snapshot;
      if (updated) { latest.data = updated; latest.lifeScore = updated.lifeScore; return updated; }
    }
    if (!latest) {
      try {
        const allowed = await hasConsent(env, userId, 'chat_analysis', accessToken);
        if (allowed) {
          const latestSess = [...mockStore.sessions.values()]
            .filter((s) => s.userId === userId)
            .sort((a, b) => b.lastMessageAt.localeCompare(a.lastMessageAt))[0];
          const userTurnCount = latestSess
            ? (mockStore.messages.get(latestSess.id) ?? []).filter((m) => m.role === 'user').length
            : 0;
          if (latestSess && userTurnCount >= 1) {
            await handleSessionAnalysisJob(env, {
              id: 'inline-latest',
              kind: 'session_analysis',
              userId,
              sessionId: latestSess.id,
              payload: { trigger: 'inline_latest' },
              attempts: 1,
            });
            const refreshed = [...mockStore.telemetrySnapshots]
              .filter((s) => s.userId === userId)
              .sort((a, b) => b.snapshotDate.localeCompare(a.snapshotDate))[0];
            if (refreshed) {
              refreshed.data = applyLifeScoreModel(refreshed.data);
              refreshed.lifeScore = refreshed.data.lifeScore;
              return refreshed.data;
            }
          }
        }
      } catch {
        // Fall through to null if inline analysis could not run yet.
      }
      return null;
    }
    latest.data = applyLifeScoreModel(latest.data);
    latest.lifeScore = latest.data.lifeScore;
    return latest.data;
  }

  const supabase = createUserClient(env, accessToken);
  const { data, error } = await supabase
    .from('telemetry_snapshots')
    .select('data')
    .eq('user_id', userId)
    .order('snapshot_date', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) {
    throw new AppError('INTERNAL', 500, 'Failed to load latest telemetry');
  }
  if (!data) {
    try {
      const allowed = await hasConsent(env, userId, 'chat_analysis', accessToken);
      if (allowed) {
        const { data: latestSess } = await supabase
          .from('chat_sessions')
          .select('id')
          .eq('user_id', userId)
          .order('last_message_at', { ascending: false })
          .limit(1)
          .maybeSingle();
        const latestSessId = (latestSess as { id: string } | null)?.id;
        if (latestSessId) {
          const { count } = await supabase
            .from('chat_messages')
            .select('id', { count: 'exact', head: true })
            .eq('session_id', latestSessId)
            .eq('user_id', userId)
            .eq('role', 'user');
          if ((count ?? 0) >= 1) {
            await handleSessionAnalysisJob(env, {
              id: 'inline-latest',
              kind: 'session_analysis',
              userId,
              sessionId: latestSessId,
              payload: { trigger: 'inline_latest' },
              attempts: 1,
            });
            const { data: refreshed } = await supabase
              .from('telemetry_snapshots')
              .select('data')
              .eq('user_id', userId)
              .order('snapshot_date', { ascending: false })
              .limit(1)
              .maybeSingle();
            if (refreshed) {
              const snap = (refreshed as { data: TelemetryLatestResponse }).data;
              return isCurrentFormula(snap, env) ? snap : applyLifeScoreModel(snap);
            }
          }
        }
      }
    } catch {
      // Fall through to null if inline analysis could not run yet.
    }
    return null;
  }
  const snapshot = (data as { data: TelemetryLatestResponse }).data;
  if (!isCurrentFormula(snapshot, env)) {
    return (await storedTimeline(env, userId, accessToken)).at(-1)?.snapshot ?? applyLifeScoreModel(snapshot);
  }
  return snapshot;
}

export async function getTelemetryHistory(
  env: AppEnv,
  userId: string,
  accessToken: string,
  range: TelemetryRange
): Promise<TelemetryHistoryPoint[]> {
  const days = rangeDays(range);
  const sinceDate = new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);
  const fromReadings = (rows: AnalysisReading[], timezone: string) =>
    buildTelemetryTimeline(rows, env, timezone).filter((point) => point.date >= sinceDate)
      .map(({ date, snapshot }) => ({
        date, lifeScore: snapshot.lifeScore, energy: snapshot.karma.energy.score,
        truth: snapshot.karma.truth.score, consciousness: snapshot.karma.consciousness.score,
        confidence: snapshot.overallConfidence,
      }));

  if (env.USE_MOCK_DATA && !env.DATABASE_URL) {
    const readings = mockStore.sessionAnalyses.filter((row) => row.userId === userId);
    if (readings.length) return fromReadings(readings, mockStore.profiles.get(userId)?.timezone || 'Asia/Kolkata');
    return mockStore.telemetrySnapshots
      .filter((s) => s.userId === userId && s.snapshotDate >= sinceDate)
      .sort((a, b) => a.snapshotDate.localeCompare(b.snapshotDate))
      .map((s) => ({
        date: s.snapshotDate,
        lifeScore: applyLifeScoreModel(s.data).lifeScore,
        energy: s.data.karma.energy.score,
        truth: s.data.karma.truth.score,
        consciousness: s.data.karma.consciousness.score,
        confidence: s.data.overallConfidence,
      }));
  }

  const supabase = createUserClient(env, accessToken);
  const rows: AnalysisReading[] = [];
  for (let offset = 0; ; offset += 500) {
    const { data: readings, error: readingError } = await supabase.from('session_analysis')
      .select('session_id, created_at, result').eq('user_id', userId)
      .order('created_at', { ascending: true }).order('id', { ascending: true }).range(offset, offset + 499);
    if (readingError) throw new AppError('INTERNAL', 500, 'Failed to load analysis history');
    const batch = (readings ?? []) as Array<{ session_id: string; created_at: string; result: TelemetryOutput }>;
    rows.push(...batch.map((row) => ({ sessionId: row.session_id, createdAt: row.created_at, result: row.result })));
    if (batch.length < 500) break;
  }
  if (rows.length) {
    const { data: profile } = await supabase.from('profiles').select('timezone').eq('id', userId).maybeSingle();
    return fromReadings(rows, (profile as { timezone?: string } | null)?.timezone || 'Asia/Kolkata');
  }
  const { data, error } = await supabase
    .from('telemetry_snapshots')
    .select('snapshot_date, data')
    .eq('user_id', userId)
    .gte('snapshot_date', sinceDate)
    .order('snapshot_date', { ascending: true });

  if (error) {
    throw new AppError('INTERNAL', 500, 'Failed to load telemetry history');
  }

  return ((data ?? []) as Array<{ snapshot_date: string; data: TelemetryLatestResponse }>).map(
    (row) => ({
      date: row.snapshot_date,
      lifeScore: applyLifeScoreModel(row.data).lifeScore,
      energy: row.data.karma.energy.score,
      truth: row.data.karma.truth.score,
      consciousness: row.data.karma.consciousness.score,
      confidence: row.data.overallConfidence,
    })
  );
}
