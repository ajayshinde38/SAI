import { z } from 'zod';
export const TwinTaskProgressSchema = z.object({
  stage: z.enum(['context', 'attachment', 'generation', 'validation', 'ready']),
  status: z.enum(['running', 'completed']),
  label: z.string().min(1).max(180),
  elapsedMs: z.number().nonnegative(),
}).strict();
export type TwinTaskProgress = z.infer<typeof TwinTaskProgressSchema>;

export const TwinTaskFileSchema = z.object({
  name: z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,79}\.(?:txt|md|csv|json|html|css|js|ts|py|sql|svg|pptx)$/),
  content: z.string().min(1).max(2_000_000),
  encoding: z.enum(['utf8', 'base64']).optional(),
  mimeType: z.string().min(1).max(120).optional(),
}).strict();
export const TwinTaskOutputSchema = z.object({
  message: z.string().min(1).max(12_000),
  files: z.array(TwinTaskFileSchema).max(4),
}).strict();
export const TwinTaskResultSchema = TwinTaskOutputSchema.extend({
  steps: z.array(z.object({ label: z.string(), elapsedMs: z.number().nonnegative() })).max(8),
});
export type TwinTaskResult = z.infer<typeof TwinTaskResultSchema>;
export const TWIN_TASK_PREFIX = '[SAI_TWIN_TASK_V1]\n';
export function parseTwinTask(content: string): TwinTaskResult | null {
  if (!content.startsWith(TWIN_TASK_PREFIX)) return null;
  try { return TwinTaskResultSchema.parse(JSON.parse(content.slice(TWIN_TASK_PREFIX.length))); }
  catch { return null; }
}
