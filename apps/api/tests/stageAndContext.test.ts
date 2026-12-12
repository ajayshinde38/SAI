import { describe, expect, it } from 'vitest';
import { buildChatContext, estimateTokens } from '../src/ai/context/builder.js';
import { SAI_SYSTEM_PROMPT } from '../src/ai/prompts/sai.js';
import {
  buildDirective,
  createInitialSessionState,
  detectForceDepth,
  selectNextStage,
} from '../src/ai/stage/stateMachine.js';

describe('SAI stage machine (table-driven)', () => {
  it('follows staged transitions and advances at most one stage per turn', () => {
    const base = createInitialSessionState();

    // Early turns stay in exploration
    expect(
      selectNextStage({ currentStage: 'exploration', state: base, userTurnCount: 1 })
    ).toBe('exploration');

    // Rich first message with evidence_level >= 2 can move to psychological
    expect(
      selectNextStage({
        currentStage: 'exploration',
        state: { ...base, evidence_level: 2 },
        userTurnCount: 1,
      })
    ).toBe('psychological');

    // Even if ready_for_five_part is true, exploration advances at most 1 step (to psychological) unless forced
    expect(
      selectNextStage({
        currentStage: 'exploration',
        state: { ...base, evidence_level: 3, ready_for_five_part: true },
        userTurnCount: 4,
      })
    ).toBe('psychological');

    // psychological -> spiritual when psych_blockage.confidence >= 0.6 and turns >= 5
    expect(
      selectNextStage({
        currentStage: 'psychological',
        state: {
          ...base,
          evidence_level: 2,
          psych_blockage: { text: 'fear of failure', confidence: 0.65 },
        },
        userTurnCount: 5,
      })
    ).toBe('spiritual');

    // spiritual -> integration when ready_for_five_part is true
    expect(
      selectNextStage({
        currentStage: 'spiritual',
        state: { ...base, evidence_level: 3, ready_for_five_part: true },
        userTurnCount: 6,
      })
    ).toBe('integration');

    // integration -> healing_action when user_accepted_insight
    expect(
      selectNextStage({
        currentStage: 'integration',
        state: { ...base, evidence_level: 3, ready_for_five_part: true, user_accepted_insight: true },
        userTurnCount: 7,
      })
    ).toBe('healing_action');
  });

  it('handles follow_up, forceDepth, backward transitions, and safetyMode', () => {
    const base = createInitialSessionState();

    expect(
      selectNextStage({
        currentStage: 'exploration',
        state: base,
        userTurnCount: 1,
        hasOpenActions: true,
      })
    ).toBe('follow_up');

    expect(detectForceDepth('Just give me advice on this')).toBe(true);
    expect(
      selectNextStage({
        currentStage: 'exploration',
        state: base,
        userTurnCount: 2,
        forceDepth: true,
      })
    ).toBe('integration');

    // Backward move if evidence_level drops below 2
    expect(
      selectNextStage({
        currentStage: 'spiritual',
        state: { ...base, evidence_level: 1 },
        userTurnCount: 6,
      })
    ).toBe('exploration');

    // Safety mode overrides everything
    expect(
      selectNextStage({
        currentStage: 'integration',
        state: { ...base, ready_for_five_part: true },
        userTurnCount: 6,
        safetyMode: true,
      })
    ).toBe('exploration');

    expect(buildDirective('exploration', { safetyMode: true })).toContain('SAFETY MODE ACTIVE');
    expect(buildDirective('exploration', { safetyLevel: 'concern' })).toContain('CARE DIRECTIVE');
  });
});

describe('Context builder', () => {
  it('places static SAI_SYSTEM_PROMPT first and enforces MAX_HISTORY_TOKENS budget', () => {
    const history = Array.from({ length: 20 }, (_, i) => ({
      role: (i % 2 === 0 ? 'user' : 'assistant') as 'user' | 'assistant',
      content: `Turn ${i}: ` + 'reflection '.repeat(25),
    }));

    const messages = buildChatContext({
      userName: 'Aarav',
      language: 'en',
      localTimeLabel: 'Thu 09:00 PM',
      summary: 'Discussing work burnout.',
      memory: [
        {
          kind: 'goal',
          content: 'Wants calmer evenings',
          confidence: 0.9,
          updatedAt: new Date().toISOString(),
        },
      ],
      openActions: [{ description: 'Take 5 slow breaths', status: 'open' }],
      stage: 'exploration',
      safetyMode: false,
      safetyLevel: 'none',
      history,
      latestUserMessage: 'Today felt lighter.',
      maxHistoryTokens: 250,
    });

    expect(messages[0]!.role).toBe('system');
    expect(messages[0]!.content.startsWith(SAI_SYSTEM_PROMPT)).toBe(true);
    expect(messages[0]!.content).toContain('RUNTIME CONTEXT');
    expect(messages[0]!.content).toContain('Use English as the default reply language');
    expect(messages[0]!.content).toContain('Wants calmer evenings');
    expect(messages[messages.length - 1]!).toEqual({
      role: 'user',
      content: 'Today felt lighter.',
    });

    const historyTokens = messages
      .slice(1)
      .reduce((sum, m) => sum + estimateTokens(m.content), 0);
    expect(historyTokens).toBeLessThanOrEqual(250);
  });
});
