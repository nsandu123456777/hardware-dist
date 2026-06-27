/**
 * Worker Coordinator
 *
 * Centralized lifecycle management for all BullMQ workers.
 * Provides controlled startup and graceful shutdown with drain timeout.
 *
 * Usage:
 *   import { startWorkers, stopWorkers, getWorkerStatus } from './jobs/worker-coordinator.js';
 *
 *   await startWorkers();
 *   // ... workers are processing jobs ...
 *   await stopWorkers(); // Graceful shutdown with 30s drain
 */

import type { Worker } from 'bullmq'
import { logger } from '../utils/logger.js'

// Worker instances managed by this coordinator
let campaignWorker: Worker | null = null
let campaignParentWorker: Worker | null = null
let dlqWorker: Worker | null = null
let scheduledCampaignWorker: Worker | null = null

// Track initialization state
let isInitialized = false
let isShuttingDown = false

/**
 * Parse Redis URL into BullMQ connection options
 * BullMQ requires specific connection format, not a Redis instance
 */
function getRedisConnection(): {
  host: string
  port: number
  password: string | undefined
  db: number
  maxRetriesPerRequest: null
} {
  const redisUrl = process.env.REDIS_URL
  if (!redisUrl) {
    throw new Error('REDIS_URL environment variable is required for workers')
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

/**
 * Start all workers
 *
 * Imports worker processors and creates Worker instances.
 * Workers begin processing jobs immediately after creation.
 *
 * @throws Error if REDIS_URL is not configured
 * @throws Error if workers are already initialized
 */
export async function startWorkers(): Promise<void> {
  if (isInitialized) {
    throw new Error('Workers are already initialized')
  }

  if (isShuttingDown) {
    throw new Error('Cannot start workers during shutdown')
  }

  const connection = getRedisConnection()

  logger.info({ host: connection.host, port: connection.port }, 'Starting BullMQ workers')

  // Dynamically import worker processors to avoid side effects on import
  const { createCampaignWorkers } = await import('./email/campaign-worker.js')
  const { createScheduledCampaignProcessor, addScheduledCampaignJob } =
    await import('./email/scheduled-campaign-processor.js')

  // Create all workers
  const workers = createCampaignWorkers(connection)
  campaignWorker = workers.campaignWorker
  campaignParentWorker = workers.campaignParentWorker
  dlqWorker = workers.dlqWorker

  // Create scheduled campaign processor and add repeatable job
  scheduledCampaignWorker = createScheduledCampaignProcessor(connection)
  await addScheduledCampaignJob(connection)

  isInitialized = true

  logger.info(
    {
      workers: ['email:campaign', 'email:campaign-parent', 'email:dead-letter', 'email:scheduled-campaigns'],
    },
    'All workers started successfully'
  )
}

/**
 * Stop all workers gracefully
 *
 * Stops accepting new jobs and waits for in-progress jobs to complete.
 * Uses a 30-second drain timeout to prevent hanging on slow jobs.
 *
 * @param drainTimeout - Maximum time to wait for jobs to complete (default: 30000ms)
 */
export async function stopWorkers(drainTimeout: number = 30000): Promise<void> {
  if (!isInitialized) {
    logger.warn('Workers not initialized, nothing to stop')
    return
  }

  if (isShuttingDown) {
    logger.warn('Workers are already shutting down')
    return
  }

  isShuttingDown = true

  logger.info({ drainTimeout }, 'Stopping workers gracefully')

  const workers = [
    { name: 'email:campaign', worker: campaignWorker },
    { name: 'email:campaign-parent', worker: campaignParentWorker },
    { name: 'email:dead-letter', worker: dlqWorker },
    { name: 'email:scheduled-campaigns', worker: scheduledCampaignWorker },
  ].filter((w) => w.worker !== null)

  // Create close promises with timeout
  const closePromises = workers.map(async ({ name, worker }) => {
    if (!worker) return

    try {
      // Close with force after timeout
      await Promise.race([
        worker.close(),
        new Promise<void>((_, reject) => setTimeout(() => reject(new Error(`Timeout closing ${name}`)), drainTimeout)),
      ])
      logger.info({ worker: name }, 'Worker stopped')
    } catch (error) {
      logger.error({ worker: name, err: error }, 'Error stopping worker')
    }
  })

  await Promise.allSettled(closePromises)

  // Clear references
  campaignWorker = null
  campaignParentWorker = null
  dlqWorker = null
  scheduledCampaignWorker = null
  isInitialized = false
  isShuttingDown = false

  logger.info('All workers stopped')
}

/**
 * Get current worker status
 *
 * Returns status information for all managed workers.
 * Useful for health checks and monitoring.
 */
export function getWorkerStatus(): {
  isInitialized: boolean
  isShuttingDown: boolean
  workers: Array<{
    name: string
    isRunning: boolean
    isPaused: boolean
  }>
} {
  const workerList = [
    { name: 'email:campaign', worker: campaignWorker },
    { name: 'email:campaign-parent', worker: campaignParentWorker },
    { name: 'email:dead-letter', worker: dlqWorker },
    { name: 'email:scheduled-campaigns', worker: scheduledCampaignWorker },
  ]

  return {
    isInitialized,
    isShuttingDown,
    workers: workerList.map(({ name, worker }) => ({
      name,
      isRunning: worker !== null && !worker.closing,
      isPaused: worker?.isPaused() ?? false,
    })),
  }
}

/**
 * Pause all workers
 *
 * Stops workers from picking up new jobs but allows in-progress jobs to complete.
 * Useful for maintenance or controlled deployments.
 */
export async function pauseWorkers(): Promise<void> {
  if (!isInitialized) {
    logger.warn('Workers not initialized, cannot pause')
    return
  }

  const workers = [campaignWorker, campaignParentWorker, dlqWorker, scheduledCampaignWorker].filter(
    (w): w is Worker => w !== null
  )

  await Promise.all(workers.map((w) => w.pause()))
  logger.info('All workers paused')
}

/**
 * Resume all workers
 *
 * Resumes workers that were previously paused.
 */
export async function resumeWorkers(): Promise<void> {
  if (!isInitialized) {
    logger.warn('Workers not initialized, cannot resume')
    return
  }

  const workers = [campaignWorker, campaignParentWorker, dlqWorker, scheduledCampaignWorker].filter(
    (w): w is Worker => w !== null
  )

  await Promise.all(workers.map((w) => w.resume()))
  logger.info('All workers resumed')
}
