import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { Router } from 'express';
import { z } from 'zod';
import type { AppEnv } from '../config/env.js';
import { AnthropicLlmClient } from '../presentation/claudeClient.js';
import { getPresentationConfig } from '../presentation/configAdapter.js';
import { runPresentationCoordinator } from '../presentation/coordinator.js';
import { PresentationRequestSchema } from '../presentation/types.js';

const GenerateBodySchema = PresentationRequestSchema.extend({
  download: z.boolean().optional().default(true),
});

export function createPresentationsRouter(env: AppEnv): Router {
  const router = Router();
  const config = getPresentationConfig(env);
  const llmClient = new AnthropicLlmClient(config);

  router.get('/status', (_req, res) => {
    res.json({
      configured: llmClient.isAvailable,
      sonnetModel: config.sonnetModel,
      opusModel: config.opusModel,
      maxSpendUsd: config.maxSpendUsd ?? null,
    });
  });

  router.post('/generate', async (req, res, next) => {
    try {
      const { download, ...request } = GenerateBodySchema.parse(req.body);
      const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'sai-pptx-'));
      try {
        const result = await runPresentationCoordinator({
          request,
          config,
          llmClient,
          outputDir: tempDir,
        });

        if (result.status !== 'completed' || !result.outputPath || !download) {
          res.status(result.status === 'approval_required' ? 402 : 200).json(result);
          return;
        }

        const fileBuffer = await fs.readFile(result.outputPath);
        const fileName = path.basename(result.outputPath);
        res.setHeader(
          'Content-Type',
          'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        );
        res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
        res.setHeader('X-Presentation-Opus-Used', String(result.opusUsed));
        res.setHeader('X-Presentation-Cost-Usd', result.totalEstimatedCostUsd.toFixed(6));
        if (result.visualDirectionSummary) {
          res.setHeader(
            'X-Presentation-Visual-Direction',
            result.visualDirectionSummary.replace(/[\r\n]+/g, ' ').slice(0, 200),
          );
        }
        res.status(200).send(fileBuffer);
      } finally {
        await fs.rm(tempDir, { recursive: true, force: true });
      }
    } catch (err) {
      if (err instanceof Error && err.message.includes('restricted strictly to Digital Twin')) {
        res.status(403).json({
          error: {
            code: 'FORBIDDEN',
            message: err.message,
          },
        });
        return;
      }
      next(err);
    }
  });

  return router;
}
