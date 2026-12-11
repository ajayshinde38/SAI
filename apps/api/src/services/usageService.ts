import type { AppEnv } from '../config/env.js';
import { mockStore } from '../db/mockStore.js';
import { getServiceClient } from '../db/supabase.js';
import { AppError } from '../middleware/error.js';

const activeUserStreams = new Set<string>();

export function acquireUserStreamLock(userId: string): void {
  if (activeUserStreams.has(userId)) {
    throw new AppError(
      'RATE_LIMITED',
      429,
      'Another reply is already streaming. Stop it or wait a moment.',
      { 'Retry-After': '3' }
    );
  }
  activeUserStreams.add(userId);
}

export function releaseUserStreamLock(userId: string): void {
  activeUserStreams.delete(userId);
}

export async function checkDailyMessageCap(env: AppEnv, userId: string): Promise<void> {
  const startOfDay = new Date();
  startOfDay.setUTCHours(0, 0, 0, 0);
  const nextMidnight = new Date(startOfDay.getTime() + 86_400_000);
  const retryAfterSec = Math.max(1, Math.ceil((nextMidnight.getTime() - Date.now()) / 1000));

  if (env.USE_MOCK_DATA && !env.SUPABASE_URL) {
    let todayCount = 0;
    for (const msgs of mockStore.messages.values()) {
      for (const m of msgs) {
        if (m.userId === userId && m.role === 'user' && m.createdAt >= startOfDay.toISOString()) {
          todayCount += 1;
        }
      }
    }
    if (todayCount >= env.DAILY_MESSAGE_CAP) {
      throw new AppError(
        'DAILY_CAP',
        429,
        `Daily limit of ${env.DAILY_MESSAGE_CAP} messages reached. Resets at ${nextMidnight.toISOString()}.`,
        { 'Retry-After': String(retryAfterSec) }
      );
    }
    return;
  }

  const service = getServiceClient(env);
  if (!service) return;

  const { count, error } = await service
    .from('chat_messages')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .eq('role', 'user')
    .gte('created_at', startOfDay.toISOString());

  if (!error && typeof count === 'number' && count >= env.DAILY_MESSAGE_CAP) {
    throw new AppError(
      'DAILY_CAP',
      429,
      `Daily limit of ${env.DAILY_MESSAGE_CAP} messages reached. Resets at ${nextMidnight.toISOString()}.`,
      { 'Retry-After': String(retryAfterSec) }
    );
  }
}

export async function recordUsageEvent(
  env: AppEnv,
  input: {
    userId: string;
    kind: string;
    model: string;
    tokensIn: number;
    tokensOut: number;
  }
): Promise<void> {
  if (env.USE_MOCK_DATA && !env.SUPABASE_URL) {
    mockStore.usageEvents.push({
      id: `${Date.now()}-${Math.random()}`,
      userId: input.userId,
      kind: input.kind,
      model: input.model,
      tokensIn: input.tokensIn,
      tokensOut: input.tokensOut,
      createdAt: new Date().toISOString(),
    });
    return;
  }

  const service = getServiceClient(env);
  if (!service) return;

  await service.from('usage_events').insert({
    user_id: input.userId,
    kind: input.kind,
    model: input.model,
    tokens_in: input.tokensIn,
    tokens_out: input.tokensOut,
  });
}
