/**
 * BullMQ Email Queue Definitions
 *
 * Provides lazy-initialized queue instances for email processing.
 * Queues are created on first access to avoid side effects on import.
 *
 * Queue Types:
 * - transactional: Highest priority (invoices, notifications, password resets)
 * - triggered: Medium priority (sequences, automations, deal updates)
 * - campaign: Lowest priority (bulk marketing campaigns)
 * - campaign-parent: Tracks overall campaign progress
 * - dead-letter: Permanently failed emails for manual review
 *
 * Usage:
 *   import { getCampaignQueue, closeQueues } from './email-queues.js';
 *   const queue = getCampaignQueue();
 *   await queue.add('job-name', jobData);
 */

import type { QueueOptions } from 'bullmq';
import { Queue } from 'bullmq'
import { logger } from '../../utils/logger.js'

// ============================================================================
// Types
// ============================================================================

interface RedisConnectionOptions {
  host: string
  port: number
  password: string | undefined
  db: number
  maxRetriesPerRequest: null
}

// ============================================================================
// Queue Instances (lazy initialized)
// ============================================================================

let transactionalQueue: Queue | null = null
let triggeredQueue: Queue | null = null
let campaignQueue: Queue | null = null
let campaignParentQueue: Queue | null = null
let deadLetterQueue: Queue | null = null

let isInitialized = false

// ============================================================================
// Redis Connection
// ============================================================================

/**
 * Get Redis connection options from environment
 */
function getRedisConnection(): RedisConnectionOptions {
  const redisUrl = process.env.REDIS_URL
  if (!redisUrl) {
    throw new Error('REDIS_URL environment variable is required for email queues')
  }

  const url = new URL(redisUrl)
  return {
    host: url.hostname,
    port: parseInt(url.port || '6379', 10),
    password: url.password || undefined,
    db: parseInt(url.pathname.slice(1) || '0', 10),
    maxRetriesPerRequest: null, // Required for BullMQ
  }
}

// ============================================================================
// Base Queue Options
// ============================================================================

const baseQueueOptions: Partial<QueueOptions> = {
  defaultJobOptions: {
    removeOnComplete: {
      age: 3600, // 1 hour
      count: 1000,
    },
    removeOnFail: {
      age: 86400, // 24 hours
      count: 5000,
    },
  },
}

// ============================================================================
// Queue Initialization
// ============================================================================

/**
 * Initialize all queues
 * Called lazily on first queue access
 */
function initializeQueues(): void {
  if (isInitialized) return

  const connection = getRedisConnection()

  // Transactional Queue (Highest Priority)
  // For time-sensitive emails like invoices, notifications, password resets
  transactionalQueue = new Queue('email:transactional', {
    connection,
    ...baseQueueOptions,
    defaultJobOptions: {
      ...baseQueueOptions.defaultJobOptions,
      attempts: 4,
      backoff: {
        type: 'exponential',
        delay: 2000, // 2s, 4s, 8s, 16s
      },
    },
  })

  // Triggered Queue (Medium Priority)
  // For automated emails like sequences, deal updates, booking confirmations
  triggeredQueue = new Queue('email:triggered', {
    connection,
    ...baseQueueOptions,
    defaultJobOptions: {
      ...baseQueueOptions.defaultJobOptions,
      attempts: 3,
      backoff: {
        type: 'exponential',
        delay: 5000, // 5s, 10s, 20s
      },
    },
  })

  // Campaign Queue (Lowest Priority)
  // For bulk marketing campaigns
  campaignQueue = new Queue('email:campaign', {
    connection,
    ...baseQueueOptions,
    defaultJobOptions: {
      ...baseQueueOptions.defaultJobOptions,
      attempts: 2,
      backoff: {
        type: 'exponential',
        delay: 10000, // 10s, 20s
      },
    },
  })

  // Campaign Parent Queue
  // Tracks overall campaign progress (parent job waits for all batch children)
  campaignParentQueue = new Queue('email:campaign-parent', {
    connection,
    ...baseQueueOptions,
  })

  // Dead Letter Queue
  // For permanently failed emails that need manual review
  deadLetterQueue = new Queue('email:dead-letter', {
    connection,
    defaultJobOptions: {
      removeOnComplete: {
        age: 604800, // 7 days
        count: 10000,
      },
      removeOnFail: false, // Keep failed DLQ jobs forever
    },
  })

  isInitialized = true
  logger.info('Email queues initialized')
}

// ============================================================================
// Queue Getters (lazy initialization)
// ============================================================================

/**
 * Get transactional email queue
 * For time-sensitive emails (invoices, notifications, password resets)
 */
export function getTransactionalQueue(): Queue {
  initializeQueues()
  return transactionalQueue!
}

/**
 * Get triggered email queue
 * For automated emails (sequences, deal updates, booking confirmations)
 */
export function getTriggeredQueue(): Queue {
  initializeQueues()
  return triggeredQueue!
}

/**
 * Get campaign email queue
 * For bulk marketing campaign batches
 */
export function getCampaignQueue(): Queue {
  initializeQueues()
  return campaignQueue!
}

/**
 * Get campaign parent queue
 * For tracking overall campaign progress
 */
export function getCampaignParentQueue(): Queue {
  initializeQueues()
  return campaignParentQueue!
}

/**
 * Get dead letter queue
 * For permanently failed emails requiring manual review
 */
export function getDeadLetterQueue(): Queue {
  initializeQueues()
  return deadLetterQueue!
}

// ============================================================================
// Lifecycle Management
// ============================================================================

/**
 * Close all queues gracefully
 * Should be called during application shutdown
 */
export async function closeQueues(): Promise<void> {
  if (!isInitialized) {
    logger.debug('Queues not initialized, nothing to close')
    return
  }

  const queues = [
    { name: 'email:transactional', queue: transactionalQueue },
    { name: 'email:triggered', queue: triggeredQueue },
    { name: 'email:campaign', queue: campaignQueue },
    { name: 'email:campaign-parent', queue: campaignParentQueue },
    { name: 'email:dead-letter', queue: deadLetterQueue },
  ]

  const closePromises = queues.map(async ({ name, queue }) => {
    if (queue) {
      try {
        await queue.close()
        logger.debug({ queue: name }, 'Queue closed')
      } catch (error) {
        logger.error({ queue: name, err: error }, 'Error closing queue')
      }
    }
  })

  await Promise.allSettled(closePromises)

  // Reset state
  transactionalQueue = null
  triggeredQueue = null
  campaignQueue = null
  campaignParentQueue = null
  deadLetterQueue = null
  isInitialized = false

  logger.info('All email queues closed')
}

/**
 * Check if queues are initialized
 */
export function areQueuesInitialized(): boolean {
  return isInitialized
}
