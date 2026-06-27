// OpenTelemetry instrumentation must be imported first before any other imports
// This allows it to instrument modules before they're loaded
import './observability/instrumentation.js'

import 'dotenv/config'
import { buildApp } from './app.js'
import { env, connectDatabase, disconnectDatabase } from './config/index.js'
import { logger } from './utils/logger.js'
import { initializeWebSocket, closeWebSocket } from './services/websocket.service.js'
import { initSentry, Sentry } from './lib/sentry.js'

// Initialize Sentry first
initSentry()

// Global error handlers
process.on('uncaughtException', (error) => {
  logger.error({ err: error }, 'Uncaught Exception')
  Sentry.captureException(error)
  // Allow Sentry to flush before exiting
  Sentry.close(2000).then(() => process.exit(1))
})

process.on('unhandledRejection', (reason, promise) => {
  logger.error({ reason, promise }, 'Unhandled Rejection')
  Sentry.captureException(reason)
})

async function main() {
  // Connect to database
  await connectDatabase()

  // Build and start the app
  const app = await buildApp()

  try {
    await app.listen({ port: env.PORT, host: '0.0.0.0' })
    logger.info({ port: env.PORT, environment: env.NODE_ENV }, 'Server started successfully')

    // Initialize WebSocket server on the same HTTP server
    // Fastify exposes the raw Node.js HTTP server via app.server
    initializeWebSocket(app.server)
    logger.info('WebSocket server attached to HTTP server')

    // R.13: alert evaluator — run once shortly after boot, then hourly. Uses a
    // simple setInterval (no new job queue, per the phase decision). Email sends
    // are logged only for the demo.
    const { alertsService } = await import('./modules/alerts/index.js')
    setTimeout(() => void alertsService.evaluateAll(), 10_000)
    setInterval(() => void alertsService.evaluateAll(), 60 * 60 * 1000)
  } catch (error) {
    logger.fatal({ err: error }, 'Failed to start server')
    process.exit(1)
  }

  // Graceful shutdown
  const signals: NodeJS.Signals[] = ['SIGINT', 'SIGTERM']

  for (const signal of signals) {
    process.on(signal, async () => {
      logger.info({ signal }, 'Shutdown signal received, closing gracefully')

      await closeWebSocket()
      await app.close()
      await disconnectDatabase()

      // Close Redis connection if exists
      try {
        const { closeRedis } = await import('./utils/redis.js')
        await closeRedis()
      } catch {
        // Redis not configured or already closed
      }

      logger.info('Server closed')
      process.exit(0)
    })
  }
}

main().catch((error) => {
  logger.fatal({ err: error }, 'Unhandled error during startup')
  process.exit(1)
})
