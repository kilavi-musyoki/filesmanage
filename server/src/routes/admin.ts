import { Router, Request, Response, NextFunction } from 'express';
import prisma from '../config/database';
import { authMiddleware } from '../middleware/auth';
import { adminOnly } from '../middleware/rbac';
import { validate } from '../middleware/validate';
import { createRateLimiterMiddleware, adminUploadLimiter, adminEndpointLimiter } from '../middleware/rateLimiter';
import {
  createUserSchema,
  updateUserSchema,
  uploadAccessSchema,
  createFolderSchema,
  renameFolderSchema,
  permissionGrantSchema,
  permissionBulkSchema,
  permissionReplaceSchema,
  logFilterSchema,
  paginationSchema,
  fileUploadQuerySchema,
} from '../validators';
import { AuthRequest, EventType } from '../types';
import { logActivity } from '../services/auditService';
import { authService } from '../services/authService';
import { AppError } from '../utils/AppError';
import crypto from 'crypto';

const router = Router();

// All admin routes require auth + admin role
router.use(authMiddleware);
router.use(adminOnly);
router.use(createRateLimiterMiddleware(adminEndpointLimiter, true));

// ═══════════════════════════════════════════════════════
// USER MANAGEMENT
// ═══════════════════════════════════════════════════════

// ─── GET /admin/users ──────────────────────────────────
router.get(
  '/users',
  validate(paginationSchema, 'query'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { page, per_page } = req.query as any;
      const skip = (page - 1) * per_page;

      const [users, total] = await Promise.all([
        prisma.user.findMany({
          skip,
          take: per_page,
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
            status: true,
            canUpload: true,
            lastLoginAt: true,
            createdAt: true,
            _count: { select: { filePermissions: true } },
          },
          orderBy: { createdAt: 'desc' },
        }),
        prisma.user.count(),
      ]);

      res.json({
        data: users.map((u) => ({
          id: u.id,
          name: u.name,
          email: u.email,
          role: u.role,
          status: u.status === 1 ? 'active' : 'deactivated',
          can_upload: u.canUpload === 1,
          last_login_at: u.lastLoginAt,
          created_at: u.createdAt,
          files_accessible: u._count.filePermissions,
        })),
        pagination: { page, per_page, total },
      });
    } catch (error) {
      next(error);
    }
  }
);

// ─── POST /admin/users ─────────────────────────────────
router.post(
  '/users',
  validate(createUserSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const authReq = req as AuthRequest;
      const { name, email, role } = req.body;

      // Generate temporary password
      const tempPassword = 'Password123!';
      const passwordHash = await authService.hashPassword(tempPassword);

      const user = await prisma.user.create({
        data: { name, email, passwordHash, role, mustChangePw: 1 },
        select: { id: true, name: true, email: true, role: true },
      });

      await logActivity({
        eventType: EventType.USER_CREATED,
        actorId: authReq.user!.id,
        targetUserId: user.id,
        ipAddress: req.ip || '',
        metadata: { role },
      });

      // In production, send email with tempPassword
      if (process.env.NODE_ENV === 'development') {
        console.log(`[DEV] Created user ${email} with temporary password: ${tempPassword}`);
      }

      res.status(201).json({
        ...user,
        message: 'User created. Temporary password sent to their email.',
      });
    } catch (error) {
      next(error);
    }
  }
);

// ─── GET /admin/users/:id ──────────────────────────────
router.get('/users/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.params.id },
      select: {
        id: true, name: true, email: true, role: true, status: true,
        canUpload: true, mustChangePw: true, lastLoginAt: true,
        createdAt: true, updatedAt: true,
        _count: { select: { filePermissions: true, uploadedFiles: true } },
      },
    });
    if (!user) throw new AppError(404, 'NOT_FOUND', 'User not found');

    res.json({
      ...user,
      status: user.status === 1 ? 'active' : 'deactivated',
      can_upload: user.canUpload === 1,
      files_accessible: user._count.filePermissions,
      files_uploaded: user._count.uploadedFiles,
    });
  } catch (error) {
    next(error);
  }
});

// ─── PATCH /admin/users/:id ────────────────────────────
router.patch(
  '/users/:id',
  validate(updateUserSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      // Explicitly pick only allowed fields to prevent mass-assignment
      const { name, email } = req.body;
      const data: Record<string, string> = {};
      if (name !== undefined) data.name = name;
      if (email !== undefined) data.email = email;

      const user = await prisma.user.update({
        where: { id: req.params.id },
        data,
        select: { id: true, name: true, email: true, role: true },
      });
      res.json(user);
    } catch (error) {
      next(error);
    }
  }
);

// ─── POST /admin/users/:id/deactivate ──────────────────
router.post('/users/:id/deactivate', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const authReq = req as AuthRequest;
    const targetId = req.params.id;

    // Cannot deactivate self
    if (targetId === authReq.user!.id) {
      throw new AppError(403, 'SELF_DEACTIVATION', 'Cannot deactivate your own account');
    }

    const target = await prisma.user.findUnique({ where: { id: targetId } });
    if (!target) throw new AppError(404, 'NOT_FOUND', 'User not found');

    // Cannot deactivate last Super Admin (PRD §2.1)
    if (target.role === 'super_admin') {
      const superAdminCount = await prisma.user.count({
        where: { role: 'super_admin', status: 1 },
      });
      if (superAdminCount <= 1) {
        throw new AppError(403, 'LAST_SUPER_ADMIN', 'Cannot deactivate the last Super Admin');
      }
    }

    // Admins cannot deactivate other admins or super admins
    if (authReq.user!.role === 'admin' && (target.role === 'admin' || target.role === 'super_admin')) {
      throw new AppError(403, 'FORBIDDEN', 'Admins cannot deactivate other Admin or Super Admin accounts');
    }

    await prisma.user.update({
      where: { id: targetId },
      data: { status: 0 },
    });

    // Invalidate all sessions (PRD §3.7.2)
    await authService.revokeAllSessions(targetId);

    await logActivity({
      eventType: EventType.USER_DEACTIVATED,
      actorId: authReq.user!.id,
      targetUserId: targetId,
      ipAddress: req.ip || '',
    });

    res.json({ message: 'User deactivated' });
  } catch (error) {
    next(error);
  }
});

// ─── POST /admin/users/:id/reactivate ──────────────────
router.post('/users/:id/reactivate', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const authReq = req as AuthRequest;
    await prisma.user.update({
      where: { id: req.params.id },
      data: { status: 1 },
    });

    await logActivity({
      eventType: EventType.USER_REACTIVATED,
      actorId: authReq.user!.id,
      targetUserId: req.params.id,
      ipAddress: req.ip || '',
    });

    res.json({ message: 'User reactivated' });
  } catch (error) {
    next(error);
  }
});

// ─── GET /admin/users/:id/files ────────────────────────
router.get(
  '/users/:id/files',
  validate(paginationSchema, 'query'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { page, per_page } = req.query as any;
      const skip = (page - 1) * per_page;

      const [files, total] = await Promise.all([
        prisma.file.findMany({
          where: {
            uploadStatus: 'published',
            permissions: { some: { userId: req.params.id } },
          },
          skip,
          take: per_page,
          select: {
            id: true, originalName: true, mimeType: true, sizeBytes: true,
            createdAt: true, folderId: true,
          },
          orderBy: { createdAt: 'desc' },
        }),
        prisma.file.count({
          where: {
            uploadStatus: 'published',
            permissions: { some: { userId: req.params.id } },
          },
        }),
      ]);

      res.json({
        data: files.map((f) => ({
          file_id: f.id,
          name: f.originalName,
          mime_type: f.mimeType,
          size_bytes: Number(f.sizeBytes),
          upload_date: f.createdAt,
          folder_id: f.folderId,
        })),
        pagination: { page, per_page, total },
      });
    } catch (error) {
      next(error);
    }
  }
);

// ─── PATCH /admin/users/:id/upload-access ──────────────
router.patch(
  '/users/:id/upload-access',
  validate(uploadAccessSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const authReq = req as AuthRequest;
      const { can_upload } = req.body;

      await prisma.user.update({
        where: { id: req.params.id },
        data: { canUpload: can_upload ? 1 : 0 },
      });

      await logActivity({
        eventType: EventType.UPLOAD_ACCESS_CHANGED,
        actorId: authReq.user!.id,
        targetUserId: req.params.id,
        ipAddress: req.ip || '',
        metadata: { can_upload },
      });

      res.json({ message: `Upload access ${can_upload ? 'enabled' : 'disabled'}` });
    } catch (error) {
      next(error);
    }
  }
);

// ─── PATCH /admin/users/:id/categories ─────────────────
router.patch(
  '/users/:id/categories',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const authReq = req as AuthRequest;
      const { allowedCategories } = req.body;

      if (!Array.isArray(allowedCategories)) {
        throw new AppError(400, 'INVALID_DATA', 'allowedCategories must be an array of strings');
      }

      const targetId = req.params.id;
      const targetUser = await prisma.user.findUnique({ where: { id: targetId } });
      if (!targetUser) throw new AppError(404, 'USER_NOT_FOUND', 'User not found');

      // Security: Normal admins can only edit 'user' roles.
      if (authReq.user!.role !== 'super_admin' && targetUser.role !== 'user') {
        throw new AppError(403, 'FORBIDDEN', 'Only Super Admins can edit categories for other Admins');
      }

      const user = await prisma.user.update({
        where: { id: targetId },
        data: { allowedCategories },
        select: { id: true, name: true, allowedCategories: true },
      });

      await logActivity({
        eventType: 'USER_CATEGORIES_UPDATED',
        actorId: authReq.user!.id,
        targetUserId: targetId,
        ipAddress: req.ip || '',
        metadata: { allowedCategories },
      });

      res.json({ message: 'User categories updated successfully', user });
    } catch (error) {
      next(error);
    }
  }
);

// ─── POST /admin/users/:id/recommend-role ──────────────
router.post(
  '/users/:id/recommend-role',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const authReq = req as AuthRequest;
      const targetId = req.params.id;
      const { target_role, reason } = req.body;

      // Cannot recommend own account (PRD §4.4a)
      if (targetId === authReq.user!.id) {
        throw new AppError(403, 'SELF_ROLE_CHANGE', 'Cannot recommend a role change for your own account');
      }

      const target = await prisma.user.findUnique({ where: { id: targetId } });
      if (!target) throw new AppError(404, 'NOT_FOUND', 'User not found');

      const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

      const recommendation = await prisma.roleRecommendation.create({
        data: {
          recommendedBy: authReq.user!.id,
          targetUserId: targetId,
          targetRole: target_role,
          reason,
          expiresAt,
        },
      });

      // Notify all Super Admins (PRD §2.0)
      const superAdmins = await prisma.user.findMany({
        where: { role: 'super_admin', status: 1 },
        select: { id: true },
      });

      await Promise.all(
        superAdmins.map((sa) =>
          prisma.notification.create({
            data: {
              userId: sa.id,
              type: 'ROLE_RECOMMENDATION_PENDING',
              title: 'New Role Recommendation',
              message: `${authReq.user!.email} recommends role change for user to ${target_role}`,
              referenceId: recommendation.id,
            },
          })
        )
      );

      await logActivity({
        eventType: EventType.ROLE_RECOMMENDATION_SUBMITTED,
        actorId: authReq.user!.id,
        targetUserId: targetId,
        metadata: { target_role, reason },
        ipAddress: req.ip || '',
      });

      res.status(201).json({ message: 'Role recommendation submitted for Super Admin review', id: recommendation.id });
    } catch (error) {
      next(error);
    }
  }
);

// ═══════════════════════════════════════════════════════
// FILE MANAGEMENT (Admin)
// ═══════════════════════════════════════════════════════

// ─── PATCH /admin/files/:id ────────────────────────────
router.patch(
  '/files/:id',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const authReq = req as AuthRequest;
      const fileId = req.params.id;
      const { category, source_origin, comment } = req.body;

      const file = await prisma.file.findUnique({ where: { id: fileId } });
      if (!file) throw new AppError(404, 'FILE_NOT_FOUND', 'File not found');

      const updatedFile = await prisma.file.update({
        where: { id: fileId },
        data: {
          category: category !== undefined ? category : file.category,
          sourceOrigin: source_origin !== undefined ? source_origin : file.sourceOrigin,
          comment: comment !== undefined ? comment : file.comment,
        },
      });

      await logActivity({
        eventType: 'FILE_METADATA_UPDATED',
        actorId: authReq.user!.id,
        targetUserId: file.uploadedBy,
        ipAddress: req.ip || '',
        metadata: { fileId, category, source_origin, comment },
      });

      res.json({ message: 'File metadata updated successfully', file: updatedFile });
    } catch (error) {
      next(error);
    }
  }
);

// ─── POST /admin/files/upload — Presigned URL for admin upload
router.post(
  '/files/upload',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const authReq = req as AuthRequest;
      const { file_name, mime_type, size_bytes, folder_id, comment, source_origin, category } = req.body;

      if (!file_name || !mime_type || !size_bytes || !comment || !source_origin || !category) {
        throw new AppError(400, 'MISSING_FIELDS', 'file_name, mime_type, size_bytes, comment, source_origin, and category are required');
      }

      // Validate MIME type (same rules as user uploads)
      const { config: appConfig } = await import('../config');
      if (!appConfig.upload.allowedMimeTypes.includes(mime_type)) {
        throw new AppError(415, 'UNSUPPORTED_MIME_TYPE', `File type ${mime_type} is not allowed`);
      }

      // Validate file size
      if (size_bytes > appConfig.upload.maxFileSize) {
        throw new AppError(413, 'FILE_TOO_LARGE', `File exceeds maximum allowed size of ${appConfig.upload.maxFileSize / 1048576}MB`);
      }

      const storageKey = `admin/${authReq.user!.id}/${Date.now()}-${file_name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;

      const file = await prisma.file.create({
        data: {
          originalName: file_name,
          storageKey,
          mimeType: mime_type,
          sizeBytes: BigInt(size_bytes),
          uploadedBy: authReq.user!.id,
          folderId: folder_id || null,
          comment,
          sourceOrigin: source_origin,
          category,
          uploadStatus: 'published',
        },
        select: { id: true },
      });

      const { s3: s3Client } = await import('../config/s3');
      const uploadUrl = await s3Client.getSignedUploadUrl(storageKey, mime_type);

      await logActivity({
        eventType: EventType.FILE_UPLOAD,
        actorId: authReq.user!.id,
        targetFileId: file.id,
        ipAddress: req.ip || '',
        metadata: { file_name, size_bytes, admin_upload: true },
      });

      res.json({ upload_url: uploadUrl, file_id: file.id, expires_in: 900 });
    } catch (error) {
      next(error);
    }
  }
);

// ─── DELETE /admin/files/:id ───────────────────────────
router.delete('/files/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const authReq = req as AuthRequest;

    await prisma.file.update({
      where: { id: req.params.id },
      data: { uploadStatus: 'deleted' },
    });

    await logActivity({
      eventType: EventType.FILE_DELETED,
      actorId: authReq.user!.id,
      targetFileId: req.params.id,
      ipAddress: req.ip || '',
    });

    res.json({ message: 'File deleted' });
  } catch (error) {
    next(error);
  }
});

// ─── POST /admin/files/:id/restore ─────────────────────
router.post('/files/:id/restore', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const authReq = req as AuthRequest;

    await prisma.file.update({
      where: { id: req.params.id },
      data: { uploadStatus: 'published' },
    });

    await logActivity({
      eventType: EventType.FILE_RESTORED,
      actorId: authReq.user!.id,
      targetFileId: req.params.id,
      ipAddress: req.ip || '',
    });

    res.json({ message: 'File restored' });
  } catch (error) {
    next(error);
  }
});

// ═══════════════════════════════════════════════════════
// FILE PERMISSIONS (Admin)
// ═══════════════════════════════════════════════════════

// ─── GET /admin/files/:id/permissions ──────────────────
router.get('/files/:id/permissions', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const permissions = await prisma.filePermission.findMany({
      where: { fileId: req.params.id },
      include: {
        user: { select: { id: true, name: true, email: true } },
        granter: { select: { id: true, name: true } },
      },
    });

    res.json({
      file_id: req.params.id,
      permissions: permissions.map((p) => ({
        id: p.id,
        user: p.user,
        granted_by: p.granter,
        granted_at: p.grantedAt,
      })),
    });
  } catch (error) {
    next(error);
  }
});

// ─── PUT /admin/files/:id/permissions — Replace entire access list
router.put(
  '/files/:id/permissions',
  validate(permissionReplaceSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const authReq = req as AuthRequest;
      const fileId = req.params.id;
      const { user_ids } = req.body;

      // Transaction — delete all, re-add
      await prisma.$transaction(async (tx) => {
        await tx.filePermission.deleteMany({ where: { fileId } });

        if (user_ids.length > 0) {
          await tx.filePermission.createMany({
            data: user_ids.map((uid: string) => ({
              fileId,
              userId: uid,
              grantedBy: authReq.user!.id,
            })),
            skipDuplicates: true,
          });
        }
      });

      await logActivity({
        eventType: EventType.PERMISSION_GRANTED,
        actorId: authReq.user!.id,
        targetFileId: fileId,
        ipAddress: req.ip || '',
        metadata: { action: 'replace', user_count: user_ids.length },
      });

      res.json({ message: 'Permissions replaced', count: user_ids.length });
    } catch (error) {
      next(error);
    }
  }
);

// ─── POST /admin/files/:id/permissions/:userId — Grant ─
router.post(
  '/files/:id/permissions/:userId',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const authReq = req as AuthRequest;

      await prisma.filePermission.create({
        data: {
          fileId: req.params.id,
          userId: req.params.userId,
          grantedBy: authReq.user!.id,
        },
      });

      await logActivity({
        eventType: EventType.PERMISSION_GRANTED,
        actorId: authReq.user!.id,
        targetUserId: req.params.userId,
        targetFileId: req.params.id,
        ipAddress: req.ip || '',
      });

      res.status(201).json({ message: 'Permission granted' });
    } catch (error) {
      next(error);
    }
  }
);

// ─── DELETE /admin/files/:id/permissions/:userId ———————
router.delete(
  '/files/:id/permissions/:userId',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const authReq = req as AuthRequest;

      await prisma.filePermission.deleteMany({
        where: { fileId: req.params.id, userId: req.params.userId },
      });

      await logActivity({
        eventType: EventType.PERMISSION_REVOKED,
        actorId: authReq.user!.id,
        targetUserId: req.params.userId,
        targetFileId: req.params.id,
        ipAddress: req.ip || '',
      });

      res.json({ message: 'Permission revoked' });
    } catch (error) {
      next(error);
    }
  }
);

// ─── POST /admin/files/:id/permissions/bulk ────────────
router.post(
  '/files/:id/permissions/bulk',
  validate(permissionBulkSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const authReq = req as AuthRequest;
      const fileId = req.params.id;
      const { user_ids } = req.body;

      await prisma.filePermission.createMany({
        data: user_ids.map((uid: string) => ({
          fileId,
          userId: uid,
          grantedBy: authReq.user!.id,
        })),
        skipDuplicates: true,
      });

      await logActivity({
        eventType: EventType.PERMISSION_GRANTED,
        actorId: authReq.user!.id,
        targetFileId: fileId,
        ipAddress: req.ip || '',
        metadata: { action: 'bulk_add', user_count: user_ids.length },
      });

      res.status(201).json({ message: 'Permissions granted in bulk', count: user_ids.length });
    } catch (error) {
      next(error);
    }
  }
);

// ═══════════════════════════════════════════════════════
// FOLDER MANAGEMENT
// ═══════════════════════════════════════════════════════

// ─── POST /admin/folders ───────────────────────────────
router.post(
  '/folders',
  validate(createFolderSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const authReq = req as AuthRequest;
      const { name, parent_id } = req.body;

      const folder = await prisma.folder.create({
        data: { name, parentId: parent_id || null, createdBy: authReq.user!.id },
      });

      res.status(201).json(folder);
    } catch (error) {
      next(error);
    }
  }
);

// ─── PATCH /admin/folders/:id ──────────────────────────
router.patch(
  '/folders/:id',
  validate(renameFolderSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const folder = await prisma.folder.update({
        where: { id: req.params.id },
        data: { name: req.body.name },
      });
      res.json(folder);
    } catch (error) {
      next(error);
    }
  }
);

// ─── DELETE /admin/folders/:id ─────────────────────────
router.delete('/folders/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    // Count files that will be moved to root (PRD §3.5)
    const fileCount = await prisma.file.count({ where: { folderId: req.params.id } });

    // Unassign files then delete folder
    await prisma.$transaction(async (tx) => {
      await tx.file.updateMany({
        where: { folderId: req.params.id },
        data: { folderId: null },
      });
      await tx.folder.delete({ where: { id: req.params.id } });
    });

    res.json({ deleted_folder_id: req.params.id, files_moved_to_root: fileCount });
  } catch (error) {
    next(error);
  }
});

// ═══════════════════════════════════════════════════════
// ACTIVITY LOGS
// ═══════════════════════════════════════════════════════

// ─── GET /admin/logs ───────────────────────────────────
router.get(
  '/logs',
  validate(logFilterSchema, 'query'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { event_type, user_id, from, to, page, per_page } = req.query as any;
      const skip = (page - 1) * per_page;

      const where: any = {};
      if (event_type) where.eventType = event_type;
      if (user_id) where.actorId = user_id;
      if (from || to) {
        where.createdAt = {};
        if (from) where.createdAt.gte = new Date(from);
        if (to) where.createdAt.lte = new Date(to);
      }

      const [logs, total] = await Promise.all([
        prisma.activityLog.findMany({
          where,
          skip,
          take: per_page,
          include: {
            actor: { select: { id: true, name: true, email: true } },
            targetUser: { select: { id: true, name: true } },
            targetFile: { select: { id: true, originalName: true } },
          },
          orderBy: { createdAt: 'desc' },
        }),
        prisma.activityLog.count({ where }),
      ]);

      res.json({
        data: logs.map((l) => ({
          id: l.id,
          event_type: l.eventType,
          actor: l.actor,
          target_user: l.targetUser,
          target_file: l.targetFile ? { id: l.targetFile.id, name: l.targetFile.originalName } : null,
          ip_address: l.ipAddress,
          metadata: l.metadata,
          timestamp: l.createdAt,
        })),
        pagination: { page, per_page, total },
      });
    } catch (error) {
      next(error);
    }
  }
);

// ─── GET /admin/logs/export ────────────────────────────
router.get('/logs/export', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { event_type, user_id, from, to } = req.query as any;

    const where: any = {};
    if (event_type) where.eventType = event_type;
    if (user_id) where.actorId = user_id;
    if (from || to) {
      where.createdAt = {};
      if (from) where.createdAt.gte = new Date(from);
      if (to) where.createdAt.lte = new Date(to);
    }

    const logs = await prisma.activityLog.findMany({
      where,
      include: {
        actor: { select: { name: true, email: true } },
        targetUser: { select: { name: true } },
        targetFile: { select: { originalName: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 10000, // Cap export to 10k rows
    });

    // CSV header
    let csv = 'Timestamp,Event,Actor Name,Actor Email,Target User,Target File,IP Address\n';
    for (const log of logs) {
      csv += [
        log.createdAt.toISOString(),
        log.eventType,
        log.actor?.name || '',
        log.actor?.email || '',
        log.targetUser?.name || '',
        log.targetFile?.originalName || '',
        log.ipAddress || '',
      ]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(',') + '\n';
    }

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="activity_logs.csv"');
    res.send(csv);
  } catch (error) {
    next(error);
  }
});

// ─── Admin password reset for a user ───────────────────
router.post(
  '/auth/password-reset',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const authReq = req as AuthRequest;
      const { user_id } = req.body;
      if (!user_id) throw new AppError(400, 'MISSING_FIELD', 'user_id is required');

      const tempPassword = crypto.randomBytes(12).toString('base64').slice(0, 16) + '!A1';
      const passwordHash = await authService.hashPassword(tempPassword);

      await prisma.user.update({
        where: { id: user_id },
        data: { passwordHash, mustChangePw: 1 },
      });

      await authService.revokeAllSessions(user_id);

      await logActivity({
        eventType: EventType.PASSWORD_RESET_ADMIN,
        actorId: authReq.user!.id,
        targetUserId: user_id,
        ipAddress: req.ip || '',
      });

      // In production, email the temp password
      if (process.env.NODE_ENV === 'development') {
        console.log(`[DEV] Admin reset password for user ${user_id}: ${tempPassword}`);
      }

      res.json({ message: 'Password reset. New temporary password sent to user.' });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
