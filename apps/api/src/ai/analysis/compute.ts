import {
  clampInt,
  computeEnergy,
  computeLifeScore,
  computeWeightedMetric,
  groupMaslow8To5,
  selectWeakChakras,
  type MetricScore,
  type TelemetryLatestResponse,
  type TelemetryOutput,
} from '@sai/shared';
import type { AppEnv } from '../../config/env.js';

export interface DerivedKarma {
  truth: MetricScore;
  consciousness: MetricScore;
  energy: MetricScore;
  formulaVersion: string;
}

export function computeOverallConfidence(metrics: MetricScore[]): number {
  if (metrics.length === 0) return 0;
  const sum = metrics.reduce((acc, item) => acc + item.confidence, 0);
  return clampInt(sum / metrics.length, 0, 100);
}

export function computeDerivedMetrics(
  validated: TelemetryOutput,
  env: AppEnv,
  asOfIso = new Date().toISOString(),
  sessionsAnalyzed = 1
): TelemetryLatestResponse {
  const truth = computeWeightedMetric(
    [validated.truth.Ti, validated.truth.Tw, validated.truth.Tk],
    env.TRUTH_WEIGHTS
  );
  const consciousness = computeWeightedMetric(
    [validated.consciousness.Ci, validated.consciousness.Cm, validated.consciousness.Cx],
    env.CONSCIOUSNESS_WEIGHTS
  );
  const energyRes = computeEnergy(truth, consciousness, env.ENERGY_FORMULA);
  const energy: MetricScore = {
    score: energyRes.score,
    confidence: energyRes.confidence,
  };

  const chakraScores = {
    root: validated.chakras.root,
    sacral: validated.chakras.sacral,
    solar_plexus: validated.chakras.solar_plexus,
    heart: validated.chakras.heart,
    throat: validated.chakras.throat,
    third_eye: validated.chakras.third_eye,
    crown: validated.chakras.crown,
  };

  const weakChakras = selectWeakChakras(chakraScores);
  const maslow5 = groupMaslow8To5(validated.maslow);
  const lifeScore = computeLifeScore(
    energy,
    validated.world_balance,
    validated.maslow,
    env.LIFE_SCORE_WEIGHTS
  );

  const overallConfidence = computeOverallConfidence([
    truth,
    consciousness,
    validated.world_balance.business,
    validated.world_balance.family,
    validated.world_balance.friend,
    ...Object.values(chakraScores),
    ...Object.values(validated.maslow),
  ]);

  return {
    asOf: asOfIso,
    analysisVersion: validated.analysis_version,
    formulaVersion: energyRes.formulaVersion,
    overallConfidence,
    earlyEstimate: overallConfidence < 40,
    lifeScore,
    world: {
      business: validated.world_balance.business,
      family: validated.world_balance.family,
      friend: validated.world_balance.friend,
    },
    karma: {
      truth,
      consciousness,
      energy,
    },
    maslow8: validated.maslow,
    ...(validated.maslow_factors ? { maslowFactors: validated.maslow_factors } : {}),
    maslow5,
    chakras: {
      ...chakraScores,
      weakChakras,
    },
    growth: {
      collectiveIntelligence: validated.growth_consciousness.collective_intelligence_index,
      globalConsciousness: validated.growth_consciousness.global_consciousness_score,
      balancedThinking: validated.growth_consciousness.balanced_thinking_ratio,
    },
    themes: {
      primary: validated.psychology.primary_themes,
      secondary: validated.psychology.secondary_themes,
      blockages: validated.psychology.blockages,
    },
    sessionsAnalyzed,
  };
}
