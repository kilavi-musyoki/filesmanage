import { Router, Request, Response, NextFunction } from 'express';
import { authService } from '../services/authService';
import { authMiddleware } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { createRateLimiterMiddleware, loginLimiter, forgotPasswordLimiter } from '../middleware/rateLimiter';
import {
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  changePasswordSchema,
} from '../validators';
import { AuthRequest } from '../types';
import { config } from '../config';
import { sendPasswordResetEmail } from '../utils/email';

const router = Router();

// ─── POST /auth/login ──────────────────────────────────
router.post(
  '/login',
  createRateLimiterMiddleware(loginLimiter),
  validate(loginSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { email, password } = req.body;
      const ip = req.ip || req.socket.remoteAddress || '';
      const result = await authService.login(email, password, ip);
      res.json(result);
    } catch (error) {
      next(error);
    }
  }
);

// ─── POST /auth/logout ─────────────────────────────────
router.post(
  '/logout',
  authMiddleware,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const authReq = req as AuthRequest;
      const refreshToken = req.body.refresh_token || '';
      const ip = req.ip || req.socket.remoteAddress || '';
      await authService.logout(refreshToken, authReq.user!.id, ip);
      res.json({ message: 'Logged out successfully' });
    } catch (error) {
      next(error);
    }
  }
);

// ─── POST /auth/refresh ────────────────────────────────
router.post(
  '/refresh',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { refresh_token } = req.body;
      if (!refresh_token) {
        res.status(400).json({
          error: { code: 'MISSING_TOKEN', message: 'Refresh token is required' },
        });
        return;
      }
      const result = await authService.refreshToken(refresh_token);
      res.json(result);
    } catch (error) {
      next(error);
    }
  }
);

// ─── POST /auth/forgot-password ────────────────────────
router.post(
  '/forgot-password',
  createRateLimiterMiddleware(forgotPasswordLimiter),
  validate(forgotPasswordSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { email } = req.body;
      const ip = req.ip || req.socket.remoteAddress || '';
      const token = await authService.forgotPassword(email, ip);

      if (token) {
        if (config.nodeEnv === 'development') {
          console.log(`[DEV] Password reset link: ${config.frontendUrl}/reset-password/${token}`);
        }
        // Send the reset email (non-blocking — errors are logged, not thrown)
        sendPasswordResetEmail(email, token);
      }

      // Always return same response (PRD §3.1.4 — no user enumeration)
      res.json({ message: 'If this email is registered, you will receive a reset link.' });
    } catch (error) {
      next(error);
    }
  }
);

// ─── POST /auth/reset-password ─────────────────────────
router.post(
  '/reset-password',
  validate(resetPasswordSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { token, new_password } = req.body;
      const ip = req.ip || req.socket.remoteAddress || '';
      await authService.resetPassword(token, new_password, ip);
      res.json({ message: 'Password has been reset successfully. Please log in with your new password.' });
    } catch (error) {
      next(error);
    }
  }
);

// ─── POST /auth/change-password ────────────────────────
router.post(
  '/change-password',
  authMiddleware,
  validate(changePasswordSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const authReq = req as AuthRequest;
      const { current_password, new_password } = req.body;
      const ip = req.ip || req.socket.remoteAddress || '';
      await authService.changePassword(authReq.user!.id, current_password, new_password, ip);
      res.json({ message: 'Password changed successfully' });
    } catch (error) {
      next(error);
    }
  }
);

// ─── GET /auth/me ──────────────────────────────────────
router.get(
  '/me',
  authMiddleware,
  async (req: Request, res: Response) => {
    const authReq = req as AuthRequest;
    res.json({
      id: authReq.user!.id,
      email: authReq.user!.email,
      role: authReq.user!.role,
      can_upload: authReq.user!.canUpload === 1,
      must_change_pw: authReq.user!.mustChangePw === 1,
    });
  }
);

export default router;
