import type { AppEnv } from '../../config/env.js';
import { mockStore } from '../../db/mockStore.js';
import { getServiceClient } from '../../db/supabase.js';
import type { ClaimedJob } from '../queue.js';

export async function handleDeleteAccountJob(env: AppEnv, job: ClaimedJob): Promise<void> {
  if (env.USE_MOCK_DATA && !env.SUPABASE_URL) {
    mockStore.profiles.delete(job.userId);
    mockStore.consents.delete(job.userId);
    mockStore.memory.delete(job.userId);
    mockStore.insights.delete(job.userId);
    mockStore.actions.delete(job.userId);
    for (const [sid, sess] of mockStore.sessions.entries()) {
      if (sess.userId === job.userId) {
        mockStore.sessions.delete(sid);
        mockStore.messages.delete(sid);
      }
    }
    mockStore.sessionAnalyses = mockStore.sessionAnalyses.filter((a) => a.userId !== job.userId);
    mockStore.telemetrySnapshots = mockStore.telemetrySnapshots.filter(
      (s) => s.userId !== job.userId
    );
    mockStore.healingSessions = mockStore.healingSessions.filter((h) => h.userId !== job.userId);
    mockStore.auraScans = mockStore.auraScans.filter((a) => a.userId !== job.userId);
    mockStore.faceDescriptors = mockStore.faceDescriptors.filter((d) => d.userId !== job.userId);
    mockStore.twinProfiles.delete(job.userId);
    mockStore.deletedUsers.add(job.userId);
    return;
  }

  const service = getServiceClient(env);
  if (!service) return;

  // Delete storage objects owned by user in twin-avatars
  const { data: files } = await service.storage.from('twin-avatars').list(job.userId);
  if (files && files.length > 0) {
    const paths = files.map((f) => `${job.userId}/${f.name}`);
    await service.storage.from('twin-avatars').remove(paths);
  }

  // Deleting auth.users row cascades to profiles and all user tables
  const { error } = await service.auth.admin.deleteUser(job.userId);
  if (error) {
    throw new Error(`Failed to delete auth user: ${error.message}`);
  }
}
