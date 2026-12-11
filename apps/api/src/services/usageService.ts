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

export interface MonthlySpendReport {
  month: string;
  totalTokensIn: number;
  totalTokensOut: number;
  estimatedUsd: number;
  thresholdUsd: number;
  thresholdExceeded: boolean;
}

const INPUT_USD_PER_M = 0.28;
const OUTPUT_USD_PER_M = 0.42;

export async function checkMonthlySpendAlert(
  env: AppEnv,
  logger?: { warn: (obj: Record<string, unknown>, msg: string) => void }
): Promise<MonthlySpendReport> {
  const now = new Date();
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const month = monthStart.toISOString().slice(0, 7);

  let totalTokensIn = 0;
  let totalTokensOut = 0;

  if (env.USE_MOCK_DATA && !env.SUPABASE_URL) {
    for (const ev of mockStore.usageEvents) {
      if (ev.createdAt >= monthStart.toISOString()) {
        totalTokensIn += ev.tokensIn;
        totalTokensOut += ev.tokensOut;
      }
    }
  } else {
    const service = getServiceClient(env);
    if (service) {
      const { data } = await service
        .from('usage_events')
        .select('tokens_in, tokens_out')
        .gte('created_at', monthStart.toISOString());
      for (const row of (data ?? []) as Array<{ tokens_in: number | null; tokens_out: number | null }>) {
        totalTokensIn += row.tokens_in ?? 0;
        totalTokensOut += row.tokens_out ?? 0;
      }
    }
  }

  const estimatedUsd = Number(
    (
      (totalTokensIn / 1_000_000) * INPUT_USD_PER_M +
      (totalTokensOut / 1_000_000) * OUTPUT_USD_PER_M
    ).toFixed(4)
  );
  const thresholdExceeded = estimatedUsd >= env.MONTHLY_SPEND_ALERT_USD;

  if (thresholdExceeded && logger) {
    logger.warn(
      { month, totalTokensIn, totalTokensOut, estimatedUsd, thresholdUsd: env.MONTHLY_SPEND_ALERT_USD },
      'Monthly DeepSeek spend alert threshold exceeded'
    );
  }

  return {
    month,
    totalTokensIn,
    totalTokensOut,
    estimatedUsd,
    thresholdUsd: env.MONTHLY_SPEND_ALERT_USD,
    thresholdExceeded,
  };
}
