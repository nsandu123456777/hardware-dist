/**
 * Optional Redis Client
 *
 * Provides Redis client when REDIS_URL is configured.
 * Used for health checks and future caching/rate limiting.
 */

import { Redis } from 'ioredis'
import { env } from '../config/index.js'
import { logger } from './logger.js'

let redisClient: Redis | null = null

/**
 * Get Redis client instance (lazy initialization)
 * Returns null if REDIS_URL is not configured
 */
export function getRedis(): Redis | null {
  // If Redis URL not configured, return null
  if (!env.REDIS_URL) {
    return null
  }

  // If already initialized, return existing client
  if (redisClient) {
    return redisClient
  }

  // Initialize new client
  try {
    redisClient = new Redis(env.REDIS_URL, {
      maxRetriesPerRequest: 3,
      retryStrategy: (times: number) => {
        if (times > 3) {
          logger.error('Redis connection failed after 3 retries')
          return null
        }
        return Math.min(times * 50, 2000)
      },
    })

    redisClient?.on('error', (error: Error) => {
      logger.error({ err: error }, 'Redis client error')
    })

    redisClient?.on('connect', () => {
      logger.info('Redis client connected')
    })

    return redisClient
  } catch (error) {
    logger.error({ err: error }, 'Failed to initialize Redis client')
    return null
  }
}

/**
 * Close Redis connection (for graceful shutdown)
 */
export async function closeRedis(): Promise<void> {
  if (redisClient) {
    await redisClient.quit()
    redisClient = null
  }
}
