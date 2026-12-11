export const SUMMARY_PROMPT_VERSION = 'summary-v1';

export const ROLLING_SUMMARY_PROMPT = `Summarize the conversation so far for SAI's future context in at most 180 words, plain text. Include: the user's stated situation (Point A) and desired outcome (Point B) if known; key emotions and recurring themes in the user's own words; insights SAI offered and whether the user agreed; any action suggested and its status; open questions. Do not add interpretations the user did not support; no diagnoses; no invented background. Keep the user's language register.`;
