import type { AppEnv } from '../config/env.js';

export interface PresentationConfig {
  anthropicApiKey: string;
  sonnetModel: string;
  opusModel: string;
  maxSpendUsd?: number;
  pricing: {
    sonnet: { inputPerMtok: number; outputPerMtok: number };
    opus: { inputPerMtok: number; outputPerMtok: number };
  };
}

export function getPresentationConfig(env: AppEnv): PresentationConfig {
  return {
    anthropicApiKey: env.ANTHROPIC_API_KEY.trim(),
    sonnetModel: env.CLAUDE_SONNET_MODEL.trim(),
    opusModel: env.CLAUDE_OPUS_MODEL.trim(),
    maxSpendUsd: env.PRESENTATION_MAX_SPEND_USD,
    pricing: {
      sonnet: {
        inputPerMtok: env.SONNET_INPUT_COST_PER_MTOK,
        outputPerMtok: env.SONNET_OUTPUT_COST_PER_MTOK,
      },
      opus: {
        inputPerMtok: env.OPUS_INPUT_COST_PER_MTOK,
        outputPerMtok: env.OPUS_OUTPUT_COST_PER_MTOK,
      },
    },
  };
}
