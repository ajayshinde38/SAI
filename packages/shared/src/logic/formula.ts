import { CHAKRA_IDS, type ChakraId } from '../constants/chakras.js';
import type { MetricScore, TelemetryOutput, TelemetryLatestResponse } from '../schemas/telemetry.js';

export type EnergyFormulaMode = 'sum' | 'product';

export function clampInt(value: number, min = 0, max = 100): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, Math.round(value)));
}

export function maxConfidenceForUserTurns(userTurns: number): number {
  if (userTurns <= 1) return 12;
  if (userTurns === 2) return 16;
  if (userTurns < 6) return 40;
  if (userTurns < 12) return 60;
  return 85;
}

export function capMetricByEvidence(metric: MetricScore, userTurns: number): MetricScore {
  const cap = maxConfidenceForUserTurns(userTurns);
  const clampedConf = clampInt(metric.confidence, 0, cap);
  if (clampedConf <= 10 && metric.confidence <= 10) {
    return {
      score: 50,
      confidence: clampedConf,
    };
  }
  return {
    score: clampInt(metric.score, 0, 100),
    confidence: clampedConf,
  };
}

export function normalizeWeights(weights: readonly [number, number, number]): [number, number, number] {
  const sum = weights[0] + weights[1] + weights[2];
  if (sum <= 0 || !Number.isFinite(sum)) return [1 / 3, 1 / 3, 1 / 3];
  return [weights[0] / sum, weights[1] / sum, weights[2] / sum];
}

export function computeWeightedMetric(
  metrics: readonly [MetricScore, MetricScore, MetricScore],
  rawWeights: readonly [number, number, number] = [1, 1, 1]
): MetricScore {
  const [w0, w1, w2] = normalizeWeights(rawWeights);
  const score = clampInt(
    w0 * metrics[0].score + w1 * metrics[1].score + w2 * metrics[2].score
  );
  const confidence = clampInt(
    w0 * metrics[0].confidence + w1 * metrics[1].confidence + w2 * metrics[2].confidence
  );
  return { score, confidence };
}

export function computeEnergy(
  truth: MetricScore,
  consciousness: MetricScore,
  mode: EnergyFormulaMode = 'sum'
): MetricScore & { formulaVersion: string } {
  const score =
    mode === 'product'
      ? clampInt((truth.score * consciousness.score) / 100)
      : clampInt((truth.score + consciousness.score) / 2);
  const confidence = clampInt(Math.min(truth.confidence, consciousness.confidence));
  return {
    score,
    confidence,
    formulaVersion: mode === 'product' ? 'product-v1' : 'sum-v1',
  };
}

export function selectWeakChakras(
  chakras: Record<ChakraId, MetricScore>
): ChakraId[] {
  const eligible: Array<{ id: ChakraId; score: number }> = [];
  for (const id of CHAKRA_IDS) {
    const m = chakras[id];
    if (m.score < 45 && m.confidence >= 40) {
      eligible.push({ id, score: m.score });
    }
  }
  eligible.sort((a, b) => a.score - b.score);
  return eligible.slice(0, 3).map((item) => item.id);
}

export function groupMaslow8To5(maslow8: TelemetryOutput['maslow']) {
  const actScores = [
    maslow8.cognitive,
    maslow8.aesthetic,
    maslow8.self_actualization,
    maslow8.transcendence,
  ];
  const actScore = clampInt(
    actScores.reduce((acc, item) => acc + item.score, 0) / actScores.length
  );
  const actConf = clampInt(
    actScores.reduce((acc, item) => acc + item.confidence, 0) / actScores.length
  );

  return {
    physiological: maslow8.physiological,
    safety_order: maslow8.safety,
    belonging: maslow8.belonging_love,
    self_esteem: maslow8.esteem,
    actualization: { score: actScore, confidence: actConf },
  };
}

export const LIFE_SCORE_VERSION = 'energy-evidenced-problems-v4';
export const INITIAL_WORLD_PROBLEM_SCORE = 5;

export function unknownWorldProblem(): TelemetryLatestResponse['world']['business'] {
  return { score: INITIAL_WORLD_PROBLEM_SCORE, confidence: 0, evidence: [], verified: false };
}

export function hasWorldProblemEvidence(metric: TelemetryLatestResponse['world']['business']): boolean {
  return metric.verified === true && metric.confidence > 10 && Boolean(metric.evidence?.some((quote) => quote.trim().length >= 12));
}

/** Balance scores cannot establish reported problems. Only validated direct evidence can. */
export function evidenceBackedWorldProblems(problems?: TelemetryOutput['world_problems']): TelemetryLatestResponse['world'] {
  const supported = (metric?: TelemetryLatestResponse['world']['business']) =>
    metric && hasWorldProblemEvidence(metric) ? progressiveWorldProblem(metric) : unknownWorldProblem();
  return { business: supported(problems?.business), family: supported(problems?.family), friend: supported(problems?.friend) };
}

/** A conservative product indicator, not a literal measurement of reported severity. */
export function progressiveWorldProblem(metric: TelemetryLatestResponse['world']['business']): TelemetryLatestResponse['world']['business'] {
  const count = Math.max(1, metric.evidenceCount ?? 1);
  const ceiling = count <= 10 ? 3 * count : Math.min(100, 30 + 5 * (count - 10));
  const reportedSeverity = metric.reportedSeverity ?? metric.score;
  return { ...metric, reportedSeverity, evidenceCount: count, score: Math.min(clampInt(reportedSeverity), ceiling) };
}

export function computeLifeScore(
  karma: TelemetryLatestResponse['karma'],
  problems: TelemetryLatestResponse['world']
): number {
  const load = Object.values(problems).reduce((sum, metric) => sum + (hasWorldProblemEvidence(metric)
    ? clampInt(metric.score) / 100 * clampInt(metric.confidence) / 100 : INITIAL_WORLD_PROBLEM_SCORE / 100), 0) / 3;
  // T and C already factor into Energy. Do not count either a second time.
  return clampInt(karma.energy.score * (1 - load));
}

/** Upgrade legacy stored snapshots without guessing new AI assessments or double-inverting problems. */
export function applyLifeScoreModel(snapshot: TelemetryLatestResponse): TelemetryLatestResponse {
  const world = evidenceBackedWorldProblems(snapshot.worldScoreMeaning === 'problem_severity' ? snapshot.world : undefined);
  return { ...snapshot, world, worldScoreMeaning: 'problem_severity', lifeScoreVersion: LIFE_SCORE_VERSION,
    lifeScore: computeLifeScore(snapshot.karma, world) };
}

export function mergeMetric(previous: MetricScore | undefined, incoming: MetricScore): MetricScore {
  if (!previous) return { ...incoming };
  const denom = previous.confidence + incoming.confidence;
  if (denom <= 0) {
    return {
      score: clampInt((previous.score + incoming.score) / 2),
      confidence: clampInt(Math.min(100, previous.confidence + incoming.confidence * 0.5)),
    };
  }
  const mergedScore = clampInt(
    (previous.score * previous.confidence + incoming.score * incoming.confidence) / denom
  );
  const mergedConf = clampInt(Math.min(100, previous.confidence + incoming.confidence * 0.5));
  return { score: mergedScore, confidence: mergedConf };
}
