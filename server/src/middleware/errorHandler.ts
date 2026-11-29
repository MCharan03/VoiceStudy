import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type { ZodTypeAny, z } from 'zod';
import { AppError } from '../utils/errors.js';

export const asyncHandler =
  (handler: RequestHandler): RequestHandler =>
  (req: Request, res: Response, next: NextFunction): void => {
    Promise.resolve(handler(req, res, next)).catch(next);
  };

export function parseBody<S extends ZodTypeAny>(schema: S, body: unknown): z.infer<S> {
  const result = schema.safeParse(body);
  if (!result.success) {
    throw new AppError('Some fields are missing or invalid.', 400, 'VALIDATION_ERROR', {
      issues: result.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      })),
    });
  }
  return result.data;
}

export function errorHandler(
  error: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (res.headersSent) return;

  if (error instanceof AppError) {
    res.status(error.status).json({
      error: { message: error.message, code: error.code, details: error.details },
    });
    return;
  }

  const message = error instanceof Error ? error.message : 'Unexpected server error.';
  console.error('[voicestudy] unhandled error:', message);

  res.status(500).json({
    error: {
      message: 'Something went wrong on the server. Please try again.',
      code: 'INTERNAL_ERROR',
    },
  });
}
