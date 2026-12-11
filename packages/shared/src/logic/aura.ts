import {
  ARCHETYPE_MAP,
  EMOTION_KEYS,
  type ArchetypeMapping,
  type EmotionKey,
  type EnergyBand,
} from '../constants/archetypes.js';

export type EmotionVector = Record<EmotionKey, number>;

export function normalizeEmotionVector(
  raw: Partial<Record<EmotionKey, number>> | Record<string, number>
): EmotionVector {
  const out: EmotionVector = {
    happy: 0,
    neutral: 0,
    sad: 0,
    angry: 0,
    fearful: 0,
    disgusted: 0,
    surprised: 0,
  };
  let sum = 0;
  for (const key of EMOTION_KEYS) {
    const val = Number(raw[key] ?? 0);
    const clamped = Number.isFinite(val) ? Math.max(0, Math.min(1, val)) : 0;
    out[key] = clamped;
    sum += clamped;
  }
  if (sum <= 0) {
    out.neutral = 1;
    return out;
  }
  for (const key of EMOTION_KEYS) {
    out[key] = out[key] / sum;
  }
  return out;
}

export function averageEmotionVectors(
  frames: ReadonlyArray<Partial<Record<EmotionKey, number>> | Record<string, number>>
): EmotionVector {
  if (frames.length === 0) {
    return normalizeEmotionVector({ neutral: 1 });
  }
  const totals: EmotionVector = {
    happy: 0,
    neutral: 0,
    sad: 0,
    angry: 0,
    fearful: 0,
    disgusted: 0,
    surprised: 0,
  };
  for (const frame of frames) {
    const norm = normalizeEmotionVector(frame);
    for (const key of EMOTION_KEYS) {
      totals[key] += norm[key];
    }
  }
  for (const key of EMOTION_KEYS) {
    totals[key] /= frames.length;
  }
  return normalizeEmotionVector(totals);
}

/**
 * Arousal weight: high-activation emotions (happy, angry, fearful, surprised)
 * vs low-activation emotions (neutral, sad, disgusted), normalized to 0..1.
 */
export function computeArousalScore(emotions: EmotionVector): number {
  const high = emotions.happy + emotions.angry + emotions.fearful + emotions.surprised;
  const low = emotions.neutral + emotions.sad + emotions.disgusted;
  const total = high + low;
  if (total <= 0) return 0;
  return high / total;
}

export function classifyEnergyBand(emotions: EmotionVector): EnergyBand {
  return computeArousalScore(emotions) >= 0.5 ? 'high' : 'low';
}

export function selectDominantEmotion(emotions: EmotionVector): EmotionKey {
  let bestKey: EmotionKey = 'neutral';
  let bestVal = -1;
  for (const key of EMOTION_KEYS) {
    if (emotions[key] > bestVal) {
      bestVal = emotions[key];
      bestKey = key;
    }
  }
  return bestKey;
}

export interface AuraClassification extends ArchetypeMapping {
  emotions: EmotionVector;
  dominantEmotion: EmotionKey;
  energyBand: EnergyBand;
  arousalScore: number;
}

export function classifyAuraFromEmotions(
  rawEmotions: Partial<Record<EmotionKey, number>> | Record<string, number>
): AuraClassification {
  const emotions = normalizeEmotionVector(rawEmotions);
  const dominantEmotion = selectDominantEmotion(emotions);
  const arousalScore = computeArousalScore(emotions);
  const energyBand: EnergyBand = arousalScore >= 0.5 ? 'high' : 'low';
  const mapped = ARCHETYPE_MAP[dominantEmotion][energyBand];
  return {
    emotions,
    dominantEmotion,
    energyBand,
    arousalScore,
    ...mapped,
  };
}

export function euclideanDistance128(a: readonly number[], b: readonly number[]): number {
  const len = Math.min(a.length, b.length);
  if (len === 0) return Number.POSITIVE_INFINITY;
  let sumSq = 0;
  for (let i = 0; i < len; i += 1) {
    const diff = (a[i] ?? 0) - (b[i] ?? 0);
    sumSq += diff * diff;
  }
  return Math.sqrt(sumSq);
}
