export const CM_FORMULA_VERSION = 'v1.0.0';

export const CM_E_QUALIFICATION =
  'E is a model score defined by Next Archer. It is not a validated measurement of consciousness, ability, or mental health.';

export const CM_TRIANGLE_EXAGGERATION_NOTE =
  'Triangle position applies a factor of 3 weight exaggeration (w = max(0, 1/3 + 3 * (v / sum(v) - 1/3))) to highlight small differences between Theory, Practical, and Tutorial percentages.';

export const CM_THEMES = {
  light: {
    background: '#f3f5fa',
    card: '#ffffff',
    text: '#17193a',
    muted: '#4b5075',
    border: '#d4d9ea',
    theory: '#c2347a',
    practical: '#0a8f8a',
    tutorial: '#c07a00',
  },
  dark: {
    background: '#12132b',
    card: '#1b1d3c',
    text: '#eef0ff',
    muted: '#aab0d6',
    border: '#2f335e',
    theory: '#ff7ab8',
    practical: '#3fd6cc',
    tutorial: '#ffc14d',
  },
} as const;

export type CourseType = 'TH' | 'PR' | 'TUT';

export interface CmEInputs {
  ti: number | null | undefined;
  tw: number | null | undefined;
  tk: number | null | undefined;
  ci: number | null | undefined;
  cm: number | null | undefined;
  cx: number | null | undefined;
}

export interface CmEScoreResult {
  truth: number | null;
  consciousness: number | null;
  eValue: number | null;
  formulaVersion: string;
  isComplete: boolean;
}

export function validateCmEInput(name: string, val: number | null | undefined): number | null {
  if (val === null || val === undefined) return null;
  if (!Number.isFinite(val) || val < 0 || val > 100) {
    throw new Error(`E input '${name}' must be between 0 and 100, got ${val}.`);
  }
  return val;
}

export function calculateConsciousnessMapE(inputs: CmEInputs): CmEScoreResult {
  const ti = validateCmEInput('ti', inputs.ti);
  const tw = validateCmEInput('tw', inputs.tw);
  const tk = validateCmEInput('tk', inputs.tk);
  const ci = validateCmEInput('ci', inputs.ci);
  const cm = validateCmEInput('cm', inputs.cm);
  const cx = validateCmEInput('cx', inputs.cx);

  if (ti === null || tw === null || tk === null || ci === null || cm === null || cx === null) {
    return {
      truth: null,
      consciousness: null,
      eValue: null,
      formulaVersion: CM_FORMULA_VERSION,
      isComplete: false,
    };
  }

  const truth = Number(((ti + tw + tk) / 300).toFixed(6));
  const consciousness = Number(((ci + cm + cx) / 300).toFixed(6));
  const eValue = Number((truth * consciousness * 100).toFixed(4));

  return {
    truth,
    consciousness,
    eValue,
    formulaVersion: CM_FORMULA_VERSION,
    isComplete: true,
  };
}

export const CM_TRIANGLE_CORNERS: Record<CourseType, readonly [number, number]> = {
  TH: [0.5, 0.08],
  PR: [0.12, 0.88],
  TUT: [0.88, 0.88],
};

export interface TrianglePositionResult {
  available: boolean;
  x: number | null;
  y: number | null;
  dominantType: CourseType | null;
  weights: Record<CourseType, number> | null;
}

export function calculateTrianglePosition(
  theoryPct: number | null | undefined,
  practicalPct: number | null | undefined,
  tutorialPct: number | null | undefined,
): TrianglePositionResult {
  if (
    theoryPct === null || theoryPct === undefined ||
    practicalPct === null || practicalPct === undefined ||
    tutorialPct === null || tutorialPct === undefined
  ) {
    return { available: false, x: null, y: null, dominantType: null, weights: null };
  }

  if (theoryPct < 0 || practicalPct < 0 || tutorialPct < 0) {
    return { available: false, x: null, y: null, dominantType: null, weights: null };
  }

  const total = theoryPct + practicalPct + tutorialPct;
  if (!Number.isFinite(total) || total <= 0) {
    return { available: false, x: null, y: null, dominantType: null, weights: null };
  }

  const rawTh = Math.max(0, 1 / 3 + 3 * (theoryPct / total - 1 / 3));
  const rawPr = Math.max(0, 1 / 3 + 3 * (practicalPct / total - 1 / 3));
  const rawTut = Math.max(0, 1 / 3 + 3 * (tutorialPct / total - 1 / 3));
  const wSum = rawTh + rawPr + rawTut;

  if (wSum <= 0) {
    return { available: false, x: null, y: null, dominantType: null, weights: null };
  }

  const wTh = rawTh / wSum;
  const wPr = rawPr / wSum;
  const wTut = rawTut / wSum;

  const x = wTh * CM_TRIANGLE_CORNERS.TH[0] + wPr * CM_TRIANGLE_CORNERS.PR[0] + wTut * CM_TRIANGLE_CORNERS.TUT[0];
  const y = wTh * CM_TRIANGLE_CORNERS.TH[1] + wPr * CM_TRIANGLE_CORNERS.PR[1] + wTut * CM_TRIANGLE_CORNERS.TUT[1];

  let dominantType: CourseType = 'TH';
  if (practicalPct > theoryPct && practicalPct >= tutorialPct) {
    dominantType = 'PR';
  } else if (tutorialPct > theoryPct && tutorialPct > practicalPct) {
    dominantType = 'TUT';
  }

  return {
    available: true,
    x: Number(x.toFixed(6)),
    y: Number(y.toFixed(6)),
    dominantType,
    weights: {
      TH: Number(wTh.toFixed(6)),
      PR: Number(wPr.toFixed(6)),
      TUT: Number(wTut.toFixed(6)),
    },
  };
}

export interface RankInputRecord {
  studentId: number;
  sgpa: number | null | undefined;
  averagePercentage: number;
}

/**
 * Compute tied academic ranks for a cohort.
 * Uses SGPA when all records in the cohort have SGPA; otherwise falls back to
 * averagePercentage across the whole cohort so ranks remain comparable.
 * Equal ranking values share the same rank (standard competition ranking: 1, 1, 3).
 * Never ranks by E.
 */
export function computeAcademicRanks(records: readonly RankInputRecord[]): Map<number, number> {
  const ranks = new Map<number, number>();
  if (records.length === 0) return ranks;

  const useSgpa = records.every((r) => r.sgpa !== null && r.sgpa !== undefined && Number.isFinite(r.sgpa));
  const keyed = records.map((r) => ({
    studentId: r.studentId,
    score: Number((useSgpa ? Number(r.sgpa) : r.averagePercentage).toFixed(6)),
  }));
  keyed.sort((a, b) => b.score - a.score);

  let lastScore: number | null = null;
  let lastRank = 0;
  keyed.forEach((item, index) => {
    if (lastScore === null || item.score < lastScore) {
      lastRank = index + 1;
      lastScore = item.score;
    }
    ranks.set(item.studentId, lastRank);
  });

  return ranks;
}

export function computeMedian(values: readonly number[]): number | null {
  const valid = values.filter((v) => Number.isFinite(v)).sort((a, b) => a - b);
  if (valid.length === 0) return null;
  const mid = Math.floor(valid.length / 2);
  if (valid.length % 2 === 1) {
    return Number(valid[mid]!.toFixed(2));
  }
  return Number(((valid[mid - 1]! + valid[mid]!) / 2).toFixed(2));
}

export type BrainRegionId = 'neocortex' | 'prefrontal' | 'innovation' | 'spontaneity';

export interface ChakraAuraItem {
  id: 'root' | 'sacral' | 'solar_plexus' | 'heart' | 'throat' | 'third_eye' | 'crown';
  name: string;
  sanskrit: string;
  color: string;
  score: number;
  domainLabel: string;
}

export interface PsychologicalNeedProfile {
  needCategory: 'Growth Need' | 'Deficiency Need';
  dominantMaslowKey:
    | 'physiological'
    | 'safety'
    | 'belonging_love'
    | 'esteem'
    | 'cognitive'
    | 'aesthetic'
    | 'self_actualization'
    | 'transcendence';
  dominantNeedName: string;
  explanation: string;
}

export interface BrainAuraProfile {
  neocortexMathSimplicity: number | null;
  prefrontalLanguageEq: number | null;
  innovationAi: number | null;
  spontaneityViva: number | null;
  dominantRegion: BrainRegionId;
  dominantRegionLabel: string;
  dominantAuraType: CourseType;
  dominantAuraLabel: string;
  chakras: ChakraAuraItem[];
  dominantChakra: ChakraAuraItem;
  psychological: PsychologicalNeedProfile;
  interpretationNote: string;
}

export function computeBrainAuraProfile(params: {
  mathPct: number | null;
  englishPct: number | null;
  aiPct: number | null;
  vivaPrPct: number | null;
  dominantType: CourseType | null;
  averagePct?: number | null;
  tutorialPct?: number | null;
}): BrainAuraProfile {
  const math = params.mathPct ?? 0;
  const eng = params.englishPct ?? 0;
  const ai = params.aiPct ?? 0;
  const viva = params.vivaPrPct ?? 0;
  const tut = params.tutorialPct ?? eng;
  const avg = params.averagePct ?? Number(((math + eng + ai + viva) / 4).toFixed(2));

  const scores: Array<{ id: BrainRegionId; label: string; val: number }> = [
    { id: 'neocortex', label: 'Neocortex (Math • Simplicity)', val: math },
    { id: 'prefrontal', label: 'Prefrontal Lobes (Languages • EQ)', val: eng },
    { id: 'innovation', label: 'Associative Cortex (AI • Innovation)', val: ai },
    { id: 'spontaneity', label: 'Motor / Viva (Practical • Spontaneity)', val: viva },
  ];
  scores.sort((a, b) => b.val - a.val);
  const top = scores[0]!;
  const auraType: CourseType = params.dominantType ?? 'TH';
  const auraLabels: Record<CourseType, string> = {
    TH: 'Theory Aura (Analytical & Conceptual)',
    PR: 'Practical Aura (Applied & Spontaneous)',
    TUT: 'Tutorial Aura (Reflective & Expressive)',
  };

  const clampScore = (n: number) => Math.max(0, Math.min(100, Number(n.toFixed(1))));
  const minDomain = Math.min(math || avg, eng || avg, ai || avg, viva || avg);
  const chakras: ChakraAuraItem[] = [
    { id: 'root', name: 'Root Chakra', sanskrit: 'Muladhara', color: '#DA0807', score: clampScore(minDomain), domainLabel: 'Foundation & Consistency' },
    { id: 'sacral', name: 'Sacral Chakra', sanskrit: 'Svadhisthana', color: '#F45A1C', score: clampScore((ai + viva) / 2), domainLabel: 'Creative Flow & Applied Drive' },
    { id: 'solar_plexus', name: 'Solar Plexus Chakra', sanskrit: 'Manipura', color: '#F49021', score: clampScore((math + avg) / 2), domainLabel: 'Analytical Agency & Discipline' },
    { id: 'heart', name: 'Heart Chakra', sanskrit: 'Anahata', color: '#069140', score: clampScore((eng + tut) / 2), domainLabel: 'EQ & Interpersonal Harmony' },
    { id: 'throat', name: 'Throat Chakra', sanskrit: 'Vishuddha', color: '#06A5A8', score: clampScore((eng + viva) / 2), domainLabel: 'Expression & Viva Spontaneity' },
    { id: 'third_eye', name: 'Third Eye Chakra', sanskrit: 'Ajna', color: '#4F46E5', score: clampScore((ai + math) / 2), domainLabel: 'Pattern Insight & Innovation' },
    { id: 'crown', name: 'Crown Chakra', sanskrit: 'Sahasrara', color: '#8B5CF6', score: clampScore(avg), domainLabel: 'Collective Synthesis' },
  ];
  const dominantChakra = [...chakras].sort((a, b) => b.score - a.score)[0]!;

  // Psychological Maslow Deficiency vs Growth Need determination
  let psychological: PsychologicalNeedProfile;
  if (minDomain < 55) {
    psychological = {
      needCategory: 'Deficiency Need',
      dominantMaslowKey: 'safety',
      dominantNeedName: 'Safety & Foundational Stability (Deficiency Need)',
      explanation: `Minimum domain score (${minDomain.toFixed(1)}%) indicates a foundational Deficiency Need for structured academic grounding before higher-order synthesis.`,
    };
  } else if (eng < 68 || tut < 68) {
    psychological = {
      needCategory: 'Deficiency Need',
      dominantMaslowKey: 'belonging_love',
      dominantNeedName: 'Belonging & Expressive Confidence (Deficiency Need)',
      explanation: `Language/Tutorial engagement (${eng.toFixed(1)}%) highlights a Deficiency Need in communicative confidence and peer resonance.`,
    };
  } else if (avg < 76) {
    psychological = {
      needCategory: 'Deficiency Need',
      dominantMaslowKey: 'esteem',
      dominantNeedName: 'Esteem & Mastery Recognition (Deficiency Need)',
      explanation: `Overall performance (${avg.toFixed(1)}%) reflects an active Deficiency Need for mastery validation and academic esteem.`,
    };
  } else if (ai >= 84 && ai >= math) {
    psychological = {
      needCategory: 'Growth Need',
      dominantMaslowKey: 'aesthetic',
      dominantNeedName: 'Aesthetic & Innovative Synthesis (Growth Need)',
      explanation: `Strong AI/innovation index (${ai.toFixed(1)}%) reflects an active Growth Need for creative synthesis and exploratory problem-solving.`,
    };
  } else if (avg >= 84 && minDomain >= 74) {
    psychological = {
      needCategory: 'Growth Need',
      dominantMaslowKey: 'self_actualization',
      dominantNeedName: 'Self-Actualization & Integrative Mastery (Growth Need)',
      explanation: `Balanced high achievement (${avg.toFixed(1)}% across domains) indicates a dominant Growth Need for self-actualization.`,
    };
  } else {
    psychological = {
      needCategory: 'Growth Need',
      dominantMaslowKey: 'cognitive',
      dominantNeedName: 'Cognitive Exploration & Understanding (Growth Need)',
      explanation: `Solid analytical foundation (${avg.toFixed(1)}%) supports an active Growth Need for deeper cognitive exploration.`,
    };
  }

  return {
    neocortexMathSimplicity: params.mathPct,
    prefrontalLanguageEq: params.englishPct,
    innovationAi: params.aiPct,
    spontaneityViva: params.vivaPrPct,
    dominantRegion: top.id,
    dominantRegionLabel: top.label,
    dominantAuraType: auraType,
    dominantAuraLabel: auraLabels[auraType],
    chakras,
    dominantChakra,
    psychological,
    interpretationNote:
      'Experimental Consciousness Computing mapping for educational exploration only; not a clinical, neurological, or ability assessment.',
  };
}
