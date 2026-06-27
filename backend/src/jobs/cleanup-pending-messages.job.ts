/**
 * Cleanup Pending Messages Job
 *
 * Removes expired and delivered pending messages from the database.
 * Should be scheduled to run daily via Cloud Scheduler or cron.
 *
 * Cleanup rules:
 * - Expired messages (past expiresAt) are deleted immediately
 * - Delivered messages older than 24 hours are deleted
 */

import { messageQueueService } from '../services/message-queue.service.js'
import { logger } from '../utils/logger.js'

export interface CleanupResult {
  expired: number
  delivered: number
  totalCleaned: number
  durationMs: number
}

/**
 * Run the cleanup job
 */
export async function runCleanupPendingMessages(): Promise<CleanupResult> {
  const startTime = Date.now()

  logger.info('Starting pending messages cleanup job')

  try {
    const result = await messageQueueService.cleanExpiredMessages()

    const durationMs = Date.now() - startTime
    const cleanupResult: CleanupResult = {
      expired: result.expired,
      delivered: result.delivered,
      totalCleaned: result.expired + result.delivered,
      durationMs,
    }

    logger.info(cleanupResult, 'Pending messages cleanup completed')

    return cleanupResult
  } catch (error) {
    logger.error({ err: error }, 'Pending messages cleanup failed')
    throw error
  }
}

/**
 * Get queue statistics for monitoring
 */
export async function getQueueStatistics(tenantId?: string) {
  return messageQueueService.getQueueStats(tenantId)
}
