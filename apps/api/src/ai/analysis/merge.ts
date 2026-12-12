import {
  computeLifeScore,
  applyLifeScoreModel,
  LIFE_SCORE_VERSION,
  groupMaslow8To5,
  mergeMetric,
  selectWeakChakras,
  type TelemetryLatestResponse,
} from '@sai/shared';
import type { AppEnv } from '../../config/env.js';
import { computeOverallConfidence } from './compute.js';
import { mergeMaslowFactors, scoreMaslowFactors } from './maslow.js';
import { deriveHumanEnergy, mergeHumanEnergyInputs } from './humanEnergy.js';
import { mergeWorldProblem } from './worldProblems.js';

function dedupeStrings(incoming: string[], previous: string[], limit = 5): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of [...incoming, ...previous]) {
    const clean = item.trim();
    const key = clean.toLowerCase();
    if (!clean || seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
    if (out.length >= limit) break;
  }
  return out;
}

/**
 * Merges an incoming single-session snapshot into the previous snapshot using
 * confidence-weighted smoothing, then recomputes Energy, Maslow-5, weak chakras, and Life Score.
 */
export function mergeTelemetrySnapshots(
  previous: TelemetryLatestResponse | null,
  incoming: TelemetryLatestResponse,
  env: AppEnv
): TelemetryLatestResponse {
  if (!previous) {
    return {
      ...applyLifeScoreModel(incoming),
      sessionsAnalyzed: Math.max(1, incoming.sessionsAnalyzed),
    };
  }

  previous = applyLifeScoreModel(previous);
  incoming = applyLifeScoreModel(incoming);

  const world = {
    business: mergeWorldProblem(previous.world.business, incoming.world.business),
    family: mergeWorldProblem(previous.world.family, incoming.world.family),
    friend: mergeWorldProblem(previous.world.friend, incoming.world.friend),
  };

  const maslow8 = {
    physiological: mergeMetric(previous.maslow8.physiological, incoming.maslow8.physiological),
    safety: mergeMetric(previous.maslow8.safety, incoming.maslow8.safety),
    belonging_love: mergeMetric(previous.maslow8.belonging_love, incoming.maslow8.belonging_love),
    esteem: mergeMetric(previous.maslow8.esteem, incoming.maslow8.esteem),
    cognitive: mergeMetric(previous.maslow8.cognitive, incoming.maslow8.cognitive),
    aesthetic: mergeMetric(previous.maslow8.aesthetic, incoming.maslow8.aesthetic),
    self_actualization: mergeMetric(
      previous.maslow8.self_actualization,
      incoming.maslow8.self_actualization
    ),
    transcendence: mergeMetric(previous.maslow8.transcendence, incoming.maslow8.transcendence),
  };

  const maslowFactors = mergeMaslowFactors(previous.maslowFactors, incoming.maslowFactors);
  if (maslowFactors) Object.assign(maslow8, scoreMaslowFactors(maslowFactors).levels);

  const chakraScores = {
    root: mergeMetric(previous.chakras.root, incoming.chakras.root),
    sacral: mergeMetric(previous.chakras.sacral, incoming.chakras.sacral),
    solar_plexus: mergeMetric(previous.chakras.solar_plexus, incoming.chakras.solar_plexus),
    heart: mergeMetric(previous.chakras.heart, incoming.chakras.heart),
    throat: mergeMetric(previous.chakras.throat, incoming.chakras.throat),
    third_eye: mergeMetric(previous.chakras.third_eye, incoming.chakras.third_eye),
    crown: mergeMetric(previous.chakras.crown, incoming.chakras.crown),
  };

  const growth = {
    collectiveIntelligence: mergeMetric(
      previous.growth.collectiveIntelligence,
      incoming.growth.collectiveIntelligence
    ),
    globalConsciousness: mergeMetric(
      previous.growth.globalConsciousness,
      incoming.growth.globalConsciousness
    ),
    balancedThinking: mergeMetric(
      previous.growth.balancedThinking,
      incoming.growth.balancedThinking
    ),
  };

  // Always recompute from the source variables. Averaging E would violate E = T*C.
  if (!incoming.humanEnergy) throw new Error('Recompute the incoming analysis with the Human Energy model before merging');
  const energyRes = deriveHumanEnergy(mergeHumanEnergyInputs(previous.humanEnergy?.inputs, incoming.humanEnergy.inputs, maslow8, chakraScores), env);
  const { truth, consciousness, energy } = energyRes;

  const weakChakras = selectWeakChakras(chakraScores);
  const maslow5 = groupMaslow8To5(maslow8);
  const lifeScore = computeLifeScore({ truth, consciousness, energy }, world);

  const overallConfidence = computeOverallConfidence([
    truth,
    consciousness,
    world.business,
    world.family,
    world.friend,
    ...Object.values(chakraScores),
    ...Object.values(maslow8),
  ]);

  return {
    asOf: incoming.asOf,
    analysisVersion: incoming.analysisVersion,
    formulaVersion: energyRes.formulaVersion,
    humanEnergy: energyRes.details,
    overallConfidence,
    earlyEstimate: overallConfidence < 40 || energyRes.details.missingInputs.length > 0,
    lifeScore,
    lifeScoreVersion: LIFE_SCORE_VERSION,
    worldScoreMeaning: 'problem_severity',
    world,
    karma: { truth, consciousness, energy },
    maslow8,
    ...(maslowFactors ? { maslowFactors } : {}),
    maslow5,
    chakras: {
      ...chakraScores,
      weakChakras,
    },
    growth,
    themes: {
      primary: dedupeStrings(incoming.themes.primary, previous.themes.primary, 5),
      secondary: dedupeStrings(incoming.themes.secondary, previous.themes.secondary, 5),
      blockages: dedupeStrings(incoming.themes.blockages, previous.themes.blockages, 5),
    },
    sessionsAnalyzed: previous.sessionsAnalyzed + 1,
  };
}
