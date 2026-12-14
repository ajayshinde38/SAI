import {
  TelemetryOutputSchema,
  type TelemetryLatestResponse,
  type TelemetryOutput,
} from '@sai/shared';
import { z } from 'zod';
import type { AppEnv } from '../../config/env.js';
import { createDeepSeekClient, type ChatMessageInput } from '../deepseek.js';
import { buildTelemetryPrompt } from '../prompts/telemetry.js';
import { computeDerivedMetrics } from './compute.js';
import { sanitizeTelemetryCandidate, validateAndCapTelemetry } from './validate.js';

export interface TranscriptMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface AnalyzeSessionInput {
  sessionId: string;
  summary: string | null;
  messages: TranscriptMessage[];
  asOfIso?: string;
}

const MAX_TRANSCRIPT_CHARS = 44_000;

function formatTranscriptForPrompt(input: AnalyzeSessionInput): string {
  const lines = input.messages.map(
    (m) => `${m.role === 'user' ? 'USER' : 'SAI'}: ${m.content.trim()}`
  );
  let body = lines.join('\n');

  if (body.length > MAX_TRANSCRIPT_CHARS) {
    const tail: string[] = [];
    let budget = MAX_TRANSCRIPT_CHARS - 2_000;
    for (let i = lines.length - 1; i >= 0; i -= 1) {
      const line = lines[i]!;
      if (budget - line.length < 0 && tail.length >= 6) break;
      tail.unshift(line);
      budget -= line.length + 1;
    }
    const summaryPrefix = input.summary ? `EARLIER SESSION SUMMARY:\n${input.summary}\n\n` : '';
    body = `${summaryPrefix}RECENT TURNS:\n${tail.join('\n')}`;
  }

  return body;
}

function buildMockTelemetryOutput(input: AnalyzeSessionInput): TelemetryOutput {
  const userMessages = input.messages.filter((m) => m.role === 'user');
  const userTurns = userMessages.length;
  const combined = userMessages.map((m) => m.content.toLowerCase()).join(' ');

  const hasWorkStress = /\b(work|job|career|deadline|boss|money|salary|overwhelmed|pressure)\b/.test(combined);
  const hasRelationshipStrain = /\b(lonely|alone|family|partner|friend|ignored|unheard|relationship)\b/.test(combined);
  const hasSelfDoubt = /\b(doubt|confidence|fail|anxious|fear|uncertain|stuck|worried)\b/.test(combined);
  const hasClarity = /\b(calm|grateful|happy|clear|peace|focused|hopeful|joy)\b/.test(combined);

  const baseConf =
    userTurns <= 1 ? 12 : userTurns === 2 ? 16 : userTurns < 6 ? 38 : userTurns < 12 ? 55 : 75;
  const conf = (active: boolean) => (active ? baseConf : 10);
  const subConf = (delta: number) =>
    userTurns < 3 ? baseConf : Math.max(15, baseConf - delta);

  return {
    analysis_version: '1.0',
    analysis_status: userTurns < 3 ? 'insufficient_data' : 'complete',
    maslow: {
      physiological: { score: hasClarity ? 72 : 55, confidence: conf(userTurns >= 3) },
      safety: { score: hasWorkStress ? 46 : 64, confidence: conf(hasWorkStress || hasClarity) },
      belonging_love: {
        score: hasRelationshipStrain ? 42 : 66,
        confidence: conf(hasRelationshipStrain || hasClarity),
      },
      esteem: { score: hasSelfDoubt ? 41 : 62, confidence: conf(hasSelfDoubt || hasClarity) },
      cognitive: { score: 66, confidence: conf(userTurns >= 4) },
      aesthetic: { score: 50, confidence: 8 },
      self_actualization: { score: hasClarity ? 70 : 54, confidence: conf(userTurns >= 5) },
      transcendence: { score: 50, confidence: 8 },
    },
    psychology: {
      primary_themes: hasWorkStress
        ? ['work pressure', 'seeking steadiness']
        : hasClarity
          ? ['reflective clarity', 'gratitude']
          : ['self-inquiry'],
      secondary_themes: hasRelationshipStrain ? ['desire for connection'] : [],
      blockages: hasSelfDoubt
        ? ['self-doubt under pressure']
        : hasWorkStress
          ? ['work-related mental tension']
          : hasRelationshipStrain
            ? ['unspoken emotional weight']
            : ['early mental noise & self-reflection'],
      confidence: baseConf,
    },
    chakras: {
      root: { score: hasWorkStress ? 43 : 62, confidence: conf(hasWorkStress || hasClarity) },
      sacral: {
        score: hasRelationshipStrain ? 48 : 60,
        confidence: conf(hasRelationshipStrain || hasClarity),
      },
      solar_plexus: { score: hasSelfDoubt ? 38 : 64, confidence: conf(hasSelfDoubt || hasClarity) },
      heart: { score: hasRelationshipStrain ? 40 : 68, confidence: conf(hasRelationshipStrain || hasClarity) },
      throat: { score: hasSelfDoubt ? 47 : 63, confidence: conf(userTurns >= 3) },
      third_eye: { score: hasClarity ? 72 : 58, confidence: conf(userTurns >= 3) },
      crown: { score: 56, confidence: conf(userTurns >= 5) },
      derivation_confidence: baseConf,
    },
    truth: {
      Ti: { score: hasClarity ? 74 : 62, confidence: baseConf },
      Tw: { score: hasWorkStress ? 58 : 64, confidence: subConf(5) },
      Tk: { score: 60, confidence: subConf(10) },
    },
    consciousness: {
      Ci: { score: hasClarity ? 75 : 64, confidence: baseConf },
      Cm: { score: hasSelfDoubt ? 52 : 66, confidence: subConf(5) },
      Cx: { score: hasClarity ? 70 : 58, confidence: subConf(10) },
    },
    world_balance: {
      business: { score: hasWorkStress ? 44 : 68, confidence: conf(hasWorkStress || userTurns >= 3) },
      family: {
        score: hasRelationshipStrain ? 48 : 60,
        confidence: conf(hasRelationshipStrain),
      },
      friend: {
        score: hasRelationshipStrain ? 46 : 62,
        confidence: conf(hasRelationshipStrain),
      },
    },
    growth_consciousness: {
      collective_intelligence_index: { score: 63, confidence: conf(userTurns >= 4) },
      global_consciousness_score: { score: 58, confidence: conf(userTurns >= 5) },
      balanced_thinking_ratio: { score: hasSelfDoubt ? 54 : 68, confidence: baseConf },
    },
    insights: [
      {
        insight: hasSelfDoubt
          ? 'Notice how self-critical thoughts tend to grow louder when external expectations feel unclear.'
          : 'You appear to be taking deliberate space to notice what actually matters to you today.',
        suggested_action: hasSelfDoubt
          ? 'Write down one concrete step you can finish in 15 minutes today.'
          : 'Spend 5 quiet minutes noting one small win before ending your day.',
        chakra: hasSelfDoubt ? 'solar_plexus' : 'heart',
      },
    ],
    evidence_summary: {
      strongest_evidence: userMessages
        .slice(0, 3)
        .map((m) => `User reflected on: "${m.content.trim().slice(0, 120)}"`),
      limitations: userTurns < 6 ? ['short conversation'] : [],
    },
  };
}

export async function analyzeSessionTranscript(
  env: AppEnv,
  input: AnalyzeSessionInput
): Promise<{
  validated: TelemetryOutput;
  derived: TelemetryLatestResponse;
  model: string;
  usage: { in: number; out: number };
}> {
  const userTurns = input.messages.filter((m) => m.role === 'user').length;
  const asOfIso = input.asOfIso ?? new Date().toISOString();

  if (env.USE_MOCK_LLM) {
    const rawMock = buildMockTelemetryOutput(input);
    const validated = validateAndCapTelemetry(rawMock, userTurns, input.messages.filter((m) => m.role === 'user').map((m) => m.content));
    const derived = computeDerivedMetrics(validated, env, asOfIso, 1);
    return {
      validated,
      derived,
      model: 'mock-telemetry',
      usage: { in: 120, out: 180 },
    };
  }

  const client = createDeepSeekClient(env);
  const messages: ChatMessageInput[] = [
    { role: 'system', content: buildTelemetryPrompt() },
    { role: 'user', content: formatTranscriptForPrompt(input) },
  ];

  // Parse loosely via sanitized candidate if needed; client.json validates with Zod,
  // so pass TelemetryOutputSchema directly and then enforce caps/clamping server-side.
  const { data, usage } = await client.json<TelemetryOutput>({
    messages,
    schema: z.preprocess(sanitizeTelemetryCandidate, TelemetryOutputSchema),
    temperature: 0.2,
    maxTokens: 5000,
    retries: 1,
    thinking: env.DEEPSEEK_ANALYSIS_THINKING === 'enabled',
  });

  const validated = validateAndCapTelemetry(data, userTurns, input.messages.filter((m) => m.role === 'user').map((m) => m.content));
  const derived = computeDerivedMetrics(validated, env, asOfIso, 1);

  return {
    validated,
    derived,
    model: env.DEEPSEEK_MODEL,
    usage,
  };
}
