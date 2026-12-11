import crypto from 'node:crypto';
import type { Language } from '@sai/shared';
import type { AppEnv } from '../config/env.js';
import { mockStore } from '../db/mockStore.js';
import { createUserClient, getServiceClient } from '../db/supabase.js';
import { AppError } from '../middleware/error.js';
import { listConsents, summarizeLatestConsents } from './consentService.js';

export interface UserProfileDto {
  id: string;
  email: string | null;
  displayName: string;
  timezone: string;
  language: Language;
  ageConfirmed18: boolean;
  onboardingCompletedAt: string | null;
  twinEnabled: boolean;
}

interface ProfileRow {
  id: string;
  display_name: string;
  timezone: string;
  language: Language;
  age_confirmed_18: boolean;
  onboarding_completed_at: string | null;
  twin_enabled: boolean;
}

function mapProfileRow(row: ProfileRow, email: string | null): UserProfileDto {
  return {
    id: row.id,
    email,
    displayName: row.display_name,
    timezone: row.timezone,
    language: row.language,
    ageConfirmed18: row.age_confirmed_18,
    onboardingCompletedAt: row.onboarding_completed_at,
    twinEnabled: row.twin_enabled,
  };
}

export async function getMe(
  env: AppEnv,
  userId: string,
  email: string | null,
  accessToken: string
) {
  if (env.USE_MOCK_DATA && !env.SUPABASE_URL) {
    const p = mockStore.getOrCreateProfile(userId);
    const consents = await listConsents(env, userId, accessToken);
    return {
      profile: {
        id: p.id,
        email,
        displayName: p.displayName,
        timezone: p.timezone,
        language: p.language,
        ageConfirmed18: p.ageConfirmed18,
        onboardingCompletedAt: p.onboardingCompletedAt,
        twinEnabled: p.twinEnabled,
      },
      consents: summarizeLatestConsents(consents),
    };
  }

  const supabase = createUserClient(env, accessToken);
  const { data: initialProfile, error } = await supabase
    .from('profiles')
    .select(
      'id, display_name, timezone, language, age_confirmed_18, onboarding_completed_at, twin_enabled'
    )
    .eq('id', userId)
    .maybeSingle();

  if (error) {
    throw new AppError('INTERNAL', 500, 'Failed to load profile');
  }

  let data = initialProfile;
  // Ensure profile row exists if user was created before trigger
  if (!data) {
    const inserted = await supabase
      .from('profiles')
      .upsert({ id: userId, display_name: 'Seeker' }, { onConflict: 'id' })
      .select(
        'id, display_name, timezone, language, age_confirmed_18, onboarding_completed_at, twin_enabled'
      )
      .single();
    if (inserted.error || !inserted.data) {
      throw new AppError('INTERNAL', 500, 'Failed to initialize profile');
    }
    data = inserted.data;
  }

  const consents = await listConsents(env, userId, accessToken);
  return {
    profile: mapProfileRow(data as ProfileRow, email),
    consents: summarizeLatestConsents(consents),
  };
}

export async function updateMe(
  env: AppEnv,
  userId: string,
  email: string | null,
  accessToken: string,
  patch: {
    displayName?: string;
    timezone?: string;
    language?: Language;
    ageConfirmed18?: boolean;
    onboardingCompleted?: boolean;
  }
) {
  const current = await getMe(env, userId, email, accessToken);
  const nextAgeConfirmed = patch.ageConfirmed18 ?? current.profile.ageConfirmed18;

  if (patch.onboardingCompleted) {
    if (!nextAgeConfirmed) {
      throw new AppError('VALIDATION', 400, 'You must confirm that you are 18 or older.');
    }
    const termsGranted = current.consents.terms?.granted === true;
    const privacyGranted = current.consents.privacy?.granted === true;
    if (!termsGranted || !privacyGranted) {
      throw new AppError(
        'CONSENT_REQUIRED',
        403,
        'Terms of Service and Privacy Policy consent are required to complete onboarding.'
      );
    }
  }

  if (env.USE_MOCK_DATA && !env.SUPABASE_URL) {
    const p = mockStore.getOrCreateProfile(userId);
    if (patch.displayName !== undefined) p.displayName = patch.displayName;
    if (patch.timezone !== undefined) p.timezone = patch.timezone;
    if (patch.language !== undefined) p.language = patch.language;
    if (patch.ageConfirmed18 !== undefined) p.ageConfirmed18 = patch.ageConfirmed18;
    if (patch.onboardingCompleted && !p.onboardingCompletedAt) {
      p.onboardingCompletedAt = new Date().toISOString();
    }
    p.updatedAt = new Date().toISOString();
    return getMe(env, userId, email, accessToken);
  }

  const updateFields: Record<string, unknown> = {};
  if (patch.displayName !== undefined) updateFields.display_name = patch.displayName;
  if (patch.timezone !== undefined) updateFields.timezone = patch.timezone;
  if (patch.language !== undefined) updateFields.language = patch.language;
  if (patch.ageConfirmed18 !== undefined) updateFields.age_confirmed_18 = patch.ageConfirmed18;
  if (patch.onboardingCompleted && !current.profile.onboardingCompletedAt) {
    updateFields.onboarding_completed_at = new Date().toISOString();
  }

  if (Object.keys(updateFields).length > 0) {
    const supabase = createUserClient(env, accessToken);
    const { error } = await supabase.from('profiles').update(updateFields).eq('id', userId);
    if (error) {
      throw new AppError('INTERNAL', 500, 'Failed to update profile');
    }
  }

  return getMe(env, userId, email, accessToken);
}

export async function requestAccountDeletion(
  env: AppEnv,
  userId: string
): Promise<{ jobId: string; status: 'queued' | 'completed' }> {
  if (env.USE_MOCK_DATA && !env.SUPABASE_URL) {
    mockStore.profiles.delete(userId);
    mockStore.consents.delete(userId);
    mockStore.memory.delete(userId);
    mockStore.deletedUsers.add(userId);
    return { jobId: crypto.randomUUID(), status: 'completed' };
  }

  const service = getServiceClient(env);
  if (!service) {
    throw new AppError('INTERNAL', 500, 'Account deletion service is not configured');
  }

  const { data, error } = await service
    .from('jobs')
    .insert({
      kind: 'delete_account',
      user_id: userId,
      payload: { requestedAt: new Date().toISOString() },
      status: 'queued',
    })
    .select('id')
    .single();

  if (error || !data) {
    throw new AppError('INTERNAL', 500, 'Failed to enqueue account deletion');
  }

  return { jobId: (data as { id: string }).id, status: 'queued' };
}
