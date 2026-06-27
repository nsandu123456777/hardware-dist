/**
 * Worker Process Entry Point
 *
 * Standalone process for running BullMQ workers separate from the web server.
 * This allows workers and web server to scale independently.
 *
 * Usage:
 *   Development: npm run dev:workers
 *   Production:  npm run start:workers
 *
 * Environment Variables:
 *   REDIS_URL (required) - Redis connection string
 *   DATABASE_URL (required) - Prisma database connection
 *   NODE_ENV - development | production | test
 *
 * Architecture:
 *   - Workers run in their own process, separate from the API server
 *   - Graceful shutdown allows in-flight jobs to complete (30s timeout)
 *   - OTel instrumentation for distributed tracing
 *   - Sentry for error tracking
 */

// OpenTelemetry instrumentation must be imported first before any other imports
// This allows it to instrument modules before they're loaded
import './observability/worker-instrumentation.js'

import 'dotenv/config'
import { env, connectDatabase, disconnectDatabase } from './config/index.js'
import { logger } from './utils/logger.js'
import { initSentry, Sentry } from './lib/sentry.js'
import { startWorkers, stopWorkers, getWorkerStatus } from './jobs/worker-coordinator.js'
import { closeQueues } from './jobs/email/email-queues.js'
import { closeFlowProducer } from './jobs/email/campaign-queue-service.js'
import { closeScheduledCampaignQueue } from './jobs/email/scheduled-campaign-processor.js'

// ============================================================================
// Initialization
// ============================================================================

// Initialize Sentry for error tracking
initSentry()

// Global error handlers
process.on('uncaughtException', (error) => {
  logger.error({ err: error }, 'Uncaught Exception in worker process')
  Sentry.captureException(error)
  // Allow Sentry to flush before exiting
  Sentry.close(2000).then(() => process.exit(1))
})

process.on('unhandledRejection', (reason, promise) => {
  logger.error({ reason, promise }, 'Unhandled Rejection in worker process')
  Sentry.captureException(reason)
})

// ============================================================================
// Main Entry Point
// ============================================================================

async function main(): Promise<void> {
  logger.info({ environment: env.NODE_ENV, service: 'zorah-crm-workers' }, 'Starting worker process')

  // Validate Redis URL is configured (workers are useless without it)
  if (!process.env.REDIS_URL) {
    logger.fatal('REDIS_URL environment variable is required for workers')
    process.exit(1)
  }

  // Connect to database (workers need DB access for job processing)
  await connectDatabase()

  // Start all workers
  await startWorkers()

  const status = getWorkerStatus()
  logger.info(
    {
      workers: status.workers.map((w) => w.name),
      workerCount: status.workers.length,
    },
    'Worker process started successfully'
  )

  // Log health status periodically
  const healthInterval = setInterval(() => {
    const currentStatus = getWorkerStatus()
    const runningWorkers = currentStatus.workers.filter((w) => w.isRunning).length
    const pausedWorkers = currentStatus.workers.filter((w) => w.isPaused).length

    logger.debug(
      {
        running: runningWorkers,
        paused: pausedWorkers,
        total: currentStatus.workers.length,
      },
      'Worker health check'
    )
  }, 60000) // Every minute

  // Clean up interval on shutdown
  process.on('beforeExit', () => {
    clearInterval(healthInterval)
  })
}

// ============================================================================
// Graceful Shutdown
// ============================================================================

const SHUTDOWN_TIMEOUT = 30000 // 30 seconds to drain in-flight jobs
let isShuttingDown = false

async function gracefulShutdown(signal: string): Promise<void> {
  if (isShuttingDown) {
    logger.warn({ signal }, 'Shutdown already in progress, ignoring signal')
    return
  }

  isShuttingDown = true
  logger.info({ signal, timeout: SHUTDOWN_TIMEOUT }, 'Shutdown signal received, closing gracefully')

  try {
    // Stop workers first (allows in-flight jobs to complete)
    logger.info('Stopping workers...')
    await stopWorkers(SHUTDOWN_TIMEOUT)

    // Close queue producers
    logger.info('Closing queue producers...')
    await Promise.allSettled([closeQueues(), closeFlowProducer(), closeScheduledCampaignQueue()])

    // Disconnect from database
    logger.info('Disconnecting from database...')
    await disconnectDatabase()

    // Close Redis connection
    try {
      const { closeRedis } = await import('./utils/redis.js')
      await closeRedis()
    } catch {
      // Redis not configured or already closed
    }

    logger.info('Worker process shut down cleanly')
    process.exit(0)
  } catch (error) {
    logger.error({ err: error }, 'Error during shutdown')
    process.exit(1)
  }
}

// Register shutdown handlers
const signals: NodeJS.Signals[] = ['SIGINT', 'SIGTERM']

for (const signal of signals) {
  process.on(signal, () => {
    gracefulShutdown(signal).catch((error) => {
      logger.error({ err: error }, 'Shutdown handler failed')
      process.exit(1)
    })
  })
}

// ============================================================================
// Start Worker Process
// ============================================================================

main().catch((error) => {
  logger.fatal({ err: error }, 'Unhandled error during worker startup')
  process.exit(1)
})
