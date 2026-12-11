import crypto from 'node:crypto';
import type { ChakraId } from '@sai/shared';
import type { AppEnv } from '../config/env.js';
import { mockStore } from '../db/mockStore.js';
import { createUserClient } from '../db/supabase.js';
import { AppError } from '../middleware/error.js';

export interface HealingSessionDto {
  id: string;
  chakra: ChakraId | 'universal';
  frequencyHz: number;
  durationSeconds: number;
  completed: boolean;
  startedAt: string;
}

export interface HealingStatsDto {
  totalMinutes: number;
  completedSessions: number;
  streakDays: number;
  minutesByChakra: Record<string, number>;
}

interface HealingSessionRow {
  id: string;
  chakra: ChakraId | 'universal';
  frequency_hz: number;
  duration_seconds: number;
  completed: boolean;
  started_at: string;
}

const PRACTICE_ACTION_PATTERN =
  /\b(practice|breathe|breathing|meditat|heal|chakra|solfeggio|listen|sound|mindful)\b/i;

function mapHealingRow(row: HealingSessionRow): HealingSessionDto {
  return {
    id: row.id,
    chakra: row.chakra,
    frequencyHz: row.frequency_hz,
    durationSeconds: row.duration_seconds,
    completed: row.completed,
    startedAt: row.started_at,
  };
}

function computeStreakDays(sessions: HealingSessionDto[], nowMs = Date.now()): number {
  const completedDates = new Set(
    sessions
      .filter((s) => s.completed || s.durationSeconds >= 60)
      .map((s) => s.startedAt.slice(0, 10))
  );
  if (completedDates.size === 0) return 0;

  const today = new Date(nowMs).toISOString().slice(0, 10);
  const yesterday = new Date(nowMs - 86_400_000).toISOString().slice(0, 10);

  let cursorMs: number;
  if (completedDates.has(today)) {
    cursorMs = new Date(`${today}T00:00:00.000Z`).getTime();
  } else if (completedDates.has(yesterday)) {
    cursorMs = new Date(`${yesterday}T00:00:00.000Z`).getTime();
  } else {
    return 0;
  }

  let streak = 0;
  while (completedDates.has(new Date(cursorMs).toISOString().slice(0, 10))) {
    streak += 1;
    cursorMs -= 86_400_000;
  }
  return streak;
}

export async function createHealingSession(
  env: AppEnv,
  userId: string,
  accessToken: string,
  input: { chakra: ChakraId | 'universal'; frequencyHz: number }
): Promise<HealingSessionDto> {
  if (!env.FEATURE_HEALING) {
    throw new AppError('NOT_FOUND', 404, 'Healing feature is disabled');
  }

  const now = new Date().toISOString();

  if (env.USE_MOCK_DATA && !env.SUPABASE_URL) {
    mockStore.getOrCreateProfile(userId);
    const created: HealingSessionDto & { userId: string } = {
      id: crypto.randomUUID(),
      userId,
      chakra: input.chakra,
      frequencyHz: input.frequencyHz,
      durationSeconds: 0,
      completed: false,
      startedAt: now,
    };
    mockStore.healingSessions.unshift(created);
    return {
      id: created.id,
      chakra: created.chakra,
      frequencyHz: created.frequencyHz,
      durationSeconds: created.durationSeconds,
      completed: created.completed,
      startedAt: created.startedAt,
    };
  }

  const supabase = createUserClient(env, accessToken);
  const { data, error } = await supabase
    .from('healing_sessions')
    .insert({
      user_id: userId,
      chakra: input.chakra,
      frequency_hz: input.frequencyHz,
      duration_seconds: 0,
      completed: false,
      started_at: now,
    })
    .select('id, chakra, frequency_hz, duration_seconds, completed, started_at')
    .single();

  if (error || !data) {
    throw new AppError('INTERNAL', 500, 'Failed to start healing session');
  }

  return mapHealingRow(data as HealingSessionRow);
}

export async function completeHealingSession(
  env: AppEnv,
  userId: string,
  accessToken: string,
  sessionId: string,
  input: { durationSeconds: number; completed: boolean }
): Promise<{ session: HealingSessionDto; completedActionId: string | null }> {
  if (!env.FEATURE_HEALING) {
    throw new AppError('NOT_FOUND', 404, 'Healing feature is disabled');
  }

  const now = new Date().toISOString();

  if (env.USE_MOCK_DATA && !env.SUPABASE_URL) {
    const target = mockStore.healingSessions.find(
      (s) => s.id === sessionId && s.userId === userId
    );
    if (!target) {
      throw new AppError('NOT_FOUND', 404, 'Healing session not found');
    }
    target.durationSeconds = input.durationSeconds;
    target.completed = input.completed;

    let completedActionId: string | null = null;
    if (input.completed) {
      const actions = mockStore.actions.get(userId) ?? [];
      const matching = actions.find(
        (a) => a.status === 'open' && PRACTICE_ACTION_PATTERN.test(a.description)
      );
      if (matching) {
        matching.status = 'done';
        matching.checkedInAt = now;
        completedActionId = matching.id;
      }
    }

    return {
      session: {
        id: target.id,
        chakra: target.chakra,
        frequencyHz: target.frequencyHz,
        durationSeconds: target.durationSeconds,
        completed: target.completed,
        startedAt: target.startedAt,
      },
      completedActionId,
    };
  }

  const supabase = createUserClient(env, accessToken);
  const { data, error } = await supabase
    .from('healing_sessions')
    .update({
      duration_seconds: input.durationSeconds,
      completed: input.completed,
    })
    .eq('id', sessionId)
    .eq('user_id', userId)
    .select('id, chakra, frequency_hz, duration_seconds, completed, started_at')
    .maybeSingle();

  if (error) {
    throw new AppError('INTERNAL', 500, 'Failed to update healing session');
  }
  if (!data) {
    throw new AppError('NOT_FOUND', 404, 'Healing session not found');
  }

  let completedActionId: string | null = null;
  if (input.completed) {
    const { data: openActions } = await supabase
      .from('user_actions')
      .select('id, description')
      .eq('user_id', userId)
      .eq('status', 'open')
      .order('created_at', { ascending: false })
      .limit(10);

    const matching = ((openActions ?? []) as Array<{ id: string; description: string }>).find(
      (a) => PRACTICE_ACTION_PATTERN.test(a.description)
    );
    if (matching) {
      await supabase
        .from('user_actions')
        .update({ status: 'done', checked_in_at: now })
        .eq('id', matching.id)
        .eq('user_id', userId);
      completedActionId = matching.id;
    }
  }

  return {
    session: mapHealingRow(data as HealingSessionRow),
    completedActionId,
  };
}

export async function getHealingStats(
  env: AppEnv,
  userId: string,
  accessToken: string
): Promise<HealingStatsDto> {
  if (!env.FEATURE_HEALING) {
    throw new AppError('NOT_FOUND', 404, 'Healing feature is disabled');
  }

  let sessions: HealingSessionDto[] = [];

  if (env.USE_MOCK_DATA && !env.SUPABASE_URL) {
    sessions = mockStore.healingSessions
      .filter((s) => s.userId === userId)
      .map((s) => ({
        id: s.id,
        chakra: s.chakra,
        frequencyHz: s.frequencyHz,
        durationSeconds: s.durationSeconds,
        completed: s.completed,
        startedAt: s.startedAt,
      }));
  } else {
    const supabase = createUserClient(env, accessToken);
    const { data, error } = await supabase
      .from('healing_sessions')
      .select('id, chakra, frequency_hz, duration_seconds, completed, started_at')
      .eq('user_id', userId)
      .order('started_at', { ascending: false })
      .limit(500);

    if (error) {
      throw new AppError('INTERNAL', 500, 'Failed to fetch healing stats');
    }
    sessions = ((data ?? []) as HealingSessionRow[]).map(mapHealingRow);
  }

  const secondsByChakra: Record<string, number> = {};
  let totalSeconds = 0;
  let completedSessions = 0;

  for (const sess of sessions) {
    totalSeconds += sess.durationSeconds;
    if (sess.completed) completedSessions += 1;
    secondsByChakra[sess.chakra] = (secondsByChakra[sess.chakra] ?? 0) + sess.durationSeconds;
  }

  const minutesByChakra: Record<string, number> = {};
  for (const [chakra, secs] of Object.entries(secondsByChakra)) {
    minutesByChakra[chakra] = Math.round(secs / 60);
  }

  return {
    totalMinutes: Math.round(totalSeconds / 60),
    completedSessions,
    streakDays: computeStreakDays(sessions),
    minutesByChakra,
  };
}
