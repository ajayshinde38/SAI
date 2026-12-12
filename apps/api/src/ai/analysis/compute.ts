import {
  clampInt,
  computeLifeScore,
  LIFE_SCORE_VERSION,
  evidenceBackedWorldProblems,
  groupMaslow8To5,
  selectWeakChakras,
  type MetricScore,
  type TelemetryLatestResponse,
  type TelemetryOutput,
} from '@sai/shared';
import type { AppEnv } from '../../config/env.js';
import { createHumanEnergyInputs, deriveHumanEnergy } from './humanEnergy.js';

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
  const energyRes = deriveHumanEnergy(createHumanEnergyInputs(validated, validated.maslow, chakraScores), env);
  const { truth, consciousness, energy } = energyRes;
  const world = evidenceBackedWorldProblems(validated.world_problems);
  const lifeScore = computeLifeScore({ truth, consciousness, energy }, world);

  const overallConfidence = computeOverallConfidence([
    truth,
    consciousness,
    world.business,
    world.family,
    world.friend,
    ...Object.values(chakraScores),
    ...Object.values(validated.maslow),
  ]);

  return {
    asOf: asOfIso,
    analysisVersion: validated.analysis_version,
    formulaVersion: energyRes.formulaVersion,
    humanEnergy: energyRes.details,
    overallConfidence,
    earlyEstimate: overallConfidence < 40 || energyRes.details.missingInputs.length > 0,
    lifeScore,
    lifeScoreVersion: LIFE_SCORE_VERSION,
    worldScoreMeaning: 'problem_severity',
    world,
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
