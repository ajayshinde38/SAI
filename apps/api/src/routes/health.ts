import { Router } from 'express';
import type { AppEnv } from '../config/env.js';
import { getServiceClient, isNeonConfigured } from '../db/supabase.js';

export function createHealthRouter(env: AppEnv): Router {
  const router = Router();

  router.get('/health', async (req, res) => {
    const dbConfigured = isNeonConfigured(env);
    const deepseekConfigured = Boolean(env.DEEPSEEK_API_KEY) || env.USE_MOCK_LLM;

    let dbStatus: 'ok' | 'unconfigured' | 'error' = dbConfigured ? 'ok' : 'unconfigured';
    let queueStatus: 'ok' | 'unconfigured' | 'error' = dbConfigured ? 'ok' : 'unconfigured';

    if (dbConfigured) {
      try {
        const client = getServiceClient(env);
        if (client) {
          const { error: dbErr } = await client.from('profiles').select('id').limit(1);
          if (dbErr) dbStatus = 'error';
          const { error: jobErr } = await client.from('jobs').select('id').limit(1);
          if (jobErr) queueStatus = 'error';
        }
      } catch {
        dbStatus = 'error';
        queueStatus = 'error';
      }
    }

    const ready = dbStatus !== 'error' && queueStatus !== 'error';
    res.status(ready ? 200 : 503).json({
      status: ready ? 'ok' : 'degraded',
      timestamp: new Date().toISOString(),
      requestId: req.requestId,
      checks: {
        db: dbStatus,
        queue: queueStatus,
        deepseekConfigured,
        mockLlm: env.USE_MOCK_LLM,
      },
    });
  });

  return router;
}
