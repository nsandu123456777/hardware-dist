/**
 * Marketing Hub Health Check Service
 *
 * Provides health checks for:
 * - Database connectivity (Prisma)
 * - Redis connectivity
 * - Queue health (BullMQ)
 * - External AI providers (optional)
 *
 * Used by Kubernetes readiness/liveness probes and monitoring.
 */

import { prisma } from '../../../../config/index.js'
import { getRedis } from '../../../../utils/redis.js'
import { logger } from '../../../../utils/logger.js'
import { marketingHubQueueService } from '../queues/queue.service.js'
import { QUEUE_NAMES } from '../queues/queue.config.js'

/**
 * Health check status
 */
export type HealthStatus = 'up' | 'down' | 'degraded'

/**
 * Individual check result
 */
export interface HealthCheckResult {
  status: HealthStatus
  latencyMs?: number
  error?: string
  details?: Record<string, any>
}

/**
 * Overall health response
 */
export interface HealthResponse {
  status: HealthStatus
  timestamp: string
  version: string
  checks: {
    database: HealthCheckResult
    redis: HealthCheckResult
    queues: HealthCheckResult
  }
}

/**
 * Detailed health response with optional external services
 */
export interface DetailedHealthResponse extends HealthResponse {
  checks: HealthResponse['checks'] & {
    externalServices?: {
      anthropic?: HealthCheckResult
      google?: HealthCheckResult
    }
  }
}

/**
 * Check database connectivity
 */
export async function checkDatabase(): Promise<HealthCheckResult> {
  const start = process.hrtime.bigint()

  try {
    // Simple query to verify database connection
    await prisma.$queryRaw`SELECT 1`

    const latencyMs = Number(process.hrtime.bigint() - start) / 1e6

    return {
      status: 'up',
      latencyMs: Math.round(latencyMs),
    }
  } catch (error) {
    const latencyMs = Number(process.hrtime.bigint() - start) / 1e6

    logger.error({ error }, 'Database health check failed')

    return {
      status: 'down',
      latencyMs: Math.round(latencyMs),
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Check Redis connectivity
 */
export async function checkRedis(): Promise<HealthCheckResult> {
  const start = process.hrtime.bigint()

  try {
    const redis = getRedis()

    if (!redis) {
      return {
        status: 'degraded',
        error: 'Redis not configured',
      }
    }

    // Ping Redis
    await redis.ping()

    const latencyMs = Number(process.hrtime.bigint() - start) / 1e6

    return {
      status: 'up',
      latencyMs: Math.round(latencyMs),
    }
  } catch (error) {
    const latencyMs = Number(process.hrtime.bigint() - start) / 1e6

    logger.error({ error }, 'Redis health check failed')

    return {
      status: 'down',
      latencyMs: Math.round(latencyMs),
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Check queue health
 * Checks all Marketing Hub queues for excessive failures or backlogs
 */
export async function checkQueues(): Promise<HealthCheckResult> {
  const start = process.hrtime.bigint()

  try {
    const stats = await marketingHubQueueService.getAllQueueStats()

    // Check for unhealthy conditions
    const unhealthyQueues = stats.filter((stat) => {
      // Queue is paused (might be intentional, but flag it)
      if (stat.paused) return true

      // Large backlog (>1000 waiting jobs)
      if (stat.waiting > 1000) return true

      // High failure rate (>100 failed jobs)
      if (stat.failed > 100) return true

      return false
    })

    const latencyMs = Number(process.hrtime.bigint() - start) / 1e6

    if (unhealthyQueues.length > 0) {
      return {
        status: 'degraded',
        latencyMs: Math.round(latencyMs),
        details: {
          total: stats.length,
          unhealthy: unhealthyQueues.length,
          queues: unhealthyQueues.map((q) => ({
            name: q.queueName,
            waiting: q.waiting,
            failed: q.failed,
            paused: q.paused,
          })),
        },
      }
    }

    return {
      status: 'up',
      latencyMs: Math.round(latencyMs),
      details: {
        total: stats.length,
        healthy: stats.length,
      },
    }
  } catch (error) {
    const latencyMs = Number(process.hrtime.bigint() - start) / 1e6

    logger.error({ error }, 'Queue health check failed')

    return {
      status: 'down',
      latencyMs: Math.round(latencyMs),
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Check Anthropic API connectivity (optional)
 * This is a lightweight check - doesn't make actual API calls
 */
export async function checkAnthropicAPI(): Promise<HealthCheckResult> {
  try {
    const apiKey = process.env.ANTHROPIC_API_KEY

    if (!apiKey) {
      return {
        status: 'degraded',
        error: 'Anthropic API key not configured',
      }
    }

    // Just verify configuration exists
    // Actual API health is monitored via metrics
    return {
      status: 'up',
      details: {
        configured: true,
      },
    }
  } catch (error) {
    return {
      status: 'down',
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Check Google AI API connectivity (optional)
 * This is a lightweight check - doesn't make actual API calls
 */
export async function checkGoogleAPI(): Promise<HealthCheckResult> {
  try {
    const apiKey = process.env.GOOGLE_AI_API_KEY

    if (!apiKey) {
      return {
        status: 'degraded',
        error: 'Google AI API key not configured',
      }
    }

    // Just verify configuration exists
    // Actual API health is monitored via metrics
    return {
      status: 'up',
      details: {
        configured: true,
      },
    }
  } catch (error) {
    return {
      status: 'down',
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Perform all health checks
 * Returns overall health status
 */
export async function performHealthChecks(): Promise<HealthResponse> {
  const [database, redis, queues] = await Promise.all([checkDatabase(), checkRedis(), checkQueues()])

  // Determine overall status
  let overallStatus: HealthStatus = 'up'

  if (database.status === 'down' || redis.status === 'down' || queues.status === 'down') {
    overallStatus = 'down'
  } else if (database.status === 'degraded' || redis.status === 'degraded' || queues.status === 'degraded') {
    overallStatus = 'degraded'
  }

  return {
    status: overallStatus,
    timestamp: new Date().toISOString(),
    version: process.env.APP_VERSION || '1.0.0',
    checks: {
      database,
      redis,
      queues,
    },
  }
}

/**
 * Perform detailed health checks including external services
 */
export async function performDetailedHealthChecks(): Promise<DetailedHealthResponse> {
  const basicHealth = await performHealthChecks()

  // Check external services in parallel
  const [anthropic, google] = await Promise.all([checkAnthropicAPI(), checkGoogleAPI()])

  return {
    ...basicHealth,
    checks: {
      ...basicHealth.checks,
      externalServices: {
        anthropic,
        google,
      },
    },
  }
}

/**
 * Simple liveness check
 * Just verifies the process is running
 */
export function livenessCheck(): { status: 'ok'; uptime: number } {
  return {
    status: 'ok',
    uptime: Math.floor(process.uptime()),
  }
}

/**
 * Readiness check
 * Verifies the service can handle traffic
 */
export async function readinessCheck(): Promise<{
  status: 'ready' | 'not_ready'
  reason?: string
}> {
  const health = await performHealthChecks()

  if (health.status === 'down') {
    return {
      status: 'not_ready',
      reason: 'Critical services are down',
    }
  }

  return {
    status: 'ready',
  }
}
