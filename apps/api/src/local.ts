// Local storage and a shared worker, with real DeepSeek and Clerk configured in .env.
process.env.NODE_ENV = 'development';
process.env.SUPABASE_URL = '';
process.env.USE_MOCK_DATA = 'true';
process.env.USE_MOCK_LLM = 'false';
process.env.CORS_ORIGINS = [
  'http://localhost:5173', 'http://127.0.0.1:5173',
  'http://localhost:5174', 'http://127.0.0.1:5174',
].join(',');

await import('./server.js');
export {};
