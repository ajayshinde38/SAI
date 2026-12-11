import type { AppEnv } from '../config/env.js';
import { mockStore } from '../db/mockStore.js';
import { createUserClient, getServiceClient } from '../db/supabase.js';
import { getAuraScansSafe, getHealingDataSafe, getTwinExportMetadataSafe } from './exportHelpers.js';
import { listConsents } from './consentService.js';
import { listActions, listInsights } from './insightService.js';
import { getMe } from './meService.js';
import { listMemory } from './memoryService.js';

export interface UserExportPayload {
  exportedAt: string;
  userId: string;
  profile: unknown;
  consents: unknown[];
  sessions: unknown[];
  messages: unknown[];
  memory: unknown[];
  insights: unknown[];
  actions: unknown[];
  sessionAnalyses: unknown[];
  telemetrySnapshots: unknown[];
  healingSessions: unknown[];
  auraScans: unknown[];
  twinProfile: unknown;
}

export async function buildUserExportPayload(
  env: AppEnv,
  userId: string,
  email: string | null,
  accessToken?: string
): Promise<UserExportPayload> {
  const exportedAt = new Date().toISOString();

  if (env.USE_MOCK_DATA && !env.SUPABASE_URL) {
    const profile = mockStore.getOrCreateProfile(userId);
    const consents = [...(mockStore.consents.get(userId) ?? [])];
    const memory = [...(mockStore.memory.get(userId) ?? [])];
    const insights = [...(mockStore.insights.get(userId) ?? [])];
    const actions = [...(mockStore.actions.get(userId) ?? [])];
    const sessions = [...mockStore.sessions.values()].filter((s) => s.userId === userId);
    const messages = sessions.flatMap((s) => mockStore.messages.get(s.id) ?? []);
    const sessionAnalyses = mockStore.sessionAnalyses.filter((a) => a.userId === userId);
    const telemetrySnapshots = mockStore.telemetrySnapshots.filter((s) => s.userId === userId);
    const healingSessions = mockStore.healingSessions.filter((h) => h.userId === userId);
    const auraScans = mockStore.auraScans.filter((a) => a.userId === userId);
    const twin = mockStore.twinProfiles.get(userId);

    return {
      exportedAt,
      userId,
      profile: { ...profile, email },
      consents,
      sessions,
      messages,
      memory,
      insights,
      actions,
      sessionAnalyses,
      telemetrySnapshots,
      healingSessions,
      auraScans,
      twinProfile: twin
        ? {
            twinName: twin.twinName,
            filter: twin.filter,
            auraIntensity: twin.auraIntensity,
            avatarPath: twin.avatarPath,
            soulCard: twin.soulCard,
            createdAt: twin.createdAt,
            updatedAt: twin.updatedAt,
          }
        : null,
    };
  }

  const client = accessToken ? createUserClient(env, accessToken) : getServiceClient(env);
  if (!client) {
    throw new Error('Supabase client unavailable for export');
  }

  const [meRes, consents, memory, insights, actions, sessionsRes, messagesRes, analysesRes, snapsRes, healingSessions, auraScans, twinProfile] =
    await Promise.all([
      accessToken
        ? getMe(env, userId, email, accessToken)
        : client
            .from('profiles')
            .select('id, display_name, timezone, language, age_confirmed_18, onboarding_completed_at, twin_enabled, created_at')
            .eq('id', userId)
            .maybeSingle(),
      accessToken ? listConsents(env, userId, accessToken) : Promise.resolve([]),
      accessToken ? listMemory(env, userId, accessToken) : Promise.resolve([]),
      accessToken ? listInsights(env, userId, accessToken) : Promise.resolve([]),
      accessToken ? listActions(env, userId, accessToken) : Promise.resolve([]),
      client.from('chat_sessions').select('*').eq('user_id', userId).order('started_at', { ascending: true }),
      client.from('chat_messages').select('id, session_id, role, content, status, safety_level, model, prompt_version, created_at').eq('user_id', userId).order('created_at', { ascending: true }),
      client.from('session_analysis').select('id, session_id, analysis_version, formula_version, model, result, t_score, c_score, e_score, weak_chakras, created_at').eq('user_id', userId).order('created_at', { ascending: true }),
      client.from('telemetry_snapshots').select('id, snapshot_date, data, life_score, updated_at').eq('user_id', userId).order('snapshot_date', { ascending: true }),
      getHealingDataSafe(client, userId),
      getAuraScansSafe(client, userId),
      getTwinExportMetadataSafe(client, userId),
    ]);

  const profileObj = accessToken
    ? (meRes as { profile: unknown }).profile
    : (meRes as { data: unknown }).data;

  return {
    exportedAt,
    userId,
    profile: profileObj ?? null,
    consents,
    sessions: sessionsRes.data ?? [],
    messages: messagesRes.data ?? [],
    memory,
    insights,
    actions,
    sessionAnalyses: analysesRes.data ?? [],
    telemetrySnapshots: snapsRes.data ?? [],
    healingSessions,
    auraScans,
    twinProfile,
  };
}
