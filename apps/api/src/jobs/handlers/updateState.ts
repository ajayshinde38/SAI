import crypto from 'node:crypto';
import { createDeepSeekClient } from '../../ai/deepseek.js';
import { STATE_TRACKER_PROMPT } from '../../ai/prompts/stateTracker.js';
import {
  createInitialSessionState,
  selectNextStage,
  SessionStateSchema,
  type SaiStage,
} from '../../ai/stage/stateMachine.js';
import type { AppEnv } from '../../config/env.js';
import { mockStore } from '../../db/mockStore.js';
import { getServiceClient } from '../../db/supabase.js';
import type { ClaimedJob } from '../queue.js';

export async function handleUpdateStateJob(env: AppEnv, job: ClaimedJob): Promise<void> {
  if (!job.sessionId) return;

  let currentStage: SaiStage = 'exploration';
  let prevState = createInitialSessionState();
  let safetyMode = false;
  let recentMessages: Array<{ role: 'user' | 'assistant'; content: string }> = [];
  let userTurnCount = 0;

  if (env.USE_MOCK_DATA && !env.SUPABASE_URL) {
    const sess = mockStore.sessions.get(job.sessionId);
    if (!sess) return;
    currentStage = (sess.stage as SaiStage) || 'exploration';
    prevState = SessionStateSchema.parse(sess.state || {});
    safetyMode = sess.safetyMode;
    const msgs = mockStore.messages.get(job.sessionId) ?? [];
    userTurnCount = msgs.filter((m) => m.role === 'user').length;
    recentMessages = msgs.slice(-8).map((m) => ({ role: m.role, content: m.content }));
  } else {
    const service = getServiceClient(env);
    if (!service) return;
    const { data: sess } = await service
      .from('chat_sessions')
      .select('stage, state, safety_mode')
      .eq('id', job.sessionId)
      .maybeSingle();
    if (!sess) return;
    currentStage = ((sess as { stage: string }).stage as SaiStage) || 'exploration';
    prevState = SessionStateSchema.parse((sess as { state: unknown }).state || {});
    safetyMode = Boolean((sess as { safety_mode: boolean }).safety_mode);

    const { data: msgs } = await service
      .from('chat_messages')
      .select('role, content')
      .eq('session_id', job.sessionId)
      .order('created_at', { ascending: false })
      .limit(12);
    const ordered = ((msgs ?? []) as Array<{ role: 'user' | 'assistant'; content: string }>).reverse();
    recentMessages = ordered.slice(-8);

    const { count } = await service
      .from('chat_messages')
      .select('id', { count: 'exact', head: true })
      .eq('session_id', job.sessionId)
      .eq('role', 'user');
    userTurnCount = count ?? ordered.filter((m) => m.role === 'user').length;
  }

  let nextState = { ...prevState, turn_count: userTurnCount };

  if (env.USE_MOCK_LLM) {
    nextState = {
      ...prevState,
      turn_count: userTurnCount,
      evidence_level: Math.min(3, Math.max(prevState.evidence_level, userTurnCount >= 3 ? 2 : 1)),
    };
  } else {
    const deepseek = createDeepSeekClient(env);
    const transcript = recentMessages.map((m) => `${m.role.toUpperCase()}: ${m.content}`).join('\n');
    const res = await deepseek.json({
      messages: [
        { role: 'system', content: STATE_TRACKER_PROMPT },
        {
          role: 'user',
          content: `Previous state:\n${JSON.stringify(prevState)}\n\nLatest messages:\n${transcript}`,
        },
      ],
      schema: SessionStateSchema,
      temperature: 0.1,
      maxTokens: 400,
      retries: 1,
      thinking: false,
    });
    const parsed = SessionStateSchema.parse(res.data);
    nextState = {
      ...parsed,
      turn_count: userTurnCount,
      chakra_candidate:
        parsed.psych_blockage.confidence >= 0.6
          ? parsed.chakra_candidate
          : { id: null, confidence: 0, theme: '' },
    };
  }

  const nextStage = selectNextStage({
    currentStage,
    state: nextState,
    userTurnCount,
    safetyMode,
  });

  if (env.USE_MOCK_DATA && !env.SUPABASE_URL) {
    const sess = mockStore.sessions.get(job.sessionId);
    if (sess) {
      sess.state = nextState as unknown as Record<string, unknown>;
      sess.stage = nextStage;
    }
    if ((nextStage === 'integration' || nextStage === 'healing_action') && nextState.psych_blockage.text) {
      const insightId = crypto.randomUUID();
      const userInsights = mockStore.insights.get(job.userId) ?? [];
      userInsights.unshift({
        id: insightId,
        userId: job.userId,
        sessionId: job.sessionId,
        insight: nextState.psych_blockage.text,
        chakra: nextState.chakra_candidate.id,
        createdAt: new Date().toISOString(),
      });
      mockStore.insights.set(job.userId, userInsights);

      if (nextState.next_question_focus) {
        const userActions = mockStore.actions.get(job.userId) ?? [];
        userActions.unshift({
          id: crypto.randomUUID(),
          userId: job.userId,
          insightId,
          description: nextState.next_question_focus,
          status: 'open',
          createdAt: new Date().toISOString(),
          checkedInAt: null,
        });
        mockStore.actions.set(job.userId, userActions);
      }
    }
    return;
  }

  const service = getServiceClient(env);
  if (!service) return;
  await service
    .from('chat_sessions')
    .update({ state: nextState, stage: nextStage })
    .eq('id', job.sessionId);
}
