import { beforeEach, describe, expect, it } from 'vitest';
import { MASLOW_LEVEL_DEFINITIONS, maslowFactorKey } from '@sai/shared';
import { analyzeSessionTranscript } from '../src/ai/analysis/analyze.js';
import { computeDerivedMetrics } from '../src/ai/analysis/compute.js';
import { buildTelemetryTimeline } from '../src/ai/analysis/history.js';
import { mergeTelemetrySnapshots } from '../src/ai/analysis/merge.js';
import { scoreMaslowFactors } from '../src/ai/analysis/maslow.js';
import { validateAndCapTelemetry } from '../src/ai/analysis/validate.js';
import { parseEnv } from '../src/config/env.js';
import { mockStore } from '../src/db/mockStore.js';
import { getTelemetryHistory } from '../src/services/telemetryService.js';

const env = parseEnv({ NODE_ENV: 'test', LOG_LEVEL: 'silent', USE_MOCK_DATA: 'true', USE_MOCK_LLM: 'true' });
async function fixture() {
  return (await analyzeSessionTranscript(env, {
    sessionId: 'test', summary: null,
    messages: ['I have work pressure.', 'I doubt myself.', 'I want to feel calm.'].map((content) => ({ role: 'user' as const, content })),
  })).validated;
}

beforeEach(() => mockStore.reset());

describe('Eight-level Maslow scoring', () => {
  it('scores levels from supported factors without copying scores into missing factors', () => {
    const { factors, levels } = scoreMaslowFactors({
      physiological: { rest: { score: 20, confidence: 70 } },
      esteem: { confidence: { score: 20, confidence: 40 }, prestige: { score: 80, confidence: 20 } },
    }, 3);
    expect(factors.physiological?.rest).toEqual({ score: 20, confidence: 40 });
    expect(factors.physiological?.food).toEqual({ score: 50, confidence: 0 });
    expect(levels.physiological).toEqual({ score: 20, confidence: 7 });
    expect(levels.esteem.score).toBe(40);
    expect(levels.aesthetic).toEqual({ score: 50, confidence: 0 });
    expect(Object.keys(levels)).toHaveLength(8);
    for (const level of MASLOW_LEVEL_DEFINITIONS) {
      expect(Object.keys(factors[level.key]!)).toEqual(level.factors.map(maslowFactorKey));
    }
  });

  it('carries factor scores through validation, derived snapshots, and merging', async () => {
    const raw = await fixture();
    const validated = validateAndCapTelemetry({ ...raw, maslow_factors: {
      safety: { employment: { score: 25, confidence: 95 } },
    } }, 3);
    const snapshot = computeDerivedMetrics(validated, env);
    expect(snapshot.maslowFactors?.safety?.employment).toEqual({ score: 25, confidence: 40 });
    expect(snapshot.maslow8.safety.score).toBe(25);
    const next = computeDerivedMetrics(validateAndCapTelemetry({ ...raw, maslow_factors: {
      safety: { employment: { score: 75, confidence: 40 } },
    } }, 3), env);
    const merged = mergeTelemetrySnapshots(snapshot, next, env);
    expect(merged.maslowFactors?.safety?.employment?.score).toBe(50);
    expect(merged.maslow8.safety.score).toBe(50);
    expect(merged.maslowFactors?.safety?.shelter).toEqual({ score: 50, confidence: 0 });
  });

  it('normalizes model evidence lists before strict validation while preserving factor scores', async () => {
    const raw = await fixture();
    const validated = validateAndCapTelemetry({ ...raw, analysis_version: '1.1',
      evidence_summary: { strongest_evidence: Array.from({ length: 8 }, (_, index) => `Evidence ${index}`), limitations: [] },
      maslow_factors: { physiological: { rest: { score: 25, confidence: 55 } } },
    }, 6);
    expect(validated.evidence_summary.strongest_evidence).toHaveLength(3);
    expect(validated.maslow_factors?.physiological?.rest).toEqual({ score: 25, confidence: 55 });
    expect(validated.analysis_version).toBe('1.1');
  });
});

describe('Dashboard analysis history', () => {
  it('keeps intraday changes and replaces repeated session evidence in cumulative scores', async () => {
    const first = await fixture();
    const updated = { ...first, truth: { Ti: { score: 90, confidence: 60 }, Tw: { score: 90, confidence: 60 }, Tk: { score: 90, confidence: 60 } } };
    const rows = [
      { sessionId: 'a', createdAt: '2026-12-11T08:00:00.000Z', result: first },
      { sessionId: 'b', createdAt: '2026-12-11T09:00:00.000Z', result: first },
      { sessionId: 'a', createdAt: '2026-12-11T10:00:00.000Z', result: updated },
    ];
    const points = buildTelemetryTimeline(rows, env, 'Asia/Kolkata');
    expect(points).toHaveLength(3);
    expect(points[2]!.snapshot.sessionsAnalyzed).toBe(2);
    const expected = mergeTelemetrySnapshots(computeDerivedMetrics(first, env, rows[1]!.createdAt), computeDerivedMetrics(updated, env, rows[2]!.createdAt), env);
    expect(points[2]!.snapshot).toEqual(expected);
    expect(points[2]!.snapshot.karma.truth.score).toBeGreaterThan(points[0]!.snapshot.karma.truth.score);
  });

  it('returns multiple real readings for today and isolates the requested user', async () => {
    const result = await fixture();
    for (const [index, userId] of ['user-a', 'user-b', 'user-a'].entries()) {
      mockStore.sessionAnalyses.push({
        id: `analysis-${index}`, userId, sessionId: 'session',
        createdAt: new Date(Date.now() - (3 - index) * 60_000).toISOString(), result,
        analysisVersion: '1.0', formulaVersion: 'sum-v1', model: 'test', tScore: 50, cScore: 50, eScore: 50, weakChakras: [],
      });
    }
    const points = await getTelemetryHistory(env, 'user-a', 'test-token', '7d');
    expect(points).toHaveLength(2);
    expect(points[0]!.date).toContain('T');
    expect(points[1]!.confidence).toBe(points[0]!.confidence);
  });
});
