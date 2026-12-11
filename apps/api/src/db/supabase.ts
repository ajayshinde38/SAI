import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { AppEnv } from '../config/env.js';

let cachedServiceClient: SupabaseClient | null = null;

export function getServiceClient(env: AppEnv): SupabaseClient | null {
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
    return null;
  }
  if (!cachedServiceClient) {
    cachedServiceClient = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
  }
  return cachedServiceClient;
}

/**
 * Returns the server-side Supabase Postgres client for user-scoped queries.
 * Authentication is enforced by Express `requireAuth` (Clerk JWT verification),
 * and every service query explicitly filters by the verified `userId`.
 */
export function createUserClient(env: AppEnv, accessToken: string): SupabaseClient {
  const service = getServiceClient(env);
  if (service) {
    return service;
  }
  if (!env.SUPABASE_URL || !env.SUPABASE_ANON_KEY) {
    throw new Error('Supabase URL and service role key (or anon key) must be configured');
  }
  return createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  });
}
