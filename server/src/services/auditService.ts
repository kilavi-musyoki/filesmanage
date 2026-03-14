import prisma from '../config/database';
import { EventType } from '../types';
import logger from '../utils/logger';

interface LogEventParams {
  eventType: EventType | string;
  actorId?: string | null;
  targetUserId?: string | null;
  targetFileId?: string | null;
  ipAddress?: string | null;
  metadata?: Record<string, any> | null;
}

/**
 * Append-only activity log writer (PRD §3.8).
 * All events are logged asynchronously — failures are logged but never block the request.
 */
export async function logActivity(params: LogEventParams): Promise<void> {
  try {
    await prisma.activityLog.create({
      data: {
        eventType: params.eventType,
        actorId: params.actorId || null,
        targetUserId: params.targetUserId || null,
        targetFileId: params.targetFileId || null,
        ipAddress: params.ipAddress || null,
        metadata: params.metadata || undefined,
      },
    });
  } catch (error) {
    // Audit log write failure should never crash the app — log the error
    logger.error({ error, params }, 'Failed to write activity log');
  }
}
