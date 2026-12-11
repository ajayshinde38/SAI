import { clampInt } from './formula.js';

export interface SoulCardMetricInputs {
  ci: number;
  cm: number;
  cx: number;
  thirdEye: number;
  heart: number;
  solarPlexus: number;
  balancedThinkingRatio: number;
}

/**
 * Intuitive Alignment = round(0.35 * Ci + 0.25 * third_eye + 0.20 * heart + 0.20 * Cm)
 */
export function computeIntuitiveAlignment(input: SoulCardMetricInputs): number {
  return clampInt(
    0.35 * input.ci + 0.25 * input.thirdEye + 0.2 * input.heart + 0.2 * input.cm
  );
}

/**
 * Neural Focus = round(0.40 * balanced_thinking_ratio + 0.30 * Cx + 0.30 * solar_plexus)
 */
export function computeNeuralFocus(input: SoulCardMetricInputs): number {
  return clampInt(
    0.4 * input.balancedThinkingRatio + 0.3 * input.cx + 0.3 * input.solarPlexus
  );
}
