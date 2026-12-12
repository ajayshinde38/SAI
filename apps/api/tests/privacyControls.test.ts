import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as analysis from '../src/ai/analysis/analyze.js';
import { parseEnv } from '../src/config/env.js';
import { mockStore } from '../src/db/mockStore.js';
import { handleSessionAnalysisJob } from '../src/jobs/handlers/sessionAnalysis.js';
import { recordConsent } from '../src/services/consentService.js';
import { getTwinState } from '../src/services/twinService.js';

const env = parseEnv({ NODE_ENV: 'test', LOG_LEVEL: 'silent', USE_MOCK_DATA: 'true', USE_MOCK_LLM: 'true' });
beforeEach(() => mockStore.reset());
afterEach(() => vi.restoreAllMocks());

describe('Optional processing withdrawal', () => {
  it('does not save an analysis if consent is withdrawn during the model request', async () => {
    const userId = 'privacy-user', sessionId = 'privacy-session', now = new Date().toISOString();
    mockStore.getOrCreateProfile(userId);
    mockStore.sessions.set(sessionId, { id: sessionId, userId, kind: 'sai', title: null, summary: null,
      summarizedUntil: null, stage: 'exploration', state: {}, safetyMode: false, status: 'active',
      messageCount: 3, startedAt: now, lastMessageAt: now, endedAt: null, analyzedAt: null });
    mockStore.messages.set(sessionId, ['I feel work pressure.', 'I am trying to understand it.', 'I would like a calmer day.'].map((content, index) => ({
      id: `message-${index}`, sessionId, userId, role: 'user', content, status: 'complete', clientMsgId: null,
      safetyLevel: 'none', model: null, promptVersion: null, tokensIn: null, tokensOut: null, createdAt: now,
    })));
    await recordConsent(env, userId, 'test', { kind: 'chat_analysis', version: 'test', granted: true });
    const original = analysis.analyzeSessionTranscript;
    vi.spyOn(analysis, 'analyzeSessionTranscript').mockImplementation(async (...args) => {
      const result = await original(...args);
      // Distinct timestamp makes the revoked choice unambiguously latest.
      const granted = mockStore.consents.get(userId)![0]!;
      granted.createdAt = '2026-01-01T00:00:00.000Z';
      await recordConsent(env, userId, 'test', { kind: 'chat_analysis', version: 'test', granted: false });
      return result;
    });
    await handleSessionAnalysisJob(env, { id: 'job', kind: 'session_analysis', userId, sessionId, payload: {}, attempts: 1 });
    expect(mockStore.sessionAnalyses).toHaveLength(0);
    expect(mockStore.telemetrySnapshots).toHaveLength(0);
    expect(mockStore.sessions.get(sessionId)!.analyzedAt).toBeNull();
  });

  it('does not read Dashboard scores to compute a Twin Soul Card when Twin consent is off', async () => {
    // Any score access here would throw, showing a non-consented calculation was attempted.
    Object.defineProperty(mockStore, 'telemetrySnapshots', { configurable: true, get() { throw new Error('unexpected optional access'); }, set() {} });
    try {
      const result = await getTwinState(env, 'user', 'test');
      expect(result.consented).toBe(false);
      expect(result.soulCard.unlocked).toBe(false);
    } finally {
      Object.defineProperty(mockStore, 'telemetrySnapshots', { configurable: true, writable: true, value: [] });
    }
  });
});
