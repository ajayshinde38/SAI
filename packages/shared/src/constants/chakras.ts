export const CHAKRA_IDS = [
  'root',
  'sacral',
  'solar_plexus',
  'heart',
  'throat',
  'third_eye',
  'crown',
] as const;

export type ChakraId = (typeof CHAKRA_IDS)[number];

export interface ChakraDefinition {
  id: ChakraId;
  name: string;
  sanskrit: string;
  frequencyHz: number;
  mantra: string;
  element: string;
  color: string;
  glowColor: string;
  themes: readonly string[];
}

export const CHAKRA_DEFINITIONS: Record<ChakraId, ChakraDefinition> = {
  root: {
    id: 'root',
    name: 'Root Chakra',
    sanskrit: 'Muladhara',
    frequencyHz: 396,
    mantra: 'LAM',
    element: 'Earth',
    color: '#DA0807',
    glowColor: '#FF1E27',
    themes: ['security', 'survival', 'grounding', 'financial safety'],
  },
  sacral: {
    id: 'sacral',
    name: 'Sacral Chakra',
    sanskrit: 'Svadhisthana',
    frequencyHz: 417,
    mantra: 'VAM',
    element: 'Water',
    color: '#F45A1C',
    glowColor: '#FF7300',
    themes: ['emotion', 'relationships', 'creativity', 'pleasure'],
  },
  solar_plexus: {
    id: 'solar_plexus',
    name: 'Solar Plexus Chakra',
    sanskrit: 'Manipura',
    frequencyHz: 528,
    mantra: 'RAM',
    element: 'Fire',
    color: '#F49021',
    glowColor: '#FFD700',
    themes: ['confidence', 'identity', 'willpower', 'agency'],
  },
  heart: {
    id: 'heart',
    name: 'Heart Chakra',
    sanskrit: 'Anahata',
    frequencyHz: 639,
    mantra: 'YAM',
    element: 'Air',
    color: '#069140',
    glowColor: '#00FF66',
    themes: ['love', 'compassion', 'connection', 'forgiveness'],
  },
  throat: {
    id: 'throat',
    name: 'Throat Chakra',
    sanskrit: 'Vishuddha',
    frequencyHz: 741,
    mantra: 'HAM',
    element: 'Ether',
    color: '#06A5A8',
    glowColor: '#00E5FF',
    themes: ['communication', 'authenticity', 'expression'],
  },
  third_eye: {
    id: 'third_eye',
    name: 'Third Eye Chakra',
    sanskrit: 'Ajna',
    frequencyHz: 852,
    mantra: 'OM',
    element: 'Light',
    color: '#2F15AE',
    glowColor: '#4B0082',
    themes: ['awareness', 'perception', 'perspective', 'clarity'],
  },
  crown: {
    id: 'crown',
    name: 'Crown Chakra',
    sanskrit: 'Sahasrara',
    frequencyHz: 963,
    mantra: 'OM / silence',
    element: 'Thought',
    color: '#5D10C0',
    glowColor: '#9D00FF',
    themes: ['purpose', 'meaning', 'wisdom', 'transcendence'],
  },
};
