import 'dotenv/config';
import { parseEnv } from '../config/env.js';
import { createLogger } from '../config/logger.js';

const env = parseEnv(process.env);
const logger = createLogger(env);

let stopping = false;
logger.info({ nodeEnv: env.NODE_ENV }, 'SAI background worker initialized (Phase 1 skeleton)');

const timer = setInterval(() => {
  if (stopping) return;
  // Job polling & handlers wired in Phase 4/5
}, 5_000);

function shutdown(signal: string) {
  stopping = true;
  clearInterval(timer);
  logger.info({ signal }, 'Shutting down worker gracefully');
  process.exit(0);
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
