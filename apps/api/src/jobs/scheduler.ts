import type { AppEnv } from '../config/env.js';
import type { AppLogger } from '../config/logger.js';
import { mockStore } from '../db/mockStore.js';
import { getServiceClient } from '../db/supabase.js';
import { hasConsent } from '../services/consentService.js';
import { checkMonthlySpendAlert } from '../services/usageService.js';
import { enqueueJob } from './queue.js';

export const IDLE_CHECK_INTERVAL_MS = 5 * 60_000;
export const SPEND_ALERT_INTERVAL_MS = 24 * 60 * 60_000;

/**
 * Finds active sessions idle longer than IDLE_SESSION_MINUTES that haven't been analyzed
 * since their last message, closes them, and queues `session_analysis` when eligible.
 */
export async function checkIdleSessions(env: AppEnv, nowMs = Date.now()): Promise<number> {
  const cutoffIso = new Date(nowMs - env.IDLE_SESSION_MINUTES * 60_000).toISOString();
  let queuedCount = 0;

  if (env.USE_MOCK_DATA && !env.DATABASE_URL) {
    for (const sess of mockStore.sessions.values()) {
      if (sess.status !== 'active') continue;
      if (sess.lastMessageAt > cutoffIso) continue;

      const userMessages = (mockStore.messages.get(sess.id) ?? []).filter((m) => m.role === 'user');
      sess.status = 'ended';
      sess.endedAt = new Date(nowMs).toISOString();

      if (userMessages.length < 3) continue;
      if (!(await hasConsent(env, sess.userId, 'chat_analysis'))) continue;

      const alreadyQueued = mockStore.jobs.some(
        (j) =>
          j.kind === 'session_analysis' &&
          j.sessionId === sess.id &&
          (j.status === 'queued' || j.status === 'running')
      );
      if (alreadyQueued) continue;

      await enqueueJob(env, {
        kind: 'session_analysis',
        userId: sess.userId,
        sessionId: sess.id,
        payload: { trigger: 'idle_timeout' },
      });
      queuedCount += 1;
    }
    return queuedCount;
  }

  const service = getServiceClient(env);
  if (!service) return 0;

  const { data: idleSessions, error } = await service
    .from('chat_sessions')
    .select('id, user_id, last_message_at, analyzed_at')
    .eq('status', 'active')
    .lt('last_message_at', cutoffIso)
    .limit(50);

  if (error || !idleSessions) return 0;

  const nowIso = new Date(nowMs).toISOString();
  for (const row of idleSessions as Array<{
    id: string;
    user_id: string;
    last_message_at: string;
    analyzed_at: string | null;
  }>) {
    await service
      .from('chat_sessions')
      .update({ status: 'ended', ended_at: nowIso })
      .eq('id', row.id);

    if (row.analyzed_at && row.analyzed_at >= row.last_message_at) continue;

    const { count } = await service
      .from('chat_messages')
      .select('id', { count: 'exact', head: true })
      .eq('session_id', row.id)
      .eq('role', 'user');
    if ((count ?? 0) < 3) continue;

    if (!(await hasConsent(env, row.user_id, 'chat_analysis'))) continue;

    const { data: existingJob } = await service
      .from('jobs')
      .select('id')
      .eq('kind', 'session_analysis')
      .eq('session_id', row.id)
      .in('status', ['queued', 'running'])
      .limit(1)
      .maybeSingle();

    if (existingJob) continue;

    await enqueueJob(env, {
      kind: 'session_analysis',
      userId: row.user_id,
      sessionId: row.id,
      payload: { trigger: 'idle_timeout' },
    });
    queuedCount += 1;
  }

  return queuedCount;
}

export function startScheduler(env: AppEnv, logger: AppLogger): () => void {
  const idleTimer = setInterval(() => {
    void checkIdleSessions(env)
      .then((count) => {
        if (count > 0) {
          logger.info({ count }, 'Queued idle session telemetry analyses');
        }
      })
      .catch((err) => {
        logger.error({ err }, 'Idle session scheduler error');
      });
  }, IDLE_CHECK_INTERVAL_MS);

  const spendTimer = setInterval(() => {
    void checkMonthlySpendAlert(env, logger).catch((err) => {
      logger.error({ err }, 'Monthly spend alert check error');
    });
  }, SPEND_ALERT_INTERVAL_MS);

  return () => {
    clearInterval(idleTimer);
    clearInterval(spendTimer);
  };
}
