import crypto from 'node:crypto';
import type { TelemetryLatestResponse } from '@sai/shared';
import {
  analyzeSessionTranscript,
  type AuraContextSummary,
  type TranscriptMessage,
} from '../../ai/analysis/analyze.js';
import { computeDerivedMetrics } from '../../ai/analysis/compute.js';
import { mergeTelemetrySnapshots } from '../../ai/analysis/merge.js';
import type { AppEnv } from '../../config/env.js';
import { mockStore } from '../../db/mockStore.js';
import { getServiceClient } from '../../db/supabase.js';
import { hasConsent } from '../../services/consentService.js';
import { recordUsageEvent } from '../../services/usageService.js';
import type { ClaimedJob } from '../queue.js';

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

  if (env.USE_MOCK_DATA && !env.SUPABASE_URL) {
    const sess = mockStore.sessions.get(job.sessionId);
    if (!sess || sess.userId !== job.userId) return;

    const msgs = mockStore.messages.get(job.sessionId) ?? [];
    const transcript: TranscriptMessage[] = msgs.map((m) => ({
      role: m.role,
      content: m.content,
    }));
    if (transcript.filter((m) => m.role === 'user').length < 3) return;

    const analysisResult = await analyzeSessionTranscript(env, {
      sessionId: job.sessionId,
      summary: sess.summary,
      messages: transcript,
      asOfIso: nowIso,
    });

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
    sess.analyzedAt = nowIso;

    const profile = mockStore.getOrCreateProfile(job.userId);
    const snapshotDate = formatSnapshotDate(nowIso, profile.timezone);
    const userSnapshots = mockStore.telemetrySnapshots
      .filter((s) => s.userId === job.userId)
      .sort((a, b) => b.snapshotDate.localeCompare(a.snapshotDate));

    const previousSnapshot = userSnapshots[0]?.data ?? null;
    const merged = mergeTelemetrySnapshots(previousSnapshot, analysisResult.derived, env);

    const existingForDay = mockStore.telemetrySnapshots.find(
      (s) => s.userId === job.userId && s.snapshotDate === snapshotDate
    );
    if (existingForDay) {
      existingForDay.data = merged;
      existingForDay.lifeScore = merged.lifeScore;
      existingForDay.updatedAt = nowIso;
    } else {
      mockStore.telemetrySnapshots.push({
        id: crypto.randomUUID(),
        userId: job.userId,
        snapshotDate,
        data: merged,
        lifeScore: merged.lifeScore,
        updatedAt: nowIso,
      });
    }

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
    .select('id, user_id, summary')
    .eq('id', job.sessionId)
    .eq('user_id', job.userId)
    .maybeSingle();

  if (!sess) return;

  const { data: msgs } = await service
    .from('chat_messages')
    .select('role, content')
    .eq('session_id', job.sessionId)
    .eq('user_id', job.userId)
    .order('created_at', { ascending: true })
    .limit(400);

  const transcript = (msgs ?? []) as TranscriptMessage[];
  if (transcript.filter((m) => m.role === 'user').length < 3) return;

  const { data: auraRow } = await service
    .from('aura_scans')
    .select('dominant_emotion, energy_band, archetype, created_at')
    .eq('user_id', job.userId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  const latestAura: AuraContextSummary | null = auraRow
    ? {
        dominantEmotion: (auraRow as { dominant_emotion: string }).dominant_emotion,
        energyBand: (auraRow as { energy_band: string }).energy_band,
        archetype: (auraRow as { archetype: string }).archetype,
        createdAt: (auraRow as { created_at: string }).created_at,
      }
    : null;

  const analysisResult = await analyzeSessionTranscript(env, {
    sessionId: job.sessionId,
    summary: (sess as { summary: string | null }).summary,
    messages: transcript,
    latestAura,
    asOfIso: nowIso,
  });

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
    .update({ analyzed_at: nowIso })
    .eq('id', job.sessionId)
    .eq('user_id', job.userId);

  const { data: profileRow } = await service
    .from('profiles')
    .select('timezone')
    .eq('id', job.userId)
    .maybeSingle();
  const timezone = (profileRow as { timezone?: string } | null)?.timezone ?? 'Asia/Kolkata';
  const snapshotDate = formatSnapshotDate(nowIso, timezone);

  const { data: prevSnapRow } = await service
    .from('telemetry_snapshots')
    .select('data')
    .eq('user_id', job.userId)
    .order('snapshot_date', { ascending: false })
    .limit(1)
    .maybeSingle();

  const previousSnapshot =
    (prevSnapRow as { data?: TelemetryLatestResponse } | null)?.data ?? null;
  const merged = mergeTelemetrySnapshots(previousSnapshot, analysisResult.derived, env);

  const { error: snapErr } = await service.from('telemetry_snapshots').upsert(
    {
      user_id: job.userId,
      snapshot_date: snapshotDate,
      data: merged,
      life_score: merged.lifeScore,
      updated_at: nowIso,
    },
    { onConflict: 'user_id,snapshot_date' }
  );

  if (snapErr) {
    throw new Error(`Failed to upsert telemetry snapshot: ${snapErr.message}`);
  }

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
