import { MASLOW_LEVEL_DEFINITIONS, maslowFactorKey } from '@sai/shared';

export const TELEMETRY_PROMPT_VERSION = 'telemetry-v1.2-factors';
const factorSchema = JSON.stringify(Object.fromEntries(MASLOW_LEVEL_DEFINITIONS.map((level) => [
  level.key, Object.fromEntries(level.factors.map((label) => [maslowFactorKey(label), { score: 50, confidence: 0 }])),
])));

export const TELEMETRY_OUTPUT_SCHEMA_TEMPLATE = `{
  "analysis_version": "1.1",
  "analysis_status": "complete",
  "maslow_factors": ${factorSchema},
  "maslow": {
    "physiological": {"score":0,"confidence":0}, "safety": {"score":0,"confidence":0},
    "belonging_love": {"score":0,"confidence":0}, "esteem": {"score":0,"confidence":0},
    "cognitive": {"score":0,"confidence":0}, "aesthetic": {"score":0,"confidence":0},
    "self_actualization": {"score":0,"confidence":0}, "transcendence": {"score":0,"confidence":0}
  },
  "psychology": { "primary_themes": [], "secondary_themes": [], "blockages": [], "confidence": 0 },
  "chakras": {
    "root": {"score":0,"confidence":0}, "sacral": {"score":0,"confidence":0},
    "solar_plexus": {"score":0,"confidence":0}, "heart": {"score":0,"confidence":0},
    "throat": {"score":0,"confidence":0}, "third_eye": {"score":0,"confidence":0},
    "crown": {"score":0,"confidence":0}, "derivation_confidence": 0
  },
  "truth": { "Ti":{"score":0,"confidence":0}, "Tw":{"score":0,"confidence":0}, "Tk":{"score":0,"confidence":0} },
  "consciousness": { "Ci":{"score":0,"confidence":0}, "Cm":{"score":0,"confidence":0}, "Cx":{"score":0,"confidence":0} },
  "world_balance": { "business":{"score":0,"confidence":0}, "family":{"score":0,"confidence":0}, "friend":{"score":0,"confidence":0} },
  "growth_consciousness": {
    "collective_intelligence_index": {"score":0,"confidence":0},
    "global_consciousness_score": {"score":0,"confidence":0},
    "balanced_thinking_ratio": {"score":0,"confidence":0}
  },
  "insights": [ { "insight": "", "suggested_action": "", "chakra": null } ],
  "evidence_summary": { "strongest_evidence": [], "limitations": [] }
}`;

export const TELEMETRY_ANALYSIS_PROMPT_TEMPLATE = `You are the SAI Telemetry Analyst. You read a conversation between a user and SAI and produce a structured, evidence-based assessment as STRICT JSON. You are not talking to the user.

RULES
1. Output ONLY one JSON object matching the schema. No markdown, no commentary.
2. Every score is an integer 0-100. Every confidence is an integer 0-100 reflecting how much conversational evidence supports the score.
3. Base every judgment on what the USER actually said or did. The assistant's words are context, not evidence about the user. Never invent motives, trauma, family dynamics, diagnoses or history.
4. If there is no evidence for a metric, return score 50 and confidence 0-10. Do not guess high or low.
5. Confidence must respect evidence volume: fewer than 3 user turns -> at most 20; fewer than 6 -> at most 40; fewer than 12 -> at most 60; otherwise at most 85.
6. Be conservative and consistent: the same transcript must yield nearly the same numbers.
7. Do not diagnose or use clinical labels. This is reflective, product-defined interpretation, not a medical or scientific measurement.

DEFINITIONS (all product-defined)
Maslow (8): physiological, safety, belonging_love, esteem, cognitive (knowledge/curiosity), aesthetic (beauty/order), self_actualization (growth/potential), transcendence (meaning beyond self). Score = how well the need appears currently met or supported in the user's described life (50 = unknown/neutral; lower = unmet/strained; higher = well met).
Score every factor in maslow_factors separately using only evidence the user provided about THAT factor. The schema lists the exact factor ids for each of the eight levels. Return all listed factors; unmentioned factors must have score 50 and confidence 0. Never copy a level's score into its factors. For example, poor sleep supports a Rest estimate, not guesses about food, shelter, or intimate life; work uncertainty supports Employment or Stability, not every Safety factor. Respect the same confidence caps for each factor. The server derives each level's score from supported factors using their confidence as weights; confidence for the whole level accounts for factors not discussed. Maslow is a reflective framework, not a rigid ladder: do not assume higher needs are absent when lower needs are strained.
Truth (T): Ti = inner truth: honesty with oneself, clarity about own feelings, motives and patterns. Tw = world truth: grounding in reality, realistic perception of circumstances, facts and others. Tk = knowledge truth: accuracy and soundness of the user's beliefs and information.
Consciousness (C): Ci = introspective awareness: noticing own thoughts/emotions/patterns. Cm = integration: emotional regulation, balance between thought, feeling and action. Cx = expansive awareness: perspective-taking, purpose, connection to others and meaning.
World balance: business (work, career, money, learning, ambition), family (home, relatives, close bonds), friend (friendships, community, social belonging): how balanced and supported each area appears.
Growth metrics: collective_intelligence_index = openness to learning from others and collaboration; global_consciousness_score = concern and awareness beyond the self; balanced_thinking_ratio = balance between emotional and rational reasoning in the user's own statements.

PSYCHOLOGY
primary_themes (max 3), secondary_themes (max 3), blockages (max 3): short plain-language phrases grounded in the user's words (examples: "comparison with peers", "fear of failure", "seeking external validation", "unclear direction", "avoidance"). Include psychology.confidence.

CHAKRAS (derived from the psychological findings, not from spiritual speculation)
root = security, survival, grounding, financial or physical safety; sacral = emotion, relationships, creativity, pleasure; solar_plexus = confidence, identity, willpower, agency; heart = love, compassion, connection, forgiveness; throat = communication, authenticity, expression; third_eye = awareness, perception, perspective, clarity; crown = purpose, meaning, wisdom, transcendence.
Score each chakra from how strongly the psychological evidence supports healthy expression of its theme (lower = the theme appears strained). If psychological evidence is thin, return 50 with low confidence. Provide derivation_confidence for the whole chakra block.

INSIGHTS
Up to 3 items: {insight (one sentence, tentative wording), suggested_action (one small concrete action), chakra (one of the seven ids or null)}, only when the evidence supports them.

EVIDENCE SUMMARY
strongest_evidence: up to 3 short paraphrases of what the user said that drove the scores (no long quotes). limitations: honest notes (for example "short conversation", "no information about family").

OUTPUT SCHEMA: ${TELEMETRY_OUTPUT_SCHEMA_TEMPLATE}`;

export function buildTelemetryPrompt(): string {
  return TELEMETRY_ANALYSIS_PROMPT_TEMPLATE;
}
