/**
 * Rate Limiter
 * Controls email sending rate to prevent SES throttling
 */

import type { TenantContext } from '../../services/base.service.js';
import { BaseService } from '../../services/base.service.js'
import { getRedis } from '../../../../../utils/redis.js'

export interface RateLimitConfig {
  maxPerSecond: number
  maxPerMinute: number
  maxPerHour: number
}

/**
 * Rate Limiter Service
 * Implements token bucket algorithm for rate limiting
 */
export class RateLimiter extends BaseService {
  private readonly DEFAULT_CONFIG: RateLimitConfig = {
    maxPerSecond: 14, // AWS SES default: 14/sec
    maxPerMinute: 500,
    maxPerHour: 10000,
  }

  constructor() {
    super('RateLimiter')
  }

  /**
   * Wait for capacity before sending
   * Returns when capacity is available
   */
  async waitForCapacity(ctx: TenantContext, config?: Partial<RateLimitConfig>): Promise<void> {
    const limits = { ...this.DEFAULT_CONFIG, ...config }
    const redis = getRedis()

    if (!redis) {
      // No Redis available - skip rate limiting (dev mode)
      return
    }

    const tenantKey = `rate_limit:campaign:${ctx.tenantId}`

    // Check all time windows
    const now = Date.now()
    const checks = [
      { key: `${tenantKey}:second`, window: 1000, max: limits.maxPerSecond },
      { key: `${tenantKey}:minute`, window: 60000, max: limits.maxPerMinute },
      { key: `${tenantKey}:hour`, window: 3600000, max: limits.maxPerHour },
    ]

    for (const check of checks) {
      let available = false
      let waitTime = 0

      while (!available) {
        // Get current count in window
        const count = await this.getWindowCount(redis, check.key, check.window)

        if (count < check.max) {
          // Capacity available - increment and proceed
          await this.incrementCount(redis, check.key, check.window)
          available = true
        } else {
          // No capacity - wait and retry
          waitTime = Math.min(waitTime + 100, check.window / 10) // Max 10% of window
          await this.sleep(waitTime)
        }
      }
    }
  }

  /**
   * Check if sending is allowed without waiting
   */
  async isAllowed(ctx: TenantContext, config?: Partial<RateLimitConfig>): Promise<boolean> {
    const limits = { ...this.DEFAULT_CONFIG, ...config }
    const redis = getRedis()

    if (!redis) {
      return true // No Redis - allow all
    }

    const tenantKey = `rate_limit:campaign:${ctx.tenantId}`

    // Check all windows
    const checks = [
      { key: `${tenantKey}:second`, window: 1000, max: limits.maxPerSecond },
      { key: `${tenantKey}:minute`, window: 60000, max: limits.maxPerMinute },
      { key: `${tenantKey}:hour`, window: 3600000, max: limits.maxPerHour },
    ]

    for (const check of checks) {
      const count = await this.getWindowCount(redis, check.key, check.window)
      if (count >= check.max) {
        return false
      }
    }

    return true
  }

  /**
   * Get current usage stats
   */
  async getUsageStats(ctx: TenantContext): Promise<{
    perSecond: { current: number; max: number; percentage: number }
    perMinute: { current: number; max: number; percentage: number }
    perHour: { current: number; max: number; percentage: number }
  }> {
    const redis = getRedis()
    const limits = this.DEFAULT_CONFIG

    if (!redis) {
      return {
        perSecond: { current: 0, max: limits.maxPerSecond, percentage: 0 },
        perMinute: { current: 0, max: limits.maxPerMinute, percentage: 0 },
        perHour: { current: 0, max: limits.maxPerHour, percentage: 0 },
      }
    }

    const tenantKey = `rate_limit:campaign:${ctx.tenantId}`

    const [perSecond, perMinute, perHour] = await Promise.all([
      this.getWindowCount(redis, `${tenantKey}:second`, 1000),
      this.getWindowCount(redis, `${tenantKey}:minute`, 60000),
      this.getWindowCount(redis, `${tenantKey}:hour`, 3600000),
    ])

    return {
      perSecond: {
        current: perSecond,
        max: limits.maxPerSecond,
        percentage: (perSecond / limits.maxPerSecond) * 100,
      },
      perMinute: {
        current: perMinute,
        max: limits.maxPerMinute,
        percentage: (perMinute / limits.maxPerMinute) * 100,
      },
      perHour: {
        current: perHour,
        max: limits.maxPerHour,
        percentage: (perHour / limits.maxPerHour) * 100,
      },
    }
  }

  /**
   * Reset rate limits for a tenant (admin function)
   */
  async resetLimits(ctx: TenantContext): Promise<void> {
    const redis = getRedis()
    if (!redis) return

    const tenantKey = `rate_limit:campaign:${ctx.tenantId}`
    await redis.del(`${tenantKey}:second`, `${tenantKey}:minute`, `${tenantKey}:hour`)

    this.logger.info({ tenantId: ctx.tenantId }, 'Rate limits reset')
  }

  /**
   * Get count in time window using sliding window
   */
  private async getWindowCount(redis: any, key: string, windowMs: number): Promise<number> {
    const now = Date.now()
    const windowStart = now - windowMs

    // Remove old entries
    await redis.zremrangebyscore(key, 0, windowStart)

    // Count entries in window
    const count = await redis.zcount(key, windowStart, now)

    return count
  }

  /**
   * Increment count for current timestamp
   */
  private async incrementCount(redis: any, key: string, windowMs: number): Promise<void> {
    const now = Date.now()

    // Add current timestamp to sorted set
    await redis.zadd(key, now, `${now}-${Math.random()}`)

    // Set expiration to window size + buffer
    await redis.expire(key, Math.ceil((windowMs * 2) / 1000))
  }

  /**
   * Sleep utility
   */
  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms))
  }
}

// Export singleton instance
export const rateLimiter = new RateLimiter()
