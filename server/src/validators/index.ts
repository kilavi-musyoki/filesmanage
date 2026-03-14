import { z } from 'zod';

// ─── Password policy (PRD §3.1.3) ──────────────────────
const passwordSchema = z
  .string()
  .min(12, 'Password must be at least 12 characters')
  .regex(/[A-Z]/, 'Must include at least one uppercase letter')
  .regex(/[a-z]/, 'Must include at least one lowercase letter')
  .regex(/[0-9]/, 'Must include at least one number')
  .regex(/[^A-Za-z0-9]/, 'Must include at least one special character');

// ─── Auth Validators ───────────────────────────────────

export const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
});

export const forgotPasswordSchema = z.object({
  email: z.string().email('Invalid email address'),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(1, 'Token is required'),
  new_password: passwordSchema,
});

export const changePasswordSchema = z.object({
  current_password: z.string().min(1, 'Current password is required'),
  new_password: passwordSchema,
});

// ─── User Validators ──────────────────────────────────

export const createUserSchema = z.object({
  name: z.string().min(1, 'Name is required').max(255),
  email: z.string().email('Invalid email address').max(320),
  role: z.enum(['admin', 'user']),
});

export const updateUserSchema = z.object({
  name: z.string().min(1).max(255).optional(),
  email: z.string().email().max(320).optional(),
});

export const uploadAccessSchema = z.object({
  can_upload: z.boolean(),
});

// ─── File Validators ──────────────────────────────────

export const fileUploadQuerySchema = z.object({
  folder_id: z.string().uuid().optional(),
  description: z.string().max(2000).optional(),
});

// ─── Permission Validators ────────────────────────────

export const permissionGrantSchema = z.object({
  user_id: z.string().uuid('Invalid user ID'),
});

export const permissionBulkSchema = z.object({
  user_ids: z.array(z.string().uuid()).min(1).max(500),
});

export const permissionReplaceSchema = z.object({
  user_ids: z.array(z.string().uuid()).max(5000),
});

// ─── Folder Validators ────────────────────────────────

export const createFolderSchema = z.object({
  name: z.string().min(1, 'Folder name is required').max(255),
  parent_id: z.string().uuid().optional().nullable(),
});

export const renameFolderSchema = z.object({
  name: z.string().min(1, 'Folder name is required').max(255),
});

// ─── Role Recommendation Validators ───────────────────

export const recommendRoleSchema = z.object({
  target_role: z.enum(['admin', 'super_admin']),
  reason: z.string().max(2000).optional(),
});

export const rejectRecommendationSchema = z.object({
  reason: z.string().max(2000).optional(),
});

// ─── Pagination Validators ────────────────────────────

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  per_page: z.coerce.number().int().min(1).max(200).default(50),
});

// ─── Search Validators ────────────────────────────────

export const fileSearchSchema = z.object({
  q: z.string().max(255).optional(),
  type: z.string().max(127).optional(),
  from: z.string().datetime({ offset: true }).optional(),
  to: z.string().datetime({ offset: true }).optional(),
  page: z.coerce.number().int().min(1).default(1),
  per_page: z.coerce.number().int().min(1).max(200).default(50),
});

// ─── Activity Log Validators ──────────────────────────

export const logFilterSchema = z.object({
  event_type: z.string().max(64).optional(),
  user_id: z.string().uuid().optional(),
  from: z.string().datetime({ offset: true }).optional(),
  to: z.string().datetime({ offset: true }).optional(),
  page: z.coerce.number().int().min(1).default(1),
  per_page: z.coerce.number().int().min(1).max(200).default(50),
});
