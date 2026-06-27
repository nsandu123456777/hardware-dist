/**
 * Dead Letter Queue Handler
 *
 * Handles permanently failed jobs that have exceeded retry limits.
 * Provides functionality to:
 * - Monitor DLQ for new failures
 * - Alert on critical failures
 * - Analyze failure patterns
 * - Support manual retry of failed jobs
 */

import type { Job } from 'bullmq';
import { Worker } from 'bullmq'
import { prisma } from '../../../../config/database.js'
import { logger } from '../../../../utils/logger.js'
import { QUEUE_NAMES } from './queue.config.js'

/**
 * Get Redis connection configuration for BullMQ
 */
function getRedisConnection() {
  const redisUrl = process.env.REDIS_URL
  if (!redisUrl) {
    throw new Error('REDIS_URL environment variable is required')
  }

  const url = new URL(redisUrl)
  return {
    host: url.hostname,
    port: parseInt(url.port || '6379'),
    password: url.password || undefined,
    db: parseInt(url.pathname.slice(1) || '0'),
    maxRetriesPerRequest: null,
  }
}

/**
 * Failed job data structure in DLQ
 */
interface FailedJobData {
  originalQueue: string
  originalJobType: string
  originalJobId: string
  jobData: any
  error: {
    message: string
    name: string
    stack?: string
  }
  attemptsMade: number
  timestamp: string
}

/**
 * Failure pattern analysis result
 */
interface FailurePattern {
  jobType: string
  count: number
  lastOccurrence: string
  commonErrors: string[]
  affectedTenants: string[]
}

/**
 * Dead Letter Queue Handler
 * Monitors and manages permanently failed jobs
 */
export class DeadLetterHandler {
  private prisma: typeof prisma
  private worker: Worker | null = null
  private isShuttingDown = false

  constructor() {
    this.prisma = prisma
  }

  /**
   * Start monitoring the dead letter queue
   */
  public start(): void {
    if (this.worker) {
      logger.warn('DeadLetterHandler already started')
      return
    }

    this.worker = new Worker(
      QUEUE_NAMES.DEAD_LETTER,
      async (job: Job<FailedJobData>) => {
        return this.handleFailedJob(job)
      },
      {
        connection: getRedisConnection(),
        concurrency: 1, // Process one at a time for DLQ
      }
    )

    this.worker.on('completed', (job) => {
      logger.debug({ jobId: job.id }, 'DLQ job processed')
    })

    this.worker.on('failed', (job, err) => {
      if (job) {
        logger.error({ jobId: job.id, error: err.message }, 'Failed to process DLQ job')
      }
    })

    logger.info('DeadLetterHandler started')
  }

  /**
   * Handle a failed job from the DLQ
   * Logs failure, checks for patterns, and alerts if needed
   */
  private async handleFailedJob(job: Job<FailedJobData>): Promise<void> {
    const { originalQueue, originalJobType, jobData, error, attemptsMade, timestamp } = job.data

    logger.error(
      {
        dlqJobId: job.id,
        originalJobId: job.data.originalJobId,
        originalQueue,
        originalJobType,
        error: error.message,
        attemptsMade,
        timestamp,
      },
      'Job permanently failed - moved to DLQ'
    )

    try {
      // Log failure to database for analysis
      await this.logFailure(job.data)

      // Check if this is a critical job type that needs immediate attention
      if (this.isCriticalJobType(originalJobType)) {
        await this.alertCriticalFailure(job.data)
      }

      // Check for failure patterns (same error recurring)
      const pattern = await this.detectFailurePattern(originalJobType, error.message)
      if (pattern && pattern.count >= 5) {
        await this.alertFailurePattern(pattern)
      }
    } catch (handlerError) {
      logger.error(
        {
          dlqJobId: job.id,
          error: handlerError,
        },
        'Error handling failed job in DLQ'
      )
    }
  }

  /**
   * Log failure to database for analysis and auditing
   */
  private async logFailure(failedJob: FailedJobData): Promise<void> {
    try {
      await this.prisma.marketingHubAuditLog.create({
        data: {
          tenantId: failedJob.jobData.tenantId,
          branchId: failedJob.jobData.branchId,
          userId: failedJob.jobData.userId,
          entityType: 'job',
          entityId: failedJob.originalJobId,
          action: 'job_moved_to_dlq',
          details: {
            originalQueue: failedJob.originalQueue,
            originalJobType: failedJob.originalJobType,
            error: failedJob.error,
            attemptsMade: failedJob.attemptsMade,
            timestamp: failedJob.timestamp,
            jobData: failedJob.jobData,
          },
        },
      })
    } catch (error) {
      logger.error(
        {
          error,
          failedJobId: failedJob.originalJobId,
        },
        'Failed to log DLQ entry to database'
      )
    }
  }

  /**
   * Check if job type is critical and requires immediate attention
   */
  private isCriticalJobType(jobType: string): boolean {
    const criticalJobTypes = ['process_inquiry', 'generate_auto_response', 'send_campaign_batch']

    return criticalJobTypes.includes(jobType)
  }

  /**
   * Alert about critical job failure
   * In a real implementation, this would send notifications via email/Slack/PagerDuty
   */
  private async alertCriticalFailure(failedJob: FailedJobData): Promise<void> {
    logger.error(
      {
        severity: 'CRITICAL',
        jobType: failedJob.originalJobType,
        jobId: failedJob.originalJobId,
        error: failedJob.error.message,
        tenantId: failedJob.jobData.tenantId,
      },
      '🚨 CRITICAL JOB FAILURE - Immediate attention required'
    )

    // TODO: Implement actual alerting mechanism
    // - Send email to ops team
    // - Post to Slack channel
    // - Create PagerDuty incident
    // - Log to incident management system
  }

  /**
   * Detect if multiple jobs of the same type are failing with the same error
   * This could indicate a systemic issue that needs fixing
   */
  private async detectFailurePattern(jobType: string, errorMessage: string): Promise<FailurePattern | null> {
    try {
      // Query recent failures (last 24 hours)
      const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000)

      const recentFailures = await this.prisma.marketingHubAuditLog.findMany({
        where: {
          action: 'job_moved_to_dlq',
          timestamp: {
            gte: oneDayAgo,
          },
          details: {
            path: ['originalJobType'],
            equals: jobType,
          },
        },
        orderBy: {
          timestamp: 'desc',
        },
        take: 100,
      })

      // Group by error message
      const errorGroups = new Map<string, typeof recentFailures>()
      const affectedTenants = new Set<string>()

      for (const failure of recentFailures) {
        const details = failure.details as any
        const errMsg = details.error?.message || 'Unknown error'

        if (!errorGroups.has(errMsg)) {
          errorGroups.set(errMsg, [])
        }
        errorGroups.get(errMsg)!.push(failure)
        affectedTenants.add(failure.tenantId)
      }

      // Find the error group matching current failure
      for (const [errMsg, failures] of Array.from(errorGroups.entries())) {
        if (errMsg.includes(errorMessage) || errorMessage.includes(errMsg)) {
          if (failures.length >= 3) {
            return {
              jobType,
              count: failures.length,
              lastOccurrence: failures[0].timestamp.toISOString(),
              commonErrors: Array.from(errorGroups.keys()).slice(0, 5),
              affectedTenants: Array.from(affectedTenants),
            }
          }
        }
      }

      return null
    } catch (error) {
      logger.error(
        {
          error,
          jobType,
        },
        'Failed to detect failure pattern'
      )
      return null
    }
  }

  /**
   * Alert about detected failure pattern
   */
  private async alertFailurePattern(pattern: FailurePattern): Promise<void> {
    logger.warn(
      {
        severity: 'WARNING',
        pattern,
      },
      '⚠️ FAILURE PATTERN DETECTED - Multiple jobs failing with similar errors'
    )

    // TODO: Implement pattern alert mechanism
    // - Aggregate failure stats
    // - Send summary to ops team
    // - Update monitoring dashboard
    // - Create tracking ticket
  }

  /**
   * Get failure statistics for a tenant
   */
  public async getTenantFailureStats(
    tenantId: string,
    hours: number = 24
  ): Promise<{
    totalFailures: number
    failuresByJobType: Record<string, number>
    recentFailures: any[]
  }> {
    const since = new Date(Date.now() - hours * 60 * 60 * 1000)

    const failures = await this.prisma.marketingHubAuditLog.findMany({
      where: {
        tenantId,
        action: 'job_moved_to_dlq',
        timestamp: {
          gte: since,
        },
      },
      orderBy: {
        timestamp: 'desc',
      },
    })

    const failuresByJobType: Record<string, number> = {}

    for (const failure of failures) {
      const details = failure.details as any
      const jobType = details.originalJobType || 'unknown'

      failuresByJobType[jobType] = (failuresByJobType[jobType] || 0) + 1
    }

    return {
      totalFailures: failures.length,
      failuresByJobType,
      recentFailures: failures.slice(0, 10),
    }
  }

  /**
   * Gracefully shutdown the handler
   */
  public async close(): Promise<void> {
    this.isShuttingDown = true

    if (this.worker) {
      logger.info('Closing DeadLetterHandler...')
      await this.worker.close()
      this.worker = null
    }

    await this.prisma.$disconnect()

    logger.info('DeadLetterHandler closed')
  }
}

/**
 * Singleton instance
 */
export const deadLetterHandler = new DeadLetterHandler()
