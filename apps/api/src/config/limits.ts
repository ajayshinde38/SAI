export const BODY_LIMITS = {
  chat: '100kb',
  default: '1mb',
} as const;

export const RATE_LIMITS = {
  auth: { windowMs: 60_000, max: 10 },
  chat: { windowMs: 60_000, max: 8 },
  analysis: { windowMs: 3_600_000, max: 6 },
  auraHealing: { windowMs: 60_000, max: 30 },
  exportData: { windowMs: 86_400_000, max: 3 },
  default: { windowMs: 60_000, max: 60 },
} as const;

export const LLM_TIMEOUTS_MS = {
  connect: 5_000,
  firstToken: 15_000,
  chatTotal: 90_000,
  analysisTotal: 120_000,
  safetyClassifier: 2_000,
} as const;

export const STAGE_MAX_TOKENS = {
  exploration: 220,
  psychological: 450,
  spiritual: 600,
  integration: 900,
  healing_action: 700,
  follow_up: 450,
} as const;
