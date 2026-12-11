import crypto from 'node:crypto';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const supabaseUrl = process.env.SUPABASE_URL || '';
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY || '';
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const hasSupabaseCreds = Boolean(supabaseUrl && supabaseAnonKey && serviceRoleKey);

describe.skipIf(!hasSupabaseCreds)('Supabase RLS isolation (User A vs User B)', () => {
  let service: SupabaseClient;
  let clientA: SupabaseClient;
  let clientB: SupabaseClient;
  let userAId = '';
  let userBId = '';
  let sessionAId = '';

  beforeAll(async () => {
    service = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const emailA = `rls-a-${Date.now()}@test.kaalquant.local`;
    const emailB = `rls-b-${Date.now()}@test.kaalquant.local`;
    const password = `RlsTest!${crypto.randomUUID()}`;

    const createdA = await service.auth.admin.createUser({
      email: emailA,
      password,
      email_confirm: true,
    });
    const createdB = await service.auth.admin.createUser({
      email: emailB,
      password,
      email_confirm: true,
    });
    userAId = createdA.data.user!.id;
    userBId = createdB.data.user!.id;

    const authA = createClient(supabaseUrl, supabaseAnonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const authB = createClient(supabaseUrl, supabaseAnonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const signA = await authA.auth.signInWithPassword({ email: emailA, password });
    const signB = await authB.auth.signInWithPassword({ email: emailB, password });

    clientA = createClient(supabaseUrl, supabaseAnonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${signA.data.session!.access_token}` } },
    });
    clientB = createClient(supabaseUrl, supabaseAnonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${signB.data.session!.access_token}` } },
    });

    // Seed User A records across user-writable and service-written tables
    const { data: sess } = await clientA
      .from('chat_sessions')
      .insert({ user_id: userAId, kind: 'sai', title: 'Private A' })
      .select('id')
      .single();
    sessionAId = sess!.id as string;

    await clientA.from('consents').insert({
      user_id: userAId,
      kind: 'terms',
      version: '1.0',
      granted: true,
    });
    await clientA.from('chat_messages').insert({
      session_id: sessionAId,
      user_id: userAId,
      role: 'user',
      content: 'Private message A',
    });
    await clientA.from('user_memory').insert({
      user_id: userAId,
      kind: 'goal',
      content: 'Private goal A',
    });
    await clientA.from('user_insights').insert({
      user_id: userAId,
      session_id: sessionAId,
      insight: 'Private insight A',
    });
    await clientA.from('user_actions').insert({
      user_id: userAId,
      description: 'Private action A',
    });
    await clientA.from('healing_sessions').insert({
      user_id: userAId,
      chakra: 'heart',
      frequency_hz: 639,
    });
    await clientA.from('aura_scans').insert({
      user_id: userAId,
      emotions: { happy: 0.9 },
      dominant_emotion: 'happy',
      energy_band: 'high',
      archetype: 'Radiant Creator',
      chakra: 'heart',
      frequency_hz: 639,
    });
    await clientA.from('face_descriptors').insert({
      user_id: userAId,
      embedding: `[${new Array(128).fill(0.01).join(',')}]`,
    });
    await clientA.from('twin_profiles').insert({
      user_id: userAId,
      twin_name: 'A Twin',
    });

    await service.from('session_analysis').insert({
      session_id: sessionAId,
      user_id: userAId,
      analysis_version: '1.0',
      formula_version: 'sum-v1',
      result: {},
    });
    await service.from('telemetry_snapshots').insert({
      user_id: userAId,
      snapshot_date: '2026-12-11',
      data: {},
      life_score: 70,
    });
    await service.from('usage_events').insert({
      user_id: userAId,
      kind: 'chat',
      tokens_in: 10,
      tokens_out: 20,
    });
    await service.from('jobs').insert({
      kind: 'title',
      user_id: userAId,
      session_id: sessionAId,
    });
  });

  afterAll(async () => {
    if (service) {
      if (userAId) await service.auth.admin.deleteUser(userAId);
      if (userBId) await service.auth.admin.deleteUser(userBId);
    }
  });

  const allUserIdTables = [
    'consents',
    'chat_sessions',
    'chat_messages',
    'user_memory',
    'user_insights',
    'user_actions',
    'healing_sessions',
    'aura_scans',
    'face_descriptors',
    'twin_profiles',
    'session_analysis',
    'telemetry_snapshots',
    'usage_events',
    'jobs',
  ];

  it('prevents User B from reading User A rows on profiles and every table', async () => {
    const { data: profB } = await clientB.from('profiles').select('id').eq('id', userAId);
    expect(profB).toEqual([]);

    for (const table of allUserIdTables) {
      const { data, error } = await clientB.from(table).select('*').eq('user_id', userAId);
      expect(error).toBeNull();
      expect(data).toEqual([]);
    }
  });

  it('prevents User B from writing User A rows or writing to service-only tables', async () => {
    const { error: insertSessionErr } = await clientB
      .from('chat_sessions')
      .insert({ user_id: userAId, kind: 'sai', title: 'Hijack' });
    expect(insertSessionErr).not.toBeNull();

    for (const roTable of ['session_analysis', 'telemetry_snapshots', 'usage_events', 'jobs']) {
      const { error } = await clientB.from(roTable).insert({ user_id: userBId });
      expect(error).not.toBeNull();
    }
  });
});
