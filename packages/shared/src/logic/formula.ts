import { CHAKRA_IDS, type ChakraId } from '../constants/chakras.js';
import type { MetricScore, TelemetryOutput } from '../schemas/telemetry.js';

export type EnergyFormulaMode = 'sum' | 'product';

export function clampInt(value: number, min = 0, max = 100): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, Math.round(value)));
}

export function maxConfidenceForUserTurns(userTurns: number): number {
  if (userTurns < 3) return 20;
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

export function computeLifeScore(
  energy: MetricScore,
  world: TelemetryOutput['world_balance'],
  maslow8: TelemetryOutput['maslow'],
  rawWeights: readonly [number, number, number] = [0.5, 0.25, 0.25]
): number {
  const [wE, wW, wM] = normalizeWeights(rawWeights);
  const worldMean = (world.business.score + world.family.score + world.friend.score) / 3;

  const maslowItems = Object.values(maslow8);
  const totalConf = maslowItems.reduce((sum, m) => sum + m.confidence, 0);
  const maslowMean =
    totalConf > 0
      ? maslowItems.reduce((sum, m) => sum + m.score * m.confidence, 0) / totalConf
      : maslowItems.reduce((sum, m) => sum + m.score, 0) / maslowItems.length;

  return clampInt(wE * energy.score + wW * worldMean + wM * maslowMean);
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
