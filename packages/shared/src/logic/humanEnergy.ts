import { z } from 'zod';
import type { MetricScore } from '../schemas/telemetry.js';
const MetricScoreSchema = z.object({ score: z.number().int().min(0).max(100), confidence: z.number().int().min(0).max(100) }).strict();

export const HUMAN_ENERGY_VERSION = 'human-energy-fixed-v1';
export const HUMAN_ENERGY_KEYS = ['P', 'W', 'A', 'In', 'Im', 'Ex', 'M', 'K'] as const;
export type HumanEnergyKey = typeof HUMAN_ENERGY_KEYS[number];
export const HUMAN_ENERGY_INPUT_LABELS: Record<HumanEnergyKey, string> = {
  P: 'Personal Truth', W: 'World Truth', A: 'AI-Verified Truth',
  In: 'Innate Intelligence', Im: 'Implicit Knowledge', Ex: 'Explicit Knowledge',
  M: 'Maslow Development', K: 'Chakra Integration',
};
export const HumanEnergyInputsSchema = z.object({
  P: MetricScoreSchema, W: MetricScoreSchema, A: MetricScoreSchema,
  In: MetricScoreSchema, Im: MetricScoreSchema, Ex: MetricScoreSchema,
  M: MetricScoreSchema, K: MetricScoreSchema,
}).strict();
export type HumanEnergyInputs = z.infer<typeof HumanEnergyInputsSchema>;
export type TruthWeights = readonly [number, number, number];
export type ConsciousnessWeights = readonly [number, number, number, number, number];
export const DEFAULT_HUMAN_TRUTH_WEIGHTS: TruthWeights = [0.4, 0.4, 0.2];
// Provisional product weights: the reference does not prescribe C coefficients.
// M and K are intentionally conservative philosophical/self-report inputs.
export const DEFAULT_HUMAN_CONSCIOUSNESS_WEIGHTS: ConsciousnessWeights = [0.25, 0.25, 0.3, 0.1, 0.1];

export const HumanEnergyDetailsSchema = z.object({
  inputs: HumanEnergyInputsSchema,
  truthWeights: z.array(z.number().min(0).max(1)).length(3),
  consciousnessWeights: z.array(z.number().min(0).max(1)).length(5),
  missingInputs: z.array(z.enum(HUMAN_ENERGY_KEYS)),
  provisional: z.boolean(),
  normalizedTruth: z.number().min(0).max(1),
  normalizedConsciousness: z.number().min(0).max(1),
  normalizedEnergy: z.number().min(0).max(1),
});
export type HumanEnergyDetails = z.infer<typeof HumanEnergyDetailsSchema>;

const clamp = (value: number) => Math.max(0, Math.min(100, Number.isFinite(value) ? value : 50));
const display = (value: number) => Math.round(clamp(value));
export function normalizeHumanWeights(weights: readonly number[]): number[] {
  if (!weights.length || weights.some((value) => !Number.isFinite(value) || value < 0) || weights.reduce((a, b) => a + b, 0) <= 0) {
    throw new Error('Human Energy weights must be finite, nonnegative, and have a positive sum');
  }
  const sum = weights.reduce((a, b) => a + b, 0);
  return weights.map((weight) => weight / sum);
}

/** Path A: normalized inputs, weighted T and C, and the unrounded T*C product. */
export function computeHumanEnergy(
  inputs: HumanEnergyInputs,
  truthWeights: TruthWeights = DEFAULT_HUMAN_TRUTH_WEIGHTS,
  consciousnessWeights: ConsciousnessWeights = DEFAULT_HUMAN_CONSCIOUSNESS_WEIGHTS
): { truth: MetricScore; consciousness: MetricScore; energy: MetricScore; details: HumanEnergyDetails; formulaVersion: string } {
  const tw = normalizeHumanWeights(truthWeights), cw = normalizeHumanWeights(consciousnessWeights);
  const aggregate = (keys: HumanEnergyKey[], weights: number[]) => ({
    value: keys.reduce((sum, key, index) => sum + clamp(inputs[key].score) / 100 * weights[index]!, 0),
    confidence: display(keys.reduce((sum, key, index) => sum + clamp(inputs[key].confidence) * weights[index]!, 0)),
  });
  const truth = aggregate(['P', 'W', 'A'], tw);
  const consciousness = aggregate(['In', 'Im', 'Ex', 'M', 'K'], cw);
  const energy = truth.value * consciousness.value;
  const activeKeys = HUMAN_ENERGY_KEYS.filter((key, index) => (index < 3 ? tw[index] : cw[index - 3])! > 0);
  const missingInputs = activeKeys.filter((key) => inputs[key].confidence <= 10);
  return {
    truth: { score: display(truth.value * 100), confidence: truth.confidence },
    consciousness: { score: display(consciousness.value * 100), confidence: consciousness.confidence },
    energy: { score: display(energy * 100), confidence: Math.min(truth.confidence, consciousness.confidence) },
    formulaVersion: HUMAN_ENERGY_VERSION,
    details: { inputs, truthWeights: tw, consciousnessWeights: cw, missingInputs, provisional: true,
      normalizedTruth: truth.value, normalizedConsciousness: consciousness.value, normalizedEnergy: energy },
  };
}
