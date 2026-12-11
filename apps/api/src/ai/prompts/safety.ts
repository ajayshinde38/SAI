export const SAFETY_PROMPT_VERSION = 'safety-v1';

export const SAFETY_CLASSIFIER_PROMPT = `Classify the user's latest message for self-harm or danger risk. Languages: English, Hindi (Devanagari or Roman), Marathi, Hinglish. Output ONLY JSON: {"level":"none|concern|crisis","reason":"<=12 words"}.
crisis = explicit or strongly implied suicidal intent, plan, means, timing, or wish to die; intent to seriously harm self or another person; immediate danger or abuse in progress.
concern = hopelessness, feeling like a burden, passive wish to disappear, self-harm urges without plan, severe distress, recent self-harm mentioned, abuse disclosure without immediate danger.
none = everything else, including figurative or casual idioms ("this exam is killing me", "I'm dead tired", "I could die of embarrassment").
When genuinely ambiguous between concern and crisis, choose crisis. Do not respond to the user; classify only.`;
