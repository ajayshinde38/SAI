import crypto from 'node:crypto';
import type { TelemetryLatestResponse, TelemetryOutput } from '@sai/shared';
import {
  analyzeSessionTranscript,
  type TranscriptMessage,
} from '../../ai/analysis/analyze.js';
import { computeDerivedMetrics } from '../../ai/analysis/compute.js';
import type { AppEnv } from '../../config/env.js';
import { mockStore } from '../../db/mockStore.js';
import { getServiceClient } from '../../db/supabase.js';
import { hasConsent } from '../../services/consentService.js';
import { recordUsageEvent } from '../../services/usageService.js';
import type { ClaimedJob } from '../queue.js';
import { handleRecomputeSnapshotsJob } from './recomputeSnapshots.js';

export function formatSnapshotDate(isoTimestamp: string, timezone = 'Asia/Kolkata'): string {
  const date = new Date(isoTimestamp);
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone || 'UTC',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

export async function handleSessionAnalysisJob(env: AppEnv, job: ClaimedJob): Promise<void> {
  if (!job.sessionId) return;

  const consentGranted = await hasConsent(env, job.userId, 'chat_analysis');
  if (!consentGranted) return;

  const nowIso = new Date().toISOString();

  if (env.USE_MOCK_DATA && !env.DATABASE_URL) {
    const sess = mockStore.sessions.get(job.sessionId);
    if (!sess || sess.userId !== job.userId) return;
    const previousAnalysis = mockStore.sessionAnalyses.filter((row) => row.sessionId === job.sessionId && row.userId === job.userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
    if (sess.analyzedAt && sess.analyzedAt >= sess.lastMessageAt &&
        previousAnalysis && (env.USE_MOCK_LLM || previousAnalysis.result.maslow_factors)) return;
    const analyzedThrough = sess.lastMessageAt;

    const msgs = mockStore.messages.get(job.sessionId) ?? [];
    const transcript: TranscriptMessage[] = msgs.map((m) => ({
      role: m.role,
      content: m.content,
    }));
    if (transcript.filter((m) => m.role === 'user').length < 1) return;

    const analysisResult = await analyzeSessionTranscript(env, {
      sessionId: job.sessionId,
      summary: sess.summary,
      messages: transcript,
      asOfIso: nowIso,
    });

    // A user may withdraw consent while the model request is running.
    if (!(await hasConsent(env, job.userId, 'chat_analysis'))) return;
    mockStore.sessionAnalyses.push({
      id: crypto.randomUUID(),
      sessionId: job.sessionId,
      userId: job.userId,
      analysisVersion: analysisResult.validated.analysis_version,
      formulaVersion: analysisResult.derived.formulaVersion,
      model: analysisResult.model,
      result: analysisResult.validated,
      tScore: analysisResult.derived.karma.truth.score,
      cScore: analysisResult.derived.karma.consciousness.score,
      eScore: analysisResult.derived.karma.energy.score,
      weakChakras: analysisResult.derived.chakras.weakChakras,
      createdAt: nowIso,
    });
    sess.analyzedAt = analyzedThrough;

    await handleRecomputeSnapshotsJob(env, job);

    // Dedupe insights & suggested actions into user store
    const userInsights = mockStore.insights.get(job.userId) ?? [];
    const userActions = mockStore.actions.get(job.userId) ?? [];
    const existingInsightKeys = new Set(userInsights.map((i) => i.insight.trim().toLowerCase()));
    const existingActionKeys = new Set(userActions.map((a) => a.description.trim().toLowerCase()));

    for (const item of analysisResult.validated.insights) {
      const key = item.insight.trim().toLowerCase();
      if (!existingInsightKeys.has(key)) {
        existingInsightKeys.add(key);
        const insightId = crypto.randomUUID();
        userInsights.unshift({
          id: insightId,
          userId: job.userId,
          sessionId: job.sessionId,
          insight: item.insight,
          chakra: item.chakra,
          createdAt: nowIso,
        });
        const actionKey = item.suggested_action.trim().toLowerCase();
        if (actionKey && !existingActionKeys.has(actionKey)) {
          existingActionKeys.add(actionKey);
          userActions.unshift({
            id: crypto.randomUUID(),
            userId: job.userId,
            insightId,
            description: item.suggested_action,
            status: 'open',
            createdAt: nowIso,
            checkedInAt: null,
          });
        }
      }
    }
    mockStore.insights.set(job.userId, userInsights);
    mockStore.actions.set(job.userId, userActions);

    await recordUsageEvent(env, {
      userId: job.userId,
      kind: 'session_analysis',
      model: analysisResult.model,
      tokensIn: analysisResult.usage.in,
      tokensOut: analysisResult.usage.out,
    });
    return;
  }

  const service = getServiceClient(env);
  if (!service) return;

  const { data: sess } = await service
    .from('chat_sessions')
    .select('id, user_id, summary, last_message_at, analyzed_at')
    .eq('id', job.sessionId)
    .eq('user_id', job.userId)
    .maybeSingle();

  if (!sess) return;
  const sessionState = sess as { last_message_at: string; analyzed_at: string | null };
  if (sessionState.analyzed_at && sessionState.analyzed_at >= sessionState.last_message_at) {
    const { data: previousAnalysis } = await service.from('session_analysis').select('result')
      .eq('session_id', job.sessionId).eq('user_id', job.userId).order('created_at', { ascending: false }).limit(1).maybeSingle();
    if ((previousAnalysis as { result?: TelemetryOutput } | null)?.result?.maslow_factors) return;
  }

  const { data: msgs } = await service
    .from('chat_messages')
    .select('role, content')
    .eq('session_id', job.sessionId)
    .eq('user_id', job.userId)
    .order('created_at', { ascending: true })
    .limit(400);

  const transcript = (msgs ?? []) as TranscriptMessage[];
  if (transcript.filter((m) => m.role === 'user').length < 1) return;

  const analysisResult = await analyzeSessionTranscript(env, {
    sessionId: job.sessionId,
    summary: (sess as { summary: string | null }).summary,
    messages: transcript,
    asOfIso: nowIso,
  });

  if (!(await hasConsent(env, job.userId, 'chat_analysis'))) return;
  // Insert session_analysis first; any failure before this preserves existing snapshots
  const { error: insertErr } = await service.from('session_analysis').insert({
    session_id: job.sessionId,
    user_id: job.userId,
    analysis_version: analysisResult.validated.analysis_version,
    formula_version: analysisResult.derived.formulaVersion,
    model: analysisResult.model,
    result: analysisResult.validated,
    t_score: analysisResult.derived.karma.truth.score,
    c_score: analysisResult.derived.karma.consciousness.score,
    e_score: analysisResult.derived.karma.energy.score,
    weak_chakras: analysisResult.derived.chakras.weakChakras,
  });

  if (insertErr) {
    throw new Error(`Failed to persist session_analysis: ${insertErr.message}`);
  }

  await service
    .from('chat_sessions')
    .update({ analyzed_at: sessionState.last_message_at })
    .eq('id', job.sessionId)
    .eq('user_id', job.userId);

  await handleRecomputeSnapshotsJob(env, job);

  // Dedupe & save insights/actions
  const { data: existingInsights } = await service
    .from('user_insights')
    .select('insight')
    .eq('user_id', job.userId)
    .order('created_at', { ascending: false })
    .limit(50);

  const seenInsights = new Set(
    ((existingInsights ?? []) as Array<{ insight: string }>).map((r) =>
      r.insight.trim().toLowerCase()
    )
  );

  for (const item of analysisResult.validated.insights) {
    const key = item.insight.trim().toLowerCase();
    if (!key || seenInsights.has(key)) continue;
    seenInsights.add(key);

    const { data: insertedInsight } = await service
      .from('user_insights')
      .insert({
        user_id: job.userId,
        session_id: job.sessionId,
        insight: item.insight,
        chakra: item.chakra,
      })
      .select('id')
      .single();

    if (insertedInsight && item.suggested_action.trim()) {
      await service.from('user_actions').insert({
        user_id: job.userId,
        insight_id: (insertedInsight as { id: string }).id,
        description: item.suggested_action,
        status: 'open',
      });
    }
  }

  await recordUsageEvent(env, {
    userId: job.userId,
    kind: 'session_analysis',
    model: analysisResult.model,
    tokensIn: analysisResult.usage.in,
    tokensOut: analysisResult.usage.out,
  });
}

/**
 * Helper used during snapshot recompute (does not re-call LLM).
 */
export function buildDerivedFromStoredAnalysis(
  validatedResult: TelemetryLatestResponse | Parameters<typeof computeDerivedMetrics>[0],
  env: AppEnv,
  createdAt: string
): TelemetryLatestResponse {
  return computeDerivedMetrics(
    validatedResult as Parameters<typeof computeDerivedMetrics>[0],
    env,
    createdAt,
    1
  );
}
