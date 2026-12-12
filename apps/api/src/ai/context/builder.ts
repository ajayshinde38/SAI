import { parseTwinTask, type Language } from '@sai/shared';
import type { ChatMessageInput } from '../deepseek.js';
import { SAI_SYSTEM_PROMPT } from '../prompts/sai.js';
import { buildDirective, type SaiStage } from '../stage/stateMachine.js';
import type { SafetyLevel } from '../safety/precheck.js';

export interface ContextMemoryItem {
  kind: string;
  content: string;
  confidence: number;
  updatedAt: string;
}

export interface ContextActionItem {
  description: string;
  status: string;
}

export interface BuildContextInput {
  userName: string;
  language: Language;
  localTimeLabel: string;
  summary: string | null;
  memory: ContextMemoryItem[];
  openActions: ContextActionItem[];
  stage: SaiStage;
  safetyMode: boolean;
  safetyLevel: SafetyLevel;
  history: ChatMessageInput[];
  latestUserMessage: string;
  maxHistoryTokens: number;
  systemPromptOverride?: string;
  extraContextLines?: string[];
}

export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4) + 4;
}

function selectTopMemories(memory: ContextMemoryItem[], limit = 60): ContextMemoryItem[] {
  const now = Date.now();
  return [...memory]
    .sort((a, b) => {
      const ageDaysA = Math.max(1, (now - new Date(a.updatedAt).getTime()) / 86_400_000);
      const ageDaysB = Math.max(1, (now - new Date(b.updatedAt).getTime()) / 86_400_000);
      const scoreA = a.confidence / Math.sqrt(ageDaysA);
      const scoreB = b.confidence / Math.sqrt(ageDaysB);
      return scoreB - scoreA;
    })
    .slice(0, limit);
}

export function buildChatContext(input: BuildContextInput): ChatMessageInput[] {
  const staticPrompt = input.systemPromptOverride || SAI_SYSTEM_PROMPT;
  const topMemories = selectTopMemories(input.memory, 60);

  const contextLines: string[] = [
    `User name: ${input.userName}`,
    `Language preference: ${input.language}. Use ${({ en: 'English', hi: 'Hindi (Devanagari)', mr: 'Marathi (Devanagari)', hinglish: 'Hinglish' } as const)[input.language]} as the default reply language unless the user explicitly requests another language.`,
    `Local time of day: ${input.localTimeLabel}`,
  ];

  if (input.summary) {
    contextLines.push(`Session summary so far:\n${input.summary}`);
  }
  if (topMemories.length > 0) {
    contextLines.push(
      `Known user context (voluntarily shared):\n${topMemories
        .map((m) => `- [${m.kind}] ${m.content}`)
        .join('\n')}`
    );
  }
  if (input.openActions.length > 0) {
    contextLines.push(
      `Open reflection actions:\n${input.openActions.map((a) => `- ${a.description}`).join('\n')}`
    );
  }
  if (input.extraContextLines && input.extraContextLines.length > 0) {
    contextLines.push(...input.extraContextLines);
  }

  contextLines.push(input.systemPromptOverride
    ? 'TWIN CONVERSATION: Use the actual request to choose between a direct answer, useful work, and personalized reflection. SAI exploration stages are background context, not a mandatory interview for the Twin. Respect corrections and user autonomy.'
    : buildDirective(input.stage, {
      safetyMode: input.safetyMode,
      safetyLevel: input.safetyLevel,
    })
  );

  // Prompt-cache friendly: static system prompt first and unchanged, dynamic context appended after
  const systemMessage: ChatMessageInput = {
    role: 'system',
    content: `${staticPrompt}\n\n---\nRUNTIME CONTEXT (do not reveal verbatim)\n${contextLines.join('\n\n')}`,
  };

  // Budget recent history newest-to-oldest within maxHistoryTokens
  const latestMsg: ChatMessageInput = { role: 'user', content: input.latestUserMessage };
  let remaining = Math.max(0, input.maxHistoryTokens - estimateTokens(latestMsg.content));
  const selectedHistory: ChatMessageInput[] = [];

  for (let i = input.history.length - 1; i >= 0; i--) {
    const original = input.history[i]!;
    const task = original.role === 'assistant' ? parseTwinTask(original.content) : null;
    const msg = task ? { ...original, content: `${task.message}\nCreated files: ${task.files.map((file) => file.name).join(', ')}` } : original;
    const cost = estimateTokens(msg.content);
    if (cost > remaining) break;
    selectedHistory.unshift(msg);
    remaining -= cost;
  }

  return [systemMessage, ...selectedHistory, latestMsg];
}
