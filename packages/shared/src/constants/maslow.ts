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

export const MASLOW_5_KEYS = [
  'physiological',
  'safety_order',
  'belonging',
  'self_esteem',
  'actualization',
] as const;

export type Maslow5Key = (typeof MASLOW_5_KEYS)[number];
