/**
 * Base Processor for Marketing Hub Jobs
 *
 * Abstract base class that provides common functionality for all job processors:
 * - Tenant context initialization
 * - Audit logging (job start/completion)
 * - Error handling and retry logic
 * - Metrics tracking
 * - Dead letter queue handling
 */

import type { Job} from 'bullmq';
import { Worker } from 'bullmq'
import { prisma } from '../../../../../config/database.js'
import { logger } from '../../../../../utils/logger.js'
import type { TenantJobData, JobResult } from '../queue.types.js'
import { QUEUE_NAMES } from '../queue.config.js'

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
    maxRetriesPerRequest: null, // Required for BullMQ
  }
}

/**
 * Abstract base processor for Marketing Hub jobs
 * @template T - Job data type (must extend TenantJobData)
 */
export abstract class BaseProcessor<T extends TenantJobData> {
  protected prisma: typeof prisma
  protected worker: Worker | null = null
  protected isShuttingDown = false

  /**
   * Create a new processor
   * @param queueName - Name of the queue to process jobs from
   * @param jobType - Specific job type this processor handles
   * @param concurrency - Number of jobs to process concurrently (default: 5)
   */
  constructor(
    protected queueName: string,
    protected jobType: string,
    protected concurrency: number = 5
  ) {
    this.prisma = prisma
    logger.info(
      {
        processor: this.constructor.name,
        queueName,
        jobType,
        concurrency,
      },
      'Initializing processor'
    )
  }

  /**
   * Initialize the worker
   * Should be called after processor is constructed
   */
  public initWorker(): void {
    if (this.worker) {
      logger.warn({ processor: this.constructor.name }, 'Worker already initialized')
      return
    }

    this.worker = new Worker(
      this.queueName,
      async (job: Job) => {
        // Only process jobs matching this processor's job type
        if (job.name !== this.jobType) return
        return this.processJob(job as Job<T>)
      },
      {
        concurrency: this.concurrency,
        connection: getRedisConnection(),
      }
    )

    // Register event handlers
    this.worker.on('completed', (job) => this.onCompleted(job as Job<T>))
    this.worker.on('failed', (job, err) => {
      if (job) this.onFailed(job as Job<T>, err)
    })
    this.worker.on('error', (err) => this.onError(err))

    logger.info({ processor: this.constructor.name, queueName: this.queueName }, 'Worker initialized')
  }

  /**
   * Abstract method - must be implemented by subclasses
   * Contains the actual job processing logic
   * @param data - Job data
   * @returns Job result
   */
  protected abstract process(data: T, job: Job<T>): Promise<JobResult>

  /**
   * Main job processing method
   * Handles tenant context, logging, and error handling
   */
  private async processJob(job: Job<T>): Promise<JobResult> {
    const startTime = Date.now()
    const { tenantId, branchId, userId } = job.data

    logger.info(
      {
        jobId: job.id,
        jobType: this.jobType,
        tenantId,
        branchId,
        userId,
        attemptsMade: job.attemptsMade,
      },
      'Starting job'
    )

    try {
      // Check if we're shutting down
      if (this.isShuttingDown) {
        throw new Error('Processor is shutting down')
      }

      // Process the job
      const result = await this.process(job.data, job)

      // Log successful completion
      await this.logJobCompletion(job, startTime, true, result)

      logger.info(
        {
          jobId: job.id,
          jobType: this.jobType,
          tenantId,
          duration: Date.now() - startTime,
        },
        'Job completed successfully'
      )

      return result
    } catch (error) {
      const err = error as Error

      // Log failure
      await this.logJobCompletion(job, startTime, false, undefined, err)

      logger.error(
        {
          jobId: job.id,
          jobType: this.jobType,
          tenantId,
          error: err.message,
          stack: err.stack,
          attemptsMade: job.attemptsMade,
          attemptsRemaining: (job.opts.attempts || 0) - job.attemptsMade,
        },
        'Job failed'
      )

      // If this is the last attempt, move to DLQ
      if (job.attemptsMade >= (job.opts.attempts || 3)) {
        await this.moveToDLQ(job, err)
      }

      throw error // Re-throw to let BullMQ handle retry
    }
  }

  /**
   * Log job completion to audit log
   */
  private async logJobCompletion(
    job: Job<T>,
    startTime: number,
    success: boolean,
    result?: JobResult,
    error?: Error
  ): Promise<void> {
    const duration = Date.now() - startTime

    try {
      const details: Record<string, any> = {
        jobType: this.jobType,
        queueName: this.queueName,
        duration,
        attemptsMade: job.attemptsMade,
      }

      if (result) {
        details.result = result
      }

      if (error) {
        details.error = {
          message: error.message,
          name: error.name,
          stack: error.stack,
        }
      }

      await this.prisma.marketingHubAuditLog.create({
        data: {
          tenantId: job.data.tenantId,
          branchId: job.data.branchId,
          userId: job.data.userId,
          entityType: 'job',
          entityId: job.id || 'unknown',
          action: success ? 'job_completed' : 'job_failed',
          details,
        },
      })
    } catch (auditError) {
      // Don't fail the job if audit logging fails
      logger.error(
        {
          jobId: job.id,
          error: auditError,
        },
        'Failed to log job completion to audit log'
      )
    }
  }

  /**
   * Move failed job to dead letter queue
   */
  private async moveToDLQ(job: Job<T>, error: Error): Promise<void> {
    try {
      const { Queue } = await import('bullmq')
      const dlq = new Queue(QUEUE_NAMES.DEAD_LETTER, {
        connection: getRedisConnection(),
      })

      await dlq.add(
        'failed-job',
        {
          originalQueue: this.queueName,
          originalJobType: this.jobType,
          originalJobId: job.id,
          jobData: job.data,
          error: {
            message: error.message,
            name: error.name,
            stack: error.stack,
          },
          attemptsMade: job.attemptsMade,
          timestamp: new Date().toISOString(),
        },
        {
          removeOnComplete: false,
          removeOnFail: false,
        }
      )

      logger.warn(
        {
          jobId: job.id,
          jobType: this.jobType,
          error: error.message,
        },
        'Job moved to dead letter queue'
      )

      await dlq.close()
    } catch (dlqError) {
      logger.error(
        {
          jobId: job.id,
          error: dlqError,
        },
        'Failed to move job to DLQ'
      )
    }
  }

  /**
   * Event handler: Job completed successfully
   */
  protected onCompleted(job: Job<T>): void {
    logger.debug(
      {
        jobId: job.id,
        jobType: this.jobType,
        returnvalue: job.returnvalue,
      },
      'Job completed event'
    )
  }

  /**
   * Event handler: Job failed
   */
  protected onFailed(job: Job<T>, error: Error): void {
    logger.error(
      {
        jobId: job.id,
        jobType: this.jobType,
        error: error.message,
        attemptsMade: job.attemptsMade,
      },
      'Job failed event'
    )
  }

  /**
   * Event handler: Worker error
   */
  protected onError(error: Error): void {
    logger.error(
      {
        processor: this.constructor.name,
        error: error.message,
        stack: error.stack,
      },
      'Worker error'
    )
  }

  /**
   * Gracefully close the worker
   */
  public async close(): Promise<void> {
    this.isShuttingDown = true

    if (this.worker) {
      logger.info({ processor: this.constructor.name }, 'Closing worker gracefully...')

      await this.worker.close()
      this.worker = null
    }

    await this.prisma.$disconnect()

    logger.info({ processor: this.constructor.name }, 'Processor closed')
  }
}
