import path from 'node:path';
import dotenv from 'dotenv';
import { createApp } from './app.js';

dotenv.config({ path: path.resolve(process.cwd(), '../../.env') });
dotenv.config();
import { parseEnv } from './config/env.js';
import { createLogger } from './config/logger.js';

const env = parseEnv(process.env);
const logger = createLogger(env);
const app = createApp(env);

const server = app.listen(env.PORT, () => {
  logger.info({ port: env.PORT, nodeEnv: env.NODE_ENV }, 'SAI API server listening');
});

function shutdown(signal: string) {
  logger.info({ signal }, 'Shutting down API server gracefully');
  server.close((err) => {
    if (err) {
      logger.error({ err }, 'Error closing HTTP server');
      process.exit(1);
    }
    process.exit(0);
  });
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
