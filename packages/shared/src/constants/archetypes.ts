import type { ChakraId } from './chakras.js';

export const EMOTION_KEYS = [
  'happy',
  'neutral',
  'sad',
  'angry',
  'fearful',
  'disgusted',
  'surprised',
] as const;

export type EmotionKey = (typeof EMOTION_KEYS)[number];
export type EnergyBand = 'high' | 'low';

export interface ArchetypeMapping {
  archetype: string;
  chakra: ChakraId;
  frequencyHz: number;
}

export const ARCHETYPE_MAP: Record<EmotionKey, Record<EnergyBand, ArchetypeMapping>> = {
  happy: {
    high: { archetype: 'Radiant Creator', chakra: 'heart', frequencyHz: 639 },
    low: { archetype: 'Serene Heart', chakra: 'heart', frequencyHz: 639 },
  },
  neutral: {
    high: { archetype: 'Steady Sage', chakra: 'third_eye', frequencyHz: 852 },
    low: { archetype: 'Quiet Observer', chakra: 'third_eye', frequencyHz: 852 },
  },
  sad: {
    high: { archetype: 'Tender Healer', chakra: 'sacral', frequencyHz: 417 },
    low: { archetype: 'Reflective Dreamer', chakra: 'heart', frequencyHz: 639 },
  },
  angry: {
    high: { archetype: 'Fierce Protector', chakra: 'solar_plexus', frequencyHz: 528 },
    low: { archetype: 'Smoldering Reformer', chakra: 'solar_plexus', frequencyHz: 528 },
  },
  fearful: {
    high: { archetype: 'Vigilant Seeker', chakra: 'root', frequencyHz: 396 },
    low: { archetype: 'Gentle Sentinel', chakra: 'root', frequencyHz: 396 },
  },
  disgusted: {
    high: { archetype: 'Discerning Alchemist', chakra: 'throat', frequencyHz: 741 },
    low: { archetype: 'Distant Witness', chakra: 'throat', frequencyHz: 741 },
  },
  surprised: {
    high: { archetype: 'Visionary Healer', chakra: 'crown', frequencyHz: 963 },
    low: { archetype: 'Wonder Wanderer', chakra: 'crown', frequencyHz: 963 },
  },
};
