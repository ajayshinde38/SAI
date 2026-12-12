import { describe, expect, it } from 'vitest';
import { computeHumanEnergy, HUMAN_ENERGY_KEYS, HumanEnergyDetailsSchema, normalizeHumanWeights, type HumanEnergyInputs } from '../src/logic/humanEnergy.js';

const inputs = (scores: number[], confidence = 80) => Object.fromEntries(
  HUMAN_ENERGY_KEYS.map((key, index) => [key, { score: scores[index]!, confidence }])
) as HumanEnergyInputs;

describe('Human Energy specification, fixed-weight path', () => {
  it('normalizes inputs and multiplies weighted Truth and five-part Consciousness', () => {
    const result = computeHumanEnergy(inputs([80, 70, 90, 60, 80, 70, 50, 40]));
    expect(result.truth).toEqual({ score: 78, confidence: 80 });
    expect(result.consciousness).toEqual({ score: 65, confidence: 80 });
    expect(result.energy).toEqual({ score: 51, confidence: 80 });
    expect(result.details.normalizedEnergy).toBeCloseTo(.507);
    expect(result.details.missingInputs).toEqual([]);
    expect(HumanEnergyDetailsSchema.safeParse(result.details).success).toBe(true);
  });

  it('multiplies unrounded normalized values before rounding the display', () => {
    const result = computeHumanEnergy(inputs([51, 50, 50, 51, 51, 50, 50, 50]));
    expect(result.details.normalizedTruth).toBeCloseTo(.504);
    expect(result.details.normalizedConsciousness).toBeCloseTo(.505);
    expect(result.energy.score).toBe(25); // Multiplying displayed 50 and 51 would incorrectly give 26.
  });

  it('retains neutral priors and reports missing assessments without dropping their weights', () => {
    const data = inputs(Array(8).fill(50), 0);
    data.P = { score: 0, confidence: 80 };
    const result = computeHumanEnergy(data);
    expect(result.truth.score).toBe(30);
    expect(result.details.missingInputs).not.toContain('P');
    expect(result.details.missingInputs).toEqual(['W', 'A', 'In', 'Im', 'Ex', 'M', 'K']);
    expect(result.energy.confidence).toBe(0);
  });

  it('normalizes configurable coefficients and rejects invalid groups', () => {
    expect(normalizeHumanWeights([4, 4, 2])).toEqual([.4, .4, .2]);
    for (const weights of [[], [0, 0], [-1, 2], [NaN, 1], [Infinity, 1]]) {
      expect(() => normalizeHumanWeights(weights)).toThrow();
    }
    const result = computeHumanEnergy(inputs([80, 70, 90, 60, 80, 70, 50, 40]), [1, 0, 0], [0, 0, 0, 1, 0]);
    expect(result.truth.score).toBe(80);
    expect(result.consciousness.score).toBe(50);
    expect(result.energy.score).toBe(40);
  });
});
