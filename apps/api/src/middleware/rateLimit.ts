import type { NextFunction, Request, Response } from 'express';
import { AppError } from './error.js';

interface RateLimitConfig {
  windowMs: number;
  max: number;
  keyPrefix?: string;
}

interface Bucket {
  count: number;
  resetAt: number;
}

export function createRateLimiter(config: RateLimitConfig) {
  const buckets = new Map<string, Bucket>();

  return (req: Request, res: Response, next: NextFunction): void => {
    const now = Date.now();
    const subject = req.auth?.userId || req.ip || 'unknown';
    const key = `${config.keyPrefix || 'rl'}:${subject}`;

    let bucket = buckets.get(key);
    if (!bucket || now >= bucket.resetAt) {
      bucket = { count: 0, resetAt: now + config.windowMs };
      buckets.set(key, bucket);
    }

    bucket.count += 1;
    const remaining = Math.max(0, config.max - bucket.count);
    const retryAfterSec = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));

    res.setHeader('X-RateLimit-Limit', String(config.max));
    res.setHeader('X-RateLimit-Remaining', String(remaining));

    if (bucket.count > config.max) {
      next(
        new AppError(
          'RATE_LIMITED',
          429,
          `Rate limit exceeded. Try again in ${retryAfterSec}s.`,
          { 'Retry-After': String(retryAfterSec) }
        )
      );
      return;
    }

    // Periodic cleanup to keep memory bounded
    if (buckets.size > 10_000) {
      for (const [k, b] of buckets.entries()) {
        if (now >= b.resetAt) buckets.delete(k);
      }
    }

    next();
  };
}
