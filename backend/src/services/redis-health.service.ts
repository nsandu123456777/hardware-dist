/**
 * Redis Health Service
 *
 * Monitors Redis health and provides graceful degradation when Redis is unavailable.
 * Used by WebSocket service to detect when cluster mode should fall back to single-instance.
 *
 * Features:
 * - Periodic health checks (every 5 seconds)
 * - Latency tracking via Prometheus metrics
 * - Graceful degradation notifications
 * - Recovery detection
 */

import { getRedis } from '../utils/redis.js'
import { logger } from '../utils/logger.js'
import { redisHealthStatus, redisHealthLatency } from '../observability/metrics.js'

export type RedisHealthStatus = 'healthy' | 'degraded' | 'unavailable'

interface HealthState {
  status: RedisHealthStatus
  lastCheck: Date
  lastLatencyMs: number
  consecutiveFailures: number
}

class RedisHealthService {
  private readonly HEALTH_CHECK_INTERVAL_MS = 5000 // 5 seconds
  private readonly PING_TIMEOUT_MS = 2000 // 2 seconds
  private readonly DEGRADED_THRESHOLD = 2 // 2 consecutive failures to mark degraded

  private healthCheckInterval: NodeJS.Timeout | null = null
  private state: HealthState = {
    status: 'unavailable',
    lastCheck: new Date(),
    lastLatencyMs: 0,
    consecutiveFailures: 0,
  }

  private statusChangeCallbacks: Array<(status: RedisHealthStatus) => void> = []

  /**
   * Start periodic health checks
   */
  start(): void {
    if (this.healthCheckInterval) {
      logger.warn('Redis health check already running')
      return
    }

    const redis = getRedis()
    if (!redis) {
      this.state.status = 'unavailable'
      logger.info('Redis not configured - health checks disabled')
      return
    }

    // Initial check
    this.performHealthCheck()

    // Start periodic checks
    this.healthCheckInterval = setInterval(() => {
      this.performHealthCheck()
    }, this.HEALTH_CHECK_INTERVAL_MS)

    logger.info('Redis health monitoring started')
  }

  /**
   * Stop health checks
   */
  stop(): void {
    if (this.healthCheckInterval) {
      clearInterval(this.healthCheckInterval)
      this.healthCheckInterval = null
      logger.info('Redis health monitoring stopped')
    }
  }

  /**
   * Get current health status
   */
  getStatus(): HealthState {
    return { ...this.state }
  }

  /**
   * Check if Redis is healthy
   */
  isHealthy(): boolean {
    return this.state.status === 'healthy'
  }

  /**
   * Register a callback for status changes
   */
  onStatusChange(callback: (status: RedisHealthStatus) => void): void {
    this.statusChangeCallbacks.push(callback)
  }

  /**
   * Perform a single health check
   */
  private async performHealthCheck(): Promise<void> {
    const redis = getRedis()
    if (!redis) {
      this.updateStatus('unavailable')
      return
    }

    const startTime = Date.now()

    try {
      // Race ping against timeout
      await Promise.race([
        redis.ping(),
        new Promise((_, reject) => setTimeout(() => reject(new Error('Ping timeout')), this.PING_TIMEOUT_MS)),
      ])

      const latencyMs = Date.now() - startTime
      this.state.lastLatencyMs = latencyMs
      this.state.lastCheck = new Date()
      this.state.consecutiveFailures = 0

      // Record latency metric
      redisHealthLatency.observe(latencyMs / 1000)

      // Mark as healthy
      this.updateStatus('healthy')
    } catch (error) {
      this.state.lastCheck = new Date()
      this.state.consecutiveFailures++

      logger.warn({ err: error, consecutiveFailures: this.state.consecutiveFailures }, 'Redis health check failed')

      // Mark as degraded after threshold failures
      if (this.state.consecutiveFailures >= this.DEGRADED_THRESHOLD) {
        this.updateStatus('degraded')
      }
    }
  }

  /**
   * Update status and notify listeners
   */
  private updateStatus(newStatus: RedisHealthStatus): void {
    const previousStatus = this.state.status

    if (previousStatus !== newStatus) {
      this.state.status = newStatus

      // Update Prometheus metric
      redisHealthStatus.set({ status: 'healthy' }, newStatus === 'healthy' ? 1 : 0)
      redisHealthStatus.set({ status: 'degraded' }, newStatus === 'degraded' ? 1 : 0)
      redisHealthStatus.set({ status: 'unavailable' }, newStatus === 'unavailable' ? 1 : 0)

      // Log status change
      if (newStatus === 'healthy') {
        logger.info({ previousStatus }, 'Redis recovered - status healthy')
      } else if (newStatus === 'degraded') {
        logger.warn({ previousStatus }, 'Redis degraded - falling back to single-instance mode')
      } else {
        logger.error({ previousStatus }, 'Redis unavailable')
      }

      // Notify listeners
      for (const callback of this.statusChangeCallbacks) {
        try {
          callback(newStatus)
        } catch (error) {
          logger.error({ err: error }, 'Error in Redis health status callback')
        }
      }
    }
  }
}

// Singleton export
export const redisHealthService = new RedisHealthService()
