import path from 'node:path';
import dotenv from 'dotenv';

dotenv.config({ path: path.resolve(process.cwd(), '../../.env') });
dotenv.config();
import { parseEnv, type AppEnv } from '../config/env.js';
import { createLogger } from '../config/logger.js';
import { handleBuildExportJob } from './handlers/buildExport.js';
import { handleDeleteAccountJob } from './handlers/deleteAccount.js';
import { handleExtractMemoryJob } from './handlers/extractMemory.js';
import { handleRecomputeSnapshotsJob } from './handlers/recomputeSnapshots.js';
import { handleSessionAnalysisJob } from './handlers/sessionAnalysis.js';
import { handleSummarizeJob, handleTitleJob } from './handlers/summaryAndTitle.js';
import { handleUpdateStateJob } from './handlers/updateState.js';
import { claimNextJob, completeJob, failJob, type ClaimedJob } from './queue.js';
import { startScheduler } from './scheduler.js';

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
      await handleSessionAnalysisJob(env, job);
      return;
    case 'recompute_snapshots':
      await handleRecomputeSnapshotsJob(env, job);
      return;
    case 'build_export':
      await handleBuildExportJob(env, job);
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

export function startWorker(env: AppEnv, intervalMs = 2_500): () => Promise<void> {
  const logger = createLogger(env);
  let stopping = false;
  let active: Promise<void> | null = null;

  logger.info({ nodeEnv: env.NODE_ENV }, 'SAI background worker started');

  const timer = setInterval(() => {
    if (stopping || active) return;
    active = (async () => {
      // Drain the shared queue serially; never overlap analysis jobs on timer ticks.
      while (!stopping && await pollAndRunOne(env)) { /* drain ready jobs */ }
    })().catch((err) => {
      logger.error({ err }, 'Worker tick error');
    }).finally(() => { active = null; });
  }, intervalMs);

  const stopScheduler = startScheduler(env, logger);

  return async () => {
    stopping = true;
    clearInterval(timer);
    stopScheduler();
    await active;
  };
}

const isMainModule = process.argv[1]?.includes('worker');
if (isMainModule) {
  const env = parseEnv(process.env);
  const logger = createLogger(env);
  const stopWorker = startWorker(env);
  const shutdown = async (signal: string) => {
    logger.info({ signal }, 'Shutting down worker gracefully');
    await stopWorker();
    process.exit(0);
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}
