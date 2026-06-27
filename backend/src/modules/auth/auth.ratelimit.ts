/**
 * Email-based Rate Limiting for Authentication
 *
 * This module implements email-based rate limiting that runs AFTER body parsing,
 * complementing the IP-based rate limiting from @fastify/rate-limit.
 *
 * Two-layer rate limiting strategy:
 * 1. IP-based: Prevents distributed attacks from single source (via @fastify/rate-limit)
 * 2. Email-based: Prevents credential stuffing against specific accounts (this module)
 *
 * Uses Redis for distributed rate limiting across multiple instances.
 * Falls back to in-memory Map when Redis is unavailable.
 */

import { getRedis } from '../../utils/redis.js'
import { logger } from '../../utils/logger.js'

interface RateLimitEntry {
  count: number
  resetAt: number
}

// In-memory fallback store when Redis is unavailable
const fallbackStore = new Map<string, RateLimitEntry>()

// Clean up expired entries periodically (every 5 minutes)
const cleanupInterval = setInterval(
  () => {
    const now = Date.now()
    for (const [key, entry] of fallbackStore.entries()) {
      if (entry.resetAt < now) {
        fallbackStore.delete(key)
      }
    }
  },
  5 * 60 * 1000
)

// Prevent interval from keeping process alive
if (cleanupInterval.unref) {
  cleanupInterval.unref()
}

/**
 * Configuration for email-based rate limiting
 */
export const EMAIL_RATE_LIMIT_CONFIG = {
  login: {
    maxAttempts: 5,
    windowMs: 15 * 60 * 1000, // 15 minutes
  },
} as const

/**
 * Check email-based rate limit for login attempts
 * This should be called AFTER body parsing (in preHandler hook)
 * Uses Redis for distributed rate limiting, falls back to in-memory
 */
export async function checkEmailRateLimit(
  email: string,
  maxAttempts: number = EMAIL_RATE_LIMIT_CONFIG.login.maxAttempts,
  windowMs: number = EMAIL_RATE_LIMIT_CONFIG.login.windowMs
): Promise<{ allowed: boolean; remaining: number; resetAt: number }> {
  const key = `ratelimit:login:email:${email.toLowerCase()}`
  const now = Date.now()
  const windowStart = now - windowMs

  const redis = getRedis()

  // Try Redis first (distributed rate limiting)
  if (redis) {
    try {
      // Use Redis sorted set for sliding window
      const pipeline = redis.pipeline()

      // Remove old entries outside the window
      pipeline.zremrangebyscore(key, 0, windowStart)

      // Add current request timestamp
      pipeline.zadd(key, now.toString(), `${now}:${Math.random()}`)

      // Count requests in window
      pipeline.zcard(key)

      // Set TTL on key (expire after window)
      pipeline.pexpire(key, windowMs)

      const results = await pipeline.exec()
      const count = (results?.[2]?.[1] as number) || 0

      const allowed = count <= maxAttempts
      const remaining = Math.max(0, maxAttempts - count)
      const resetAt = now + windowMs

      return { allowed, remaining, resetAt }
    } catch (error) {
      logger.warn({ err: error, email }, 'Redis rate limit failed, using in-memory fallback')
      // Fall through to in-memory fallback
    }
  }

  // In-memory fallback
  let entry = fallbackStore.get(key)

  // If no entry or expired, create new
  if (!entry || entry.resetAt < now) {
    entry = { count: 0, resetAt: now + windowMs }
    fallbackStore.set(key, entry)
  }

  // Check if over limit
  if (entry.count >= maxAttempts) {
    return {
      allowed: false,
      remaining: 0,
      resetAt: entry.resetAt,
    }
  }

  // Increment and allow
  entry.count++

  return {
    allowed: true,
    remaining: maxAttempts - entry.count,
    resetAt: entry.resetAt,
  }
}

/**
 * Reset email rate limit on successful login
 * Call this after successful authentication to reset the counter
 */
export async function resetEmailRateLimit(email: string): Promise<void> {
  const key = `ratelimit:login:email:${email.toLowerCase()}`

  const redis = getRedis()

  // Try Redis first
  if (redis) {
    try {
      await redis.del(key)
      return
    } catch (error) {
      logger.warn({ err: error, email }, 'Failed to reset Redis rate limit, using fallback')
      // Fall through to in-memory fallback
    }
  }

  // In-memory fallback
  fallbackStore.delete(key)
}

/**
 * Get current rate limit status for an email (for debugging/monitoring)
 */
export async function getEmailRateLimitStatus(email: string): Promise<{
  count: number
  remaining: number
  resetAt: number
  isLimited: boolean
} | null> {
  const key = `ratelimit:login:email:${email.toLowerCase()}`
  const now = Date.now()
  const windowMs = EMAIL_RATE_LIMIT_CONFIG.login.windowMs
  const windowStart = now - windowMs

  const redis = getRedis()

  // Try Redis first
  if (redis) {
    try {
      // Remove old entries and count current requests
      const pipeline = redis.pipeline()
      pipeline.zremrangebyscore(key, 0, windowStart)
      pipeline.zcard(key)
      pipeline.ttl(key)

      const results = await pipeline.exec()
      const count = (results?.[1]?.[1] as number) || 0
      const ttl = (results?.[2]?.[1] as number) || -1

      if (count === 0 || ttl === -1) {
        return null
      }

      const resetAt = now + ttl * 1000
      const remaining = Math.max(0, EMAIL_RATE_LIMIT_CONFIG.login.maxAttempts - count)

      return {
        count,
        remaining,
        resetAt,
        isLimited: count >= EMAIL_RATE_LIMIT_CONFIG.login.maxAttempts,
      }
    } catch (error) {
      logger.warn({ err: error, email }, 'Failed to get Redis rate limit status, using fallback')
      // Fall through to in-memory fallback
    }
  }

  // In-memory fallback
  const entry = fallbackStore.get(key)

  if (!entry || entry.resetAt < now) {
    return null
  }

  const remaining = Math.max(0, EMAIL_RATE_LIMIT_CONFIG.login.maxAttempts - entry.count)

  return {
    count: entry.count,
    remaining,
    resetAt: entry.resetAt,
    isLimited: entry.count >= EMAIL_RATE_LIMIT_CONFIG.login.maxAttempts,
  }
}
