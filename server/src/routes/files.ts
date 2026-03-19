import { Router, Request, Response, NextFunction } from 'express';
import prisma from '../config/database';
import s3 from '../config/s3';
import { authMiddleware } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { createRateLimiterMiddleware, fileListLimiter, userUploadLimiter, userEndpointLimiter } from '../middleware/rateLimiter';
import { paginationSchema, fileSearchSchema } from '../validators';
import { AuthRequest, EventType } from '../types';
import { logActivity } from '../services/auditService';
import { AppError } from '../utils/AppError';

const router = Router();

// All file routes require authentication
router.use(authMiddleware);

// ─── GET /files — List accessible files (paginated) ────
router.get(
  '/',
  createRateLimiterMiddleware(fileListLimiter, true),
  validate(paginationSchema, 'query'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const authReq = req as AuthRequest;
      const { page, per_page } = req.query as any;
      const skip = (page - 1) * per_page;
      const isSuperAdmin = authReq.user!.role === 'super_admin';
      const allowedCategories = authReq.user!.allowedCategories as string[] | null;

      const where: any = { uploadStatus: 'published' as const };

      if (!isSuperAdmin) {
        if (!allowedCategories || allowedCategories.length === 0) {
          where.category = { in: [] }; // Explicitly block if no categories assigned
        } else {
          where.category = { in: allowedCategories };
        }

        if (authReq.user!.role === 'user') {
          where.permissions = { some: { userId: authReq.user!.id } };
        }
      }

      const [files, total] = await Promise.all([
        prisma.file.findMany({
          where,
          skip,
          take: per_page,
          select: {
            id: true,
            originalName: true,
            sizeBytes: true,
            createdAt: true,
            mimeType: true,
            folderId: true,
            category: true,
            sourceOrigin: true,
            comment: true
          },
          orderBy: { createdAt: 'desc' },
        }),
        prisma.file.count({ where }),
      ]);

      res.json({
        data: files.map((f) => ({
          file_id: f.id,
          name: f.originalName,
          size_bytes: Number(f.sizeBytes),
          upload_date: f.createdAt,
          mime_type: f.mimeType,
          folder_id: f.folderId,
          category: f.category,
          source_origin: f.sourceOrigin,
          comment: f.comment
        })),
        pagination: { page, per_page, total },
      });
    } catch (error) {
      next(error);
    }
  }
);

// ─── GET /files/search ─────────────────────────────────
router.get(
  '/search',
  createRateLimiterMiddleware(userEndpointLimiter, true),
  validate(fileSearchSchema, 'query'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const authReq = req as AuthRequest;
      const { q, type, from, to, page, per_page } = req.query as any;
      const skip = (page - 1) * per_page;
      const isSuperAdmin = authReq.user!.role === 'super_admin';
      const allowedCategories = authReq.user!.allowedCategories as string[] | null;

      const where: any = { uploadStatus: 'published' };
      
      if (!isSuperAdmin) {
        if (!allowedCategories || allowedCategories.length === 0) {
          where.category = { in: [] }; // Block
        } else {
          where.category = { in: allowedCategories };
        }

        if (authReq.user!.role === 'user') {
          where.permissions = { some: { userId: authReq.user!.id } };
        }
      }

      if (q) {
        where.originalName = { contains: q };
      }
      if (type) where.mimeType = type;
      if (from || to) {
        where.createdAt = {};
        if (from) where.createdAt.gte = new Date(from);
        if (to) where.createdAt.lte = new Date(to);
      }

      const [files, total] = await Promise.all([
        prisma.file.findMany({
          where,
          skip,
          take: per_page,
          select: {
            id: true, originalName: true, sizeBytes: true,
            createdAt: true, mimeType: true, folderId: true,
            category: true, sourceOrigin: true, comment: true
          },
          orderBy: { createdAt: 'desc' },
        }),
        prisma.file.count({ where }),
      ]);

      res.json({
        data: files.map((f) => ({
          file_id: f.id,
          name: f.originalName,
          size_bytes: Number(f.sizeBytes),
          upload_date: f.createdAt,
          mime_type: f.mimeType,
          folder_id: f.folderId,
        })),
        pagination: { page, per_page, total },
      });
    } catch (error) {
      next(error);
    }
  }
);

// ─── GET /files/my-uploads ─────────────────────────────
router.get(
  '/my-uploads',
  createRateLimiterMiddleware(userEndpointLimiter, true),
  validate(paginationSchema, 'query'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const authReq = req as AuthRequest;
      const { page, per_page } = req.query as any;
      const skip = (page - 1) * per_page;

      const [files, total] = await Promise.all([
        prisma.file.findMany({
          where: { uploadedBy: authReq.user!.id },
          skip,
          take: per_page,
          select: {
            id: true, originalName: true, sizeBytes: true, mimeType: true,
            uploadStatus: true, createdAt: true, deleteGraceExpiresAt: true,
          },
          orderBy: { createdAt: 'desc' },
        }),
        prisma.file.count({ where: { uploadedBy: authReq.user!.id } }),
      ]);

      res.json({
        data: files.map((f) => ({
          file_id: f.id,
          name: f.originalName,
          size_bytes: Number(f.sizeBytes),
          mime_type: f.mimeType,
          status: f.uploadStatus,
          upload_date: f.createdAt,
          delete_grace_expires_at: f.deleteGraceExpiresAt,
          can_delete: f.uploadStatus === 'published' &&
            f.deleteGraceExpiresAt && new Date() < f.deleteGraceExpiresAt,
        })),
        pagination: { page, per_page, total },
      });
    } catch (error) {
      next(error);
    }
  }
);

// ─── DELETE /files/my-uploads/:id ──────────────────────
router.delete(
  '/my-uploads/:id',
  createRateLimiterMiddleware(userEndpointLimiter, true),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const authReq = req as AuthRequest;
      const file = await prisma.file.findUnique({ where: { id: req.params.id } });

      if (!file) throw new AppError(404, 'NOT_FOUND', 'File not found');
      if (file.uploadedBy !== authReq.user!.id) {
        throw new AppError(403, 'FORBIDDEN', 'You can only delete files you uploaded');
      }
      if (file.uploadStatus !== 'published') {
        throw new AppError(400, 'ALREADY_DELETED', 'File is already deleted');
      }
      if (!file.deleteGraceExpiresAt || new Date() > file.deleteGraceExpiresAt) {
        throw new AppError(403, 'GRACE_EXPIRED', 'Deletion grace period has expired. Contact an administrator.');
      }

      await prisma.file.update({
        where: { id: req.params.id },
        data: { uploadStatus: 'deleted' },
      });

      await logActivity({
        eventType: EventType.FILE_DELETED,
        actorId: authReq.user!.id,
        targetFileId: req.params.id,
        ipAddress: req.ip || '',
        metadata: { self_delete: true },
      });

      res.json({ message: 'File deleted' });
    } catch (error) {
      next(error);
    }
  }
);

// ─── GET /files/:id — File metadata ───────────────────
router.get(
  '/:id',
  createRateLimiterMiddleware(userEndpointLimiter, true),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const authReq = req as AuthRequest;
      const isAdmin = authReq.user!.role === 'admin' || authReq.user!.role === 'super_admin';

      const file = await prisma.file.findUnique({
        where: { id: req.params.id, uploadStatus: 'published' },
        select: {
          id: true, originalName: true, sizeBytes: true, mimeType: true,
          createdAt: true, folderId: true, description: true,
          permissions: isAdmin ? undefined : { where: { userId: authReq.user!.id } },
        },
      });

      if (!file) throw new AppError(403, 'FORBIDDEN', 'Access denied');

      // For regular users, check permission exists
      if (!isAdmin) {
        const hasPermission = await prisma.filePermission.findFirst({
          where: { fileId: req.params.id, userId: authReq.user!.id },
        });
        if (!hasPermission) throw new AppError(403, 'FORBIDDEN', 'Access denied');
      }

      res.json({
        file_id: file.id,
        name: file.originalName,
        size_bytes: Number(file.sizeBytes),
        upload_date: file.createdAt,
        mime_type: file.mimeType,
        folder_id: file.folderId,
        description: file.description,
      });
    } catch (error) {
      next(error);
    }
  }
);

// ─── GET /files/:id/download-url ───────────────────────
router.get(
  '/:id/download-url',
  createRateLimiterMiddleware(userEndpointLimiter, true),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const authReq = req as AuthRequest;
      const isAdmin = authReq.user!.role === 'admin' || authReq.user!.role === 'super_admin';

      const file = await prisma.file.findUnique({
        where: { id: req.params.id, uploadStatus: 'published' },
      });

      if (!file) throw new AppError(403, 'FORBIDDEN', 'Access denied');

      if (!isAdmin) {
        const hasPermission = await prisma.filePermission.findFirst({
          where: { fileId: req.params.id, userId: authReq.user!.id },
        });
        if (!hasPermission) throw new AppError(403, 'FORBIDDEN', 'Access denied');
      }

      const url = await s3.getSignedDownloadUrl(file.storageKey);

      await logActivity({
        eventType: EventType.FILE_DOWNLOAD,
        actorId: authReq.user!.id,
        targetFileId: file.id,
        ipAddress: req.ip || '',
      });

      res.json({ download_url: url, expires_in: 900 });
    } catch (error) {
      next(error);
    }
  }
);

// ─── GET /files/:id/preview-url ────────────────────────
router.get(
  '/:id/preview-url',
  createRateLimiterMiddleware(userEndpointLimiter, true),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const authReq = req as AuthRequest;
      const isAdmin = authReq.user!.role === 'admin' || authReq.user!.role === 'super_admin';

      const file = await prisma.file.findUnique({
        where: { id: req.params.id, uploadStatus: 'published' },
      });

      if (!file) throw new AppError(403, 'FORBIDDEN', 'Access denied');

      if (!isAdmin) {
        const hasPermission = await prisma.filePermission.findFirst({
          where: { fileId: req.params.id, userId: authReq.user!.id },
        });
        if (!hasPermission) throw new AppError(403, 'FORBIDDEN', 'Access denied');
      }

      // Only PDF and images support preview (PRD §3.4.3)
      const previewable = ['application/pdf', 'image/png', 'image/jpeg'].includes(file.mimeType);
      if (!previewable) {
        throw new AppError(400, 'PREVIEW_NOT_SUPPORTED', 'Preview is only available for PDF and image files');
      }

      const url = await s3.getSignedDownloadUrl(file.storageKey);

      await logActivity({
        eventType: EventType.FILE_PREVIEW,
        actorId: authReq.user!.id,
        targetFileId: file.id,
        ipAddress: req.ip || '',
      });

      res.json({ preview_url: url, mime_type: file.mimeType, expires_in: 900 });
    } catch (error) {
      next(error);
    }
  }
);

// ─── POST /files/upload (regular user upload via presigned URL) ───
router.post(
  '/upload',
  createRateLimiterMiddleware(userUploadLimiter, true),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const authReq = req as AuthRequest;

      // Check if user has upload permission (PRD §2.3)
      if (authReq.user!.role === 'user' && authReq.user!.canUpload !== 1) {
        throw new AppError(403, 'UPLOAD_DISABLED', 'You do not have upload permissions. Contact your administrator.');
      }

      const { file_name, mime_type, size_bytes, folder_id, comment, source_origin, category } = req.body;
      if (!file_name || !mime_type || !size_bytes || !comment || !source_origin || !category) {
        throw new AppError(400, 'MISSING_FIELDS', 'file_name, mime_type, size_bytes, comment, source_origin, and category are required');
      }

      // Validate MIME type
      const { config: appConfig } = await import('../config');
      if (!appConfig.upload.allowedMimeTypes.includes(mime_type)) {
        throw new AppError(415, 'UNSUPPORTED_MIME_TYPE', `File type ${mime_type} is not allowed`);
      }

      // Validate size
      if (size_bytes > appConfig.upload.maxFileSize) {
        throw new AppError(413, 'FILE_TOO_LARGE', `File exceeds maximum allowed size of ${appConfig.upload.maxFileSize / 1048576}MB`);
      }

      const storageKey = `uploads/${authReq.user!.id}/${Date.now()}-${file_name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
      const graceExpiry = new Date(Date.now() + appConfig.upload.graceWindowHours * 3600 * 1000);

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
          deleteGraceExpiresAt: graceExpiry,
        },
        select: { id: true },
      });

      const uploadUrl = await s3.getSignedUploadUrl(storageKey, mime_type);

      await logActivity({
        eventType: EventType.FILE_UPLOAD,
        actorId: authReq.user!.id,
        targetFileId: file.id,
        ipAddress: req.ip || '',
        metadata: { file_name, size_bytes },
      });

      res.json({ upload_url: uploadUrl, file_id: file.id, expires_in: 900 });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
