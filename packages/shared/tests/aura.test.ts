import { describe, expect, it } from 'vitest';
import {
  ARCHETYPE_MAP,
  averageEmotionVectors,
  classifyAuraFromEmotions,
  classifyEnergyBand,
  computeArousalScore,
  EMOTION_KEYS,
  euclideanDistance128,
} from '../src/index.js';

describe('Aura classification & arousal helpers', () => {
  it('averages multiple expression frames cleanly and defaults empty frames to neutral', () => {
    const empty = averageEmotionVectors([]);
    expect(empty.neutral).toBe(1);

    const avg = averageEmotionVectors([
      { happy: 0.8, neutral: 0.2 },
      { happy: 0.4, neutral: 0.6 },
    ]);
    expect(avg.happy).toBeCloseTo(0.6, 4);
    expect(avg.neutral).toBeCloseTo(0.4, 4);
  });

  it('computes arousal and high/low energy bands deterministically', () => {
    const calm = {
      happy: 0.1,
      neutral: 0.7,
      sad: 0.1,
      angry: 0.0,
      fearful: 0.0,
      disgusted: 0.05,
      surprised: 0.05,
    };
    expect(computeArousalScore(calm)).toBeCloseTo(0.15, 2);
    expect(classifyEnergyBand(calm)).toBe('low');

    const energized = {
      happy: 0.55,
      neutral: 0.3,
      sad: 0.0,
      angry: 0.0,
      fearful: 0.0,
      disgusted: 0.0,
      surprised: 0.15,
    };
    expect(computeArousalScore(energized)).toBeCloseTo(0.7, 2);
    expect(classifyEnergyBand(energized)).toBe('high');
  });

  it('maps all 7 emotions x 2 energy bands deterministically to the 14 archetypes', () => {
    for (const emotion of EMOTION_KEYS) {
      // High energy variant: dominant emotion >= 0.45 plus high-arousal secondary cues
      const isLowClass = emotion === 'neutral' || emotion === 'sad' || emotion === 'disgusted';
      const highRes = classifyAuraFromEmotions({
        surprised: isLowClass ? 0.28 : 0.1,
        happy: isLowClass ? 0.25 : emotion === 'happy' ? 0.7 : 0.1,
        [emotion]: 0.46,
      });
      expect(highRes.dominantEmotion).toBe(emotion);
      expect(highRes.energyBand).toBe('high');
      expect(highRes.archetype).toBe(ARCHETYPE_MAP[emotion].high.archetype);

      // Low energy variant: arousal < 0.5 while emotion remains dominant
      const lowRes = classifyAuraFromEmotions(
        isLowClass
          ? { neutral: 0.2, sad: 0.2, disgusted: 0.2, [emotion]: 0.4 }
          : { neutral: 0.32, sad: 0.32, [emotion]: 0.36 }
      );
      expect(lowRes.dominantEmotion).toBe(emotion);
      expect(lowRes.energyBand).toBe('low');
      expect(lowRes.archetype).toBe(ARCHETYPE_MAP[emotion].low.archetype);
    }
  });

  it('computes 128-D Euclidean face distance properly', () => {
    const a = Array.from({ length: 128 }, () => 0.2);
    const b = Array.from({ length: 128 }, () => 0.2);
    const c = Array.from({ length: 128 }, () => 0.5);
    expect(euclideanDistance128(a, b)).toBe(0);
    expect(euclideanDistance128(a, c)).toBeGreaterThan(0.6);
  });
});
