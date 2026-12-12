import {
  CHAKRA_DEFINITIONS,
  CHAKRA_IDS,
  computeIntuitiveAlignment,
  computeNeuralFocus,
  type ChakraId,
  type TelemetryLatestResponse,
  type TelemetryOutput,
} from '@sai/shared';
import { createDeepSeekClient } from '../ai/deepseek.js';
import { TWIN_TAGLINE_PROMPT } from '../ai/prompts/twin.js';
import type { AppEnv } from '../config/env.js';
import { mockStore, type MockTwinProfile, type MockTwinSoulCard } from '../db/mockStore.js';
import { createUserClient, getServiceClient } from '../db/supabase.js';
import { AppError } from '../middleware/error.js';
import { hasConsent } from './consentService.js';
import { randomUUID } from 'node:crypto';

export type TwinFilter = 'none' | 'dramatic' | 'ethereal' | 'mystic';

export interface SoulCardDto {
  unlocked: boolean;
  intuitiveAlignment: number | null;
  neuralFocus: number | null;
  lifeScore: number | null;
  topChakra: string | null;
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

const MAX_AVATAR_BYTES = 2 * 1024 * 1024;
const ALLOWED_MIME = new Map<string, string>([
  ['image/jpeg', 'jpg'],
  ['image/png', 'png'],
  ['image/webp', 'webp'],
]);

function checkMagicBytes(buf: Buffer, mime: string): boolean {
  if (buf.length < 12) return false;
  if (mime === 'image/jpeg') {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (mime === 'image/png') {
    return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  }
  if (mime === 'image/webp') {
    return (
      buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buf.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  return false;
}

function clampWords(raw: string, maxWords = 18): string {
  const words = raw.replace(/[\r\n"']+/g, ' ').trim().split(/\s+/).filter(Boolean);
  return words.slice(0, maxWords).join(' ');
}

function buildTopChakraName(snapshot: TelemetryLatestResponse): string {
  let bestId: ChakraId = CHAKRA_IDS[3];
  let bestScore = -1;
  for (const id of CHAKRA_IDS) {
    const score = snapshot.chakras[id]?.score ?? 0;
    if (score > bestScore) {
      bestScore = score;
      bestId = id;
    }
  }
  return CHAKRA_DEFINITIONS[bestId].name;
}

async function generateTagline(
  env: AppEnv,
  themes: string[],
  topChakra: string,
  lifeScore: number
): Promise<string> {
  const fallback =
    themes.length > 0
      ? `Steady clarity around ${themes[0]}, anchored through your ${topChakra.replace(' Chakra', '')} awareness.`
      : `Grounded reflection building steady clarity and balanced ${topChakra.replace(' Chakra', '')} alignment.`;

  if (env.USE_MOCK_LLM || !env.DEEPSEEK_API_KEY) {
    return clampWords(fallback, 18);
  }

  try {
    const deepseek = createDeepSeekClient(env);
    let out = '';
    for await (const chunk of deepseek.stream({
      messages: [
        { role: 'system', content: TWIN_TAGLINE_PROMPT },
        {
          role: 'user',
          content: `Themes: ${themes.join(', ') || 'clarity'}. Top chakra: ${topChakra}. Life Score: ${lifeScore}/100.`,
        },
      ],
      temperature: 0.4,
      maxTokens: 60,
      thinking: false,
    })) {
      if ('delta' in chunk) out += chunk.delta;
    }
    const clean = clampWords(out, 18);
    return clean || clampWords(fallback, 18);
  } catch {
    return clampWords(fallback, 18);
  }
}

async function computeSoulCard(
  env: AppEnv,
  userId: string,
  accessToken: string,
  cached: MockTwinSoulCard | null
): Promise<SoulCardDto> {
  let snapshot: TelemetryLatestResponse | null = null;
  let consciousnessRaw: TelemetryOutput['consciousness'] | null = null;

  if (env.USE_MOCK_DATA && !env.SUPABASE_URL) {
    snapshot =
      [...mockStore.telemetrySnapshots]
        .filter((s) => s.userId === userId)
        .sort((a, b) => b.snapshotDate.localeCompare(a.snapshotDate))[0]?.data ?? null;

    consciousnessRaw =
      [...mockStore.sessionAnalyses]
        .filter((a) => a.userId === userId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]?.result.consciousness ?? null;
  } else {
    const supabase = createUserClient(env, accessToken);
    const [snapRes, analysisRes] = await Promise.all([
      supabase
        .from('telemetry_snapshots')
        .select('data')
        .eq('user_id', userId)
        .order('snapshot_date', { ascending: false })
        .limit(1)
        .maybeSingle(),
      supabase
        .from('session_analysis')
        .select('result')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);

    snapshot = (snapRes.data as { data?: TelemetryLatestResponse } | null)?.data ?? null;
    consciousnessRaw =
      (analysisRes.data as { result?: TelemetryOutput } | null)?.result?.consciousness ?? null;
  }

  if (!snapshot) {
    return {
      unlocked: false,
      intuitiveAlignment: null,
      neuralFocus: null,
      lifeScore: null,
      topChakra: null,
      tagline: null,
      asOf: null,
    };
  }

  const fallbackC = snapshot.karma.consciousness.score;
  const metrics = {
    ci: consciousnessRaw?.Ci.score ?? fallbackC,
    cm: consciousnessRaw?.Cm.score ?? fallbackC,
    cx: consciousnessRaw?.Cx.score ?? fallbackC,
    thirdEye: snapshot.chakras.third_eye.score,
    heart: snapshot.chakras.heart.score,
    solarPlexus: snapshot.chakras.solar_plexus.score,
    balancedThinkingRatio: snapshot.growth.balancedThinking.score,
  };

  const intuitiveAlignment = computeIntuitiveAlignment(metrics);
  const neuralFocus = computeNeuralFocus(metrics);
  const topChakra = buildTopChakraName(snapshot);

  const reuseCachedTagline =
    cached && cached.asOf === snapshot.asOf && cached.tagline ? cached.tagline : null;
  const tagline =
    reuseCachedTagline ??
    (await generateTagline(
      env,
      snapshot.themes.primary,
      topChakra,
      snapshot.lifeScore
    ));

  return {
    unlocked: true,
    intuitiveAlignment,
    neuralFocus,
    lifeScore: snapshot.lifeScore,
    topChakra,
    tagline,
    asOf: snapshot.asOf,
  };
}

export async function getTwinState(
  env: AppEnv,
  userId: string,
  accessToken: string
): Promise<TwinStateResponse> {
  if (!env.FEATURE_TWIN) {
    throw new AppError('NOT_FOUND', 404, 'Digital Twin feature is disabled');
  }

  const consented = await hasConsent(env, userId, 'twin', accessToken);
  const lockedSoulCard: SoulCardDto = { unlocked: false, intuitiveAlignment: null, neuralFocus: null,
    lifeScore: null, topChakra: null, tagline: null, asOf: null };

  if (env.USE_MOCK_DATA && !env.SUPABASE_URL) {
    const existing = mockStore.twinProfiles.get(userId) ?? null;
    const soulCard = consented ? await computeSoulCard(env, userId, accessToken, existing?.soulCard ?? null) : lockedSoulCard;
    if (existing && consented) {
      existing.soulCard = soulCard;
    }

    return {
      consented,
      profile: existing
        ? {
            twinName: existing.twinName,
            avatarUrl: existing.avatarDataUrl,
            filter: existing.filter,
            auraIntensity: existing.auraIntensity,
            updatedAt: existing.updatedAt,
          }
        : null,
      soulCard,
    };
  }

  const supabase = createUserClient(env, accessToken);
  const { data: row, error } = await supabase
    .from('twin_profiles')
    .select('twin_name, avatar_path, filter, aura_intensity, soul_card, updated_at')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) {
    throw new AppError('INTERNAL', 500, 'Failed to fetch Digital Twin profile');
  }

  const twinRow = row as {
    twin_name: string;
    avatar_path: string | null;
    filter: TwinFilter;
    aura_intensity: number;
    soul_card: MockTwinSoulCard | null;
    updated_at: string;
  } | null;

  const soulCard = consented ? await computeSoulCard(env, userId, accessToken, twinRow?.soul_card ?? null) : lockedSoulCard;

  let avatarUrl: string | null = null;
  if (twinRow?.avatar_path) {
    const service = getServiceClient(env);
    if (service) {
      const { data: signed } = await service.storage
        .from('twin-avatars')
        .createSignedUrl(twinRow.avatar_path, 3600);
      avatarUrl = signed?.signedUrl ?? null;
    }
  }

  if (consented && twinRow && twinRow.soul_card?.asOf !== soulCard.asOf) {
    await supabase
      .from('twin_profiles')
      .update({ soul_card: soulCard })
      .eq('user_id', userId);
  }

  return {
    consented,
    profile: twinRow
      ? {
          twinName: twinRow.twin_name,
          avatarUrl,
          filter: twinRow.filter,
          auraIntensity: twinRow.aura_intensity,
          updatedAt: twinRow.updated_at,
        }
      : null,
    soulCard,
  };
}

export async function upsertTwinProfile(
  env: AppEnv,
  userId: string,
  accessToken: string,
  input: { twinName: string; filter: TwinFilter; auraIntensity: number }
): Promise<TwinStateResponse> {
  if (!env.FEATURE_TWIN) {
    throw new AppError('NOT_FOUND', 404, 'Digital Twin feature is disabled');
  }

  const consented = await hasConsent(env, userId, 'twin', accessToken);
  if (!consented) {
    throw new AppError(
      'CONSENT_REQUIRED',
      403,
      'Digital Twin consent is required before configuring your Twin.'
    );
  }

  const now = new Date().toISOString();

  if (env.USE_MOCK_DATA && !env.SUPABASE_URL) {
    const prev = mockStore.twinProfiles.get(userId);
    const soulCard = await computeSoulCard(env, userId, accessToken, prev?.soulCard ?? null);
    const next: MockTwinProfile = {
      userId,
      twinName: input.twinName,
      avatarPath: prev?.avatarPath ?? null,
      avatarDataUrl: prev?.avatarDataUrl ?? null,
      filter: input.filter,
      auraIntensity: input.auraIntensity,
      soulCard,
      createdAt: prev?.createdAt ?? now,
      updatedAt: now,
    };
    mockStore.twinProfiles.set(userId, next);
    const p = mockStore.getOrCreateProfile(userId);
    p.twinEnabled = true;
    p.updatedAt = now;

    return {
      consented: true,
      profile: {
        twinName: next.twinName,
        avatarUrl: next.avatarDataUrl,
        filter: next.filter,
        auraIntensity: next.auraIntensity,
        updatedAt: next.updatedAt,
      },
      soulCard,
    };
  }

  const supabase = createUserClient(env, accessToken);
  const soulCard = await computeSoulCard(env, userId, accessToken, null);

  const { error } = await supabase.from('twin_profiles').upsert(
    {
      user_id: userId,
      twin_name: input.twinName,
      filter: input.filter,
      aura_intensity: input.auraIntensity,
      soul_card: soulCard,
      updated_at: now,
    },
    { onConflict: 'user_id' }
  );

  if (error) {
    throw new AppError('INTERNAL', 500, 'Failed to save Digital Twin profile');
  }

  await supabase.from('profiles').update({ twin_enabled: true }).eq('id', userId);
  return getTwinState(env, userId, accessToken);
}

export async function uploadTwinAvatar(
  env: AppEnv,
  userId: string,
  accessToken: string,
  input: { mimeType: string; base64: string },
  scope: 'twin' | 'profile' = 'twin'
): Promise<{ avatarUrl: string; avatarPath: string }> {
  if (scope === 'twin' && !env.FEATURE_TWIN) {
    throw new AppError('NOT_FOUND', 404, 'Digital Twin feature is disabled');
  }

  const consented = scope === 'profile' || await hasConsent(env, userId, 'twin', accessToken);
  if (!consented) {
    throw new AppError('CONSENT_REQUIRED', 403, 'Digital Twin consent is required.');
  }

  const ext = ALLOWED_MIME.get(input.mimeType);
  if (!ext) {
    throw new AppError('VALIDATION', 400, 'Avatar must be jpeg, png, or webp');
  }

  const cleanBase64 = input.base64.replace(/^data:image\/\w+;base64,/i, '').trim();
  const buffer = Buffer.from(cleanBase64, 'base64');
  if (buffer.length === 0 || buffer.length > MAX_AVATAR_BYTES) {
    throw new AppError('VALIDATION', 400, 'Avatar image must be non-empty and <= 2 MB');
  }
  if (!checkMagicBytes(buffer, input.mimeType)) {
    throw new AppError('VALIDATION', 400, 'Invalid image file signature');
  }

  const avatarPath = `${userId}/avatar-${randomUUID()}.${ext}`;
  const now = new Date().toISOString();

  if (env.USE_MOCK_DATA && !env.SUPABASE_URL) {
    const dataUrl = `data:${input.mimeType};base64,${buffer.toString('base64')}`;
    const prev = mockStore.twinProfiles.get(userId);
    const p = mockStore.getOrCreateProfile(userId);
    if (scope === 'twin') p.twinEnabled = true;

    mockStore.twinProfiles.set(userId, {
      userId,
      twinName: prev?.twinName ?? `${p.displayName} 2.0`,
      avatarPath,
      avatarDataUrl: dataUrl,
      filter: prev?.filter ?? 'dramatic',
      auraIntensity: prev?.auraIntensity ?? 85,
      soulCard: prev?.soulCard ?? null,
      createdAt: prev?.createdAt ?? now,
      updatedAt: now,
    });

    return { avatarUrl: dataUrl, avatarPath };
  }

  const service = getServiceClient(env);
  if (!service) {
    throw new AppError('INTERNAL', 500, 'Storage client unavailable');
  }

  const { error: uploadErr } = await service.storage.from('twin-avatars').upload(avatarPath, buffer, {
    contentType: input.mimeType,
    upsert: true,
  });

  if (uploadErr) {
    throw new AppError('INTERNAL', 500, 'Failed to store Twin avatar');
  }

  const { data: signed, error: signErr } = await service.storage
    .from('twin-avatars')
    .createSignedUrl(avatarPath, 3600);
  if (signErr || !signed?.signedUrl) {
    throw new AppError('INTERNAL', 500, 'Failed to create signed avatar URL');
  }

  const supabase = createUserClient(env, accessToken);
  const { data: existingRow } = await supabase
    .from('twin_profiles')
    .select('twin_name')
    .eq('user_id', userId)
    .maybeSingle();

  if (existingRow) {
    const { error } = await supabase
      .from('twin_profiles')
      .update({ avatar_path: avatarPath, updated_at: now })
      .eq('user_id', userId);
    if (error) throw new AppError('INTERNAL', 500, 'Failed to save profile photo');
  } else {
    const { data: prof } = await supabase
      .from('profiles')
      .select('display_name')
      .eq('id', userId)
      .maybeSingle();
    const displayName = (prof as { display_name?: string } | null)?.display_name || 'Seeker';
    const { error } = await supabase.from('twin_profiles').insert({
      user_id: userId,
      twin_name: `${displayName} 2.0`,
      avatar_path: avatarPath,
      filter: 'dramatic',
      aura_intensity: 85,
    });
    if (error) throw new AppError('INTERNAL', 500, 'Failed to save profile photo');
  }

  // Remove previous versions only after the new photo has been stored and linked.
  const { data: existingFiles } = await service.storage.from('twin-avatars').list(userId);
  const oldPaths = (existingFiles ?? []).filter((file) => /^avatar[.-]/.test(file.name))
    .map((file) => `${userId}/${file.name}`).filter((path) => path !== avatarPath);
  if (oldPaths.length) await service.storage.from('twin-avatars').remove(oldPaths);

  return { avatarUrl: signed.signedUrl, avatarPath };
}

/** Shared account photo: reads the same stored avatar as Digital Twin without generating a Soul Card. */
export async function getProfileAvatar(env: AppEnv, userId: string, accessToken: string): Promise<{ avatarUrl: string | null }> {
  if (env.USE_MOCK_DATA && !env.SUPABASE_URL) {
    return { avatarUrl: mockStore.twinProfiles.get(userId)?.avatarDataUrl ?? null };
  }
  const supabase = createUserClient(env, accessToken);
  const { data, error } = await supabase.from('twin_profiles').select('avatar_path').eq('user_id', userId).maybeSingle();
  if (error) throw new AppError('INTERNAL', 500, 'Failed to load profile photo');
  if (!data?.avatar_path) return { avatarUrl: null };
  const service = getServiceClient(env);
  if (!service) throw new AppError('INTERNAL', 500, 'Storage client unavailable');
  const { data: signed, error: signError } = await service.storage.from('twin-avatars').createSignedUrl(data.avatar_path, 3600);
  if (signError || !signed?.signedUrl) throw new AppError('INTERNAL', 500, 'Failed to load profile photo');
  return { avatarUrl: signed.signedUrl };
}
