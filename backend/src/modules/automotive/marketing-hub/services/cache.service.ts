/**
 * Cache Service
 * Redis caching utilities for Marketing Hub
 */

import { getRedis } from '../../../../utils/redis.js'
import type { TenantContext } from './base.service.js';
import { BaseService } from './base.service.js'

/**
 * Service for Redis-based caching
 *
 * Features:
 * - Tenant-scoped keys
 * - TTL management
 * - Cache-aside pattern helpers
 * - Invalidation utilities
 */
export class CacheService extends BaseService {
  private redis = getRedis()

  constructor() {
    super('CacheService')
  }

  /**
   * Check if Redis is configured and available
   */
  isAvailable(): boolean {
    return this.redis !== null
  }

  /**
   * Build tenant-scoped cache key
   */
  private buildKey(ctx: TenantContext, key: string): string {
    const parts = ['mh', ctx.tenantId] // mh = marketing hub prefix

    if (ctx.branchId) {
      parts.push(ctx.branchId)
    }

    parts.push(key)
    return parts.join(':')
  }

  /**
   * Get value from cache
   */
  async get<T>(ctx: TenantContext, key: string): Promise<T | null> {
    if (!this.redis) return null

    try {
      const scopedKey = this.buildKey(ctx, key)
      const value = await this.redis.get(scopedKey)

      if (!value) return null

      return JSON.parse(value) as T
    } catch (error) {
      this.logger.warn({ err: error, key }, 'Cache get failed')
      return null
    }
  }

  /**
   * Set value in cache with TTL
   */
  async set(ctx: TenantContext, key: string, value: unknown, ttlSeconds: number = 3600): Promise<void> {
    if (!this.redis) return

    try {
      const scopedKey = this.buildKey(ctx, key)
      await this.redis.setex(scopedKey, ttlSeconds, JSON.stringify(value))
    } catch (error) {
      this.logger.warn({ err: error, key }, 'Cache set failed')
    }
  }

  /**
   * Delete value from cache
   */
  async delete(ctx: TenantContext, key: string): Promise<void> {
    if (!this.redis) return

    try {
      const scopedKey = this.buildKey(ctx, key)
      await this.redis.del(scopedKey)
    } catch (error) {
      this.logger.warn({ err: error, key }, 'Cache delete failed')
    }
  }

  /**
   * Delete multiple keys matching pattern
   */
  async deletePattern(ctx: TenantContext, pattern: string): Promise<void> {
    if (!this.redis) return

    try {
      const scopedPattern = this.buildKey(ctx, pattern)
      const keys = await this.redis.keys(scopedPattern)

      if (keys.length > 0) {
        await this.redis.del(...keys)
      }
    } catch (error) {
      this.logger.warn({ err: error, pattern }, 'Cache deletePattern failed')
    }
  }

  /**
   * Cache-aside pattern helper
   * Gets from cache, or fetches and caches if missing
   */
  async getOrSet<T>(ctx: TenantContext, key: string, fetcher: () => Promise<T>, ttlSeconds: number = 3600): Promise<T> {
    // Try cache first
    const cached = await this.get<T>(ctx, key)
    if (cached !== null) {
      return cached
    }

    // Cache miss - fetch data
    const value = await fetcher()

    // Store in cache (fire and forget)
    this.set(ctx, key, value, ttlSeconds).catch((err) => {
      this.logger.warn({ err, key }, 'Failed to cache value')
    })

    return value
  }

  /**
   * Invalidate all campaign-related cache
   */
  async invalidateCampaign(ctx: TenantContext, campaignId: string): Promise<void> {
    await this.deletePattern(ctx, `campaign:${campaignId}:*`)
    await this.delete(ctx, `campaigns:list:*`)
  }

  /**
   * Invalidate all offer-related cache
   */
  async invalidateOffer(ctx: TenantContext, offerId: string): Promise<void> {
    await this.deletePattern(ctx, `offer:${offerId}:*`)
    await this.delete(ctx, `offers:list:*`)
  }

  /**
   * Invalidate audience-related cache
   */
  async invalidateAudience(ctx: TenantContext, audienceId: string): Promise<void> {
    await this.deletePattern(ctx, `audience:${audienceId}:*`)
    await this.delete(ctx, `audiences:list:*`)
  }

  /**
   * Increment counter with TTL
   */
  async increment(ctx: TenantContext, key: string, ttlSeconds: number = 3600): Promise<number> {
    if (!this.redis) return 0

    try {
      const scopedKey = this.buildKey(ctx, key)
      const value = await this.redis.incr(scopedKey)

      // Set TTL on first increment
      if (value === 1) {
        await this.redis.expire(scopedKey, ttlSeconds)
      }

      return value
    } catch (error) {
      this.logger.warn({ err: error, key }, 'Cache increment failed')
      return 0
    }
  }

  /**
   * Check if key exists
   */
  async exists(ctx: TenantContext, key: string): Promise<boolean> {
    if (!this.redis) return false

    try {
      const scopedKey = this.buildKey(ctx, key)
      const result = await this.redis.exists(scopedKey)
      return result === 1
    } catch (error) {
      this.logger.warn({ err: error, key }, 'Cache exists check failed')
      return false
    }
  }
}

// Export singleton instance
export const cacheService = new CacheService()
