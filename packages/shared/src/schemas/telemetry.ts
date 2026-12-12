import { z } from 'zod';
import { CHAKRA_IDS } from '../constants/chakras.js';
import { MASLOW_8_KEYS } from '../constants/maslow.js';
import { HumanEnergyDetailsSchema } from '../logic/humanEnergy.js';

export const MetricScoreSchema = z
  .object({
    score: z.number().int().min(0).max(100),
    confidence: z.number().int().min(0).max(100),
  })
  .strict();

export type MetricScore = z.infer<typeof MetricScoreSchema>;
export const WorldProblemMetricSchema = MetricScoreSchema.extend({
  evidence: z.array(z.string().min(1).max(300)).max(3).optional(),
  verified: z.boolean().optional(),
  reportedSeverity: z.number().int().min(0).max(100).optional(),
  evidenceCount: z.number().int().min(0).optional(),
}).strict();
export const WorldProblemsSchema = z.object({
  business: WorldProblemMetricSchema, family: WorldProblemMetricSchema, friend: WorldProblemMetricSchema,
}).strict();
export const MaslowFactorsSchema = z.record(z.enum(MASLOW_8_KEYS), z.record(MetricScoreSchema));
export type MaslowFactors = z.infer<typeof MaslowFactorsSchema>;

export const TelemetryOutputSchema = z
  .object({
    analysis_version: z.enum(['1.0', '1.1']),
    analysis_status: z.enum(['complete', 'insufficient_data']),
    maslow_factors: MaslowFactorsSchema.optional(),
    human_energy: z.object({ P: MetricScoreSchema, Ex: MetricScoreSchema }).strict().optional(),
    world_problems: WorldProblemsSchema.optional(),
    maslow: z
      .object({
        physiological: MetricScoreSchema,
        safety: MetricScoreSchema,
        belonging_love: MetricScoreSchema,
        esteem: MetricScoreSchema,
        cognitive: MetricScoreSchema,
        aesthetic: MetricScoreSchema,
        self_actualization: MetricScoreSchema,
        transcendence: MetricScoreSchema,
      })
      .strict(),
    psychology: z
      .object({
        primary_themes: z.array(z.string().max(120)).max(5),
        secondary_themes: z.array(z.string().max(120)).max(5),
        blockages: z.array(z.string().max(120)).max(5),
        confidence: z.number().int().min(0).max(100),
      })
      .strict(),
    chakras: z
      .object({
        root: MetricScoreSchema,
        sacral: MetricScoreSchema,
        solar_plexus: MetricScoreSchema,
        heart: MetricScoreSchema,
        throat: MetricScoreSchema,
        third_eye: MetricScoreSchema,
        crown: MetricScoreSchema,
        derivation_confidence: z.number().int().min(0).max(100),
      })
      .strict(),
    truth: z
      .object({
        Ti: MetricScoreSchema,
        Tw: MetricScoreSchema,
        Tk: MetricScoreSchema,
      })
      .strict(),
    consciousness: z
      .object({
        Ci: MetricScoreSchema,
        Cm: MetricScoreSchema,
        Cx: MetricScoreSchema,
      })
      .strict(),
    world_balance: z
      .object({
        business: MetricScoreSchema,
        family: MetricScoreSchema,
        friend: MetricScoreSchema,
      })
      .strict(),
    growth_consciousness: z
      .object({
        collective_intelligence_index: MetricScoreSchema,
        global_consciousness_score: MetricScoreSchema,
        balanced_thinking_ratio: MetricScoreSchema,
      })
      .strict(),
    insights: z
      .array(
        z
          .object({
            insight: z.string().min(1).max(400),
            suggested_action: z.string().min(1).max(300),
            chakra: z.enum(CHAKRA_IDS).nullable(),
          })
          .strict()
      )
      .max(3),
    evidence_summary: z
      .object({
        strongest_evidence: z.array(z.string().max(300)).max(5),
        limitations: z.array(z.string().max(300)).max(5),
      })
      .strict(),
  })
  .strict();

export type TelemetryOutput = z.infer<typeof TelemetryOutputSchema>;

export const TelemetryLatestResponseSchema = z
  .object({
    asOf: z.string(),
    analysisVersion: z.string(),
    formulaVersion: z.string(),
    humanEnergy: HumanEnergyDetailsSchema.optional(),
    overallConfidence: z.number().int().min(0).max(100),
    earlyEstimate: z.boolean(),
    lifeScore: z.number().int().min(0).max(100),
    lifeScoreVersion: z.string().optional(),
    worldScoreMeaning: z.literal('problem_severity').optional(),
    world: WorldProblemsSchema,
    karma: z.object({
      truth: MetricScoreSchema,
      consciousness: MetricScoreSchema,
      energy: MetricScoreSchema,
    }),
    maslow8: TelemetryOutputSchema.shape.maslow,
    maslowFactors: MaslowFactorsSchema.optional(),
    maslow5: z.object({
      physiological: MetricScoreSchema,
      safety_order: MetricScoreSchema,
      belonging: MetricScoreSchema,
      self_esteem: MetricScoreSchema,
      actualization: MetricScoreSchema,
    }),
    chakras: z.object({
      root: MetricScoreSchema,
      sacral: MetricScoreSchema,
      solar_plexus: MetricScoreSchema,
      heart: MetricScoreSchema,
      throat: MetricScoreSchema,
      third_eye: MetricScoreSchema,
      crown: MetricScoreSchema,
      weakChakras: z.array(z.enum(CHAKRA_IDS)).max(3),
    }),
    growth: z.object({
      collectiveIntelligence: MetricScoreSchema,
      globalConsciousness: MetricScoreSchema,
      balancedThinking: MetricScoreSchema,
    }),
    themes: z.object({
      primary: z.array(z.string()),
      secondary: z.array(z.string()),
      blockages: z.array(z.string()),
    }),
    sessionsAnalyzed: z.number().int().min(0),
  })
  .strict();

export type TelemetryLatestResponse = z.infer<typeof TelemetryLatestResponseSchema>;
