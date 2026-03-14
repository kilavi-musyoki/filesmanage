import { Router, Request, Response, NextFunction } from 'express';
import prisma from '../config/database';
import { authMiddleware } from '../middleware/auth';
import { AuthRequest } from '../types';

const router = Router();

router.use(authMiddleware);

// ─── GET /notifications ────────────────────────────────
router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const authReq = req as AuthRequest;

    const notifications = await prisma.notification.findMany({
      where: { userId: authReq.user!.id },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });

    const unreadCount = await prisma.notification.count({
      where: { userId: authReq.user!.id, isRead: 0 },
    });

    res.json({
      data: notifications.map((n) => ({
        id: n.id,
        type: n.type,
        title: n.title,
        message: n.message,
        reference_id: n.referenceId,
        is_read: n.isRead === 1,
        created_at: n.createdAt,
      })),
      unread_count: unreadCount,
    });
  } catch (error) {
    next(error);
  }
});

// ─── PATCH /notifications/:id/read ─────────────────────
router.patch('/:id/read', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const authReq = req as AuthRequest;

    await prisma.notification.updateMany({
      where: { id: req.params.id, userId: authReq.user!.id },
      data: { isRead: 1 },
    });

    res.json({ message: 'Notification marked as read' });
  } catch (error) {
    next(error);
  }
});

export default router;
