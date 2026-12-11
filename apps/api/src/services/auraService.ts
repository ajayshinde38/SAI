import crypto from 'node:crypto';
import {
  classifyAuraFromEmotions,
  euclideanDistance128,
  type ChakraId,
  type EmotionKey,
  type EnergyBand,
} from '@sai/shared';
import type { AppEnv } from '../config/env.js';
import { mockStore } from '../db/mockStore.js';
import { createUserClient } from '../db/supabase.js';
import { AppError } from '../middleware/error.js';
import { hasConsent } from './consentService.js';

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

interface AuraScanRow {
  id: string;
  emotions: Record<EmotionKey, number>;
  dominant_emotion: EmotionKey;
  energy_band: EnergyBand;
  archetype: string;
  chakra: ChakraId;
  frequency_hz: number;
  created_at: string;
}

const FACE_VERIFY_THRESHOLD = 0.6;

function mapAuraScanRow(row: AuraScanRow): AuraScanDto {
  return {
    id: row.id,
    emotions: row.emotions,
    dominantEmotion: row.dominant_emotion,
    energyBand: row.energy_band,
    archetype: row.archetype,
    chakra: row.chakra,
    frequencyHz: row.frequency_hz,
    createdAt: row.created_at,
  };
}

function parseVector(raw: unknown): number[] {
  if (Array.isArray(raw)) {
    return raw.map((n) => Number(n));
  }
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed)) return parsed.map((n) => Number(n));
    } catch {
      // ignore invalid pgvector text
    }
  }
  return [];
}

export async function createAuraScan(
  env: AppEnv,
  userId: string,
  accessToken: string,
  input: {
    emotions: Record<EmotionKey, number>;
    dominantEmotion: EmotionKey;
    energyBand: EnergyBand;
    archetype: string;
    chakra: ChakraId;
    frequencyHz: number;
  }
): Promise<AuraScanDto> {
  if (!env.FEATURE_AURA) {
    throw new AppError('NOT_FOUND', 404, 'Aura feature is disabled');
  }

  const allowed = await hasConsent(env, userId, 'face_scan', accessToken);
  if (!allowed) {
    throw new AppError(
      'CONSENT_REQUIRED',
      403,
      'Face scan consent is required before saving aura telemetry.'
    );
  }

  // Server deterministically computes archetype mapping from the supplied normalized emotion vector
  const classified = classifyAuraFromEmotions(input.emotions);
  const now = new Date().toISOString();

  if (env.USE_MOCK_DATA && !env.SUPABASE_URL) {
    mockStore.getOrCreateProfile(userId);
    const created: AuraScanDto & { userId: string } = {
      id: crypto.randomUUID(),
      userId,
      emotions: classified.emotions,
      dominantEmotion: classified.dominantEmotion,
      energyBand: classified.energyBand,
      archetype: classified.archetype,
      chakra: classified.chakra,
      frequencyHz: classified.frequencyHz,
      createdAt: now,
    };
    mockStore.auraScans.unshift(created);
    return {
      id: created.id,
      emotions: created.emotions,
      dominantEmotion: created.dominantEmotion,
      energyBand: created.energyBand,
      archetype: created.archetype,
      chakra: created.chakra,
      frequencyHz: created.frequencyHz,
      createdAt: created.createdAt,
    };
  }

  const supabase = createUserClient(env, accessToken);
  const { data, error } = await supabase
    .from('aura_scans')
    .insert({
      user_id: userId,
      emotions: classified.emotions,
      dominant_emotion: classified.dominantEmotion,
      energy_band: classified.energyBand,
      archetype: classified.archetype,
      chakra: classified.chakra,
      frequency_hz: classified.frequencyHz,
      created_at: now,
    })
    .select(
      'id, emotions, dominant_emotion, energy_band, archetype, chakra, frequency_hz, created_at'
    )
    .single();

  if (error || !data) {
    throw new AppError('INTERNAL', 500, 'Failed to persist aura scan');
  }

  return mapAuraScanRow(data as AuraScanRow);
}

export async function listAuraScans(
  env: AppEnv,
  userId: string,
  accessToken: string
): Promise<AuraScanDto[]> {
  if (!env.FEATURE_AURA) {
    throw new AppError('NOT_FOUND', 404, 'Aura feature is disabled');
  }

  if (env.USE_MOCK_DATA && !env.SUPABASE_URL) {
    return mockStore.auraScans
      .filter((s) => s.userId === userId)
      .slice(0, 20)
      .map((s) => ({
        id: s.id,
        emotions: s.emotions,
        dominantEmotion: s.dominantEmotion,
        energyBand: s.energyBand,
        archetype: s.archetype,
        chakra: s.chakra,
        frequencyHz: s.frequencyHz,
        createdAt: s.createdAt,
      }));
  }

  const supabase = createUserClient(env, accessToken);
  const { data, error } = await supabase
    .from('aura_scans')
    .select(
      'id, emotions, dominant_emotion, energy_band, archetype, chakra, frequency_hz, created_at'
    )
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(20);

  if (error) {
    throw new AppError('INTERNAL', 500, 'Failed to list aura scans');
  }
  return ((data ?? []) as AuraScanRow[]).map(mapAuraScanRow);
}

export async function saveFaceDescriptor(
  env: AppEnv,
  userId: string,
  accessToken: string,
  embedding: number[]
): Promise<{ id: string; createdAt: string }> {
  if (!env.FEATURE_FACE_VERIFY) {
    throw new AppError('NOT_FOUND', 404, 'Face verification is disabled');
  }

  const allowed = await hasConsent(env, userId, 'face_descriptor', accessToken);
  if (!allowed) {
    throw new AppError(
      'CONSENT_REQUIRED',
      403,
      'Face descriptor consent is required to save welcome-back verification.'
    );
  }

  const now = new Date().toISOString();

  if (env.USE_MOCK_DATA && !env.SUPABASE_URL) {
    const id = crypto.randomUUID();
    mockStore.faceDescriptors.unshift({
      id,
      userId,
      embedding: [...embedding],
      createdAt: now,
    });
    return { id, createdAt: now };
  }

  const supabase = createUserClient(env, accessToken);
  const { data, error } = await supabase
    .from('face_descriptors')
    .insert({
      user_id: userId,
      embedding: JSON.stringify(embedding),
      created_at: now,
    })
    .select('id, created_at')
    .single();

  if (error || !data) {
    throw new AppError('INTERNAL', 500, 'Failed to save face descriptor');
  }

  return {
    id: (data as { id: string }).id,
    createdAt: (data as { created_at: string }).created_at,
  };
}

export async function verifyOwnFaceDescriptor(
  env: AppEnv,
  userId: string,
  accessToken: string,
  embedding: number[]
): Promise<{ enrolled: boolean; verified: boolean; distance: number | null }> {
  if (!env.FEATURE_FACE_VERIFY) {
    throw new AppError('NOT_FOUND', 404, 'Face verification is disabled');
  }

  const allowed = await hasConsent(env, userId, 'face_descriptor', accessToken);
  if (!allowed) {
    throw new AppError(
      'CONSENT_REQUIRED',
      403,
      'Face descriptor consent is required to verify welcome-back face recognition.'
    );
  }

  let storedVectors: number[][] = [];

  if (env.USE_MOCK_DATA && !env.SUPABASE_URL) {
    storedVectors = mockStore.faceDescriptors
      .filter((d) => d.userId === userId)
      .slice(0, 5)
      .map((d) => d.embedding);
  } else {
    const supabase = createUserClient(env, accessToken);
    const { data, error } = await supabase
      .from('face_descriptors')
      .select('embedding')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(5);

    if (error) {
      throw new AppError('INTERNAL', 500, 'Failed to query face descriptors');
    }
    storedVectors = ((data ?? []) as Array<{ embedding: unknown }>)
      .map((r) => parseVector(r.embedding))
      .filter((vec) => vec.length === 128);
  }

  if (storedVectors.length === 0) {
    return { enrolled: false, verified: false, distance: null };
  }

  let minDistance = Number.POSITIVE_INFINITY;
  for (const vec of storedVectors) {
    const d = euclideanDistance128(vec, embedding);
    if (d < minDistance) minDistance = d;
  }

  return {
    enrolled: true,
    verified: minDistance < FACE_VERIFY_THRESHOLD,
    distance: Number.isFinite(minDistance) ? Number(minDistance.toFixed(4)) : null,
  };
}

export async function deleteAllFaceData(
  env: AppEnv,
  userId: string,
  accessToken: string
): Promise<void> {
  if (env.USE_MOCK_DATA && !env.SUPABASE_URL) {
    mockStore.faceDescriptors = mockStore.faceDescriptors.filter((d) => d.userId !== userId);
    mockStore.auraScans = mockStore.auraScans.filter((s) => s.userId !== userId);
    return;
  }

  const supabase = createUserClient(env, accessToken);
  const { error: descErr } = await supabase
    .from('face_descriptors')
    .delete()
    .eq('user_id', userId);
  if (descErr) {
    throw new AppError('INTERNAL', 500, 'Failed to delete face descriptors');
  }

  const { error: scanErr } = await supabase.from('aura_scans').delete().eq('user_id', userId);
  if (scanErr) {
    throw new AppError('INTERNAL', 500, 'Failed to delete aura scans');
  }
}
