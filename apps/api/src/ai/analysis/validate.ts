import {
  capMetricByEvidence,
  clampInt,
  maxConfidenceForUserTurns,
  TelemetryOutputSchema,
  MASLOW_LEVEL_DEFINITIONS,
  maslowFactorKey,
  type MetricScore,
  type TelemetryOutput,
} from '@sai/shared';
import { scoreMaslowFactors } from './maslow.js';
import { validateWorldProblemEvidence } from './worldProblems.js';

function clampMetricCandidate(value: unknown): MetricScore {
  const obj = typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {};
  const rawScore = Number(obj.score);
  const rawConf = Number(obj.confidence);
  return {
    score: Number.isFinite(rawScore) ? clampInt(rawScore, 0, 100) : 50,
    confidence: Number.isFinite(rawConf) ? clampInt(rawConf, 0, 100) : 0,
  };
}

function clampStringList(value: unknown, maxItems: number, maxLen: number): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    .map((item) => item.trim().slice(0, maxLen))
    .slice(0, maxItems);
}

/**
 * Normalizes potentially noisy LLM numeric/array bounds before strict Zod validation.
 */
export function sanitizeTelemetryCandidate(raw: unknown): unknown {
  if (typeof raw !== 'object' || raw === null) return raw;
  const obj = raw as Record<string, unknown>;
  const humanEnergy = obj.human_energy as Record<string, unknown> | undefined;
  const proposedProblems = obj.world_problems as Record<string, Record<string, unknown>> | undefined;
  const factorGroups = obj.maslow_factors as Record<string, Record<string, unknown>> | undefined;
  const factorMetrics = factorGroups && Object.fromEntries(MASLOW_LEVEL_DEFINITIONS.map((level) => [
    level.key, Object.fromEntries(level.factors.map((label) => {
      const key = maslowFactorKey(label);
      return [key, clampMetricCandidate(factorGroups[level.key]?.[key])];
    })),
  ]));
  const maslow = (typeof obj.maslow === 'object' && obj.maslow !== null
    ? obj.maslow
    : {}) as Record<string, unknown>;
  const psychology = (typeof obj.psychology === 'object' && obj.psychology !== null
    ? obj.psychology
    : {}) as Record<string, unknown>;
  const chakras = (typeof obj.chakras === 'object' && obj.chakras !== null
    ? obj.chakras
    : {}) as Record<string, unknown>;
  const truth = (typeof obj.truth === 'object' && obj.truth !== null
    ? obj.truth
    : {}) as Record<string, unknown>;
  const consciousness = (typeof obj.consciousness === 'object' && obj.consciousness !== null
    ? obj.consciousness
    : {}) as Record<string, unknown>;
  const world = (typeof obj.world_balance === 'object' && obj.world_balance !== null
    ? obj.world_balance
    : {}) as Record<string, unknown>;
  const growth = (typeof obj.growth_consciousness === 'object' && obj.growth_consciousness !== null
    ? obj.growth_consciousness
    : {}) as Record<string, unknown>;
  const evidence = (typeof obj.evidence_summary === 'object' && obj.evidence_summary !== null
    ? obj.evidence_summary
    : {}) as Record<string, unknown>;

  const insights = Array.isArray(obj.insights)
    ? obj.insights
        .filter((i): i is Record<string, unknown> => typeof i === 'object' && i !== null)
        .map((i) => ({
          insight: typeof i.insight === 'string' ? i.insight.trim().slice(0, 400) : '',
          suggested_action:
            typeof i.suggested_action === 'string' ? i.suggested_action.trim().slice(0, 300) : '',
          chakra: i.chakra ?? null,
        }))
        .filter((i) => i.insight.length > 0 && i.suggested_action.length > 0)
        .slice(0, 3)
    : [];

  return {
    analysis_version: obj.analysis_version === '1.1' ? '1.1' : '1.0',
    ...(proposedProblems ? { world_problems: Object.fromEntries(['business', 'family', 'friend'].map((key) => [key, {
      ...clampMetricCandidate(proposedProblems[key]), evidence: clampStringList(proposedProblems[key]?.evidence, 3, 300), verified: false,
    }])) } : {}),
    ...(factorMetrics ? { maslow_factors: factorMetrics } : {}),
    ...(humanEnergy ? { human_energy: { P: clampMetricCandidate(humanEnergy.P), Ex: clampMetricCandidate(humanEnergy.Ex) } } : {}),
    analysis_status: obj.analysis_status === 'insufficient_data' ? 'insufficient_data' : 'complete',
    maslow: {
      physiological: clampMetricCandidate(maslow.physiological),
      safety: clampMetricCandidate(maslow.safety),
      belonging_love: clampMetricCandidate(maslow.belonging_love),
      esteem: clampMetricCandidate(maslow.esteem),
      cognitive: clampMetricCandidate(maslow.cognitive),
      aesthetic: clampMetricCandidate(maslow.aesthetic),
      self_actualization: clampMetricCandidate(maslow.self_actualization),
      transcendence: clampMetricCandidate(maslow.transcendence),
    },
    psychology: {
      primary_themes: clampStringList(psychology.primary_themes, 3, 120),
      secondary_themes: clampStringList(psychology.secondary_themes, 3, 120),
      blockages: clampStringList(psychology.blockages, 3, 120),
      confidence: clampInt(Number(psychology.confidence ?? 0), 0, 100),
    },
    chakras: {
      root: clampMetricCandidate(chakras.root),
      sacral: clampMetricCandidate(chakras.sacral),
      solar_plexus: clampMetricCandidate(chakras.solar_plexus),
      heart: clampMetricCandidate(chakras.heart),
      throat: clampMetricCandidate(chakras.throat),
      third_eye: clampMetricCandidate(chakras.third_eye),
      crown: clampMetricCandidate(chakras.crown),
      derivation_confidence: clampInt(Number(chakras.derivation_confidence ?? 0), 0, 100),
    },
    truth: {
      Ti: clampMetricCandidate(truth.Ti),
      Tw: clampMetricCandidate(truth.Tw),
      Tk: clampMetricCandidate(truth.Tk),
    },
    consciousness: {
      Ci: clampMetricCandidate(consciousness.Ci),
      Cm: clampMetricCandidate(consciousness.Cm),
      Cx: clampMetricCandidate(consciousness.Cx),
    },
    world_balance: {
      business: clampMetricCandidate(world.business),
      family: clampMetricCandidate(world.family),
      friend: clampMetricCandidate(world.friend),
    },
    growth_consciousness: {
      collective_intelligence_index: clampMetricCandidate(growth.collective_intelligence_index),
      global_consciousness_score: clampMetricCandidate(growth.global_consciousness_score),
      balanced_thinking_ratio: clampMetricCandidate(growth.balanced_thinking_ratio),
    },
    insights,
    evidence_summary: {
      strongest_evidence: clampStringList(evidence.strongest_evidence, 3, 300),
      limitations: clampStringList(evidence.limitations, 5, 300),
    },
  };
}

export function validateAndCapTelemetry(raw: unknown, userTurns: number, userMessages: string[] = []): TelemetryOutput {
  const parsed = TelemetryOutputSchema.parse(sanitizeTelemetryCandidate(raw));
  const confCap = maxConfidenceForUserTurns(userTurns);
  const factors = parsed.maslow_factors ? scoreMaslowFactors(parsed.maslow_factors, userTurns) : null;

  return {
    analysis_version: parsed.analysis_version,
    world_problems: validateWorldProblemEvidence(parsed.world_problems, userTurns, userMessages),
    analysis_status: userTurns < 3 ? 'insufficient_data' : parsed.analysis_status,
    ...(factors ? { maslow_factors: factors.factors } : {}),
    ...(parsed.human_energy ? { human_energy: {
      P: capMetricByEvidence(parsed.human_energy.P, userTurns),
      Ex: capMetricByEvidence(parsed.human_energy.Ex, userTurns),
    } } : {}),
    maslow: factors?.levels ?? {
      physiological: capMetricByEvidence(parsed.maslow.physiological, userTurns),
      safety: capMetricByEvidence(parsed.maslow.safety, userTurns),
      belonging_love: capMetricByEvidence(parsed.maslow.belonging_love, userTurns),
      esteem: capMetricByEvidence(parsed.maslow.esteem, userTurns),
      cognitive: capMetricByEvidence(parsed.maslow.cognitive, userTurns),
      aesthetic: capMetricByEvidence(parsed.maslow.aesthetic, userTurns),
      self_actualization: capMetricByEvidence(parsed.maslow.self_actualization, userTurns),
      transcendence: capMetricByEvidence(parsed.maslow.transcendence, userTurns),
    },
    psychology: {
      primary_themes: parsed.psychology.primary_themes.slice(0, 3),
      secondary_themes: parsed.psychology.secondary_themes.slice(0, 3),
      blockages: parsed.psychology.blockages.slice(0, 3),
      confidence: clampInt(parsed.psychology.confidence, 0, confCap),
    },
    chakras: {
      root: capMetricByEvidence(parsed.chakras.root, userTurns),
      sacral: capMetricByEvidence(parsed.chakras.sacral, userTurns),
      solar_plexus: capMetricByEvidence(parsed.chakras.solar_plexus, userTurns),
      heart: capMetricByEvidence(parsed.chakras.heart, userTurns),
      throat: capMetricByEvidence(parsed.chakras.throat, userTurns),
      third_eye: capMetricByEvidence(parsed.chakras.third_eye, userTurns),
      crown: capMetricByEvidence(parsed.chakras.crown, userTurns),
      derivation_confidence: clampInt(parsed.chakras.derivation_confidence, 0, confCap),
    },
    truth: {
      Ti: capMetricByEvidence(parsed.truth.Ti, userTurns),
      Tw: capMetricByEvidence(parsed.truth.Tw, userTurns),
      Tk: capMetricByEvidence(parsed.truth.Tk, userTurns),
    },
    consciousness: {
      Ci: capMetricByEvidence(parsed.consciousness.Ci, userTurns),
      Cm: capMetricByEvidence(parsed.consciousness.Cm, userTurns),
      Cx: capMetricByEvidence(parsed.consciousness.Cx, userTurns),
    },
    world_balance: {
      business: capMetricByEvidence(parsed.world_balance.business, userTurns),
      family: capMetricByEvidence(parsed.world_balance.family, userTurns),
      friend: capMetricByEvidence(parsed.world_balance.friend, userTurns),
    },
    growth_consciousness: {
      collective_intelligence_index: capMetricByEvidence(
        parsed.growth_consciousness.collective_intelligence_index,
        userTurns
      ),
      global_consciousness_score: capMetricByEvidence(
        parsed.growth_consciousness.global_consciousness_score,
        userTurns
      ),
      balanced_thinking_ratio: capMetricByEvidence(
        parsed.growth_consciousness.balanced_thinking_ratio,
        userTurns
      ),
    },
    insights: parsed.insights.slice(0, 3),
    evidence_summary: {
      strongest_evidence: parsed.evidence_summary.strongest_evidence.slice(0, 3),
      limitations: parsed.evidence_summary.limitations.slice(0, 5),
    },
  };
}
