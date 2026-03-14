import { v4 as uuidv4 } from 'uuid';
import { Request, Response, NextFunction } from 'express';
import { AuthRequest } from '../types';

/**
 * Assigns a unique request ID (UUID v4) to every incoming request.
 * The ID is available on `req.requestId` and returned in the `X-Request-Id` header.
 */
export function requestIdMiddleware(req: Request, res: Response, next: NextFunction): void {
  const requestId = (req.headers['x-request-id'] as string) || uuidv4();
  (req as AuthRequest).requestId = requestId;
  res.setHeader('X-Request-Id', requestId);
  next();
}
