import { Router, Request, Response, NextFunction } from 'express';
import prisma from '../config/database';
import { authMiddleware } from '../middleware/auth';
import { superAdminOnly } from '../middleware/rbac';
import { createRateLimiterMiddleware, adminEndpointLimiter } from '../middleware/rateLimiter';
import { validate } from '../middleware/validate';
import { rejectRecommendationSchema, paginationSchema } from '../validators';
import { AuthRequest, EventType } from '../types';
import { logActivity } from '../services/auditService';
import { AppError } from '../utils/AppError';
import { authService } from '../services/authService';

const router = Router();

router.use(authMiddleware);
router.use(superAdminOnly);
router.use(createRateLimiterMiddleware(adminEndpointLimiter, true));

// ─── GET /superadmin/role-recommendations ──────────────
router.get(
  '/role-recommendations',
  validate(paginationSchema, 'query'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { page, per_page } = req.query as any;
      const skip = (page - 1) * per_page;
      const status = (req.query.status as string) || 'pending';

      const where: any = {};
      if (status === 'pending') {
        where.status = 'pending';
      } else if (status === 'expired') {
        where.status = 'expired';
      } else {
        // all
      }

      const [recommendations, total] = await Promise.all([
        prisma.roleRecommendation.findMany({
          where,
          skip,
          take: per_page,
          include: {
            recommender: { select: { id: true, name: true, email: true } },
            targetUser: { select: { id: true, name: true, email: true, role: true } },
            actioner: { select: { id: true, name: true } },
          },
          orderBy: { createdAt: 'desc' },
        }),
        prisma.roleRecommendation.count({ where }),
      ]);

      const authReq = req as AuthRequest;

      res.json({
        data: recommendations.map((r) => ({
          id: r.id,
          recommended_by: r.recommender,
          target_user: r.targetUser,
          target_role: r.targetRole,
          reason: r.reason,
          status: r.status,
          actioned_by: r.actioner,
          actioned_at: r.actionedAt,
          rejection_reason: r.rejectionReason,
          expires_at: r.expiresAt,
          created_at: r.createdAt,
          // PRD §8.1.4 — flag if current user submitted it
          is_own_submission: r.recommendedBy === authReq.user!.id,
        })),
        pagination: { page, per_page, total },
      });
    } catch (error) {
      next(error);
    }
  }
);

// ─── POST /superadmin/role-recommendations/:id/approve ─
router.post(
  '/role-recommendations/:id/approve',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const authReq = req as AuthRequest;
      const recommendation = await prisma.roleRecommendation.findUnique({
        where: { id: req.params.id },
      });

      if (!recommendation) throw new AppError(404, 'NOT_FOUND', 'Recommendation not found');
      if (recommendation.status !== 'pending') {
        throw new AppError(400, 'ALREADY_ACTIONED', 'This recommendation has already been actioned');
      }

      // Self-approval blocked (PRD §4.4a)
      if (recommendation.recommendedBy === authReq.user!.id) {
        throw new AppError(403, 'SELF_APPROVAL_NOT_PERMITTED', 'You cannot approve a recommendation you submitted');
      }

      // Apply role change
      await prisma.$transaction(async (tx) => {
        await tx.user.update({
          where: { id: recommendation.targetUserId },
          data: { role: recommendation.targetRole },
        });

        await tx.roleRecommendation.update({
          where: { id: req.params.id },
          data: {
            status: 'approved',
            actionedBy: authReq.user!.id,
            actionedAt: new Date(),
          },
        });
      });

      await logActivity({
        eventType: EventType.ROLE_RECOMMENDATION_APPROVED,
        actorId: authReq.user!.id,
        targetUserId: recommendation.targetUserId,
        metadata: {
          recommendation_id: recommendation.id,
          target_role: recommendation.targetRole,
        },
        ipAddress: req.ip || '',
      });

      res.json({ message: 'Role recommendation approved and applied' });
    } catch (error) {
      next(error);
    }
  }
);

// ─── POST /superadmin/role-recommendations/:id/reject ──
router.post(
  '/role-recommendations/:id/reject',
  validate(rejectRecommendationSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const authReq = req as AuthRequest;
      const recommendation = await prisma.roleRecommendation.findUnique({
        where: { id: req.params.id },
      });

      if (!recommendation) throw new AppError(404, 'NOT_FOUND', 'Recommendation not found');
      if (recommendation.status !== 'pending') {
        throw new AppError(400, 'ALREADY_ACTIONED', 'This recommendation has already been actioned');
      }

      await prisma.roleRecommendation.update({
        where: { id: req.params.id },
        data: {
          status: 'rejected',
          actionedBy: authReq.user!.id,
          actionedAt: new Date(),
          rejectionReason: req.body.reason || null,
        },
      });

      await logActivity({
        eventType: EventType.ROLE_RECOMMENDATION_REJECTED,
        actorId: authReq.user!.id,
        targetUserId: recommendation.targetUserId,
        metadata: {
          recommendation_id: recommendation.id,
          reason: req.body.reason,
        },
        ipAddress: req.ip || '',
      });

      res.json({ message: 'Role recommendation rejected' });
    } catch (error) {
      next(error);
    }
  }
);

// ─── POST /superadmin/users/:id/demote ─────────────────
router.post(
  '/users/:id/demote',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const authReq = req as AuthRequest;
      const targetId = req.params.id;
      const { target_role } = req.body;

      if (!target_role || !['admin', 'user'].includes(target_role)) {
        throw new AppError(400, 'INVALID_ROLE', 'target_role must be "admin" or "user"');
      }

      const target = await prisma.user.findUnique({ where: { id: targetId } });
      if (!target) throw new AppError(404, 'NOT_FOUND', 'User not found');

      // Cannot demote self
      if (targetId === authReq.user!.id) {
        throw new AppError(403, 'SELF_ROLE_CHANGE', 'Cannot demote your own account');
      }

      // Last Super Admin protection (PRD §2.1)
      if (target.role === 'super_admin') {
        const superAdminCount = await prisma.user.count({
          where: { role: 'super_admin', status: 1 },
        });
        if (superAdminCount <= 1) {
          throw new AppError(403, 'LAST_SUPER_ADMIN', 'Cannot demote the last Super Admin');
        }
      }

      await prisma.user.update({
        where: { id: targetId },
        data: { role: target_role },
      });

      await logActivity({
        eventType: EventType.ROLE_DEMOTED,
        actorId: authReq.user!.id,
        targetUserId: targetId,
        metadata: { from_role: target.role, to_role: target_role },
        ipAddress: req.ip || '',
      });

      res.json({ message: `User demoted to ${target_role}` });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
