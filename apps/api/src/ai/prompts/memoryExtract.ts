export const MEMORY_PROMPT_VERSION = 'memory-v1';

export const MEMORY_EXTRACT_PROMPT = `From the recent conversation, extract durable facts the USER voluntarily stated about themselves that would help a future conversation. Output ONLY JSON: {"items":[{"kind":"goal|value|pattern|context|preference","content":"...","confidence":0.0}]}.
Rules: only what the user explicitly said; paraphrase briefly in third person ("Wants to switch careers into design"); never infer or speculate; never include trauma, family conflict details, diagnoses, health conditions, sexual or financial specifics, or anything the user did not clearly choose to share; skip fleeting moods; max 5 items; skip duplicates of the provided existing memory list; if nothing qualifies return {"items":[]}.`;
