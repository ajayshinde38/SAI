import {
  averageEmotionVectors,
  CHAKRA_DEFINITIONS,
  classifyAuraFromEmotions,
  EMOTION_KEYS,
} from '@sai/shared';

const CHAKRA_TO_THEME = {
  root: 'rose',
  sacral: 'gold',
  solar_plexus: 'gold',
  heart: 'emerald',
  throat: 'indigo',
  third_eye: 'violet',
  crown: 'violet',
};

const ARCHETYPE_SUMMARIES = {
  'Radiant Creator': 'Your expression reflects bright positive energy and creative openness.',
  'Serene Heart': 'Calm contentment and warm presence sit at the center of your expression.',
  'Steady Sage': 'Grounded attentiveness and composed emotional balance are most visible.',
  'Quiet Observer': 'Still, reflective poise suggests steady internal observation.',
  'Tender Healer': 'Heightened emotional feeling paired with expressive warmth and vulnerability.',
  'Reflective Dreamer': 'Gentle inward reflection and quiet emotional processing.',
  'Fierce Protector': 'Strong activation and intensity pointing toward personal boundaries and drive.',
  'Smoldering Reformer': 'Quiet tension carrying determination for meaningful change.',
  'Vigilant Seeker': 'Alertness and sensitivity tuned to safety and steadiness.',
  'Gentle Sentinel': 'Cautious stillness calling for grounding and reassurance.',
  'Discerning Alchemist': 'Sharp discernment and an active need for authentic self-expression.',
  'Distant Witness': 'Detached protective clarity seeking honest articulation.',
  'Visionary Healer': 'Heightened curiosity and open wonder toward new possibilities.',
  'Wonder Wanderer': 'Subtle awe and open reflection looking for direction.',
};

export function predictAuraFromFrames(expressionFrames) {
  const averaged = averageEmotionVectors(expressionFrames);
  const result = classifyAuraFromEmotions(averaged);
  const chakraDef = CHAKRA_DEFINITIONS[result.chakra] || CHAKRA_DEFINITIONS.heart;

  const breakdown = EMOTION_KEYS.map((key) => ({
    emotion: key,
    percent: Math.round((result.emotions[key] ?? 0) * 100),
  })).sort((a, b) => b.percent - a.percent);

  return {
    emotions: result.emotions,
    dominantEmotion: result.dominantEmotion,
    energyBand: result.energyBand,
    arousalPercent: Math.round(result.arousalScore * 100),
    archetype: result.archetype,
    chakra: result.chakra,
    chakraName: chakraDef.name,
    frequencyHz: result.frequencyHz,
    themeId: CHAKRA_TO_THEME[result.chakra] || 'violet',
    breakdown,
    summary:
      ARCHETYPE_SUMMARIES[result.archetype] ||
      'A reflective emotional snapshot captured on your device.',
  };
}

export const auraPredictor = {
  predictFromFrames: predictAuraFromFrames,
};
