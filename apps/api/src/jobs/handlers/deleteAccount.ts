import type { AppEnv } from '../../config/env.js';
import { mockStore } from '../../db/mockStore.js';
import { getServiceClient } from '../../db/supabase.js';
import type { ClaimedJob } from '../queue.js';

async function deleteClerkUserIfConfigured(env: AppEnv, userId: string): Promise<void> {
  if (!env.CLERK_SECRET_KEY) return;
  const res = await fetch(`https://api.clerk.com/v1/users/${encodeURIComponent(userId)}`, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${env.CLERK_SECRET_KEY}`,
    },
  });
  if (!res.ok && res.status !== 404) {
    const detail = await res.text().catch(() => '');
    throw new Error(`Failed to delete Clerk user (${res.status}): ${detail}`);
  }
}

export async function handleDeleteAccountJob(env: AppEnv, job: ClaimedJob): Promise<void> {
  if (env.USE_MOCK_DATA && !env.DATABASE_URL) {
    mockStore.purgeUser(job.userId);
    return;
  }

  const service = getServiceClient(env);
  if (service) {
    // Delete storage objects owned by user in twin-avatars
    const { data: files } = await service.storage.from('twin-avatars').list(job.userId);
    if (files && files.length > 0) {
      const paths = files.map((f) => `${job.userId}/${f.name}`);
      await service.storage.from('twin-avatars').remove(paths);
    }

    // Deleting profiles row cascades to all user-owned tables
    const { error: profErr } = await service.from('profiles').delete().eq('id', job.userId);
    if (profErr) {
      throw new Error(`Failed to delete user profile data: ${profErr.message}`);
    }
  }

  await deleteClerkUserIfConfigured(env, job.userId);
}
