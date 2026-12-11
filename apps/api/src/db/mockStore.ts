import type { ConsentKind, Language, MemoryKind } from '@sai/shared';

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

class InMemoryStore {
  public profiles = new Map<string, MockProfile>();
  public consents = new Map<string, MockConsent[]>();
  public memory = new Map<string, MockMemoryItem[]>();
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
    this.deletedUsers.clear();
  }
}

export const mockStore = new InMemoryStore();
