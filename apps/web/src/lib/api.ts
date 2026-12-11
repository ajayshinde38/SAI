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
} from '@sai/shared';
import { isSupabaseAuthConfigured, supabaseAuth } from './supabase.js';

export interface ApiErrorPayload {
  code: string;
  message: string;
  requestId?: string;
}

export class ApiClientError extends Error {
  public readonly code: string;
  public readonly status: number;
  public readonly requestId?: string;
  public readonly retryAfterSec?: number;

  constructor(
    code: string,
    status: number,
    message: string,
    requestId?: string,
    retryAfterSec?: number
  ) {
    super(message);
    this.name = 'ApiClientError';
    this.code = code;
    this.status = status;
    this.requestId = requestId;
    this.retryAfterSec = retryAfterSec;
  }
}

export const API_BASE_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:8080'
).replace(/\/+$/, '');

let unauthorizedHandler: (() => void) | null = null;
let mockTokenGetter: (() => string | null) | null = null;

export function registerUnauthorizedHandler(handler: () => void): void {
  unauthorizedHandler = handler;
}

export function registerMockTokenGetter(getter: (() => string | null) | null): void {
  mockTokenGetter = getter;
}

export async function getAccessToken(): Promise<string | null> {
  if (isSupabaseAuthConfigured && supabaseAuth) {
    const { data } = await supabaseAuth.auth.getSession();
    if (data.session?.access_token) {
      return data.session.access_token;
    }
  }
  if (import.meta.env.VITE_USE_MOCK_DATA === 'true' && !import.meta.env.PROD && mockTokenGetter) {
    return mockTokenGetter();
  }
  return null;
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = await getAccessToken();
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const normalizedPath = path.startsWith('/api/') ? path : `/api/v1${path.startsWith('/') ? path : `/${path}`}`;
  const res = await fetch(`${API_BASE_URL}${normalizedPath}`, {
    ...options,
    headers,
  });

  if (res.status === 204) {
    return undefined as T;
  }

  const retryAfterHeader = res.headers.get('Retry-After');
  const retryAfterSec = retryAfterHeader ? Number(retryAfterHeader) : undefined;

  let json: unknown = null;
  try {
    json = await res.json();
  } catch {
    json = null;
  }

  if (!res.ok) {
    const errObj =
      json && typeof json === 'object' && 'error' in json
        ? (json as { error: ApiErrorPayload }).error
        : null;
    const code = errObj?.code || (res.status === 401 ? 'UNAUTHENTICATED' : 'INTERNAL');
    const message =
      errObj?.message || `Request failed with status ${res.status}`;

    if (res.status === 401 && unauthorizedHandler) {
      unauthorizedHandler();
    }

    throw new ApiClientError(
      code,
      res.status,
      message,
      errObj?.requestId,
      Number.isFinite(retryAfterSec) ? retryAfterSec : undefined
    );
  }

  return json as T;
}

export interface ProfileDto {
  id: string;
  email: string | null;
  displayName: string;
  timezone: string;
  language: Language;
  ageConfirmed18: boolean;
  onboardingCompletedAt: string | null;
  twinEnabled: boolean;
}

export interface ConsentDto {
  id: string;
  userId: string;
  kind: ConsentKind;
  version: string;
  granted: boolean;
  createdAt: string;
}

export interface MeResponse {
  profile: ProfileDto;
  consents: Partial<Record<ConsentKind, ConsentDto>>;
}

export interface MemoryItemDto {
  id: string;
  kind: MemoryKind;
  content: string;
  confidence: number;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ChatSessionDto {
  id: string;
  kind: SessionKind;
  title: string | null;
  stage: string;
  status: 'active' | 'ended';
  messageCount: number;
  startedAt: string;
  lastMessageAt: string;
  endedAt: string | null;
}

export interface ChatMessageDto {
  id: string;
  sessionId: string;
  role: 'user' | 'assistant';
  content: string;
  status: 'complete' | 'partial' | 'error';
  clientMsgId: string | null;
  safetyLevel: 'none' | 'concern' | 'crisis';
  createdAt: string;
}

export interface ActionDto {
  id: string;
  insightId: string | null;
  description: string;
  status: ActionStatus;
  createdAt: string;
  checkedInAt: string | null;
}

export type TelemetryRange = '7d' | '30d' | '90d';

export interface TelemetryStatusDto {
  status: 'idle' | 'queued' | 'running' | 'done' | 'failed';
  jobId: string | null;
  delayed: boolean;
  error: string | null;
  updatedAt: string | null;
}

export interface TelemetryHistoryPoint {
  date: string;
  lifeScore: number;
  energy: number;
  truth: number;
  consciousness: number;
  confidence: number;
}

export interface InstantAnalysisResponse {
  status: 'queued' | 'insufficient_data';
  jobId: string | null;
  sessionId: string | null;
}

export interface HealingSessionDto {
  id: string;
  chakra: ChakraId | 'universal';
  frequencyHz: number;
  durationSeconds: number;
  completed: boolean;
  startedAt: string;
}

export interface HealingStatsDto {
  totalMinutes: number;
  completedSessions: number;
  streakDays: number;
  minutesByChakra: Record<string, number>;
}

export interface AuraScanDto {
  id: string;
  emotions: Record<EmotionKey, number>;
  dominantEmotion: EmotionKey;
  energyBand: EnergyBand;
  archetype: string;
  chakra: ChakraId;
  frequencyHz: number;
  createdAt: string;
}

export type TwinFilter = 'none' | 'dramatic' | 'ethereal' | 'mystic';

export interface SoulCardDto {
  unlocked: boolean;
  intuitiveAlignment: number | null;
  neuralFocus: number | null;
  lifeScore: number | null;
  topChakra: string | null;
  archetype: string | null;
  tagline: string | null;
  asOf: string | null;
}

export interface TwinProfileDto {
  twinName: string;
  avatarUrl: string | null;
  filter: TwinFilter;
  auraIntensity: number;
  updatedAt: string;
}

export interface TwinStateResponse {
  consented: boolean;
  profile: TwinProfileDto | null;
  soulCard: SoulCardDto;
}

export const apiClient = {
  getWelcome: () =>
    apiFetch<{ line: string | null; openActions: ActionDto[] }>('/me/welcome'),
  patchAction: (id: string, status: ActionStatus) =>
    apiFetch<{ action: ActionDto }>(`/actions/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),
  getMe: () => apiFetch<MeResponse>('/me'),
  patchMe: (patch: {
    displayName?: string;
    timezone?: string;
    language?: Language;
    ageConfirmed18?: boolean;
    onboardingCompleted?: boolean;
  }) =>
    apiFetch<MeResponse>('/me', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),
  deleteAccount: () =>
    apiFetch<{ jobId: string; status: string }>('/me', {
      method: 'DELETE',
      body: JSON.stringify({ confirm: 'DELETE' }),
    }),
  getConsents: () =>
    apiFetch<{
      latest: Partial<Record<ConsentKind, ConsentDto>>;
      history: ConsentDto[];
    }>('/consents'),
  recordConsent: (input: { kind: ConsentKind; version: string; granted: boolean }) =>
    apiFetch<{ consent: ConsentDto }>('/consents', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  listMemory: () => apiFetch<{ items: MemoryItemDto[] }>('/memory'),
  updateMemory: (id: string, patch: { content?: string; kind?: MemoryKind; active?: boolean }) =>
    apiFetch<{ item: MemoryItemDto }>(`/memory/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),
  deleteMemory: (id: string) =>
    apiFetch<void>(`/memory/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  forgetAllMemory: () => apiFetch<void>('/memory', { method: 'DELETE' }),
  listSessions: (params: { kind?: SessionKind; cursor?: string; q?: string; limit?: number } = {}) => {
    const qs = new URLSearchParams();
    if (params.kind) qs.set('kind', params.kind);
    if (params.cursor) qs.set('cursor', params.cursor);
    if (params.q) qs.set('q', params.q);
    if (params.limit) qs.set('limit', String(params.limit));
    const query = qs.toString();
    return apiFetch<{ sessions: ChatSessionDto[]; nextCursor: string | null }>(
      `/sessions${query ? `?${query}` : ''}`
    );
  },
  getSession: (id: string) =>
    apiFetch<{ session: ChatSessionDto; messages: ChatMessageDto[] }>(
      `/sessions/${encodeURIComponent(id)}`
    ),
  renameSession: (id: string, title: string) =>
    apiFetch<{ session: ChatSessionDto }>(`/sessions/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ title }),
    }),
  deleteSession: (id: string) =>
    apiFetch<void>(`/sessions/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  endSession: (id: string) =>
    apiFetch<{ status: 'ended' | 'insufficient_data'; jobId: string | null }>(
      `/sessions/${encodeURIComponent(id)}/end`,
      { method: 'POST' }
    ),
  triggerInstantAnalysis: (sessionId?: string) =>
    apiFetch<InstantAnalysisResponse>('/analysis/instant', {
      method: 'POST',
      body: JSON.stringify(sessionId ? { sessionId } : {}),
    }),
  getTelemetryStatus: () => apiFetch<TelemetryStatusDto>('/telemetry/status'),
  getTelemetryLatest: () =>
    apiFetch<{ empty: boolean; snapshot: TelemetryLatestResponse | null }>('/telemetry/latest'),
  getTelemetryHistory: (range: TelemetryRange = '30d') =>
    apiFetch<{ range: TelemetryRange; points: TelemetryHistoryPoint[] }>(
      `/telemetry/history?range=${encodeURIComponent(range)}`
    ),
  startHealingSession: (input: { chakra: ChakraId | 'universal'; frequencyHz: number }) =>
    apiFetch<{ session: HealingSessionDto }>('/healing/sessions', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  endHealingSession: (
    id: string,
    input: { durationSeconds: number; completed: boolean }
  ) =>
    apiFetch<{ session: HealingSessionDto; completedActionId: string | null }>(
      `/healing/sessions/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(input),
      }
    ),
  getHealingStats: () => apiFetch<HealingStatsDto>('/healing/stats'),
  createAuraScan: (input: {
    emotions: Record<EmotionKey, number>;
    dominantEmotion: EmotionKey;
    energyBand: EnergyBand;
    archetype: string;
    chakra: ChakraId;
    frequencyHz: number;
  }) =>
    apiFetch<{ scan: AuraScanDto }>('/aura/scans', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  listAuraScans: () => apiFetch<{ scans: AuraScanDto[] }>('/aura/scans'),
  saveFaceDescriptor: (embedding: number[]) =>
    apiFetch<{ descriptor: { id: string; createdAt: string } }>('/aura/face-descriptor', {
      method: 'POST',
      body: JSON.stringify({ embedding }),
    }),
  verifyFaceDescriptor: (embedding: number[]) =>
    apiFetch<{ enrolled: boolean; verified: boolean; distance: number | null }>(
      '/aura/face-verify',
      {
        method: 'POST',
        body: JSON.stringify({ embedding }),
      }
    ),
  deleteFaceData: () => apiFetch<void>('/aura/face-data', { method: 'DELETE' }),
  getTwin: () => apiFetch<TwinStateResponse>('/twin'),
  upsertTwin: (input: { twinName: string; filter: TwinFilter; auraIntensity: number }) =>
    apiFetch<TwinStateResponse>('/twin', {
      method: 'PUT',
      body: JSON.stringify(input),
    }),
  uploadTwinAvatar: (input: { mimeType: 'image/jpeg' | 'image/png' | 'image/webp'; base64: string }) =>
    apiFetch<{ avatarUrl: string; avatarPath: string }>('/twin/avatar', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  exportMyData: () => apiFetch<Record<string, unknown>>('/me/export', { method: 'POST' }),
};
