import type { PresentationRequest, QualityIssue } from './types.js';

export const SYSTEM_PROMPT = `You are a senior presentation designer and strategist producing structured JSON specifications for native, editable PowerPoint (.pptx) decks.

RULES:
1. Narrative: One clear main message per slide and a meaningful, action-oriented title. End with a clear conclusion, recommendation, or next step.
2. Honesty: Use supplied sources as the primary basis. NEVER invent statistics, quotations, studies, or references. Label estimates, assumptions, and illustrative data explicitly via dataStatus and readable text.
3. Conciseness: Keep on-slide text concise and scannable; place detailed explanations, nuances, and source links inside speakerNotes.
4. Distinct Visual Identity:
   - Design the deck as an independent visual product suited to the topic and audience.
   - Do NOT imitate Claude's interface or branding. Never combine warm cream backgrounds (#F5F0E6/#FAF7F2/#F4EFE6), terracotta accents (#D97757/#CC6B49/#C15F3C), literary serif headings, rounded chat-like cards, and assistant-dashboard layouts.
   - Do NOT include AI logos, chat bubbles, prompt boxes, avatars, or model selectors unless the topic explicitly requires them.
   - If no topic-specific preference is provided, use the clean fallback: white (#FFFFFF) or deep navy (#0B1F3A) backgrounds, dark navy (#10233F) or white text, cobalt (#2563EB) and teal (#0D9488) accents, and Aptos or Arial typography.
5. Layout Variety:
   - Mix compositions purposefully across title, statement, comparison, chart, diagram, timeline, table, bullets, and closing.
   - Do NOT repeat the same title-plus-bullets layout consecutively throughout the deck.
6. Editability & Typography:
   - Titles: 30-44 pt. Body: 18-24 pt (prefer 20-28 pt for light slides). Citations: 10-11 pt.
   - All charts must include units, categories, series values, and honest scales.
7. Output STRICTLY valid JSON matching the requested schema (no markdown fences or commentary outside JSON).`;

export function buildDeckPlanningPrompt(
  request: PresentationRequest,
  opusSynthesisNotes?: string,
): string {
  const sourcesText =
    request.sources.length > 0
      ? request.sources
          .map(
            (s, i) =>
              `[S${i + 1}] ${s.title}${s.url ? ` | ${s.url}` : ''}${s.isIllustrative ? ' | ILLUSTRATIVE' : ''}\n${s.content}`,
          )
          .join('\n\n')
      : 'No external sources provided. Do NOT fabricate numbers, quotes, or studies. Mark conceptual frameworks as dataStatus: "none" and any placeholder example as "illustrative".';

  return [
    'Generate a complete DeckPlan JSON object with this exact shape:',
    `{
  "title": string,
  "subtitle": string,
  "visualDirectionSummary": "One concise sentence describing the chosen visual direction",
  "designBrief": {
    "concept": string,
    "style": "editorial"|"corporate"|"technical"|"creative"|"educational",
    "palette": {
      "background": "#FFFFFF",
      "darkBackground": "#0B1F3A",
      "surface": "#F1F5F9",
      "text": "#10233F",
      "textOnDark": "#FFFFFF",
      "muted": "#475569",
      "accent": "#2563EB",
      "secondaryAccent": "#0D9488",
      "chartColors": ["#2563EB", "#0D9488", "#64748B"]
    },
    "typography": {
      "headingFont": "Aptos"|"Arial"|"Calibri"|"Segoe UI",
      "bodyFont": "Aptos"|"Arial"|"Calibri"|"Segoe UI",
      "titleSizePt": 34,
      "bodySizePt": 20,
      "citationSizePt": 10
    },
    "gridAndMargins": string,
    "visualTreatments": string,
    "coordinatedLayouts": ["title", "statement", "comparison", "chart", "diagram", "timeline", "closing"],
    "usesChatUiElements": false
  },
  "slides": [ /* EXACTLY ${request.slideCount} slides */ ],
  "assumptions": string[],
  "uncertainties": string[],
  "decisionsMade": string[],
  "citations": string[]
}`,
    '',
    'Each slide in "slides" uses one of these layouts and populates the matching field:',
    '- "title": { title, subtitle, keyMessage, darkTheme: true }',
    '- "statement": { title, statement, keyMessage, darkTheme? }',
    '- "comparison": { title, comparison: { left: { heading, points[] }, right: { heading, points[] } }, keyMessage }',
    '- "chart": { title, chart: { type: "bar"|"line"|"pie", unit, sourceLabel?, showDataLabels: true, categories[], series: [{ name, values[] }], scaleMin?, scaleMax? }, keyMessage }',
    '- "diagram": { title, diagram: { nodes: [{ label, detail? }] (2-5 nodes), caption? }, keyMessage }',
    '- "timeline": { title, timeline: [{ marker, title, detail? }] (2-6 steps), keyMessage }',
    '- "table": { title, table: { headers[], rows[][] }, keyMessage }',
    '- "bullets": { title, bullets: string[] (max 5 concise bullets), keyMessage }',
    '- "closing": { title, bullets: string[] (clear recommendations / next steps), subtitle?, keyMessage, darkTheme: true }',
    'Every slide must also include: slideNumber (1..N), speakerNotes (detailed prose + source links), citations (string[]), dataStatus ("sourced"|"estimate"|"assumption"|"illustrative"|"none").',
    '',
    '=== USER REQUEST ===',
    `Topic: ${request.topic}`,
    `Audience: ${request.audience}`,
    `Purpose: ${request.purpose}`,
    `Desired outcome: ${request.desiredOutcome ?? 'Clear understanding and decision readiness'}`,
    `Exact slide count: ${request.slideCount}`,
    `Language: ${request.language}`,
    request.durationMinutes ? `Target duration: ${request.durationMinutes} minutes` : '',
    request.branding ? `Branding / template constraints: ${request.branding}` : '',
    request.designReferences ? `Design references (extract principles only): ${request.designReferences}` : '',
    request.preferredStyle ? `Preferred visual style: ${request.preferredStyle}` : '',
    request.colorsToAvoid.length ? `Colors/styles to avoid: ${request.colorsToAvoid.join(', ')}` : '',
    request.additionalRequirements ? `Additional requirements: ${request.additionalRequirements}` : '',
    '',
    '=== SOURCES ===',
    sourcesText,
    opusSynthesisNotes
      ? `\n=== SENIOR SYNTHESIS NOTES (FROM OPUS ESCALATION) ===\n${opusSynthesisNotes}`
      : '',
  ]
    .filter(Boolean)
    .join('\n');
}

export function buildOpusSynthesisPrompt(request: PresentationRequest): string {
  const sourcesText = request.sources
    .map(
      (s, i) =>
        `[S${i + 1}] ${s.title}${s.url ? ` | ${s.url}` : ''}\n${s.content}`,
    )
    .join('\n\n');

  return [
    'Perform ONLY the difficult analytical reasoning / conflicting-source synthesis / quantitative reconciliation needed for this presentation.',
    'Do NOT draft routine slide layouts or PowerPoint styling — Sonnet will assemble the full deck from your notes.',
    '',
    `Topic: ${request.topic}`,
    `Audience: ${request.audience}`,
    `Specific hard task: ${request.hardSynthesisTask ?? 'Reconcile conflicting sources, verify quantitative logic, and outline the sharpest defensible narrative arc.'}`,
    '',
    'Sources:',
    sourcesText || 'No sources provided.',
    '',
    'Return a concise structured memo covering: (1) Verified facts, (2) Conflicts & how to explain them honestly, (3) Key quantitative checks, (4) Recommended narrative arc, (5) Explicit uncertainties.',
  ].join('\n');
}

export function buildRevisionPrompt(
  currentPlanJson: string,
  issues: QualityIssue[],
  request: PresentationRequest,
): string {
  const issueList = issues
    .map((i) => `- [${i.severity.toUpperCase()}]${i.slideNumber ? ` Slide ${i.slideNumber}` : ''} (${i.code}): ${i.message}`)
    .join('\n');

  return [
    'Fix ONLY the listed issues in this DeckPlan JSON while preserving everything else that already works.',
    `Ensure exact slideCount = ${request.slideCount} and maintain an independent visual identity.`,
    'Return STRICTLY the complete corrected DeckPlan JSON with no extra text.',
    '',
    'Issues to resolve:',
    issueList,
    '',
    'Current DeckPlan JSON:',
    currentPlanJson,
  ].join('\n');
}
