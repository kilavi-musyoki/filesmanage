import { Router, Request, Response, NextFunction } from 'express';
import prisma from '../config/database';
import { authMiddleware } from '../middleware/auth';
import { createRateLimiterMiddleware, userEndpointLimiter } from '../middleware/rateLimiter';
import { AuthRequest } from '../types';

const router = Router();

router.use(authMiddleware);

// ─── GET /folders — List accessible folders ────────────
router.get(
  '/',
  createRateLimiterMiddleware(userEndpointLimiter, true),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const authReq = req as AuthRequest;
      const isAdmin = authReq.user!.role === 'admin' || authReq.user!.role === 'super_admin';

      if (isAdmin) {
        // Admins see all folders
        const folders = await prisma.folder.findMany({
          include: { _count: { select: { files: { where: { uploadStatus: 'published' } } } } },
          orderBy: { name: 'asc' },
        });
        res.json({
          data: folders.map((f) => ({
            id: f.id,
            name: f.name,
            parent_id: f.parentId,
            file_count: f._count.files,
            created_at: f.createdAt,
          })),
        });
      } else {
        // Users only see folders containing files they have access to (PRD §3.5)
        const folders = await prisma.folder.findMany({
          where: {
            files: {
              some: {
                uploadStatus: 'published',
                permissions: { some: { userId: authReq.user!.id } },
              },
            },
          },
          include: {
            _count: {
              select: {
                files: {
                  where: {
                    uploadStatus: 'published',
                    permissions: { some: { userId: authReq.user!.id } },
                  },
                },
              },
            },
          },
          orderBy: { name: 'asc' },
        });
        res.json({
          data: folders.map((f) => ({
            id: f.id,
            name: f.name,
            parent_id: f.parentId,
            file_count: f._count.files,
          })),
        });
      }
    } catch (error) {
      next(error);
    }
  }
);

export default router;
