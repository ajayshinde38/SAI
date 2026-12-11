import type { ConsentKind, Language, MemoryKind, SessionKind } from '@sai/shared';

export interface MockProfile {
  id: string;
  displayName: string;
  timezone: string;
  language: Language;
  ageConfirmed18: boolean;
  onboardingCompletedAt: string | null;
  twinEnabled: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface MockConsent {
  id: string;
  userId: string;
  kind: ConsentKind;
  version: string;
  granted: boolean;
  createdAt: string;
}

export interface MockMemoryItem {
  id: string;
  userId: string;
  kind: MemoryKind;
  content: string;
  confidence: number;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface MockSession {
  id: string;
  userId: string;
  kind: SessionKind;
  title: string | null;
  summary: string | null;
  stage: string;
  state: Record<string, unknown>;
  safetyMode: boolean;
  status: 'active' | 'ended';
  messageCount: number;
  startedAt: string;
  lastMessageAt: string;
  endedAt: string | null;
}

export interface MockMessage {
  id: string;
  sessionId: string;
  userId: string;
  role: 'user' | 'assistant';
  content: string;
  status: 'complete' | 'partial' | 'error';
  clientMsgId: string | null;
  safetyLevel: 'none' | 'concern' | 'crisis';
  model: string | null;
  promptVersion: string | null;
  tokensIn: number | null;
  tokensOut: number | null;
  createdAt: string;
}

export interface MockUsageEvent {
  id: string;
  userId: string;
  kind: string;
  model: string;
  tokensIn: number;
  tokensOut: number;
  createdAt: string;
}

class InMemoryStore {
  public profiles = new Map<string, MockProfile>();
  public consents = new Map<string, MockConsent[]>();
  public memory = new Map<string, MockMemoryItem[]>();
  public sessions = new Map<string, MockSession>();
  public messages = new Map<string, MockMessage[]>();
  public usageEvents: MockUsageEvent[] = [];
  public deletedUsers = new Set<string>();

  getOrCreateProfile(userId: string): MockProfile {
    let profile = this.profiles.get(userId);
    if (!profile) {
      const now = new Date().toISOString();
      profile = {
        id: userId,
        displayName: 'Seeker',
        timezone: 'Asia/Kolkata',
        language: 'en',
        ageConfirmed18: false,
        onboardingCompletedAt: null,
        twinEnabled: false,
        createdAt: now,
        updatedAt: now,
      };
      this.profiles.set(userId, profile);
    }
    return profile;
  }

  reset(): void {
    this.profiles.clear();
    this.consents.clear();
    this.memory.clear();
    this.sessions.clear();
    this.messages.clear();
    this.usageEvents = [];
    this.deletedUsers.clear();
  }
}

export const mockStore = new InMemoryStore();
