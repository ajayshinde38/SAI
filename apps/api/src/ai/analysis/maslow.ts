import { MASLOW_LEVEL_DEFINITIONS, maslowFactorKey, capMetricByEvidence, clampInt, mergeMetric, type MaslowFactors, type TelemetryOutput } from '@sai/shared';

export function scoreMaslowFactors(raw: MaslowFactors, userTurns?: number): {
  factors: MaslowFactors; levels: TelemetryOutput['maslow'];
} {
  const factors: MaslowFactors = {};
  const levels = {} as TelemetryOutput['maslow'];
  for (const level of MASLOW_LEVEL_DEFINITIONS) {
    const metrics = level.factors.map((label) => {
      const key = maslowFactorKey(label);
      const candidate = raw[level.key]?.[key];
      const input = candidate ?? { score: 50, confidence: 0 };
      const metric = userTurns === undefined ? input : capMetricByEvidence(input, userTurns);
      (factors[level.key] ??= {})[key] = metric;
      return metric;
    });
    const supported = metrics.filter((metric) => metric.confidence > 10);
    const weight = supported.reduce((sum, metric) => sum + metric.confidence, 0);
    levels[level.key] = {
      score: weight ? clampInt(supported.reduce((sum, metric) => sum + metric.score * metric.confidence, 0) / weight) : 50,
      // Unmentioned factors limit certainty about the whole need.
      confidence: clampInt(metrics.reduce((sum, metric) => sum + metric.confidence, 0) / metrics.length),
    };
  }
  return { factors, levels };
}

export function mergeMaslowFactors(previous?: MaslowFactors, incoming?: MaslowFactors): MaslowFactors | undefined {
  if (!previous) return incoming;
  if (!incoming) return previous;
  const merged: MaslowFactors = {};
  for (const level of MASLOW_LEVEL_DEFINITIONS) {
    merged[level.key] = {};
    for (const label of level.factors) {
      const key = maslowFactorKey(label);
      merged[level.key]![key] = mergeMetric(previous[level.key]?.[key], incoming[level.key]?.[key] ?? { score: 50, confidence: 0 });
    }
  }
  return merged;
}
