import type { Logger } from 'pino';

export interface AuthContext {
  userId: string;
  email?: string;
  accessToken: string;
}

declare global {
  namespace Express {
    interface Request {
      requestId: string;
      auth?: AuthContext;
      log: Logger;
    }
  }
}
