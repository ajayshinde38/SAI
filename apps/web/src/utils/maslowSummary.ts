import { MASLOW_LEVEL_DEFINITIONS, maslowFactorKey } from '@sai/shared';

export interface MaslowLevelMetric {
  score: number;
  confidence: number;
}

export interface MaslowActiveNeed {
  key: string;
  label: string;
  color: string;
  score: number;
  confidence: number;
}

export interface MaslowDominanceSummary {
  hasEvidence: boolean;
  dominantDomain: 'growth' | 'deficiency' | 'none';
  mostConfidentNeed: MaslowActiveNeed | null;
}

const DEFICIENCY_KEYS = new Set(['physiological', 'safety', 'belonging_love', 'esteem']);
const GROWTH_KEYS = new Set(['cognitive', 'aesthetic', 'self_actualization', 'transcendence']);

export function resolveEffectiveMaslow8(
  maslow8?: Record<string, MaslowLevelMetric> | null,
  maslowFactors?: Record<string, Record<string, MaslowLevelMetric>> | null
): Record<string, MaslowLevelMetric> {
  const out: Record<string, MaslowLevelMetric> = {};

  for (const def of MASLOW_LEVEL_DEFINITIONS) {
    const m8 = maslow8?.[def.key];
    const levelFactors = maslowFactors?.[def.key];

    if (levelFactors && typeof levelFactors === 'object') {
      const supported = def.factors
        .map((label) => levelFactors[maslowFactorKey(label)])
        .filter(
          (f): f is MaslowLevelMetric =>
            Boolean(
              f &&
                Number.isFinite(f.score) &&
                Number.isFinite(f.confidence) &&
                f.confidence > 10
            )
        );

      if (supported.length === 0) {
        continue;
      }

      if (m8 && Number.isFinite(m8.score) && Number.isFinite(m8.confidence) && m8.confidence > 0) {
        out[def.key] = { score: m8.score, confidence: m8.confidence };
      } else {
        const avgScore = Math.round(
          supported.reduce((sum, f) => sum + f.score, 0) / supported.length
        );
        const avgConf = Math.round(
          supported.reduce((sum, f) => sum + f.confidence, 0) / def.factors.length
        );
        out[def.key] = { score: avgScore, confidence: avgConf };
      }
      continue;
    }

    if (
      m8 &&
      Number.isFinite(m8.score) &&
      Number.isFinite(m8.confidence) &&
      m8.confidence > 10
    ) {
      out[def.key] = { score: m8.score, confidence: m8.confidence };
    }
  }

  return out;
}

export function summarizeMaslowDominance(
  maslow8?: Record<string, MaslowLevelMetric> | null,
  maslowFactors?: Record<string, Record<string, MaslowLevelMetric>> | null
): MaslowDominanceSummary {
  const effective = resolveEffectiveMaslow8(maslow8, maslowFactors);
  let mostConfidentNeed: MaslowActiveNeed | null = null;

  for (const def of MASLOW_LEVEL_DEFINITIONS) {
    const metric = effective[def.key];
    if (!metric) continue;
    if (!mostConfidentNeed || metric.confidence > mostConfidentNeed.confidence) {
      mostConfidentNeed = {
        key: def.key,
        label: def.label,
        color: def.color,
        score: Math.round(metric.score),
        confidence: Math.round(metric.confidence),
      };
    }
  }

  if (!mostConfidentNeed) {
    return {
      hasEvidence: false,
      dominantDomain: 'none',
      mostConfidentNeed: null,
    };
  }

  const dominantDomain = GROWTH_KEYS.has(mostConfidentNeed.key)
    ? 'growth'
    : DEFICIENCY_KEYS.has(mostConfidentNeed.key)
      ? 'deficiency'
      : 'none';

  return {
    hasEvidence: true,
    dominantDomain,
    mostConfidentNeed,
  };
}
