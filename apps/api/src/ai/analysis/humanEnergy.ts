import { computeHumanEnergy, mergeMetric, type HumanEnergyInputs, type MetricScore, type TelemetryOutput } from '@sai/shared';
import type { AppEnv } from '../../config/env.js';

const unknown = (): MetricScore => ({ score: 50, confidence: 0 });

/** Missing assessments are neutral priors with zero confidence, never inferred intelligence. */
export function createHumanEnergyInputs(
  raw: TelemetryOutput,
  maslow: TelemetryOutput['maslow'], chakras: Record<string, MetricScore>
): HumanEnergyInputs {
  const average = (metrics: MetricScore[]): MetricScore => ({
    score: Math.round(metrics.reduce((sum, metric) => sum + metric.score, 0) / metrics.length),
    confidence: Math.round(metrics.reduce((sum, metric) => sum + metric.confidence, 0) / metrics.length),
  });
  return {
    // Ti was explicitly personal reflection in the original schema; no other old variable is relabelled.
    P: raw.human_energy?.P ?? raw.truth.Ti,
    W: unknown(), A: unknown(), In: unknown(), Im: unknown(),
    Ex: raw.human_energy?.Ex ?? unknown(),
    // Interim conversation proxies. The reference calls for self-report surveys;
    // the dashboard explicitly distinguishes these from completed assessments.
    M: average(Object.values(maslow)), K: average(Object.values(chakras)),
  };
}

export function deriveHumanEnergy(inputs: HumanEnergyInputs, env: AppEnv) {
  return computeHumanEnergy(inputs, env.HUMAN_TRUTH_WEIGHTS, env.HUMAN_CONSCIOUSNESS_WEIGHTS);
}

export function mergeHumanEnergyInputs(
  previous: HumanEnergyInputs | undefined, incoming: HumanEnergyInputs,
  maslow: TelemetryOutput['maslow'], chakras: Record<string, MetricScore>
): HumanEnergyInputs {
  const merged = { ...incoming };
  if (previous) {
    for (const key of ['P', 'Ex'] as const) merged[key] = mergeMetric(previous[key], incoming[key]);
  }
  merged.M = { score: Math.round(Object.values(maslow).reduce((sum, m) => sum + m.score, 0) / 8), confidence: Math.round(Object.values(maslow).reduce((sum, m) => sum + m.confidence, 0) / 8) };
  merged.K = { score: Math.round(Object.values(chakras).reduce((sum, m) => sum + m.score, 0) / 7), confidence: Math.round(Object.values(chakras).reduce((sum, m) => sum + m.confidence, 0) / 7) };
  return merged;
}
