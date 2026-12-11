import type { NextFunction, Request, Response } from 'express';
import type { ZodTypeAny } from 'zod';
import { AppError } from './error.js';

interface ValidationSchemas {
  body?: ZodTypeAny;
  query?: ZodTypeAny;
  params?: ZodTypeAny;
}

export function validate(schemas: ValidationSchemas) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      if (schemas.params) {
        const parsed = schemas.params.safeParse(req.params);
        if (!parsed.success) {
          throw new AppError(
            'VALIDATION',
            400,
            parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')
          );
        }
        req.params = parsed.data as Record<string, string>;
      }

      if (schemas.query) {
        const parsed = schemas.query.safeParse(req.query);
        if (!parsed.success) {
          throw new AppError(
            'VALIDATION',
            400,
            parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')
          );
        }
        req.query = parsed.data as Request['query'];
      }

      if (schemas.body) {
        const parsed = schemas.body.safeParse(req.body);
        if (!parsed.success) {
          throw new AppError(
            'VALIDATION',
            400,
            parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')
          );
        }
        req.body = parsed.data;
      }

      next();
    } catch (err) {
      next(err);
    }
  };
}
