import 'dotenv/config';
import { parseEnv, type AppEnv } from '../config/env.js';
import { createLogger } from '../config/logger.js';
import { handleDeleteAccountJob } from './handlers/deleteAccount.js';
import { handleExtractMemoryJob } from './handlers/extractMemory.js';
import { handleSummarizeJob, handleTitleJob } from './handlers/summaryAndTitle.js';
import { handleUpdateStateJob } from './handlers/updateState.js';
import { claimNextJob, completeJob, failJob, type ClaimedJob } from './queue.js';

export async function dispatchJob(env: AppEnv, job: ClaimedJob): Promise<void> {
  switch (job.kind) {
    case 'update_state':
      await handleUpdateStateJob(env, job);
      return;
    case 'extract_memory':
      await handleExtractMemoryJob(env, job);
      return;
    case 'title':
      await handleTitleJob(env, job);
      return;
    case 'summarize':
      await handleSummarizeJob(env, job);
      return;
    case 'delete_account':
      await handleDeleteAccountJob(env, job);
      return;
    case 'session_analysis':
    case 'recompute_snapshots':
    case 'build_export':
      // Wired in Phase 5 and Phase 8
      return;
  }
}

export async function pollAndRunOne(env: AppEnv): Promise<boolean> {
  const job = await claimNextJob(env);
  if (!job) return false;
  try {
    await dispatchJob(env, job);
    await completeJob(env, job.id);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unknown worker error';
    await failJob(env, job, msg);
  }
  return true;
}

const isMainModule =
  typeof process !== 'undefined' &&
  Array.isArray(process.argv) &&
  process.argv[1]?.includes('worker');

if (isMainModule) {
  const env = parseEnv(process.env);
  const logger = createLogger(env);
  let stopping = false;

  logger.info({ nodeEnv: env.NODE_ENV }, 'SAI background worker started');

  const timer = setInterval(() => {
    if (stopping) return;
    void pollAndRunOne(env).catch((err) => {
      logger.error({ err }, 'Worker tick error');
    });
  }, 2_500);

  const shutdown = (signal: string) => {
    stopping = true;
    clearInterval(timer);
    logger.info({ signal }, 'Shutting down worker gracefully');
    process.exit(0);
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}
