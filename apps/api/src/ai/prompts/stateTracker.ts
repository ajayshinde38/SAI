export const STATE_TRACKER_VERSION = 'state-v1';

export const STATE_TRACKER_PROMPT = `You track the state of a reflective conversation between a user and SAI. Read the latest messages and the previous state, then output ONLY JSON:

{
  "evidence_level": 0-3,
  "emotions": ["..."], "recurring_themes": ["..."], "maslow_candidates": ["..."],
  "hypotheses": [{"text":"...","confidence":0.0}],
  "psych_blockage": {"text":"...","confidence":0.0},
  "chakra_candidate": {"id": "root|sacral|solar_plexus|heart|throat|third_eye|crown|null", "confidence":0.0, "theme":"..."},
  "ready_for_five_part": true|false,
  "user_accepted_insight": true|false,
  "practice_given": true|false,
  "next_question_focus": "..."
}

Rules: base everything on what the USER said. evidence_level: 0 nothing concrete; 1 surface problem + emotion; 2 behaviours/patterns/needs visible; 3 repeated pattern confirmed in the user's own words plus values/identity signals. Raise confidence only with new supporting evidence; lower it when contradicted. Never invent trauma, family dynamics or motives. chakra_candidate may be set only if psych_blockage.confidence >= 0.6, and derives from the psychological blockage. ready_for_five_part = true when evidence_level >= 3 or the user clearly asks for guidance/advice and enough context exists. user_accepted_insight = true when the user agrees with or builds on a reflected insight. Keep lists short (max 4 each). Output JSON only.`;
