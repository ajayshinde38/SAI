import { describe, expect, it } from 'vitest';
import {
  capMetricByEvidence,
  computeEnergy,
  computeLifeScore,
  computeWeightedMetric,
  groupMaslow8To5,
  mergeMetric,
  selectWeakChakras,
  TelemetryOutputSchema,
} from '../src/index.js';

describe('formula module', () => {
  it('computes Truth and Consciousness weighted metrics with rounding and clamping', () => {
    const res = computeWeightedMetric(
      [
        { score: 80, confidence: 60 },
        { score: 70, confidence: 50 },
        { score: 60, confidence: 40 },
      ],
      [1, 1, 1]
    );
    expect(res).toEqual({ score: 70, confidence: 50 });

    const edge = computeWeightedMetric(
      [
        { score: 100, confidence: 100 },
        { score: 0, confidence: 0 },
        { score: 50, confidence: 50 },
      ],
      [2, 1, 1]
    );
    expect(edge).toEqual({ score: 63, confidence: 63 });
  });

  it('computes Energy in sum and product modes using min confidence', () => {
    const T = { score: 80, confidence: 70 };
    const C = { score: 60, confidence: 45 };

    expect(computeEnergy(T, C, 'sum')).toEqual({
      score: 70,
      confidence: 45,
      formulaVersion: 'sum-v1',
    });

    expect(computeEnergy(T, C, 'product')).toEqual({
      score: 48,
      confidence: 45,
      formulaVersion: 'product-v1',
    });
  });

  it('caps confidence by user turn count and forces neutral prior when no evidence', () => {
    expect(capMetricByEvidence({ score: 90, confidence: 80 }, 2)).toEqual({
      score: 90,
      confidence: 20,
    });
    expect(capMetricByEvidence({ score: 90, confidence: 80 }, 5)).toEqual({
      score: 90,
      confidence: 40,
    });
    expect(capMetricByEvidence({ score: 90, confidence: 80 }, 11)).toEqual({
      score: 90,
      confidence: 60,
    });
    expect(capMetricByEvidence({ score: 90, confidence: 99 }, 15)).toEqual({
      score: 90,
      confidence: 85,
    });
    expect(capMetricByEvidence({ score: 15, confidence: 5 }, 15)).toEqual({
      score: 50,
      confidence: 5,
    });
  });

  it('selects up to 3 weak chakras only when score < 45 and confidence >= 40', () => {
    const weak = selectWeakChakras({
      root: { score: 30, confidence: 50 },
      sacral: { score: 20, confidence: 39 }, // confidence too low
      solar_plexus: { score: 44, confidence: 40 },
      heart: { score: 45, confidence: 80 }, // score not < 45
      throat: { score: 25, confidence: 60 },
      third_eye: { score: 35, confidence: 70 },
      crown: { score: 80, confidence: 80 },
    });
    expect(weak).toEqual(['throat', 'root', 'third_eye']);
  });

  it('groups Maslow 8 scores into 5 dashboard pyramid levels', () => {
    const grouped = groupMaslow8To5({
      physiological: { score: 80, confidence: 50 },
      safety: { score: 70, confidence: 50 },
      belonging_love: { score: 60, confidence: 40 },
      esteem: { score: 55, confidence: 45 },
      cognitive: { score: 80, confidence: 60 },
      aesthetic: { score: 60, confidence: 40 },
      self_actualization: { score: 70, confidence: 50 },
      transcendence: { score: 50, confidence: 30 },
    });

    expect(grouped.physiological).toEqual({ score: 80, confidence: 50 });
    expect(grouped.safety_order).toEqual({ score: 70, confidence: 50 });
    expect(grouped.belonging).toEqual({ score: 60, confidence: 40 });
    expect(grouped.self_esteem).toEqual({ score: 55, confidence: 45 });
    expect(grouped.actualization).toEqual({ score: 65, confidence: 45 });
  });

  it('computes confidence-weighted Life Score and merges snapshots', () => {
    const E = { score: 70, confidence: 50 };
    const world = {
      business: { score: 80, confidence: 60 },
      family: { score: 60, confidence: 60 },
      friend: { score: 70, confidence: 60 },
    };
    const maslow = {
      physiological: { score: 80, confidence: 80 },
      safety: { score: 60, confidence: 20 },
      belonging_love: { score: 50, confidence: 0 },
      esteem: { score: 50, confidence: 0 },
      cognitive: { score: 50, confidence: 0 },
      aesthetic: { score: 50, confidence: 0 },
      self_actualization: { score: 50, confidence: 0 },
      transcendence: { score: 50, confidence: 0 },
    };

    // E=70 (0.5*70=35), worldMean=70 (0.25*70=17.5), maslowWeighted=(80*80+60*20)/100=76 (0.25*76=19) -> 71.5 -> 72
    expect(computeLifeScore(E, world, maslow, [0.5, 0.25, 0.25])).toBe(72);

    const merged = mergeMetric({ score: 60, confidence: 40 }, { score: 80, confidence: 40 });
    expect(merged).toEqual({ score: 70, confidence: 60 });
  });

  it('validates telemetry output contract strictly', () => {
    const sample = {
      analysis_version: '1.0' as const,
      analysis_status: 'complete' as const,
      maslow: {
        physiological: { score: 70, confidence: 50 },
        safety: { score: 65, confidence: 50 },
        belonging_love: { score: 60, confidence: 45 },
        esteem: { score: 55, confidence: 40 },
        cognitive: { score: 75, confidence: 55 },
        aesthetic: { score: 60, confidence: 30 },
        self_actualization: { score: 68, confidence: 45 },
        transcendence: { score: 62, confidence: 35 },
      },
      psychology: {
        primary_themes: ['seeking clarity'],
        secondary_themes: [],
        blockages: ['fear of judgment'],
        confidence: 55,
      },
      chakras: {
        root: { score: 65, confidence: 45 },
        sacral: { score: 60, confidence: 40 },
        solar_plexus: { score: 52, confidence: 50 },
        heart: { score: 70, confidence: 50 },
        throat: { score: 42, confidence: 55 },
        third_eye: { score: 74, confidence: 50 },
        crown: { score: 68, confidence: 40 },
        derivation_confidence: 50,
      },
      truth: {
        Ti: { score: 70, confidence: 50 },
        Tw: { score: 65, confidence: 45 },
        Tk: { score: 68, confidence: 40 },
      },
      consciousness: {
        Ci: { score: 72, confidence: 50 },
        Cm: { score: 64, confidence: 45 },
        Cx: { score: 66, confidence: 40 },
      },
      world_balance: {
        business: { score: 60, confidence: 50 },
        family: { score: 70, confidence: 45 },
        friend: { score: 65, confidence: 40 },
      },
      growth_consciousness: {
        collective_intelligence_index: { score: 68, confidence: 45 },
        global_consciousness_score: { score: 64, confidence: 40 },
        balanced_thinking_ratio: { score: 70, confidence: 50 },
      },
      insights: [
        {
          insight: 'Notice when external approval shapes your choices.',
          suggested_action: 'Write one honest intention before speaking tomorrow.',
          chakra: 'throat' as const,
        },
      ],
      evidence_summary: {
        strongest_evidence: ['Expressed hesitation speaking up at work'],
        limitations: ['Limited family context'],
      },
    };

    expect(TelemetryOutputSchema.parse(sample)).toEqual(sample);
  });
});
