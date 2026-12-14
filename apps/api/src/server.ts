import path from 'node:path';
import dotenv from 'dotenv';
import { createApp } from './app.js';
import { startWorker } from './jobs/worker.js';
import { startLocalPersistence } from './db/localPersistence.js';

dotenv.config({ path: path.resolve(process.cwd(), '../../.env') });
dotenv.config();
import { parseEnv } from './config/env.js';
import { createLogger } from './config/logger.js';

const env = parseEnv(process.env);
const logger = createLogger(env);
const isLocalStore = env.NODE_ENV === 'development' && env.USE_MOCK_DATA && !env.DATABASE_URL;
const stopPersistence = isLocalStore
  ? startLocalPersistence(path.resolve(process.cwd(), '../../.sai-local/data.json'))
  : null;
// Run the background worker inside the dev server process for both local store and dev DB.
const stopWorker = env.NODE_ENV === 'development' ? startWorker(env, isLocalStore ? 500 : 2500) : null;
const app = createApp(env);

const server = app.listen(env.PORT, () => {
  logger.info({ port: env.PORT, nodeEnv: env.NODE_ENV }, 'SAI API server listening');
});

async function shutdown(signal: string) {
  logger.info({ signal }, 'Shutting down API server gracefully');
  server.close(async (err) => {
    await stopWorker?.();
    stopPersistence?.();
    if (err) {
      logger.error({ err }, 'Error closing HTTP server');
      process.exit(1);
    }
    process.exit(0);
  });
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
