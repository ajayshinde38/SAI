import type { ActionStatus, ChakraId, Language } from '@sai/shared';
import { createDeepSeekClient } from '../ai/deepseek.js';
import { WELCOME_BACK_PROMPT } from '../ai/prompts/welcomeBack.js';
import type { AppEnv } from '../config/env.js';
import { mockStore } from '../db/mockStore.js';
import { createUserClient, getServiceClient } from '../db/supabase.js';
import { AppError } from '../middleware/error.js';

export interface InsightDto {
  id: string;
  sessionId: string | null;
  insight: string;
  chakra: ChakraId | null;
  createdAt: string;
}

export interface ActionDto {
  id: string;
  insightId: string | null;
  description: string;
  status: ActionStatus;
  createdAt: string;
  checkedInAt: string | null;
}

export async function listInsights(
  env: AppEnv,
  userId: string,
  accessToken: string
): Promise<InsightDto[]> {
  if (env.USE_MOCK_DATA && !env.SUPABASE_URL) {
    return [...(mockStore.insights.get(userId) ?? [])];
  }

  const supabase = createUserClient(env, accessToken);
  const { data, error } = await supabase
    .from('user_insights')
    .select('id, session_id, insight, chakra, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(50);

  if (error) throw new AppError('INTERNAL', 500, 'Failed to load insights');
  return ((data ?? []) as Array<{
    id: string;
    session_id: string | null;
    insight: string;
    chakra: ChakraId | null;
    created_at: string;
  }>).map((r) => ({
    id: r.id,
    sessionId: r.session_id,
    insight: r.insight,
    chakra: r.chakra,
    createdAt: r.created_at,
  }));
}

export async function listActions(
  env: AppEnv,
  userId: string,
  accessToken: string,
  statusFilter?: ActionStatus
): Promise<ActionDto[]> {
  if (env.USE_MOCK_DATA && !env.SUPABASE_URL) {
    const items = mockStore.actions.get(userId) ?? [];
    return statusFilter ? items.filter((a) => a.status === statusFilter) : [...items];
  }

  const supabase = createUserClient(env, accessToken);
  let query = supabase
    .from('user_actions')
    .select('id, insight_id, description, status, created_at, checked_in_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(50);
  if (statusFilter) query = query.eq('status', statusFilter);

  const { data, error } = await query;
  if (error) throw new AppError('INTERNAL', 500, 'Failed to load actions');
  return ((data ?? []) as Array<{
    id: string;
    insight_id: string | null;
    description: string;
    status: ActionStatus;
    created_at: string;
    checked_in_at: string | null;
  }>).map((r) => ({
    id: r.id,
    insightId: r.insight_id,
    description: r.description,
    status: r.status,
    createdAt: r.created_at,
    checkedInAt: r.checked_in_at,
  }));
}

export async function updateActionStatus(
  env: AppEnv,
  userId: string,
  accessToken: string,
  actionId: string,
  status: ActionStatus
): Promise<ActionDto> {
  const checkedInAt = new Date().toISOString();

  if (env.USE_MOCK_DATA && !env.SUPABASE_URL) {
    const items = mockStore.actions.get(userId) ?? [];
    const target = items.find((a) => a.id === actionId);
    if (!target) throw new AppError('NOT_FOUND', 404, 'Action not found');
    target.status = status;
    target.checkedInAt = checkedInAt;
    return target;
  }

  const supabase = createUserClient(env, accessToken);
  const { data, error } = await supabase
    .from('user_actions')
    .update({ status, checked_in_at: checkedInAt })
    .eq('id', actionId)
    .eq('user_id', userId)
    .select('id, insight_id, description, status, created_at, checked_in_at')
    .maybeSingle();

  if (error) throw new AppError('INTERNAL', 500, 'Failed to update action status');
  if (!data) throw new AppError('NOT_FOUND', 404, 'Action not found');
  const r = data as {
    id: string;
    insight_id: string | null;
    description: string;
    status: ActionStatus;
    created_at: string;
    checked_in_at: string | null;
  };
  return {
    id: r.id,
    insightId: r.insight_id,
    description: r.description,
    status: r.status,
    createdAt: r.created_at,
    checkedInAt: r.checked_in_at,
  };
}

export async function getWelcomeBack(
  env: AppEnv,
  userId: string,
  accessToken: string
): Promise<{ line: string | null; openActions: ActionDto[] }> {
  const openActions = await listActions(env, userId, accessToken, 'open');
  const thresholdMs = Date.now() - 24 * 60 * 60 * 1000;
  const matureAction = openActions.find((a) => new Date(a.createdAt).getTime() <= thresholdMs);

  if (!matureAction) {
    return { line: null, openActions };
  }

  const today = new Date().toISOString().slice(0, 10);
  let cachedLine: string | null = null;
  let cachedDate: string | null = null;
  let language: Language = 'en';
  let displayName = 'Seeker';

  if (env.USE_MOCK_DATA && !env.SUPABASE_URL) {
    const p = mockStore.getOrCreateProfile(userId);
    cachedLine = p.welcomeLine;
    cachedDate = p.welcomeLineDate;
    language = p.language;
    displayName = p.displayName;
  } else {
    const supabase = createUserClient(env, accessToken);
    const { data: prof } = await supabase
      .from('profiles')
      .select('display_name, language, welcome_line, welcome_line_date')
      .eq('id', userId)
      .maybeSingle();
    if (prof) {
      const row = prof as {
        display_name: string;
        language: Language;
        welcome_line: string | null;
        welcome_line_date: string | null;
      };
      displayName = row.display_name;
      language = row.language;
      cachedLine = row.welcome_line;
      cachedDate = row.welcome_line_date;
    }
  }

  if (cachedDate === today && cachedLine) {
    return { line: cachedLine, openActions };
  }

  const insights = await listInsights(env, userId, accessToken);
  const lastInsight = insights[0]?.insight || '';

  let line: string;
  if (env.USE_MOCK_LLM) {
    line = `Namaste ${displayName} 🙏 How did "${matureAction.description}" feel when you tried it?`;
  } else {
    const deepseek = createDeepSeekClient(env);
    let generated = '';
    try {
      for await (const chunk of deepseek.stream({
        messages: [
          { role: 'system', content: WELCOME_BACK_PROMPT },
          {
            role: 'user',
            content: `User: ${displayName}\nLanguage: ${language}\nOpen action: ${matureAction.description}\nLast insight: ${lastInsight}`,
          },
        ],
        temperature: 0.5,
        maxTokens: 70,
        thinking: false,
      })) {
        if ('delta' in chunk) generated += chunk.delta;
      }
      line =
        generated.trim() ||
        `Namaste ${displayName} 🙏 How did things go with "${matureAction.description}"?`;
    } catch {
      line = `Namaste ${displayName} 🙏 How did things go with "${matureAction.description}"?`;
    }
  }

  if (env.USE_MOCK_DATA && !env.SUPABASE_URL) {
    const p = mockStore.getOrCreateProfile(userId);
    p.welcomeLine = line;
    p.welcomeLineDate = today;
  } else {
    const service = getServiceClient(env);
    if (service) {
      await service
        .from('profiles')
        .update({ welcome_line: line, welcome_line_date: today })
        .eq('id', userId);
    }
  }

  return { line, openActions };
}
