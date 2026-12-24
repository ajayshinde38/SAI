import type { PresentationConfig } from './configAdapter.js';
import type {
  EscalationDecision,
  ModelRole,
  PresentationRequest,
  UsageRecord,
} from './types.js';

export function estimateCallCostUsd(
  config: PresentationConfig,
  role: ModelRole,
  inputTokens: number,
  outputTokens: number,
): number {
  const rates = config.pricing[role];
  const cost =
    (inputTokens / 1_000_000) * rates.inputPerMtok +
    (outputTokens / 1_000_000) * rates.outputPerMtok;
  return Number(cost.toFixed(6));
}

export class CostAndRoutingGuard {
  private readonly usageLog: UsageRecord[] = [];
  private readonly opusCache = new Map<string, string>();
  private opusUsedReason: string | undefined;

  constructor(
    private readonly config: PresentationConfig,
    private readonly spendingLimitUsd?: number,
  ) {}

  get effectiveLimitUsd(): number | undefined {
    return this.spendingLimitUsd ?? this.config.maxSpendUsd;
  }

  get totalCostUsd(): number {
    return Number(this.usageLog.reduce((sum, u) => sum + u.estimatedCostUsd, 0).toFixed(6));
  }

  get records(): UsageRecord[] {
    return [...this.usageLog];
  }

  get opusUsed(): boolean {
    return this.usageLog.some((u) => u.role === 'opus');
  }

  get opusReason(): string | undefined {
    return this.opusUsedReason;
  }

  recordUsage(record: Omit<UsageRecord, 'estimatedCostUsd'>, cacheText?: string): UsageRecord {
    const estimatedCostUsd = estimateCallCostUsd(
      this.config,
      record.role,
      record.inputTokens,
      record.outputTokens,
    );
    const full: UsageRecord = { ...record, estimatedCostUsd };
    this.usageLog.push(full);
    if (record.role === 'opus' && record.issueKey && cacheText) {
      this.opusCache.set(record.issueKey, cacheText);
    }
    return full;
  }

  evaluateOpusEscalation(params: {
    issueKey: string;
    reason: 'hard_synthesis' | 'persistent_material_failure';
    explanation: string;
    sonnetRevisionAttempts?: number;
    estimatedInputTokens?: number;
    estimatedOutputTokens?: number;
  }): EscalationDecision {
    const cached = this.opusCache.get(params.issueKey);
    if (cached) {
      return {
        shouldEscalate: false,
        allowed: false,
        reason: 'Reusing previous Opus result for the same issue (no duplicate call).',
        requiresUserApproval: false,
        issueKey: params.issueKey,
        cachedResult: cached,
      };
    }

    if (params.reason === 'persistent_material_failure' && (params.sonnetRevisionAttempts ?? 0) < 1) {
      return {
        shouldEscalate: false,
        allowed: false,
        reason: 'Must attempt one focused Sonnet revision before escalating to Opus.',
        requiresUserApproval: false,
        issueKey: params.issueKey,
      };
    }

    const estCost = estimateCallCostUsd(
      this.config,
      'opus',
      params.estimatedInputTokens ?? 4_000,
      params.estimatedOutputTokens ?? 2_000,
    );
    const limit = this.effectiveLimitUsd;
    if (limit !== undefined && this.totalCostUsd + estCost > limit) {
      return {
        shouldEscalate: true,
        allowed: false,
        reason: `Opus escalation would exceed spending limit ($${(this.totalCostUsd + estCost).toFixed(4)} > $${limit.toFixed(4)}).`,
        requiresUserApproval: true,
        issueKey: params.issueKey,
      };
    }

    this.opusUsedReason = params.explanation;
    return {
      shouldEscalate: true,
      allowed: true,
      reason: params.explanation,
      requiresUserApproval: false,
      issueKey: params.issueKey,
    };
  }
}

export function buildManualHandoffPrompt(params: {
  request: PresentationRequest;
  targetModelLabel: string;
  config: PresentationConfig;
  assumptions: string[];
  uncertainties?: string[];
  decisionsMade?: string[];
  completedWork?: string[];
  unresolvedIssues?: string[];
}): string {
  const { request, targetModelLabel, config } = params;
  const sourcesBlock =
    request.sources.length > 0
      ? request.sources
          .map(
            (s, i) =>
              `${i + 1}. ${s.title}${s.url ? ` (${s.url})` : ''}${s.isIllustrative ? ' [ILLUSTRATIVE]' : ''}\n   ${s.content}`,
          )
          .join('\n')
      : 'None supplied (clearly label any assumptions or illustrative data; do not invent statistics/citations).';

  return [
    `MANUAL MODEL HANDOFF — Select **${targetModelLabel}** manually in your application (API routing is currently unavailable).`,
    `Configured target model ID: ${targetModelLabel.includes('Opus') ? config.opusModel : config.sonnetModel}`,
    '',
    '=== PRESENTATION BRIEF ===',
    `Topic: ${request.topic}`,
    `Audience & Knowledge Level: ${request.audience}`,
    `Purpose: ${request.purpose}`,
    `Desired Audience Response: ${request.desiredOutcome ?? `Understand key takeaways and act on the ${request.purpose} objective.`}`,
    `Slide Count: ${request.slideCount} | Aspect Ratio: 16:9 widescreen | Language: ${request.language}${request.durationMinutes ? ` | Duration: ${request.durationMinutes} min` : ''}`,
    `Branding / Template: ${request.branding || 'None supplied'}`,
    `Design References: ${request.designReferences || 'None supplied'}`,
    `Preferred Visual Style: ${request.preferredStyle || 'Auto-select one coherent direction suited to the topic (fallback: white/deep navy, cobalt & teal, Aptos/Arial)'}`,
    `Colors / Styles to Avoid: ${request.colorsToAvoid.length ? request.colorsToAvoid.join(', ') : 'None specified'}`,
    `Output Filename: ${request.outputFilename || 'presentation.pptx'}`,
    `Spending Limit: ${request.spendingLimitUsd !== undefined ? `$${request.spendingLimitUsd.toFixed(2)}` : config.maxSpendUsd !== undefined ? `$${config.maxSpendUsd.toFixed(2)}` : 'Not set'}`,
    `Additional Requirements: ${request.additionalRequirements || 'None'}`,
    '',
    '=== SOURCE MATERIALS ===',
    sourcesBlock,
    '',
    '=== VERIFIED FACTS, ASSUMPTIONS & UNCERTAINTIES ===',
    `Assumptions:\n${(params.assumptions.length ? params.assumptions : ['None yet']).map((a) => `- ${a}`).join('\n')}`,
    `Uncertainties:\n${(params.uncertainties?.length ? params.uncertainties : ['Verify any time-sensitive claims before delivery']).map((u) => `- ${u}`).join('\n')}`,
    '',
    '=== DECISIONS MADE & COMPLETED WORK ===',
    `Decisions:\n${(params.decisionsMade?.length ? params.decisionsMade : ['Using default presentation coordinator settings']).map((d) => `- ${d}`).join('\n')}`,
    `Completed:\n${(params.completedWork?.length ? params.completedWork : ['Brief normalized and validated']).map((c) => `- ${c}`).join('\n')}`,
    `Unresolved Issues:\n${(params.unresolvedIssues?.length ? params.unresolvedIssues : ['ANTHROPIC_API_KEY not configured in SAI .env']).map((u) => `- ${u}`).join('\n')}`,
    '',
    '=== MANDATORY DESIGN & OUTPUT CONSTRAINTS ===',
    '- Produce a native, editable .pptx (no flattened slide images).',
    '- Use an independent visual identity tailored to the topic.',
    '- Do NOT imitate Claude/Anthropic UI: avoid combining warm cream backgrounds, terracotta accents, literary serif headings, rounded chat cards, and assistant-dashboard layouts.',
    '- Include concise on-slide text, detailed speaker notes, readable citations, honest chart scales, and varied purposeful layouts.',
    '- Never invent statistics, quotations, studies, or references.',
  ].join('\n');
}
