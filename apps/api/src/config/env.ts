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

    DATABASE_URL: z.string().optional().default(''),
    DATABASE_URL_UNPOOLED: z.string().optional().default(''),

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

    // Consciousness Map policy & auth settings
    CM_JWT_SECRET: z.string().optional().default(''),
    CM_ALLOW_STUDENT_E: BooleanFlagSchema,
    CM_ALLOW_STUDENT_RANKS: BooleanFlagSchema,
    CM_ALLOW_STUDENT_PRESENTATIONS: BooleanFlagSchema,

    // Presentation coordinator (Claude API — optional until key is added to .env)
    ANTHROPIC_API_KEY: z.string().optional().default(''),
    CLAUDE_SONNET_MODEL: z.string().min(1).default('claude-sonnet-5-6'),
    CLAUDE_OPUS_MODEL: z.string().min(1).default('claude-opus-5-6'),
    PRESENTATION_MAX_SPEND_USD: z.string().optional().default('').transform((raw) => {
      if (!raw || raw.trim() === '') return undefined;
      const n = Number(raw);
      return Number.isFinite(n) && n > 0 ? n : undefined;
    }),
    SONNET_INPUT_COST_PER_MTOK: z.coerce.number().nonnegative().default(2),
    SONNET_OUTPUT_COST_PER_MTOK: z.coerce.number().nonnegative().default(10),
    OPUS_INPUT_COST_PER_MTOK: z.coerce.number().nonnegative().default(4),
    OPUS_OUTPUT_COST_PER_MTOK: z.coerce.number().nonnegative().default(20),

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
      if (!env.DATABASE_URL) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['DATABASE_URL'],
          message: 'DATABASE_URL is required in production',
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
