import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { SignJWT } from 'jose';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { parseEnv } from '../src/config/env.js';
import type { LlmCallResult, LlmClient } from '../src/presentation/claudeClient.js';
import { getPresentationConfig } from '../src/presentation/configAdapter.js';
import { runPresentationCoordinator } from '../src/presentation/coordinator.js';
import { runQualityChecks } from '../src/presentation/qualityCheck.js';
import { CostAndRoutingGuard } from '../src/presentation/router.js';
import type { DeckPlan, ModelRole, PresentationRequest } from '../src/presentation/types.js';

const TEST_SECRET = 'test-auth-jwt-secret-at-least-32-chars';

function makeEnv(overrides: Record<string, string> = {}) {
  return parseEnv({
    NODE_ENV: 'test',
    LOG_LEVEL: 'silent',
    AUTH_TEST_JWT_SECRET: TEST_SECRET,
    USE_MOCK_LLM: 'true',
    USE_MOCK_DATA: 'true',
    ...overrides,
  });
}

async function signJwt(sub = 'user_presentation_test') {
  return new SignJWT({ email: 'seeker@kaalquant.com', role: 'authenticated' })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(sub)
    .setIssuedAt()
    .setExpirationTime('1h')
    .sign(new TextEncoder().encode(TEST_SECRET));
}

function makeValidPlan(): DeckPlan {
  return {
    title: 'Operational Resilience Review',
    subtitle: 'FY26 Infrastructure Briefing',
    visualDirectionSummary:
      'Corporate technical direction pairing deep navy anchors with clean white canvases, cobalt and teal accents, and Aptos typography.',
    designBrief: {
      concept: 'Structured engineering briefing with geometric alignment',
      style: 'corporate',
      palette: {
        background: '#FFFFFF',
        darkBackground: '#0B1F3A',
        surface: '#F1F5F9',
        text: '#10233F',
        textOnDark: '#FFFFFF',
        muted: '#475569',
        accent: '#2563EB',
        secondaryAccent: '#0D9488',
        chartColors: ['#2563EB', '#0D9488', '#64748B'],
      },
      typography: {
        headingFont: 'Aptos',
        bodyFont: 'Aptos',
        titleSizePt: 34,
        bodySizePt: 20,
        citationSizePt: 10,
      },
      gridAndMargins: '16:9 widescreen, 0.65in side margins',
      visualTreatments: 'Sharp geometric bars, native charts, and editable connectors',
      coordinatedLayouts: ['title', 'comparison', 'chart', 'closing'],
      usesChatUiElements: false,
    },
    slides: [
      {
        slideNumber: 1,
        layout: 'title',
        title: 'Operational Resilience Review',
        subtitle: 'FY26 Infrastructure Briefing',
        keyMessage: 'Prepared for engineering leadership.',
        darkTheme: true,
        citations: [],
        speakerNotes: 'Open with the purpose of the briefing and scope of the review.',
        dataStatus: 'none',
      },
      {
        slideNumber: 2,
        layout: 'comparison',
        title: 'Regional Failover Trade-offs',
        keyMessage: 'Active-active reduces downtime at higher baseline cost.',
        comparison: {
          left: { heading: 'Active-Passive', points: ['Lower idle spend', '15 min failover target'] },
          right: { heading: 'Active-Active', points: ['Near-zero failover', 'Higher replication cost'] },
        },
        citations: ['[S1] Internal Architecture Note'],
        speakerNotes: 'Explain how each topology meets recovery-time objectives and cost budgets.',
        dataStatus: 'sourced',
      },
      {
        slideNumber: 3,
        layout: 'chart',
        title: 'Illustrative Recovery Time Comparison',
        keyMessage: 'Automation cuts manual recovery steps significantly.',
        chart: {
          type: 'bar',
          unit: 'minutes',
          sourceLabel: 'Illustrative example',
          showDataLabels: true,
          categories: ['Manual', 'Scripted', 'Automated'],
          series: [{ name: 'Recovery Time', values: [45, 18, 4] }],
          scaleMin: 0,
        },
        citations: ['Illustrative data'],
        speakerNotes: 'Walk through the illustrative recovery-time benchmark and note assumptions.',
        dataStatus: 'illustrative',
      },
      {
        slideNumber: 4,
        layout: 'closing',
        title: 'Recommended Next Steps',
        subtitle: 'Decision target: Q1',
        keyMessage: 'Approve pilot for automated failover runbooks.',
        darkTheme: true,
        bullets: [
          'Run scripted failover drill in staging',
          'Benchmark real failover latency before Q2 budget lock',
        ],
        citations: [],
        speakerNotes: 'Confirm owner sign-off and target dates for the next milestone.',
        dataStatus: 'none',
      },
    ],
    assumptions: [],
    uncertainties: ['Actual latency depends on live region topology.'],
    decisionsMade: ['Use native editable PowerPoint chart for recovery comparison.'],
    citations: ['[S1] Internal Architecture Note'],
  };
}

class MockLlmClient implements LlmClient {
  public readonly calls: ModelRole[] = [];
  constructor(
    public readonly isAvailable: boolean,
    private readonly handler: (role: ModelRole) => LlmCallResult,
  ) {}

  async generateText(params: { role: ModelRole; system: string; prompt: string }): Promise<LlmCallResult> {
    this.calls.push(params.role);
    return this.handler(params.role);
  }
}

const baseRequest: PresentationRequest = {
  topic: 'Digital Twin Operational Resilience Review',
  audience: 'Engineering leadership',
  purpose: 'report',
  slideCount: 4,
  language: 'English',
  sources: [{ title: 'Digital Twin Architecture Note', content: 'Compares active-passive and active-active failover.' }],
  colorsToAvoid: [],
};

describe('Presentation coordinator inside @sai/api', () => {
  it('exposes /api/v1/presentations/status and returns handoff_required without ANTHROPIC_API_KEY', async () => {
    const app = createApp(makeEnv({ ANTHROPIC_API_KEY: '' }));
    const token = await signJwt();

    const statusRes = await request(app)
      .get('/api/v1/presentations/status')
      .set('Authorization', `Bearer ${token}`);
    expect(statusRes.status).toBe(200);
    expect(statusRes.body.configured).toBe(false);
    expect(statusRes.body.sonnetModel).toBe('claude-sonnet-5-6');

    const genRes = await request(app)
      .post('/api/v1/presentations/generate')
      .set('Authorization', `Bearer ${token}`)
      .send(baseRequest);
    expect(genRes.status).toBe(200);
    expect(genRes.body.status).toBe('handoff_required');
    expect(genRes.body.handoffPrompt).toContain('Claude Sonnet');
    expect(genRes.body.handoffPrompt).toContain('ANTHROPIC_API_KEY');
  });

  it('rejects non-Digital-Twin presentation requests without calling Claude', async () => {
    const app = createApp(makeEnv({ ANTHROPIC_API_KEY: '' }));
    const token = await signJwt();

    const res = await request(app)
      .post('/api/v1/presentations/generate')
      .set('Authorization', `Bearer ${token}`)
      .send({
        ...baseRequest,
        topic: 'Quarterly Marketing Campaign',
        sources: [{ title: 'Ad Notes', content: 'Social media spend summary.' }],
      });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
    expect(res.body.error.message).toContain('Digital Twin');
  });

  it('uses Sonnet only by default and generates an editable .pptx file', async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'sai-pptx-test-'));
    const config = getPresentationConfig(makeEnv({ ANTHROPIC_API_KEY: 'sk-test-placeholder' }));
    const plan = makeValidPlan();
    const client = new MockLlmClient(true, (role) => ({
      text: JSON.stringify(plan),
      model: role === 'sonnet' ? config.sonnetModel : config.opusModel,
      inputTokens: 1200,
      outputTokens: 1800,
    }));

    const result = await runPresentationCoordinator({
      request: baseRequest,
      config,
      llmClient: client,
      outputDir: tmpDir,
    });

    expect(result.status).toBe('completed');
    expect(client.calls).toEqual(['sonnet']);
    expect(result.opusUsed).toBe(false);
    const stat = await fs.stat(result.outputPath!);
    expect(stat.size).toBeGreaterThan(5000);
    await fs.rm(tmpDir, { recursive: true, force: true });
  });

  it('gates Opus escalation by revision count, spending limit, and duplicate issue cache', () => {
    const config = getPresentationConfig(makeEnv());
    const guard = new CostAndRoutingGuard(config, 2.0);

    expect(
      guard.evaluateOpusEscalation({
        issueKey: 'slide-3:chart',
        reason: 'persistent_material_failure',
        explanation: 'Chart mismatch',
        sonnetRevisionAttempts: 0,
      }).shouldEscalate,
    ).toBe(false);

    expect(
      guard.evaluateOpusEscalation({
        issueKey: 'slide-3:chart',
        reason: 'persistent_material_failure',
        explanation: 'Persisted after 1 Sonnet revision',
        sonnetRevisionAttempts: 1,
      }).allowed,
    ).toBe(true);

    guard.recordUsage(
      { role: 'opus', model: config.opusModel, task: 'fix', inputTokens: 1000, outputTokens: 500, issueKey: 'slide-3:chart' },
      'cached-fix',
    );
    expect(
      guard.evaluateOpusEscalation({
        issueKey: 'slide-3:chart',
        reason: 'persistent_material_failure',
        explanation: 'Duplicate call',
        sonnetRevisionAttempts: 1,
      }).cachedResult,
    ).toBe('cached-fix');
  });

  it('flags Claude-like cream + terracotta + serif + chat UI aesthetic collisions', () => {
    const plan = makeValidPlan();
    plan.designBrief.palette.background = '#FAF7F2';
    plan.designBrief.palette.accent = '#D97757';
    plan.designBrief.typography.headingFont = 'Georgia';
    plan.designBrief.usesChatUiElements = true;

    const report = runQualityChecks(plan, baseRequest);
    expect(report.passed).toBe(false);
    expect(report.issues.map((i) => i.code)).toContain('CLAUDE_UI_AESTHETIC_COLLISION');
    expect(report.issues.map((i) => i.code)).toContain('FORBIDDEN_CHAT_UI_IDENTITY');
  });
});
