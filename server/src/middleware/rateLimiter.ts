import { Request, Response, NextFunction } from 'express';
import { RateLimiterRedis } from 'rate-limiter-flexible';
import redis from '../config/redis';
import { AuthRequest } from '../types';

// ─── Rate Limiter Instances (PRD §4.8) ─────────────────

/** POST /auth/login — 5 per 15 min per IP */
export const loginLimiter = new RateLimiterRedis({
  storeClient: redis,
  keyPrefix: 'rl:login',
  points: 5,
  duration: 15 * 60, // 15 minutes
});

/** POST /auth/forgot-password — 3 per hour per IP */
export const forgotPasswordLimiter = new RateLimiterRedis({
  storeClient: redis,
  keyPrefix: 'rl:forgot',
  points: 3,
  duration: 60 * 60, // 1 hour
});

/** POST /files/upload — 50 per hour per user */
export const userUploadLimiter = new RateLimiterRedis({
  storeClient: redis,
  keyPrefix: 'rl:user-upload',
  points: 50,
  duration: 60 * 60,
});

/** POST /admin/files — 100 per hour per user */
export const adminUploadLimiter = new RateLimiterRedis({
  storeClient: redis,
  keyPrefix: 'rl:admin-upload',
  points: 100,
  duration: 60 * 60,
});

/** GET /files — 200 per minute per user */
export const fileListLimiter = new RateLimiterRedis({
  storeClient: redis,
  keyPrefix: 'rl:file-list',
  points: 200,
  duration: 60,
});

/** Admin endpoints — 100 per minute per user */
export const adminEndpointLimiter = new RateLimiterRedis({
  storeClient: redis,
  keyPrefix: 'rl:admin',
  points: 100,
  duration: 60,
});

/** User endpoints — 120 per minute per user */
export const userEndpointLimiter = new RateLimiterRedis({
  storeClient: redis,
  keyPrefix: 'rl:user',
  points: 120,
  duration: 60,
});

/**
 * Creates Express middleware from any RateLimiterRedis instance.
 * Uses IP for unauthenticated routes or user ID for authenticated ones.
 */
export function createRateLimiterMiddleware(
  limiter: RateLimiterRedis,
  useUserId = false
) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const key = useUserId && (req as AuthRequest).user
      ? (req as AuthRequest).user!.id
      : req.ip || 'unknown';

    try {
      await limiter.consume(key);
      next();
    } catch (rateLimiterRes: any) {
      const retryAfter = Math.ceil(rateLimiterRes.msBeforeNext / 1000) || 60;
      res.set('Retry-After', String(retryAfter));
      res.status(429).json({
        error: {
          code: 'RATE_LIMIT_EXCEEDED',
          message: 'Too many requests. Please try again later.',
          request_id: (req as AuthRequest).requestId,
        },
      });
    }
  };
}
