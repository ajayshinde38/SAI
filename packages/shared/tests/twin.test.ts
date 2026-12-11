import { describe, expect, it } from 'vitest';
import { computeIntuitiveAlignment, computeNeuralFocus } from '../src/index.js';

describe('Digital Twin Soul Card math', () => {
  it('computes Intuitive Alignment = round(0.35*Ci + 0.25*third_eye + 0.20*heart + 0.20*Cm)', () => {
    const score = computeIntuitiveAlignment({
      ci: 80,
      cm: 60,
      cx: 70,
      thirdEye: 84,
      heart: 75,
      solarPlexus: 65,
      balancedThinkingRatio: 72,
    });
    // 0.35*80 (28) + 0.25*84 (21) + 0.20*75 (15) + 0.20*60 (12) = 76
    expect(score).toBe(76);
  });

  it('computes Neural Focus = round(0.40*balanced_thinking_ratio + 0.30*Cx + 0.30*solar_plexus)', () => {
    const score = computeNeuralFocus({
      ci: 80,
      cm: 60,
      cx: 70,
      thirdEye: 84,
      heart: 75,
      solarPlexus: 60,
      balancedThinkingRatio: 85,
    });
    // 0.40*85 (34) + 0.30*70 (21) + 0.30*60 (18) = 73
    expect(score).toBe(73);
  });

  it('clamps extreme inputs cleanly within 0..100', () => {
    expect(
      computeIntuitiveAlignment({
        ci: 150,
        cm: 120,
        cx: 50,
        thirdEye: 110,
        heart: 100,
        solarPlexus: 50,
        balancedThinkingRatio: 50,
      })
    ).toBe(100);
    expect(
      computeNeuralFocus({
        ci: 0,
        cm: 0,
        cx: -20,
        thirdEye: 0,
        heart: 0,
        solarPlexus: 0,
        balancedThinkingRatio: -10,
      })
    ).toBe(0);
  });
});
