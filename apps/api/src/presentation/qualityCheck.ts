import type { DeckPlan, PresentationRequest, QualityIssue, QualityReport } from './types.js';

const CREAM_COLORS = new Set(['f5f0e6', 'faf7f2', 'f4efe6', 'fbf8f3', 'f7f3eb', 'ede6da']);
const TERRACOTTA_COLORS = new Set(['d97757', 'cc6b49', 'c15f3c', 'da7756', 'c96442', 'b85c38']);
const SERIF_FONTS = ['serif', 'georgia', 'garamond', 'tiempos', 'newsreader', 'merriweather', 'playfair'];

function normalizeHex(hex: string): string {
  return hex.replace('#', '').toLowerCase();
}

export function runQualityChecks(plan: DeckPlan, request: PresentationRequest): QualityReport {
  const issues: QualityIssue[] = [];

  // 1. Slide count consistency
  if (plan.slides.length !== request.slideCount) {
    issues.push({
      severity: 'error',
      code: 'SLIDE_COUNT_MISMATCH',
      message: `Expected ${request.slideCount} slides, got ${plan.slides.length}.`,
    });
  }

  // 2. Sequential numbering and required speaker notes / titles
  plan.slides.forEach((slide, idx) => {
    if (slide.slideNumber !== idx + 1) {
      issues.push({
        severity: 'warning',
        code: 'SLIDE_NUMBER_SEQUENCE',
        slideNumber: slide.slideNumber,
        message: `Slide at index ${idx} has slideNumber=${slide.slideNumber}; expected ${idx + 1}.`,
      });
    }
    if (!slide.speakerNotes || slide.speakerNotes.trim().length < 20) {
      issues.push({
        severity: 'warning',
        code: 'MISSING_SPEAKER_NOTES',
        slideNumber: slide.slideNumber,
        message: 'Speaker notes are missing or too brief for supporting context.',
      });
    }
    if (slide.title.length > 90) {
      issues.push({
        severity: 'warning',
        code: 'TITLE_TOO_LONG',
        slideNumber: slide.slideNumber,
        message: `Title is ${slide.title.length} chars; shorten to prevent wrapping/overflow.`,
      });
    }

    // 3. Layout payload completeness & editability checks
    if (slide.layout === 'chart') {
      if (!slide.chart) {
        issues.push({
          severity: 'error',
          code: 'MISSING_CHART_DATA',
          slideNumber: slide.slideNumber,
          message: 'Chart layout requires native chart data.',
        });
      } else {
        if (!slide.chart.unit.trim()) {
          issues.push({
            severity: 'error',
            code: 'CHART_MISSING_UNIT',
            slideNumber: slide.slideNumber,
            message: 'Chart must specify measurement units.',
          });
        }
        for (const s of slide.chart.series) {
          if (s.values.length !== slide.chart.categories.length) {
            issues.push({
              severity: 'error',
              code: 'CHART_SERIES_LENGTH_MISMATCH',
              slideNumber: slide.slideNumber,
              message: `Series "${s.name}" has ${s.values.length} values for ${slide.chart.categories.length} categories.`,
            });
          }
        }
      }
    }

    if (slide.layout === 'comparison' && !slide.comparison) {
      issues.push({
        severity: 'error',
        code: 'MISSING_COMPARISON_DATA',
        slideNumber: slide.slideNumber,
        message: 'Comparison layout requires left and right columns.',
      });
    }

    if (slide.layout === 'diagram' && (!slide.diagram || slide.diagram.nodes.length < 2)) {
      issues.push({
        severity: 'error',
        code: 'MISSING_DIAGRAM_NODES',
        slideNumber: slide.slideNumber,
        message: 'Diagram layout requires 2-5 editable nodes.',
      });
    }

    if (slide.layout === 'timeline' && (!slide.timeline || slide.timeline.length < 2)) {
      issues.push({
        severity: 'error',
        code: 'MISSING_TIMELINE_STEPS',
        slideNumber: slide.slideNumber,
        message: 'Timeline layout requires 2-6 steps.',
      });
    }

    if (slide.layout === 'table' && !slide.table) {
      issues.push({
        severity: 'error',
        code: 'MISSING_TABLE_DATA',
        slideNumber: slide.slideNumber,
        message: 'Table layout requires headers and rows.',
      });
    }

    if (slide.layout === 'bullets' && slide.bullets) {
      const totalChars = slide.bullets.reduce((acc, b) => acc + b.length, 0);
      if (totalChars > 650) {
        issues.push({
          severity: 'warning',
          code: 'SLIDE_OVERCROWDED',
          slideNumber: slide.slideNumber,
          message: `On-slide bullet text is dense (${totalChars} chars); move detail to speaker notes.`,
        });
      }
    }
  });

  // 4. Layout variety check
  const bulletCount = plan.slides.filter((s) => s.layout === 'bullets').length;
  if (bulletCount > Math.max(3, Math.floor(plan.slides.length * 0.5))) {
    issues.push({
      severity: 'error',
      code: 'REPETITIVE_BULLET_LAYOUT',
      message: `${bulletCount}/${plan.slides.length} slides use the bullets layout; vary compositions.`,
    });
  }
  for (let i = 1; i < plan.slides.length; i++) {
    const prev = plan.slides[i - 1];
    const curr = plan.slides[i];
    if (prev && curr && prev.layout === 'bullets' && curr.layout === 'bullets') {
      issues.push({
        severity: 'warning',
        code: 'CONSECUTIVE_BULLETS',
        slideNumber: curr.slideNumber,
        message: `Slides ${prev.slideNumber} and ${curr.slideNumber} both use bullets consecutively.`,
      });
    }
  }

  // 5. Distinct visual identity check (reject Claude/Anthropic UI mimicry)
  const bg = normalizeHex(plan.designBrief.palette.background);
  const surface = normalizeHex(plan.designBrief.palette.surface);
  const accent = normalizeHex(plan.designBrief.palette.accent);
  const secondary = normalizeHex(plan.designBrief.palette.secondaryAccent);
  const headingFont = plan.designBrief.typography.headingFont.toLowerCase();

  const hasCream = CREAM_COLORS.has(bg) || CREAM_COLORS.has(surface);
  const hasTerracotta = TERRACOTTA_COLORS.has(accent) || TERRACOTTA_COLORS.has(secondary);
  const hasSerifHeading = SERIF_FONTS.some((f) => headingFont.includes(f));

  if (plan.designBrief.usesChatUiElements) {
    issues.push({
      severity: 'error',
      code: 'FORBIDDEN_CHAT_UI_IDENTITY',
      message: 'Deck must not use chat bubbles, prompt boxes, or assistant-dashboard UI elements.',
    });
  }
  if (hasCream && hasTerracotta && hasSerifHeading) {
    issues.push({
      severity: 'error',
      code: 'CLAUDE_UI_AESTHETIC_COLLISION',
      message:
        'Palette and typography combine warm cream background, terracotta accent, and serif heading (resembles Claude UI). Choose an independent visual identity.',
    });
  }

  // 6. Typography minimums
  if (plan.designBrief.typography.bodySizePt < 16) {
    issues.push({
      severity: 'warning',
      code: 'BODY_FONT_TOO_SMALL',
      message: `Body font size ${plan.designBrief.typography.bodySizePt} pt is small; prefer 20-28 pt.`,
    });
  }

  const hasError = issues.some((i) => i.severity === 'error');
  return {
    passed: !hasError,
    issues,
    checksPerformed: [
      'Brief slide-count consistency',
      'Slide numbering & speaker notes presence',
      'Native editable chart/table/diagram payload validation',
      'Layout variety & anti-repetition check',
      'Distinct visual identity check (blocks Claude/chat UI mimicry)',
      'Typography size & text-density overflow estimate',
    ],
    checksNotPerformed: [
      'Visual pixel inspection of rendered slides (requires PowerPoint or LibreOffice headless rendering)',
      'Live web fact-checking of external URLs (perform manually or with browsing enabled)',
    ],
  };
}
