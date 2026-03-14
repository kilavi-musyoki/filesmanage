import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config';
import prisma from '../config/database';
import { AuthRequest, AuthUser } from '../types';

/**
 * JWT authentication middleware.
 * Verifies the access token from the Authorization header and loads the user.
 * Rejects deactivated users (status = 0) on every request — no cache.
 */
export async function authMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({
        error: {
          code: 'UNAUTHORIZED',
          message: 'Authentication required',
          request_id: (req as AuthRequest).requestId,
        },
      });
      return;
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, config.jwtSecret) as { sub: string; role: string };

    // Always fetch from DB — never cache user/permission state (PRD §5.1)
    const user = await prisma.user.findUnique({
      where: { id: decoded.sub },
      select: {
        id: true,
        email: true,
        role: true,
        status: true,
        canUpload: true,
        mustChangePw: true,
      },
    });

    if (!user || user.status === 0) {
      res.status(401).json({
        error: {
          code: 'ACCOUNT_DISABLED',
          message: 'Account is deactivated or not found',
          request_id: (req as AuthRequest).requestId,
        },
      });
      return;
    }

    (req as AuthRequest).user = user as AuthUser;
    next();
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) {
      res.status(401).json({
        error: {
          code: 'TOKEN_EXPIRED',
          message: 'Access token has expired',
          request_id: (req as AuthRequest).requestId,
        },
      });
      return;
    }
    res.status(401).json({
      error: {
        code: 'INVALID_TOKEN',
        message: 'Invalid access token',
        request_id: (req as AuthRequest).requestId,
      },
    });
  }
}

/**
 * Optional auth — attaches user if token is present, but doesn't fail if absent.
 */
export async function optionalAuth(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    next();
    return;
  }
  await authMiddleware(req, res, next);
}
