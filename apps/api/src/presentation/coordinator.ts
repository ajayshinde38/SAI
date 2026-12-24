import fs from 'node:fs/promises';
import path from 'node:path';
import type { LlmClient } from './claudeClient.js';
import type { PresentationConfig } from './configAdapter.js';
import { buildPptx } from './pptxBuilder.js';
import {
  buildDeckPlanningPrompt,
  buildOpusSynthesisPrompt,
  buildRevisionPrompt,
  SYSTEM_PROMPT,
} from './prompts.js';
import { runQualityChecks } from './qualityCheck.js';
import { buildManualHandoffPrompt, CostAndRoutingGuard } from './router.js';
import {
  DeckPlanSchema,
  PresentationRequestSchema,
  type CoordinatorResult,
  type DeckPlan,
  type PresentationRequest,
} from './types.js';

function sanitizeFilename(raw: string): string {
  const base = raw
    .toLowerCase()
    .replace(/[^a-z0-9\-_]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60);
  const name = base || 'presentation';
  return name.endsWith('.pptx') ? name : `${name}.pptx`;
}

function extractJson(raw: string): unknown {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1]!.trim() : trimmed;
  return JSON.parse(candidate);
}

function collectDefaultAssumptions(req: PresentationRequest): string[] {
  const assumptions: string[] = [];
  if (req.slideCount === 10) assumptions.push('Using default 10-slide count (16:9 widescreen).');
  if (!req.preferredStyle && !req.branding) {
    assumptions.push('No branding/style supplied; selecting an independent topic-matched visual identity.');
  }
  if (req.sources.length === 0) {
    assumptions.push('No external sources supplied; content avoids invented stats/citations.');
  }
  return assumptions;
}

function isDigitalTwinRequest(req: PresentationRequest): boolean {
  const haystack = [
    req.topic,
    req.audience,
    req.desiredOutcome ?? '',
    req.additionalRequirements ?? '',
    req.hardSynthesisTask ?? '',
    ...req.sources.map((s) => `${s.title} ${s.content}`),
  ]
    .join(' ')
    .toLowerCase();
  return haystack.includes('digital twin') || haystack.includes('digital-twin') || haystack.includes('soul card');
}

export async function runPresentationCoordinator(params: {
  request: PresentationRequest;
  config: PresentationConfig;
  llmClient: LlmClient;
  outputDir?: string;
}): Promise<CoordinatorResult> {
  const request = PresentationRequestSchema.parse(params.request);
  const { config, llmClient } = params;
  const outputDir = params.outputDir ?? path.resolve('output/presentations');
  const guard = new CostAndRoutingGuard(config, request.spendingLimitUsd);
  const baseAssumptions = collectDefaultAssumptions(request);

  if (!isDigitalTwinRequest(request)) {
    throw new Error(
      'Claude presentation generation is restricted strictly to Digital Twin presentations.',
    );
  }

  if (!llmClient.isAvailable) {
    const targetModelLabel = request.requiresHardSynthesis
      ? 'Claude Opus 5.6 (for hard synthesis) then Claude Sonnet'
      : 'Claude Sonnet';
    const handoffPrompt = buildManualHandoffPrompt({
      request,
      targetModelLabel,
      config,
      assumptions: baseAssumptions,
    });
    return {
      status: 'handoff_required',
      assumptions: baseAssumptions,
      uncertainties: [],
      opusUsed: false,
      totalEstimatedCostUsd: 0,
      usageLog: [],
      handoffPrompt,
      message:
        'Claude API routing is unavailable (ANTHROPIC_API_KEY is not set in SAI .env). Paste your key to run automatically, or use the generated manual handoff prompt.',
    };
  }

  let opusSynthesisNotes: string | undefined;
  if (request.requiresHardSynthesis) {
    const decision = guard.evaluateOpusEscalation({
      issueKey: `hard-synthesis:${request.topic}`,
      reason: 'hard_synthesis',
      explanation: request.hardSynthesisTask
        ? `Opus used only for hard synthesis: ${request.hardSynthesisTask}`
        : 'Opus used only for substantial conflicting-source / quantitative synthesis before Sonnet deck assembly.',
    });

    if (decision.cachedResult) {
      opusSynthesisNotes = decision.cachedResult;
    } else if (decision.requiresUserApproval) {
      return {
        status: 'approval_required',
        assumptions: baseAssumptions,
        uncertainties: [],
        opusUsed: false,
        opusReason: decision.reason,
        totalEstimatedCostUsd: guard.totalCostUsd,
        usageLog: guard.records,
        message: `${decision.reason} Please approve raising the spending limit or rerun with requiresHardSynthesis=false.`,
      };
    } else if (decision.allowed) {
      const opusRes = await llmClient.generateText({
        role: 'opus',
        system: 'You are an analytical strategist. Return concise, evidence-grounded synthesis notes only.',
        prompt: buildOpusSynthesisPrompt(request),
        maxTokens: 3000,
      });
      guard.recordUsage(
        {
          role: 'opus',
          model: opusRes.model,
          task: 'hard_synthesis',
          inputTokens: opusRes.inputTokens,
          outputTokens: opusRes.outputTokens,
          issueKey: decision.issueKey,
        },
        opusRes.text,
      );
      opusSynthesisNotes = opusRes.text;
    }
  }

  const sonnetRes = await llmClient.generateText({
    role: 'sonnet',
    system: SYSTEM_PROMPT,
    prompt: buildDeckPlanningPrompt(request, opusSynthesisNotes),
    maxTokens: 8192,
  });
  guard.recordUsage({
    role: 'sonnet',
    model: sonnetRes.model,
    task: 'deck_planning',
    inputTokens: sonnetRes.inputTokens,
    outputTokens: sonnetRes.outputTokens,
  });

  let plan: DeckPlan = DeckPlanSchema.parse(extractJson(sonnetRes.text));
  let qualityReport = runQualityChecks(plan, request);

  if (!qualityReport.passed) {
    const revRes = await llmClient.generateText({
      role: 'sonnet',
      system: SYSTEM_PROMPT,
      prompt: buildRevisionPrompt(JSON.stringify(plan, null, 2), qualityReport.issues, request),
      maxTokens: 8192,
    });
    guard.recordUsage({
      role: 'sonnet',
      model: revRes.model,
      task: 'sonnet_focused_revision',
      inputTokens: revRes.inputTokens,
      outputTokens: revRes.outputTokens,
    });
    plan = DeckPlanSchema.parse(extractJson(revRes.text));
    qualityReport = runQualityChecks(plan, request);
  }

  if (!qualityReport.passed) {
    const issueKey = `persistent-error:${qualityReport.issues
      .filter((i) => i.severity === 'error')
      .map((i) => `${i.slideNumber ?? 'deck'}:${i.code}`)
      .sort()
      .join(',')}`;

    const decision = guard.evaluateOpusEscalation({
      issueKey,
      reason: 'persistent_material_failure',
      explanation: 'Opus escalated after one focused Sonnet revision failed to resolve material errors.',
      sonnetRevisionAttempts: 1,
    });

    if (decision.requiresUserApproval) {
      return {
        status: 'approval_required',
        assumptions: [...baseAssumptions, ...plan.assumptions],
        uncertainties: plan.uncertainties,
        opusUsed: guard.opusUsed,
        opusReason: decision.reason,
        totalEstimatedCostUsd: guard.totalCostUsd,
        usageLog: guard.records,
        qualityReport,
        message: `${decision.reason} Approve higher spending limit to escalate unresolved errors to Opus.`,
      };
    }

    if (decision.allowed) {
      const opusFix = await llmClient.generateText({
        role: 'opus',
        system: SYSTEM_PROMPT,
        prompt: buildRevisionPrompt(JSON.stringify(plan, null, 2), qualityReport.issues, request),
        maxTokens: 8192,
      });
      guard.recordUsage(
        {
          role: 'opus',
          model: opusFix.model,
          task: 'opus_escalation_revision',
          inputTokens: opusFix.inputTokens,
          outputTokens: opusFix.outputTokens,
          issueKey,
        },
        opusFix.text,
      );
      plan = DeckPlanSchema.parse(extractJson(opusFix.text));
      qualityReport = runQualityChecks(plan, request);
    }
  }

  const filename = sanitizeFilename(request.outputFilename || request.topic);
  const stem = filename.replace(/\.pptx$/i, '');
  await fs.mkdir(outputDir, { recursive: true });
  const outputPath = await buildPptx(plan, path.join(outputDir, filename));
  const planPath = path.join(outputDir, `${stem}.plan.json`);
  const reportPath = path.join(outputDir, `${stem}.report.json`);

  await fs.writeFile(planPath, JSON.stringify(plan, null, 2), 'utf8');
  await fs.writeFile(
    reportPath,
    JSON.stringify(
      {
        qualityReport,
        opusUsed: guard.opusUsed,
        opusReason: guard.opusReason,
        totalEstimatedCostUsd: guard.totalCostUsd,
        usageLog: guard.records,
      },
      null,
      2,
    ),
    'utf8',
  );

  return {
    status: 'completed',
    outputPath,
    planPath,
    reportPath,
    deckTitle: plan.title,
    slideCount: plan.slides.length,
    visualDirectionSummary: plan.visualDirectionSummary,
    assumptions: [...baseAssumptions, ...plan.assumptions],
    uncertainties: plan.uncertainties,
    opusUsed: guard.opusUsed,
    opusReason: guard.opusReason,
    totalEstimatedCostUsd: guard.totalCostUsd,
    usageLog: guard.records,
    qualityReport,
    message: `Generated editable PowerPoint deck (${plan.slides.length} slides) at ${outputPath}`,
  };
}
