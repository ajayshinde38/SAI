import { z } from 'zod';

const BooleanFlagSchema = z
  .enum(['true', 'false'])
  .default('false')
  .transform((v) => v === 'true');

const TrueByDefaultFlagSchema = z
  .enum(['true', 'false'])
  .default('true')
  .transform((v) => v === 'true');

const TripletWeightsSchema = z
  .string()
  .transform((raw, ctx) => {
    const parts = raw.split(',').map((s) => Number(s.trim()));
    if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n) || n < 0)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Expected 3 comma-separated non-negative numbers',
      });
      return z.NEVER;
    }
    return [parts[0]!, parts[1]!, parts[2]!] as [number, number, number];
  });

const HumanTruthWeightsSchema = z.string().transform((raw, ctx) => {
  const values = raw.split(',').map((value) => Number(value.trim()));
  if (values.length !== 3 || values.some((value) => !Number.isFinite(value) || value < 0) || values.reduce((a, b) => a + b, 0) <= 0) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Expected 3 nonnegative weights with a positive sum' }); return z.NEVER;
  }
  return values as [number, number, number];
});
const HumanConsciousnessWeightsSchema = z.string().transform((raw, ctx) => {
  const values = raw.split(',').map((value) => Number(value.trim()));
  if (values.length !== 5 || values.some((value) => !Number.isFinite(value) || value < 0) || values.reduce((a, b) => a + b, 0) <= 0) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Expected 5 nonnegative weights with a positive sum' }); return z.NEVER;
  }
  return values as [number, number, number, number, number];
});

export const EnvSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(8080),
    LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
    APP_ORIGIN: z.string().url().default('http://localhost:5173'),
    CORS_ORIGINS: z.string().default('http://localhost:5173'),

    SUPABASE_URL: z.string().url().optional().or(z.literal('')),
    SUPABASE_ANON_KEY: z.string().optional().default(''),
    SUPABASE_SERVICE_ROLE_KEY: z.string().optional().default(''),

    CLERK_SECRET_KEY: z.string().optional().default(''),
    CLERK_PUBLISHABLE_KEY: z.string().optional().default(''),
    VITE_CLERK_PUBLISHABLE_KEY: z.string().optional().default(''),
    CLERK_JWKS_URL: z.string().url().optional().or(z.literal('')),
    CLERK_JWT_KEY: z.string().optional().default(''),
    AUTH_TEST_JWT_SECRET: z.string().optional().default(''),

    DEEPSEEK_API_KEY: z.string().optional().default(''),
    DEEPSEEK_BASE_URL: z.string().url().default('https://api.deepseek.com'),
    DEEPSEEK_MODEL: z.string().min(1).default('deepseek-flash'),
    DEEPSEEK_CHAT_THINKING: z.enum(['disabled', 'enabled']).default('disabled'),
    DEEPSEEK_ANALYSIS_THINKING: z.enum(['disabled', 'enabled']).default('disabled'),
    USE_MOCK_LLM: BooleanFlagSchema,
    USE_MOCK_DATA: BooleanFlagSchema,

    ENERGY_FORMULA: z.enum(['sum', 'product']).default('sum'),
    TRUTH_WEIGHTS: TripletWeightsSchema.default('1,1,1'),
    CONSCIOUSNESS_WEIGHTS: TripletWeightsSchema.default('1,1,1'),
    LIFE_SCORE_WEIGHTS: TripletWeightsSchema.default('0.5,0.25,0.25'),
    HUMAN_TRUTH_WEIGHTS: HumanTruthWeightsSchema.default('0.4,0.4,0.2'),
    HUMAN_CONSCIOUSNESS_WEIGHTS: HumanConsciousnessWeightsSchema.default('0.25,0.25,0.3,0.1,0.1'),
    IDLE_SESSION_MINUTES: z.coerce.number().int().min(1).max(1440).default(30),
    DAILY_MESSAGE_CAP: z.coerce.number().int().min(1).max(1000).default(60),
    MAX_HISTORY_TOKENS: z.coerce.number().int().min(500).max(32000).default(6000),
    MONTHLY_SPEND_ALERT_USD: z.coerce.number().min(1).default(50),

    FEATURE_HEALING: TrueByDefaultFlagSchema,
    FEATURE_TWIN: TrueByDefaultFlagSchema,

    SENTRY_DSN_API: z.string().optional().default(''),
    TURNSTILE_SECRET: z.string().optional().default(''),
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV === 'production') {
      if (env.USE_MOCK_LLM || env.USE_MOCK_DATA) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['USE_MOCK_LLM'],
          message: 'Mocks must never be enabled in production',
        });
      }
      if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['SUPABASE_URL'],
          message: 'Supabase URL and service role key are required in production',
        });
      }
      if (
        !env.CLERK_JWKS_URL &&
        !env.CLERK_JWT_KEY &&
        !env.CLERK_PUBLISHABLE_KEY &&
        !env.VITE_CLERK_PUBLISHABLE_KEY
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['CLERK_PUBLISHABLE_KEY'],
          message:
            'Clerk verification requires CLERK_JWKS_URL, CLERK_JWT_KEY, or CLERK_PUBLISHABLE_KEY in production',
        });
      }
      if (!env.DEEPSEEK_API_KEY) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['DEEPSEEK_API_KEY'],
          message: 'DEEPSEEK_API_KEY is required in production',
        });
      }
    }
  });

export type AppEnv = z.infer<typeof EnvSchema>;

export function parseEnv(raw: NodeJS.ProcessEnv = process.env): AppEnv {
  return EnvSchema.parse(raw);
}
