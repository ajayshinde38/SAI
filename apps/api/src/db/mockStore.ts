import type {
  ActionStatus,
  ChakraId,
  ConsentKind,
  EmotionKey,
  EnergyBand,
  Language,
  MemoryKind,
  SessionKind,
  TelemetryLatestResponse,
  TelemetryOutput,
} from '@sai/shared';

export interface MockProfile {
  id: string;
  displayName: string;
  timezone: string;
  language: Language;
  ageConfirmed18: boolean;
  onboardingCompletedAt: string | null;
  twinEnabled: boolean;
  welcomeLine: string | null;
  welcomeLineDate: string | null;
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
  summarizedUntil: string | null;
  stage: string;
  state: Record<string, unknown>;
  safetyMode: boolean;
  status: 'active' | 'ended';
  messageCount: number;
  startedAt: string;
  lastMessageAt: string;
  endedAt: string | null;
  analyzedAt: string | null;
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

export interface MockInsight {
  id: string;
  userId: string;
  sessionId: string | null;
  insight: string;
  chakra: ChakraId | null;
  createdAt: string;
}

export interface MockAction {
  id: string;
  userId: string;
  insightId: string | null;
  description: string;
  status: ActionStatus;
  createdAt: string;
  checkedInAt: string | null;
}

export type JobKind =
  | 'update_state'
  | 'extract_memory'
  | 'title'
  | 'summarize'
  | 'session_analysis'
  | 'recompute_snapshots'
  | 'delete_account'
  | 'build_export';

export interface MockJob {
  id: string;
  kind: JobKind;
  userId: string;
  sessionId: string | null;
  payload: Record<string, unknown>;
  status: 'queued' | 'running' | 'done' | 'failed';
  attempts: number;
  lastError: string | null;
  runAt: string;
  startedAt: string | null;
  finishedAt: string | null;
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

export interface MockSessionAnalysis {
  id: string;
  sessionId: string;
  userId: string;
  analysisVersion: string;
  formulaVersion: string;
  model: string;
  result: TelemetryOutput;
  tScore: number;
  cScore: number;
  eScore: number;
  weakChakras: ChakraId[];
  createdAt: string;
}

export interface MockTelemetrySnapshot {
  id: string;
  userId: string;
  snapshotDate: string;
  data: TelemetryLatestResponse;
  lifeScore: number;
  updatedAt: string;
}

export interface MockHealingSession {
  id: string;
  userId: string;
  chakra: ChakraId | 'universal';
  frequencyHz: number;
  durationSeconds: number;
  completed: boolean;
  startedAt: string;
}

export interface MockAuraScan {
  id: string;
  userId: string;
  emotions: Record<EmotionKey, number>;
  dominantEmotion: EmotionKey;
  energyBand: EnergyBand;
  archetype: string;
  chakra: ChakraId;
  frequencyHz: number;
  createdAt: string;
}

export interface MockFaceDescriptor {
  id: string;
  userId: string;
  embedding: number[];
  createdAt: string;
}

export interface MockTwinSoulCard {
  unlocked: boolean;
  intuitiveAlignment: number | null;
  neuralFocus: number | null;
  lifeScore: number | null;
  topChakra: string | null;
  archetype: string | null;
  tagline: string | null;
  asOf: string | null;
}

export interface MockTwinProfile {
  userId: string;
  twinName: string;
  avatarPath: string | null;
  avatarDataUrl: string | null;
  filter: 'none' | 'dramatic' | 'ethereal' | 'mystic';
  auraIntensity: number;
  soulCard: MockTwinSoulCard | null;
  createdAt: string;
  updatedAt: string;
}

class InMemoryStore {
  public profiles = new Map<string, MockProfile>();
  public consents = new Map<string, MockConsent[]>();
  public memory = new Map<string, MockMemoryItem[]>();
  public sessions = new Map<string, MockSession>();
  public messages = new Map<string, MockMessage[]>();
  public insights = new Map<string, MockInsight[]>();
  public actions = new Map<string, MockAction[]>();
  public jobs: MockJob[] = [];
  public usageEvents: MockUsageEvent[] = [];
  public sessionAnalyses: MockSessionAnalysis[] = [];
  public telemetrySnapshots: MockTelemetrySnapshot[] = [];
  public healingSessions: MockHealingSession[] = [];
  public auraScans: MockAuraScan[] = [];
  public faceDescriptors: MockFaceDescriptor[] = [];
  public twinProfiles = new Map<string, MockTwinProfile>();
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
        welcomeLine: null,
        welcomeLineDate: null,
        createdAt: now,
        updatedAt: now,
      };
      this.profiles.set(userId, profile);
    }
    return profile;
  }

  purgeUser(userId: string): void {
    this.profiles.delete(userId);
    this.consents.delete(userId);
    this.memory.delete(userId);
    this.insights.delete(userId);
    this.actions.delete(userId);
    for (const [sid, sess] of this.sessions.entries()) {
      if (sess.userId === userId) {
        this.sessions.delete(sid);
        this.messages.delete(sid);
      }
    }
    this.sessionAnalyses = this.sessionAnalyses.filter((a) => a.userId !== userId);
    this.telemetrySnapshots = this.telemetrySnapshots.filter((s) => s.userId !== userId);
    this.healingSessions = this.healingSessions.filter((h) => h.userId !== userId);
    this.auraScans = this.auraScans.filter((a) => a.userId !== userId);
    this.faceDescriptors = this.faceDescriptors.filter((d) => d.userId !== userId);
    this.usageEvents = this.usageEvents.filter((u) => u.userId !== userId);
    this.jobs = this.jobs.filter((j) => j.userId !== userId);
    this.twinProfiles.delete(userId);
    this.deletedUsers.add(userId);
  }

  reset(): void {
    this.profiles.clear();
    this.consents.clear();
    this.memory.clear();
    this.sessions.clear();
    this.messages.clear();
    this.insights.clear();
    this.actions.clear();
    this.jobs = [];
    this.usageEvents = [];
    this.sessionAnalyses = [];
    this.telemetrySnapshots = [];
    this.healingSessions = [];
    this.auraScans = [];
    this.faceDescriptors = [];
    this.twinProfiles.clear();
    this.deletedUsers.clear();
  }
}

export const mockStore = new InMemoryStore();
