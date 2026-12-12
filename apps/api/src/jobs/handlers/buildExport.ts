import type { AppEnv } from '../../config/env.js';
import { getServiceClient } from '../../db/supabase.js';
import { buildUserExportPayload } from '../../services/exportService.js';
import type { ClaimedJob } from '../queue.js';

export async function handleBuildExportJob(env: AppEnv, job: ClaimedJob): Promise<void> {
  const email = typeof job.payload?.email === 'string' ? job.payload.email : null;
  const payload = await buildUserExportPayload(env, job.userId, email);

  if (env.USE_MOCK_DATA && !env.DATABASE_URL) {
    return;
  }

  const service = getServiceClient(env);
  if (!service) return;

  const objectPath = `${job.userId}/export-${job.id}.json`;
  const body = Buffer.from(JSON.stringify(payload, null, 2), 'utf8');
  await service.storage.from('twin-avatars').upload(objectPath, body, {
    contentType: 'application/json',
    upsert: true,
  });
}
