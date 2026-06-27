/**
 * Marketing Hub Queue Service
 *
 * Centralized service for managing Marketing Hub background job queues.
 * Provides methods to:
 * - Add jobs to appropriate priority queues
 * - Monitor queue health and metrics
 * - Pause/resume queues
 * - Clean up old jobs
 *
 * This is a singleton service - only one instance should be used throughout the app.
 */

import type { Job, JobsOptions } from 'bullmq';
import { Queue } from 'bullmq'
import { logger } from '../../../../utils/logger.js'
import type {
  QueueName,
  JobType} from './queue.config.js';
import {
  QUEUE_NAMES,
  QUEUE_OPTIONS,
  DLQ_OPTIONS,
  HIGH_PRIORITY_JOB_OPTIONS,
  NORMAL_PRIORITY_JOB_OPTIONS,
  LOW_PRIORITY_JOB_OPTIONS
} from './queue.config.js'
import type { TenantJobData} from './queue.types.js';
import { JobResult } from './queue.types.js'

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
 * Queue statistics interface
 */
export interface QueueStats {
  queueName: string
  waiting: number
  active: number
  completed: number
  failed: number
  delayed: number
  paused: boolean
}

/**
 * Marketing Hub Queue Service
 * Singleton class for managing all Marketing Hub queues
 */
export class MarketingHubQueueService {
  private queues: Map<string, Queue> = new Map()
  private isInitialized = false

  /**
   * Initialize all queues
   * Should be called once during application startup
   */
  public async initialize(): Promise<void> {
    if (this.isInitialized) {
      logger.warn('MarketingHubQueueService already initialized')
      return
    }

    logger.info('Initializing Marketing Hub queues...')

    try {
      const connection = getRedisConnection()

      // Create high priority queue
      const highQueue = new Queue(QUEUE_NAMES.HIGH_PRIORITY, {
        connection,
        ...QUEUE_OPTIONS,
      })
      this.queues.set(QUEUE_NAMES.HIGH_PRIORITY, highQueue)

      // Create normal priority queue
      const normalQueue = new Queue(QUEUE_NAMES.NORMAL_PRIORITY, {
        connection,
        ...QUEUE_OPTIONS,
      })
      this.queues.set(QUEUE_NAMES.NORMAL_PRIORITY, normalQueue)

      // Create low priority queue
      const lowQueue = new Queue(QUEUE_NAMES.LOW_PRIORITY, {
        connection,
        ...QUEUE_OPTIONS,
      })
      this.queues.set(QUEUE_NAMES.LOW_PRIORITY, lowQueue)

      // Create dead letter queue
      const dlq = new Queue(QUEUE_NAMES.DEAD_LETTER, {
        connection,
        ...DLQ_OPTIONS,
      })
      this.queues.set(QUEUE_NAMES.DEAD_LETTER, dlq)

      this.isInitialized = true

      logger.info(
        {
          queues: Array.from(this.queues.keys()),
        },
        'Marketing Hub queues initialized successfully'
      )
    } catch (error) {
      logger.error(
        {
          error,
        },
        'Failed to initialize Marketing Hub queues'
      )
      throw error
    }
  }

  /**
   * Add a job to a specific queue
   * @param queueName - Target queue name
   * @param jobType - Job type identifier
   * @param data - Job data (must include tenantId)
   * @param options - Optional job options (overrides defaults)
   * @returns Job instance
   */
  public async addJob<T extends TenantJobData>(
    queueName: QueueName,
    jobType: JobType,
    data: T,
    options?: JobsOptions
  ): Promise<Job<T>> {
    this.ensureInitialized()

    const queue = this.queues.get(queueName)
    if (!queue) {
      throw new Error(`Queue ${queueName} not found`)
    }

    // Validate tenant context
    if (!data.tenantId) {
      throw new Error('Job data must include tenantId')
    }

    logger.debug(
      {
        queueName,
        jobType,
        tenantId: data.tenantId,
        branchId: data.branchId,
      },
      'Adding job to queue'
    )

    const job = await queue.add(jobType, data, options)

    logger.info(
      {
        jobId: job.id,
        queueName,
        jobType,
        tenantId: data.tenantId,
      },
      'Job added to queue'
    )

    return job as Job<T>
  }

  /**
   * Add a high priority job
   * For urgent tasks like inquiry auto-responses
   */
  public async addHighPriorityJob<T extends TenantJobData>(
    jobType: JobType,
    data: T,
    options?: JobsOptions
  ): Promise<Job<T>> {
    return this.addJob(QUEUE_NAMES.HIGH_PRIORITY, jobType, data, {
      ...HIGH_PRIORITY_JOB_OPTIONS,
      ...options,
    })
  }

  /**
   * Add a normal priority job
   * For standard processing like campaign delivery
   */
  public async addNormalPriorityJob<T extends TenantJobData>(
    jobType: JobType,
    data: T,
    options?: JobsOptions
  ): Promise<Job<T>> {
    return this.addJob(QUEUE_NAMES.NORMAL_PRIORITY, jobType, data, {
      ...NORMAL_PRIORITY_JOB_OPTIONS,
      ...options,
    })
  }

  /**
   * Add a low priority job
   * For background work like research agents
   */
  public async addLowPriorityJob<T extends TenantJobData>(
    jobType: JobType,
    data: T,
    options?: JobsOptions
  ): Promise<Job<T>> {
    return this.addJob(QUEUE_NAMES.LOW_PRIORITY, jobType, data, {
      ...LOW_PRIORITY_JOB_OPTIONS,
      ...options,
    })
  }

  /**
   * Get statistics for a specific queue
   * @param queueName - Queue to get stats for
   * @returns Queue statistics or null if queue not found
   */
  public async getQueueStats(queueName: QueueName): Promise<QueueStats | null> {
    this.ensureInitialized()

    const queue = this.queues.get(queueName)
    if (!queue) {
      logger.warn({ queueName }, 'Queue not found')
      return null
    }

    try {
      const [waiting, active, completed, failed, delayed, isPaused] = await Promise.all([
        queue.getWaitingCount(),
        queue.getActiveCount(),
        queue.getCompletedCount(),
        queue.getFailedCount(),
        queue.getDelayedCount(),
        queue.isPaused(),
      ])

      return {
        queueName,
        waiting,
        active,
        completed,
        failed,
        delayed,
        paused: isPaused,
      }
    } catch (error) {
      logger.error(
        {
          queueName,
          error,
        },
        'Failed to get queue stats'
      )
      return null
    }
  }

  /**
   * Get statistics for all queues
   * @returns Array of queue statistics
   */
  public async getAllQueueStats(): Promise<QueueStats[]> {
    this.ensureInitialized()

    const stats: QueueStats[] = []

    for (const queueName of Array.from(this.queues.keys())) {
      const queueStats = await this.getQueueStats(queueName as QueueName)
      if (queueStats) {
        stats.push(queueStats)
      }
    }

    return stats
  }

  /**
   * Pause a queue (stop processing jobs)
   * @param queueName - Queue to pause
   */
  public async pauseQueue(queueName: QueueName): Promise<void> {
    this.ensureInitialized()

    const queue = this.queues.get(queueName)
    if (!queue) {
      throw new Error(`Queue ${queueName} not found`)
    }

    await queue.pause()

    logger.info({ queueName }, 'Queue paused')
  }

  /**
   * Resume a paused queue
   * @param queueName - Queue to resume
   */
  public async resumeQueue(queueName: QueueName): Promise<void> {
    this.ensureInitialized()

    const queue = this.queues.get(queueName)
    if (!queue) {
      throw new Error(`Queue ${queueName} not found`)
    }

    await queue.resume()

    logger.info({ queueName }, 'Queue resumed')
  }

  /**
   * Clean old jobs from a queue
   * @param queueName - Queue to clean
   * @param grace - Grace period in milliseconds (default: 24 hours)
   * @param limit - Maximum number of jobs to clean (default: 1000)
   */
  public async cleanQueue(
    queueName: QueueName,
    grace: number = 24 * 3600 * 1000,
    limit: number = 1000
  ): Promise<string[]> {
    this.ensureInitialized()

    const queue = this.queues.get(queueName)
    if (!queue) {
      throw new Error(`Queue ${queueName} not found`)
    }

    const cleaned = await queue.clean(grace, limit, 'completed')

    logger.info(
      {
        queueName,
        cleaned: cleaned.length,
        grace,
      },
      'Queue cleaned'
    )

    return cleaned
  }

  /**
   * Get a specific job by ID
   * @param queueName - Queue containing the job
   * @param jobId - Job ID
   * @returns Job instance or null if not found
   */
  public async getJob(queueName: QueueName, jobId: string): Promise<Job | null | undefined> {
    this.ensureInitialized()

    const queue = this.queues.get(queueName)
    if (!queue) {
      throw new Error(`Queue ${queueName} not found`)
    }

    return queue.getJob(jobId)
  }

  /**
   * Retry a failed job from the dead letter queue
   * @param jobId - Dead letter job ID
   */
  public async retryFailedJob(jobId: string): Promise<Job | null> {
    this.ensureInitialized()

    const dlq = this.queues.get(QUEUE_NAMES.DEAD_LETTER)
    if (!dlq) {
      throw new Error('Dead letter queue not found')
    }

    const job = await dlq.getJob(jobId)
    if (!job) {
      logger.warn({ jobId }, 'Job not found in DLQ')
      return null
    }

    const jobData = job.data as any
    const { originalQueue, originalJobType, jobData: originalJobData } = jobData

    // Re-add job to original queue
    const queue = this.queues.get(originalQueue)
    if (!queue) {
      throw new Error(`Original queue ${originalQueue} not found`)
    }

    const retriedJob = await queue.add(originalJobType, originalJobData)

    // Remove from DLQ
    await job.remove()

    logger.info(
      {
        originalJobId: jobData.originalJobId,
        newJobId: retriedJob.id,
        originalQueue,
        originalJobType,
      },
      'Job retried from DLQ'
    )

    return retriedJob
  }

  /**
   * Gracefully close all queues
   * Should be called during application shutdown
   */
  public async close(): Promise<void> {
    if (!this.isInitialized) {
      return
    }

    logger.info('Closing Marketing Hub queues...')

    await Promise.all(Array.from(this.queues.values()).map((queue) => queue.close()))

    this.queues.clear()
    this.isInitialized = false

    logger.info('Marketing Hub queues closed')
  }

  /**
   * Ensure service is initialized before use
   */
  private ensureInitialized(): void {
    if (!this.isInitialized) {
      throw new Error('MarketingHubQueueService not initialized. Call initialize() first.')
    }
  }
}

/**
 * Singleton instance
 * Import and use this throughout the application
 */
export const marketingHubQueueService = new MarketingHubQueueService()
