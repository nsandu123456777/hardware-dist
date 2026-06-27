/**
 * Middleware Cache Service
 *
 * Provides caching for frequently accessed data in middleware:
 * - Tenant lookups (by id, slug, customDomain)
 * - User tenant access verification
 *
 * Uses Redis when available, falls back to in-memory LRU cache.
 * This significantly reduces database round-trips for the ~150-200ms
 * latency to Supabase from South Africa.
 */

import { getRedis } from './redis.js'
import { logger } from './logger.js'
import type { Role } from '../generated/prisma/client.js'
import type { PartialTenant } from '../types/index.js'
import type { BranchPositionInfo } from '../types/index.js'

// Cache TTLs (in seconds)
const TENANT_CACHE_TTL = 300 // 5 minutes - tenants rarely change
const USER_ACCESS_CACHE_TTL = 60 // 1 minute - permissions may change more often

// In-memory LRU cache fallback when Redis is not available
// Simple Map with TTL tracking - keeps last 1000 entries
const memoryCache = new Map<string, { value: unknown; expiresAt: number }>()
const MAX_MEMORY_CACHE_SIZE = 1000

/**
 * Clean expired entries from memory cache
 */
function cleanMemoryCache(): void {
  const now = Date.now()
  for (const [key, entry] of memoryCache) {
    if (entry.expiresAt < now) {
      memoryCache.delete(key)
    }
  }

  // If still over limit, remove oldest entries
  if (memoryCache.size > MAX_MEMORY_CACHE_SIZE) {
    const entries = Array.from(memoryCache.entries())
    entries.sort((a, b) => a[1].expiresAt - b[1].expiresAt)
    const toRemove = entries.slice(0, entries.length - MAX_MEMORY_CACHE_SIZE)
    for (const [key] of toRemove) {
      memoryCache.delete(key)
    }
  }
}

/**
 * Get value from cache (Redis or memory)
 */
async function cacheGet<T>(key: string): Promise<T | null> {
  const redis = getRedis()

  if (redis) {
    try {
      const value = await redis.get(key)
      if (value) {
        return JSON.parse(value) as T
      }
      return null
    } catch (error) {
      logger.warn({ err: error, key }, 'Redis cache get failed, falling back to memory')
    }
  }

  // Memory cache fallback
  const entry = memoryCache.get(key)
  if (entry && entry.expiresAt > Date.now()) {
    return entry.value as T
  }

  // Expired or not found
  if (entry) {
    memoryCache.delete(key)
  }

  return null
}

/**
 * Set value in cache (Redis or memory)
 */
async function cacheSet(key: string, value: unknown, ttlSeconds: number): Promise<void> {
  const redis = getRedis()

  if (redis) {
    try {
      await redis.setex(key, ttlSeconds, JSON.stringify(value))
      return
    } catch (error) {
      logger.warn({ err: error, key }, 'Redis cache set failed, falling back to memory')
    }
  }

  // Memory cache fallback
  cleanMemoryCache()
  memoryCache.set(key, {
    value,
    expiresAt: Date.now() + ttlSeconds * 1000,
  })
}

/**
 * Delete value from cache (Redis or memory)
 */
async function cacheDelete(key: string): Promise<void> {
  const redis = getRedis()

  if (redis) {
    try {
      await redis.del(key)
    } catch (error) {
      logger.warn({ err: error, key }, 'Redis cache delete failed')
    }
  }

  memoryCache.delete(key)
}

/**
 * Delete multiple keys matching pattern
 */
async function cacheDeletePattern(pattern: string): Promise<void> {
  const redis = getRedis()

  if (redis) {
    try {
      const keys = await redis.keys(pattern)
      if (keys.length > 0) {
        await redis.del(...keys)
      }
    } catch (error) {
      logger.warn({ err: error, pattern }, 'Redis cache deletePattern failed')
    }
  }

  // Memory cache - match pattern (simple wildcard support)
  const regexPattern = pattern.replace(/\*/g, '.*')
  const regex = new RegExp(`^${regexPattern}$`)
  for (const key of memoryCache.keys()) {
    if (regex.test(key)) {
      memoryCache.delete(key)
    }
  }
}

// ============ Tenant Cache ============

type CachedTenant = PartialTenant

const TENANT_CACHE_PREFIX = 'tenant:'

function tenantCacheKey(type: 'id' | 'slug' | 'domain', value: string): string {
  return `${TENANT_CACHE_PREFIX}${type}:${value}`
}

/**
 * Get tenant from cache by ID
 */
export async function getCachedTenantById(id: string): Promise<CachedTenant | null> {
  return cacheGet<CachedTenant>(tenantCacheKey('id', id))
}

/**
 * Get tenant from cache by slug
 */
export async function getCachedTenantBySlug(slug: string): Promise<CachedTenant | null> {
  return cacheGet<CachedTenant>(tenantCacheKey('slug', slug))
}

/**
 * Get tenant from cache by custom domain
 */
export async function getCachedTenantByDomain(domain: string): Promise<CachedTenant | null> {
  return cacheGet<CachedTenant>(tenantCacheKey('domain', domain))
}

/**
 * Cache a tenant (stores under all lookup keys)
 */
export async function cacheTenant(tenant: CachedTenant): Promise<void> {
  const cached: CachedTenant = {
    id: tenant.id,
    slug: tenant.slug,
    customDomain: tenant.customDomain,
    name: tenant.name,
    type: tenant.type,
    isActive: tenant.isActive,
    settings: tenant.settings,
    featureFlags: tenant.featureFlags,
  }

  // Cache by ID (always)
  await cacheSet(tenantCacheKey('id', tenant.id), cached, TENANT_CACHE_TTL)

  // Cache by slug (always)
  await cacheSet(tenantCacheKey('slug', tenant.slug), cached, TENANT_CACHE_TTL)

  // Cache by custom domain (if set)
  if (tenant.customDomain) {
    await cacheSet(tenantCacheKey('domain', tenant.customDomain), cached, TENANT_CACHE_TTL)
  }
}

/**
 * Invalidate tenant cache (call when tenant is updated)
 */
export async function invalidateTenantCache(
  tenantId: string,
  slug?: string,
  customDomain?: string | null
): Promise<void> {
  await cacheDelete(tenantCacheKey('id', tenantId))

  if (slug) {
    await cacheDelete(tenantCacheKey('slug', slug))
  }

  if (customDomain) {
    await cacheDelete(tenantCacheKey('domain', customDomain))
  }
}

// ============ User Access Cache ============

export interface CachedUserAccess {
  id: string
  roleId: string
  isOwner: boolean
  isCorporate: boolean
  effectiveCorporate: boolean
  primaryBranchId: string | null
  branchIds: string[]
  maxPositionLevel: number | null
  branchPositions: BranchPositionInfo[]
  role: {
    id: string
    name: string
    permissions: unknown
  }
}

const USER_ACCESS_CACHE_PREFIX = 'user-access:'

function userAccessCacheKey(tenantId: string, userId: string): string {
  return `${USER_ACCESS_CACHE_PREFIX}${tenantId}:${userId}`
}

/**
 * Get cached user access for a tenant
 */
export async function getCachedUserAccess(tenantId: string, userId: string): Promise<CachedUserAccess | null> {
  return cacheGet<CachedUserAccess>(userAccessCacheKey(tenantId, userId))
}

/**
 * Cache user access for a tenant
 */
export async function cacheUserAccess(tenantId: string, userId: string, access: CachedUserAccess): Promise<void> {
  await cacheSet(userAccessCacheKey(tenantId, userId), access, USER_ACCESS_CACHE_TTL)
}

/**
 * Invalidate user access cache for a specific user in a tenant
 */
export async function invalidateUserAccessCache(tenantId: string, userId: string): Promise<void> {
  await cacheDelete(userAccessCacheKey(tenantId, userId))
}

/**
 * Invalidate all user access cache for a tenant (e.g., when roles change)
 */
export async function invalidateTenantUserAccessCache(tenantId: string): Promise<void> {
  await cacheDeletePattern(`${USER_ACCESS_CACHE_PREFIX}${tenantId}:*`)
}

/**
 * Invalidate all access cache for a user across all tenants
 */
export async function invalidateUserAllAccessCache(userId: string): Promise<void> {
  await cacheDeletePattern(`${USER_ACCESS_CACHE_PREFIX}*:${userId}`)
}

// ============ Cache Stats (for debugging) ============

export function getMemoryCacheStats(): { size: number; maxSize: number } {
  return {
    size: memoryCache.size,
    maxSize: MAX_MEMORY_CACHE_SIZE,
  }
}
