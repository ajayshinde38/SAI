import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import type { ErrorCode } from '@sai/shared';

export class AppError extends Error {
  public readonly code: ErrorCode;
  public readonly statusCode: number;
  public readonly headers?: Record<string, string>;

  constructor(
    code: ErrorCode,
    statusCode: number,
    message: string,
    headers?: Record<string, string>
  ) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.statusCode = statusCode;
    this.headers = headers;
  }
}

export function notFoundHandler(req: Request, _res: Response, next: NextFunction): void {
  next(new AppError('NOT_FOUND', 404, `Route ${req.method} ${req.path} not found`));
}

export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  const requestId = req.requestId || crypto.randomUUID();

  if (err instanceof AppError) {
    if (err.headers) {
      for (const [k, v] of Object.entries(err.headers)) {
        res.setHeader(k, v);
      }
    }
    res.status(err.statusCode).json({
      error: {
        code: err.code,
        message: err.message,
        requestId,
      },
    });
    return;
  }

  if (err instanceof SyntaxError && 'status' in err && (err as { status?: number }).status === 400) {
    res.status(400).json({
      error: {
        code: 'VALIDATION',
        message: 'Malformed JSON request body',
        requestId,
      },
    });
    return;
  }

  req.log?.error({ err, requestId }, 'Unhandled request error');
  res.status(500).json({
    error: {
      code: 'INTERNAL',
      message: 'An unexpected error occurred',
      requestId,
    },
  });
}
