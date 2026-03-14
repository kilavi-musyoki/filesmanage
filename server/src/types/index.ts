import { Request } from 'express';
import { UserRole } from '@prisma/client';

// ─── Authenticated Request ─────────────────────────────
export interface AuthUser {
  id: string;
  email: string;
  role: UserRole;
  status: number;
  canUpload: number;
  mustChangePw: number;
}

export interface AuthRequest extends Request {
  user?: AuthUser;
  requestId?: string;
}

// ─── API Response Types ────────────────────────────────
export interface ApiError {
  code: string;
  message: string;
  request_id?: string;
}

export interface ApiErrorResponse {
  error: ApiError;
}

export interface PaginationMeta {
  page: number;
  per_page: number;
  total: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  pagination: PaginationMeta;
}

// ─── Upload Types ──────────────────────────────────────
export interface UploadResult {
  original_name: string;
  status: 'success' | 'rejected';
  file_id?: string;
  reason?: string;
}

export interface UploadBatchResponse {
  results: UploadResult[];
  summary: {
    total: number;
    succeeded: number;
    failed: number;
  };
}

// ─── Activity Log Event Types ──────────────────────────
export enum EventType {
  LOGIN_SUCCESS = 'LOGIN_SUCCESS',
  LOGIN_FAILED = 'LOGIN_FAILED',
  LOGOUT = 'LOGOUT',
  FILE_UPLOAD = 'FILE_UPLOAD',
  FILE_DOWNLOAD = 'FILE_DOWNLOAD',
  FILE_PREVIEW = 'FILE_PREVIEW',
  FILE_DELETED = 'FILE_DELETED',
  FILE_RESTORED = 'FILE_RESTORED',
  PERMISSION_GRANTED = 'PERMISSION_GRANTED',
  PERMISSION_REVOKED = 'PERMISSION_REVOKED',
  USER_CREATED = 'USER_CREATED',
  USER_DEACTIVATED = 'USER_DEACTIVATED',
  USER_REACTIVATED = 'USER_REACTIVATED',
  PASSWORD_RESET_ADMIN = 'PASSWORD_RESET_ADMIN',
  PASSWORD_RESET_SELF = 'PASSWORD_RESET_SELF',
  PASSWORD_CHANGED = 'PASSWORD_CHANGED',
  ACCOUNT_LOCKED = 'ACCOUNT_LOCKED',
  ROLE_RECOMMENDATION_SUBMITTED = 'ROLE_RECOMMENDATION_SUBMITTED',
  ROLE_RECOMMENDATION_APPROVED = 'ROLE_RECOMMENDATION_APPROVED',
  ROLE_RECOMMENDATION_REJECTED = 'ROLE_RECOMMENDATION_REJECTED',
  ROLE_RECOMMENDATION_EXPIRED = 'ROLE_RECOMMENDATION_EXPIRED',
  ROLE_DEMOTED = 'ROLE_DEMOTED',
  UPLOAD_ACCESS_CHANGED = 'UPLOAD_ACCESS_CHANGED',
}
