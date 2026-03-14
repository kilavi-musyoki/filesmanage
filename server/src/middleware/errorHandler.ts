import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { Prisma } from '@prisma/client';
import logger from '../utils/logger';
import { AuthRequest } from '../types';

/**
 * Global error handler — returns structured JSON errors per PRD §4.7.
 * Catches Zod validation errors, Prisma errors, and generic errors.
 * Never exposes stack traces in production.
 */
export function errorHandler(
  err: Error,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  const requestId = (req as AuthRequest).requestId;

  // Zod validation error
  if (err instanceof ZodError) {
    res.status(422).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Request validation failed',
        request_id: requestId,
        details: err.errors.map((e) => ({
          field: e.path.join('.'),
          message: e.message,
        })),
      },
    });
    return;
  }

  // Prisma unique constraint violation
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      const target = (err.meta?.target as string[])?.join(', ') || 'field';
      res.status(409).json({
        error: {
          code: 'DUPLICATE_ENTRY',
          message: `A record with this ${target} already exists`,
          request_id: requestId,
        },
      });
      return;
    }
    if (err.code === 'P2003') {
      res.status(400).json({
        error: {
          code: 'FOREIGN_KEY_VIOLATION',
          message: 'Referenced record does not exist',
          request_id: requestId,
        },
      });
      return;
    }
    if (err.code === 'P2025') {
      res.status(404).json({
        error: {
          code: 'NOT_FOUND',
          message: 'Record not found',
          request_id: requestId,
        },
      });
      return;
    }
  }

  // Application errors with status codes
  if ('statusCode' in err) {
    const statusCode = (err as any).statusCode;
    res.status(statusCode).json({
      error: {
        code: (err as any).code || 'APPLICATION_ERROR',
        message: err.message,
        request_id: requestId,
      },
    });
    return;
  }

  // Generic unhandled error
  logger.error({ err, requestId }, 'Unhandled error');
  res.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message: process.env.NODE_ENV === 'development' ? err.message : 'An unexpected error occurred',
      request_id: requestId,
    },
  });
}
