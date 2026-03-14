import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

export const config = {
  // Server
  port: parseInt(process.env.PORT || '3000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',

  // Database (handled by Prisma via DATABASE_URL)

  // Redis
  redisUrl: process.env.REDIS_URL || 'redis://localhost:6379',

  // JWT
  jwtSecret: process.env.JWT_SECRET || 'CHANGE_ME_IN_PRODUCTION',
  jwtAccessExpiry: process.env.JWT_ACCESS_EXPIRY || '15m',
  jwtRefreshExpiryUser: process.env.JWT_REFRESH_EXPIRY_USER || '8h',
  jwtRefreshExpiryAdmin: process.env.JWT_REFRESH_EXPIRY_ADMIN || '4h',

  // S3 / MinIO
  s3: {
    endpoint: process.env.S3_ENDPOINT || 'http://localhost:9000',
    bucket: process.env.S3_BUCKET || 'sfms-files',
    accessKey: process.env.S3_ACCESS_KEY || 'minioadmin',
    secretKey: process.env.S3_SECRET_KEY || 'minioadmin',
    region: process.env.S3_REGION || 'us-east-1',
    signedUrlExpiry: parseInt(process.env.S3_SIGNED_URL_EXPIRY || '900', 10),
  },

  // ClamAV
  clamav: {
    host: process.env.CLAMAV_HOST || 'localhost',
    port: parseInt(process.env.CLAMAV_PORT || '3310', 10),
  },

  // Upload limits
  upload: {
    maxFileSize: parseInt(process.env.UPLOAD_MAX_FILE_SIZE || '104857600', 10), // 100MB
    maxBatchSize: parseInt(process.env.UPLOAD_MAX_BATCH_SIZE || '524288000', 10), // 500MB
    maxFiles: parseInt(process.env.UPLOAD_MAX_FILES || '20', 10),
    allowedMimeTypes: [
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'image/png',
      'image/jpeg',
      'application/zip',
    ],
    graceWindowHours: parseInt(process.env.DELETE_GRACE_WINDOW_HOURS || '1', 10),
  },

  // Auth
  bcryptCost: parseInt(process.env.BCRYPT_COST || '12', 10),
  maxSessionsPerUser: parseInt(process.env.MAX_SESSIONS_PER_USER || '3', 10),
  loginMaxAttempts: 5,
  loginLockoutMinutes: 15,

  // Email
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: parseInt(process.env.SMTP_PORT || '587', 10),
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.EMAIL_FROM || 'noreply@sfms.example.com',
  },

  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:5173',

  // Role recommendations
  recommendationExpiryDays: 7,
} as const;
