import { describe, expect, it } from 'vitest';
import { parseEnv } from '../src/config/env.js';
import { getServiceClient, isNeonConfigured } from '../src/db/neon.js';

describe('Neon Postgres database configuration', () => {
  it('returns null client when DATABASE_URL is not configured', () => {
    const env = parseEnv({
      NODE_ENV: 'test',
      USE_MOCK_DATA: 'true',
      USE_MOCK_LLM: 'true',
      AUTH_TEST_JWT_SECRET: 'test-jwt-secret-at-least-32-characters',
    });
    expect(isNeonConfigured(env)).toBe(false);
    expect(getServiceClient(env)).toBeNull();
  });
});
