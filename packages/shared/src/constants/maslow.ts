export const MASLOW_8_KEYS = [
  'physiological',
  'safety',
  'belonging_love',
  'esteem',
  'cognitive',
  'aesthetic',
  'self_actualization',
  'transcendence',
] as const;

export type Maslow8Key = (typeof MASLOW_8_KEYS)[number];

/** Bottom-to-top order, shared by analysis scoring and the dashboard. */
export const MASLOW_LEVEL_DEFINITIONS = [
  { key: 'physiological', label: 'Biological & Physiological', color: '#9b5cff', factors: ['Air', 'Food', 'Water', 'Physical intimacy', 'Warmth', 'Rest'] },
  { key: 'safety', label: 'Safety', color: '#c56fe7', factors: ['Shelter', 'Security', 'Law', 'Stability', 'Employment'] },
  { key: 'belonging_love', label: 'Belonging & Love', color: '#ec5dba', factors: ['Love', 'Care', 'Relationships', 'Trust', 'Family', 'Friendship'] },
  { key: 'esteem', label: 'Esteem', color: '#ef565e', factors: ['Dignity', 'Independence', 'Status', 'Prestige', 'Confidence'] },
  { key: 'cognitive', label: 'Cognitive', color: '#f38b45', factors: ['Knowledge', 'Understanding', 'Exploration', 'Curiosity'] },
  { key: 'aesthetic', label: 'Aesthetic', color: '#f4cb48', factors: ['Beauty', 'Balance', 'Art', 'Music', 'Nature', 'Form'] },
  { key: 'self_actualization', label: 'Self-Actualization', color: '#69bd7d', factors: ['Personal growth', 'Achieving potential', 'Peak performance'] },
  { key: 'transcendence', label: 'Transcendence', color: '#75b6df', factors: ['Values beyond self', 'Altruism', 'Helping others', 'Society'] },
] as const;

export function maslowFactorKey(label: string): string {
  return label.toLowerCase().replaceAll(' ', '_');
}

export const MASLOW_5_KEYS = [
  'physiological',
  'safety_order',
  'belonging',
  'self_esteem',
  'actualization',
] as const;

export type Maslow5Key = (typeof MASLOW_5_KEYS)[number];
