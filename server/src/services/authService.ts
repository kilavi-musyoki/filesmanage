import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { config } from '../config';
import prisma from '../config/database';
import redis from '../config/redis';
import { AppError } from '../utils/AppError';
import { logActivity } from './auditService';
import { EventType } from '../types';
import logger from '../utils/logger';

// ─── Helper: hash a token with SHA-256 ─────────────────
function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

// ─── Helper: parse duration strings like "15m" or "8h" to seconds ───
function parseDuration(duration: string): number {
  const match = duration.match(/^(\d+)([smhd])$/);
  if (!match) return 900; // default 15 min
  const value = parseInt(match[1], 10);
  const unit = match[2];
  switch (unit) {
    case 's': return value;
    case 'm': return value * 60;
    case 'h': return value * 3600;
    case 'd': return value * 86400;
    default: return 900;
  }
}

export const authService = {
  /**
   * Authenticate user with email + password.
   * Handles rate limiting counters, lockout, and session creation.
   */
  async login(email: string, password: string, ipAddress: string) {
    const user = await prisma.user.findUnique({ where: { email } });

    // Don't reveal if email exists — but we need the user for lockout checks
    if (!user) {
      await logActivity({
        eventType: EventType.LOGIN_FAILED,
        ipAddress,
        metadata: { email, reason: 'INVALID_CREDENTIALS' },
      });
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
    }

    // Check if account is deactivated
    if (user.status === 0) {
      await logActivity({
        eventType: EventType.LOGIN_FAILED,
        actorId: user.id,
        ipAddress,
        metadata: { reason: 'ACCOUNT_DISABLED' },
      });
      throw new AppError(403, 'ACCOUNT_DISABLED', 'Account has been deactivated');
    }

    // Check if account is locked
    if (user.lockedUntil && new Date() < user.lockedUntil) {
      throw new AppError(403, 'ACCOUNT_LOCKED', 'Account is temporarily locked. Please try again later.');
    }

    // Compare password
    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      const newCount = user.failedLoginCount + 1;

      if (newCount >= config.loginMaxAttempts) {
        // Lock the account
        const lockUntil = new Date(Date.now() + config.loginLockoutMinutes * 60 * 1000);
        await prisma.user.update({
          where: { id: user.id },
          data: { failedLoginCount: newCount, lockedUntil: lockUntil },
        });
        await logActivity({
          eventType: EventType.ACCOUNT_LOCKED,
          actorId: user.id,
          ipAddress,
          metadata: { email, failedAttempts: newCount },
        });
        throw new AppError(403, 'ACCOUNT_LOCKED', 'Account locked due to too many failed attempts');
      }

      await prisma.user.update({
        where: { id: user.id },
        data: { failedLoginCount: newCount },
      });
      await logActivity({
        eventType: EventType.LOGIN_FAILED,
        actorId: user.id,
        ipAddress,
        metadata: { failedAttempts: newCount },
      });
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
    }

    // Successful login — reset failed count, update last_login_at
    await prisma.user.update({
      where: { id: user.id },
      data: {
        failedLoginCount: 0,
        lockedUntil: null,
        lastLoginAt: new Date(),
      },
    });

    // Check concurrent session limit — revoke oldest if exceeded
    const activeSessions = await prisma.refreshToken.count({
      where: { userId: user.id, revokedAt: null, expiresAt: { gt: new Date() } },
    });

    if (activeSessions >= config.maxSessionsPerUser) {
      // Revoke the oldest session
      const oldest = await prisma.refreshToken.findFirst({
        where: { userId: user.id, revokedAt: null },
        orderBy: { createdAt: 'asc' },
      });
      if (oldest) {
        await prisma.refreshToken.update({
          where: { id: oldest.id },
          data: { revokedAt: new Date() },
        });
      }
    }

    // Generate tokens
    const isAdmin = user.role === 'admin' || user.role === 'super_admin';
    const accessExpiryStr = config.jwtAccessExpiry;
    const refreshExpiryStr = isAdmin ? config.jwtRefreshExpiryAdmin : config.jwtRefreshExpiryUser;
    const accessExpirySec = parseDuration(accessExpiryStr);
    const refreshExpirySec = parseDuration(refreshExpiryStr);

    const accessToken = jwt.sign(
      { sub: user.id, role: user.role },
      config.jwtSecret,
      { expiresIn: accessExpirySec }
    );

    const refreshToken = crypto.randomBytes(48).toString('hex');
    const refreshHash = hashToken(refreshToken);

    await prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: refreshHash,
        expiresAt: new Date(Date.now() + refreshExpirySec * 1000),
      },
    });

    await logActivity({
      eventType: EventType.LOGIN_SUCCESS,
      actorId: user.id,
      ipAddress,
    });

    return {
      access_token: accessToken,
      refresh_token: refreshToken,
      expires_in: accessExpirySec,
      role: user.role,
      must_change_pw: user.mustChangePw === 1,
    };
  },

  /**
   * Refresh access token using a valid refresh token.
   * Implements refresh token rotation (PRD §3.1.2).
   */
  async refreshToken(refreshToken: string) {
    const tokenHash = hashToken(refreshToken);

    const stored = await prisma.refreshToken.findUnique({
      where: { tokenHash: tokenHash },
      include: { user: true },
    });

    if (!stored || stored.revokedAt || stored.expiresAt < new Date()) {
      throw new AppError(401, 'INVALID_REFRESH_TOKEN', 'Invalid or expired refresh token');
    }

    if (stored.user.status === 0) {
      throw new AppError(403, 'ACCOUNT_DISABLED', 'Account has been deactivated');
    }

    // Revoke old token (rotation)
    await prisma.refreshToken.update({
      where: { id: stored.id },
      data: { revokedAt: new Date() },
    });

    // Issue new tokens
    const isAdmin = stored.user.role === 'admin' || stored.user.role === 'super_admin';
    const accessExpirySec = parseDuration(config.jwtAccessExpiry);
    const refreshExpirySec = parseDuration(isAdmin ? config.jwtRefreshExpiryAdmin : config.jwtRefreshExpiryUser);

    const newAccessToken = jwt.sign(
      { sub: stored.user.id, role: stored.user.role },
      config.jwtSecret,
      { expiresIn: accessExpirySec }
    );

    const newRefreshToken = crypto.randomBytes(48).toString('hex');
    const newRefreshHash = hashToken(newRefreshToken);

    await prisma.refreshToken.create({
      data: {
        userId: stored.user.id,
        tokenHash: newRefreshHash,
        expiresAt: new Date(Date.now() + refreshExpirySec * 1000),
      },
    });

    return {
      access_token: newAccessToken,
      refresh_token: newRefreshToken,
      expires_in: accessExpirySec,
      role: stored.user.role,
    };
  },

  /**
   * Invalidate the user's current refresh token on logout (PRD §3.1.2).
   */
  async logout(refreshToken: string, userId: string, ipAddress: string) {
    if (refreshToken) {
      const tokenHash = hashToken(refreshToken);
      await prisma.refreshToken.updateMany({
        where: { tokenHash, userId },
        data: { revokedAt: new Date() },
      });
    }

    await logActivity({
      eventType: EventType.LOGOUT,
      actorId: userId,
      ipAddress,
    });
  },

  /**
   * Invalidate ALL sessions for a user (used on deactivation, password reset).
   */
  async revokeAllSessions(userId: string) {
    await prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  },

  /**
   * Self-service forgot password — generates a reset token and returns it.
   * The caller (route) is responsible for sending the email.
   * Always succeeds from the client's perspective (no user enumeration).
   */
  async forgotPassword(email: string, ipAddress: string): Promise<string | null> {
    const user = await prisma.user.findUnique({ where: { email } });

    if (!user || user.status === 0) {
      // Don't reveal whether user exists
      return null;
    }

    // Generate token
    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = hashToken(rawToken);

    // Store hash only (PRD §3.1.4)
    await prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash,
        expiresAt: new Date(Date.now() + 60 * 60 * 1000), // 1 hour
      },
    });

    return rawToken;
  },

  /**
   * Consume a password reset token and set the new password.
   * Invalidates all sessions on success (PRD §3.1.4).
   */
  async resetPassword(rawToken: string, newPassword: string, ipAddress: string) {
    const tokenHash = hashToken(rawToken);

    const resetToken = await prisma.passwordResetToken.findUnique({
      where: { tokenHash },
    });

    if (!resetToken || resetToken.usedAt || resetToken.expiresAt < new Date()) {
      throw new AppError(400, 'INVALID_RESET_TOKEN', 'Token not found, already used, or expired');
    }

    // Mark token as used immediately (single-use)
    await prisma.passwordResetToken.update({
      where: { id: resetToken.id },
      data: { usedAt: new Date() },
    });

    // Hash new password
    const passwordHash = await bcrypt.hash(newPassword, config.bcryptCost);

    // Update user password, clear force change flag
    await prisma.user.update({
      where: { id: resetToken.userId },
      data: {
        passwordHash,
        mustChangePw: 0,
        failedLoginCount: 0,
        lockedUntil: null,
      },
    });

    // Revoke all sessions
    await this.revokeAllSessions(resetToken.userId);

    await logActivity({
      eventType: EventType.PASSWORD_RESET_SELF,
      actorId: resetToken.userId,
      ipAddress,
    });
  },

  /**
   * Change password for an authenticated user.
   */
  async changePassword(userId: string, currentPassword: string, newPassword: string, ipAddress: string) {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new AppError(404, 'NOT_FOUND', 'User not found');

    const valid = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!valid) throw new AppError(401, 'INVALID_CREDENTIALS', 'Current password is incorrect');

    const passwordHash = await bcrypt.hash(newPassword, config.bcryptCost);

    await prisma.user.update({
      where: { id: userId },
      data: {
        passwordHash,
        mustChangePw: 0,
      },
    });

    await logActivity({
      eventType: EventType.PASSWORD_CHANGED,
      actorId: userId,
      ipAddress,
    });
  },

  /**
   * Hash a password with bcrypt.
   */
  async hashPassword(password: string): Promise<string> {
    return bcrypt.hash(password, config.bcryptCost);
  },
};
