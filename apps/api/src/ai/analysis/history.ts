import type { TelemetryLatestResponse, TelemetryOutput } from '@sai/shared';
import type { AppEnv } from '../../config/env.js';
import { computeDerivedMetrics } from './compute.js';
import { mergeTelemetrySnapshots } from './merge.js';

export interface AnalysisReading {
  sessionId: string;
  createdAt: string;
  result: TelemetryOutput;
}

/** Replay actual readings; a revised session replaces its earlier contribution that day. */
export function buildTelemetryTimeline(rows: AnalysisReading[], env: AppEnv, timezone: string):
  Array<{ date: string; snapshot: TelemetryLatestResponse }> {
  const options = { year: 'numeric', month: '2-digit', day: '2-digit' } as const;
  let dayFormat: Intl.DateTimeFormat;
  try { dayFormat = new Intl.DateTimeFormat('en-CA', { ...options, timeZone: timezone }); }
  catch { dayFormat = new Intl.DateTimeFormat('en-CA', { ...options, timeZone: 'UTC' }); }
  const current = new Map<string, AnalysisReading>();
  return [...rows].sort((a, b) => a.createdAt.localeCompare(b.createdAt)).map((row) => {
    current.set(`${row.sessionId}:${dayFormat.format(new Date(row.createdAt))}`, row);
    let snapshot: TelemetryLatestResponse | null = null;
    for (const entry of [...current.values()].sort((a, b) => a.createdAt.localeCompare(b.createdAt))) {
      snapshot = mergeTelemetrySnapshots(snapshot, computeDerivedMetrics(entry.result, env, entry.createdAt), env);
    }
    return { date: row.createdAt, snapshot: snapshot! };
  });
}
