import { z } from 'zod';

export const SourceItemSchema = z.object({
  title: z.string().min(1),
  url: z.string().optional(),
  content: z.string().min(1),
  isIllustrative: z.boolean().optional(),
});

export const PresentationRequestSchema = z.object({
  topic: z.string().min(1),
  audience: z.string().min(1),
  purpose: z.enum(['inform', 'persuade', 'teach', 'pitch', 'report']).default('inform'),
  desiredOutcome: z.string().optional(),
  slideCount: z.number().int().min(3).max(40).default(10),
  durationMinutes: z.number().int().min(5).max(180).optional(),
  language: z.string().min(1).default('English'),
  sources: z.array(SourceItemSchema).default([]),
  branding: z.string().optional(),
  designReferences: z.string().optional(),
  preferredStyle: z.enum(['editorial', 'corporate', 'technical', 'creative', 'educational']).optional(),
  colorsToAvoid: z.array(z.string()).default([]),
  outputFilename: z.string().optional(),
  spendingLimitUsd: z.number().positive().optional(),
  additionalRequirements: z.string().optional(),
  /**
   * Explicitly signals that a specific part requires substantial reasoning across
   * conflicting sources, complex quantitative analysis, or unusually difficult
   * narrative synthesis (Rule 1 for Opus escalation).
   */
  requiresHardSynthesis: z.boolean().optional(),
  hardSynthesisTask: z.string().optional(),
});

export type PresentationRequest = z.infer<typeof PresentationRequestSchema>;
export type SourceItem = z.infer<typeof SourceItemSchema>;

export const LayoutTypeSchema = z.enum([
  'title',
  'statement',
  'comparison',
  'chart',
  'diagram',
  'timeline',
  'table',
  'bullets',
  'closing',
]);

export type LayoutType = z.infer<typeof LayoutTypeSchema>;

const HexColorSchema = z.string().regex(/^#?[0-9A-Fa-f]{6}$/, 'Expected 6-digit hex color');

export const DesignBriefSchema = z.object({
  concept: z.string().min(1),
  style: z.enum(['editorial', 'corporate', 'technical', 'creative', 'educational']),
  palette: z.object({
    background: HexColorSchema,
    darkBackground: HexColorSchema,
    surface: HexColorSchema,
    text: HexColorSchema,
    textOnDark: HexColorSchema,
    muted: HexColorSchema,
    accent: HexColorSchema,
    secondaryAccent: HexColorSchema,
    chartColors: z.array(HexColorSchema).min(2),
  }),
  typography: z.object({
    headingFont: z.string().min(1),
    bodyFont: z.string().min(1),
    titleSizePt: z.number().min(28).max(46).default(34),
    bodySizePt: z.number().min(16).max(28).default(20),
    citationSizePt: z.number().min(9).max(13).default(10),
  }),
  gridAndMargins: z.string().min(1),
  visualTreatments: z.string().min(1),
  coordinatedLayouts: z.array(LayoutTypeSchema).min(3),
  usesChatUiElements: z.boolean().default(false),
});

export type DesignBrief = z.infer<typeof DesignBriefSchema>;

export const ChartDataSchema = z.object({
  type: z.enum(['bar', 'line', 'pie']),
  unit: z.string().min(1),
  sourceLabel: z.string().optional(),
  showDataLabels: z.boolean().default(true),
  categories: z.array(z.string()).min(1),
  series: z
    .array(
      z.object({
        name: z.string().min(1),
        values: z.array(z.number()),
      }),
    )
    .min(1),
  scaleMin: z.number().optional(),
  scaleMax: z.number().optional(),
});

export const ComparisonColumnSchema = z.object({
  heading: z.string().min(1),
  points: z.array(z.string()).min(1).max(6),
});

export const DiagramNodeSchema = z.object({
  label: z.string().min(1),
  detail: z.string().optional(),
});

export const TimelineStepSchema = z.object({
  marker: z.string().min(1),
  title: z.string().min(1),
  detail: z.string().optional(),
});

export const TableDataSchema = z.object({
  headers: z.array(z.string()).min(2),
  rows: z.array(z.array(z.string())).min(1),
});

export const SlideSpecSchema = z.object({
  slideNumber: z.number().int().min(1),
  layout: LayoutTypeSchema,
  title: z.string().min(1),
  subtitle: z.string().optional(),
  keyMessage: z.string().min(1),
  darkTheme: z.boolean().optional(),
  bullets: z.array(z.string()).max(6).optional(),
  statement: z.string().optional(),
  comparison: z
    .object({
      left: ComparisonColumnSchema,
      right: ComparisonColumnSchema,
    })
    .optional(),
  chart: ChartDataSchema.optional(),
  diagram: z
    .object({
      nodes: z.array(DiagramNodeSchema).min(2).max(5),
      caption: z.string().optional(),
    })
    .optional(),
  timeline: z.array(TimelineStepSchema).min(2).max(6).optional(),
  table: TableDataSchema.optional(),
  citations: z.array(z.string()).default([]),
  speakerNotes: z.string().min(1),
  dataStatus: z.enum(['sourced', 'estimate', 'assumption', 'illustrative', 'none']).default('none'),
});

export type SlideSpec = z.infer<typeof SlideSpecSchema>;

export const DeckPlanSchema = z.object({
  title: z.string().min(1),
  subtitle: z.string().optional(),
  visualDirectionSummary: z.string().min(1),
  designBrief: DesignBriefSchema,
  slides: z.array(SlideSpecSchema).min(3),
  assumptions: z.array(z.string()).default([]),
  uncertainties: z.array(z.string()).default([]),
  decisionsMade: z.array(z.string()).default([]),
  citations: z.array(z.string()).default([]),
});

export type DeckPlan = z.infer<typeof DeckPlanSchema>;

export type ModelRole = 'sonnet' | 'opus';

export interface UsageRecord {
  role: ModelRole;
  model: string;
  task: string;
  inputTokens: number;
  outputTokens: number;
  estimatedCostUsd: number;
  issueKey?: string;
}

export interface EscalationDecision {
  shouldEscalate: boolean;
  allowed: boolean;
  reason: string;
  requiresUserApproval: boolean;
  issueKey?: string;
  cachedResult?: string;
}

export interface QualityIssue {
  severity: 'error' | 'warning';
  code: string;
  slideNumber?: number;
  message: string;
}

export interface QualityReport {
  passed: boolean;
  issues: QualityIssue[];
  checksPerformed: string[];
  checksNotPerformed: string[];
}

export interface CoordinatorResult {
  status: 'completed' | 'handoff_required' | 'approval_required';
  outputPath?: string;
  planPath?: string;
  reportPath?: string;
  deckTitle?: string;
  slideCount?: number;
  visualDirectionSummary?: string;
  assumptions: string[];
  uncertainties: string[];
  opusUsed: boolean;
  opusReason?: string;
  totalEstimatedCostUsd: number;
  usageLog: UsageRecord[];
  qualityReport?: QualityReport;
  handoffPrompt?: string;
  message: string;
}
