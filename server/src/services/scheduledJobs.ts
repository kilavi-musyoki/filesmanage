import prisma from '../config/database';
import { logActivity } from './auditService';
import { EventType } from '../types';
import logger from '../utils/logger';

/**
 * Cron job to expire pending role recommendations after 7 days (PRD §4.4a).
 * Should be called every 15 minutes.
 */
export async function expireRecommendations(): Promise<void> {
  try {
    const expired = await prisma.roleRecommendation.findMany({
      where: {
        status: 'pending',
        expiresAt: { lt: new Date() },
      },
    });

    if (expired.length === 0) return;

    await prisma.roleRecommendation.updateMany({
      where: {
        status: 'pending',
        expiresAt: { lt: new Date() },
      },
      data: { status: 'expired' },
    });

    // Log each expiry
    for (const rec of expired) {
      await logActivity({
        eventType: EventType.ROLE_RECOMMENDATION_EXPIRED,
        targetUserId: rec.targetUserId,
        metadata: { recommendation_id: rec.id, target_role: rec.targetRole },
      });
    }

    logger.info(`Expired ${expired.length} role recommendation(s)`);
  } catch (error) {
    logger.error({ error }, 'Failed to expire role recommendations');
  }
}

/**
 * Cron job to clean up expired refresh tokens.
 * Runs daily to remove tokens past their expiry date.
 */
export async function cleanupExpiredTokens(): Promise<void> {
  try {
    const result = await prisma.refreshToken.deleteMany({
      where: {
        OR: [
          { expiresAt: { lt: new Date() } },
          { revokedAt: { not: null } },
        ],
      },
    });

    if (result.count > 0) {
      logger.info(`Cleaned up ${result.count} expired/revoked refresh token(s)`);
    }
  } catch (error) {
    logger.error({ error }, 'Failed to cleanup expired tokens');
  }
}

/**
 * Cron job to clean up used/expired password reset tokens.
 */
export async function cleanupResetTokens(): Promise<void> {
  try {
    const result = await prisma.passwordResetToken.deleteMany({
      where: {
        OR: [
          { expiresAt: { lt: new Date() } },
          { usedAt: { not: null } },
        ],
      },
    });

    if (result.count > 0) {
      logger.info(`Cleaned up ${result.count} expired/used password reset token(s)`);
    }
  } catch (error) {
    logger.error({ error }, 'Failed to cleanup reset tokens');
  }
}

// ─── Auto-start scheduled jobs ──────────────────────────
const FIFTEEN_MINUTES = 15 * 60 * 1000;
const SIX_HOURS = 6 * 60 * 60 * 1000;

// Expire pending role recommendations every 15 minutes
setInterval(expireRecommendations, FIFTEEN_MINUTES);

// Clean up stale tokens every 6 hours
setInterval(async () => {
  await cleanupExpiredTokens();
  await cleanupResetTokens();
}, SIX_HOURS);

logger.info('Scheduled jobs initialized');

