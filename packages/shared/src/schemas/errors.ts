import { z } from 'zod';

export const ErrorCodeSchema = z.enum([
  'UNAUTHENTICATED',
  'FORBIDDEN',
  'NOT_FOUND',
  'VALIDATION',
  'RATE_LIMITED',
  'DAILY_CAP',
  'CONSENT_REQUIRED',
  'UPSTREAM_FAILED',
  'INSUFFICIENT_DATA',
  'INTERNAL',
]);

export type ErrorCode = z.infer<typeof ErrorCodeSchema>;

export const ApiErrorSchema = z.object({
  error: z.object({
    code: ErrorCodeSchema,
    message: z.string(),
    requestId: z.string().uuid(),
  }),
});

export type ApiErrorResponse = z.infer<typeof ApiErrorSchema>;
