import { describe, expect, it } from 'vitest';
import {
  CM_FORMULA_VERSION,
  calculateConsciousnessMapE,
  calculateTrianglePosition,
  computeAcademicRanks,
  computeBrainAuraProfile,
  computeMedian,
} from '../src/logic/consciousnessMap.js';

describe('Consciousness Map calculations', () => {
  it('computes required reference example (80,70,60,90,80,70 -> 0.70, 0.80, 56.0)', () => {
    const res = calculateConsciousnessMapE({
      ti: 80,
      tw: 70,
      tk: 60,
      ci: 90,
      cm: 80,
      cx: 70,
    });
    expect(res.isComplete).toBe(true);
    expect(res.truth).toBeCloseTo(0.7, 6);
    expect(res.consciousness).toBeCloseTo(0.8, 6);
    expect(res.eValue).toBeCloseTo(56.0, 4);
    expect(res.formulaVersion).toBe(CM_FORMULA_VERSION);
  });

  it('returns null E when any input is missing', () => {
    const res = calculateConsciousnessMapE({
      ti: 80,
      tw: 70,
      tk: 60,
      ci: 90,
      cm: 80,
      cx: null,
    });
    expect(res.isComplete).toBe(false);
    expect(res.truth).toBeNull();
    expect(res.consciousness).toBeNull();
    expect(res.eValue).toBeNull();
  });

  it('rejects out-of-range E inputs', () => {
    expect(() =>
      calculateConsciousnessMapE({ ti: -1, tw: 70, tk: 60, ci: 90, cm: 80, cx: 70 }),
    ).toThrow();
    expect(() =>
      calculateConsciousnessMapE({ ti: 80, tw: 101, tk: 60, ci: 90, cm: 80, cx: 70 }),
    ).toThrow();
  });

  it('handles zero-sum or missing triangle inputs gracefully', () => {
    const zero = calculateTrianglePosition(0, 0, 0);
    expect(zero.available).toBe(false);
    expect(zero.x).toBeNull();
    expect(zero.y).toBeNull();

    const missing = calculateTrianglePosition(80, null, 70);
    expect(missing.available).toBe(false);
  });

  it('shares academic rank on ties and falls back on mixed SGPA', () => {
    const tied = computeAcademicRanks([
      { studentId: 1, sgpa: 9.2, averagePercentage: 88 },
      { studentId: 2, sgpa: 9.2, averagePercentage: 87 },
      { studentId: 3, sgpa: 8.5, averagePercentage: 81 },
    ]);
    expect(tied.get(1)).toBe(1);
    expect(tied.get(2)).toBe(1);
    expect(tied.get(3)).toBe(3);

    const mixed = computeAcademicRanks([
      { studentId: 1, sgpa: 9.0, averagePercentage: 80 },
      { studentId: 2, sgpa: null, averagePercentage: 90 },
    ]);
    expect(mixed.get(2)).toBe(1);
    expect(mixed.get(1)).toBe(2);
  });

  it('computes exact medians and maps brain-aura profile', () => {
    expect(computeMedian([10, 90, 50])).toBe(50);
    expect(computeMedian([10, 20, 40, 100])).toBe(30);
    expect(computeMedian([])).toBeNull();

    const profile = computeBrainAuraProfile({
      mathPct: 92,
      englishPct: 78,
      aiPct: 85,
      vivaPrPct: 80,
      dominantType: 'TH',
    });
    expect(profile.dominantRegion).toBe('neocortex');
    expect(profile.dominantAuraType).toBe('TH');
    expect(profile.chakras).toHaveLength(7);
    expect(profile.psychological.needCategory).toBe('Growth Need');
  });
});
