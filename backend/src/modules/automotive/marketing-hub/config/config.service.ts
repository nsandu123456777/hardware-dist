import { prisma } from '../../../../config/index.js'
import { logger } from '../../../../utils/logger.js'
import { getRedis } from '../../../../utils/redis.js'
import { NotFoundError, BadRequestError } from '../../../../utils/errors.js'
import { marketingHubConfigSchema, partialMarketingHubConfigSchema } from './config.schema.js'
import { DEFAULT_MARKETING_HUB_CONFIG, ALLOWED_BRANCH_OVERRIDE_PATHS } from './config.defaults.js'
import type {
  MarketingHubConfig,
  PartialMarketingHubConfig,
  ConfigContext,
  ConfigScope,
  ConfigWithSources,
  ConfigChange,
} from './config.types.js'

/**
 * Deep merge utility for configuration objects.
 * Recursively merges source into target, preserving nested structures.
 */
function deepMerge<T extends Record<string, any>>(target: T, source: Partial<T>): T {
  const result = { ...target }

  for (const key in source) {
    const sourceValue = source[key]
    const targetValue = result[key]

    if (sourceValue === undefined) {
      continue
    }

    if (
      typeof sourceValue === 'object' &&
      sourceValue !== null &&
      !Array.isArray(sourceValue) &&
      typeof targetValue === 'object' &&
      targetValue !== null &&
      !Array.isArray(targetValue)
    ) {
      result[key] = deepMerge(targetValue, sourceValue)
    } else {
      result[key] = sourceValue as any
    }
  }

  return result
}

/**
 * Get value at a dot-notation path in an object.
 */
function getValueAtPath(obj: any, path: string): any {
  return path.split('.').reduce((current, key) => current?.[key], obj)
}

/**
 * Set value at a dot-notation path in an object.
 */
function setValueAtPath(obj: any, path: string, value: any): void {
  const keys = path.split('.')
  const lastKey = keys.pop()!
  const target = keys.reduce((current, key) => {
    if (!current[key]) {
      current[key] = {}
    }
    return current[key]
  }, obj)
  target[lastKey] = value
}

/**
 * Filter config to only allowed branch override paths.
 */
function filterToBranchOverrides(config: PartialMarketingHubConfig): PartialMarketingHubConfig {
  const filtered: any = {}

  for (const path of ALLOWED_BRANCH_OVERRIDE_PATHS) {
    const value = getValueAtPath(config, path)
    if (value !== undefined) {
      setValueAtPath(filtered, path, value)
    }
  }

  return filtered
}

/**
 * Calculate diff between two config objects for audit trail.
 */
function calculateConfigDiff(oldConfig: any, newConfig: any, prefix = ''): ConfigChange[] {
  const changes: ConfigChange[] = []

  const allKeys = new Set([...Object.keys(oldConfig || {}), ...Object.keys(newConfig || {})])

  for (const key of allKeys) {
    const path = prefix ? `${prefix}.${key}` : key
    const oldValue = oldConfig?.[key]
    const newValue = newConfig?.[key]

    if (oldValue === newValue) {
      continue
    }

    if (
      typeof oldValue === 'object' &&
      oldValue !== null &&
      !Array.isArray(oldValue) &&
      typeof newValue === 'object' &&
      newValue !== null &&
      !Array.isArray(newValue)
    ) {
      changes.push(...calculateConfigDiff(oldValue, newValue, path))
    } else if (oldValue !== newValue) {
      changes.push({ path, oldValue, newValue })
    }
  }

  return changes
}

/**
 * Marketing Hub Configuration Service.
 * Handles configuration retrieval, updates, caching, and validation.
 */
export class MarketingHubConfigService {
  private readonly CACHE_TTL_SECONDS = 300 // 5 minutes
  private readonly CACHE_KEY_PREFIX = 'marketing_hub_config'

  /**
   * Get resolved configuration for tenant/branch.
   * Applies hierarchy: System Defaults → Tenant Config → Branch Config
   */
  async getConfig(ctx: ConfigContext): Promise<MarketingHubConfig> {
    const cacheKey = this.getCacheKey(ctx.tenantId, ctx.branchId)

    // Try cache first
    const cached = await this.getFromCache(cacheKey)
    if (cached) {
      logger.debug({ tenantId: ctx.tenantId, branchId: ctx.branchId }, 'Config loaded from cache')
      return cached
    }

    // Load from database
    const [tenantConfig, branchConfig] = await Promise.all([
      this.loadTenantConfig(ctx.tenantId),
      ctx.branchId ? this.loadBranchConfig(ctx.branchId) : null,
    ])

    // Merge configurations with proper inheritance
    let resolved = { ...DEFAULT_MARKETING_HUB_CONFIG }

    if (tenantConfig) {
      resolved = deepMerge(resolved, tenantConfig as Partial<typeof DEFAULT_MARKETING_HUB_CONFIG>)
    }

    if (branchConfig) {
      resolved = deepMerge(resolved, branchConfig as Partial<typeof DEFAULT_MARKETING_HUB_CONFIG>)
    }

    // Validate merged config
    const validated = marketingHubConfigSchema.parse(resolved)

    // Cache the result
    await this.setInCache(cacheKey, validated)

    logger.debug({ tenantId: ctx.tenantId, branchId: ctx.branchId }, 'Config loaded from database')
    return validated
  }

  /**
   * Get configuration with source tracking.
   * Shows where each value comes from (useful for admin UI).
   */
  async getConfigWithSources(ctx: ConfigContext): Promise<ConfigWithSources> {
    const systemDefaults = DEFAULT_MARKETING_HUB_CONFIG
    const tenantConfig = await this.loadTenantConfig(ctx.tenantId)
    const branchConfig = ctx.branchId ? await this.loadBranchConfig(ctx.branchId) : null

    const resolved = await this.getConfig(ctx)
    const sources: Record<string, 'system' | 'tenant' | 'branch'> = {}

    // Track sources by checking which level has the value
    this.trackSources(resolved, systemDefaults, tenantConfig, branchConfig, sources)

    return { config: resolved, sources }
  }

  /**
   * Update tenant-level configuration.
   */
  async updateTenantConfig(ctx: ConfigContext, updates: PartialMarketingHubConfig): Promise<MarketingHubConfig> {
    // Validate partial config
    const validated = partialMarketingHubConfigSchema.parse(updates)

    // Load existing config
    const existing = await this.loadTenantConfig(ctx.tenantId)

    // Merge with existing
    const merged = existing ? deepMerge(existing, validated) : validated

    // Save to database
    // Note: branchId null requires cast due to Prisma's nullable compound unique limitation
    await prisma.marketingHubConfig.upsert({
      where: {
        tenantId_branchId: {
          tenantId: ctx.tenantId,
          branchId: null as unknown as string,
        },
      },
      create: {
        tenantId: ctx.tenantId,
        branchId: null,
        config: merged as any,
      },
      update: {
        config: merged as any,
        updatedAt: new Date(),
      },
    })

    // Invalidate cache for this tenant (all branches)
    await this.invalidateTenantCache(ctx.tenantId)

    // Calculate and log changes for audit
    const changes = calculateConfigDiff(existing, merged)
    logger.info(
      {
        tenantId: ctx.tenantId,
        userId: ctx.userId,
        scope: 'tenant',
        changeCount: changes.length,
      },
      'Tenant config updated'
    )

    // Return the newly resolved config
    return this.getConfig(ctx)
  }

  /**
   * Update branch-level configuration.
   * Only allows updates to specific fields defined in ALLOWED_BRANCH_OVERRIDE_PATHS.
   */
  async updateBranchConfig(
    ctx: ConfigContext,
    branchId: string,
    updates: PartialMarketingHubConfig
  ): Promise<MarketingHubConfig> {
    if (!branchId) {
      throw new BadRequestError('Branch ID is required for branch config updates')
    }

    // Filter to only allowed branch overrides
    const filtered = filterToBranchOverrides(updates)

    if (Object.keys(filtered).length === 0) {
      throw new BadRequestError('No valid branch-level configuration fields provided')
    }

    // Validate
    const validated = partialMarketingHubConfigSchema.parse(filtered)

    // Load existing
    const existing = await this.loadBranchConfig(branchId)

    // Merge
    const merged = existing ? deepMerge(existing, validated) : validated

    // Save
    await prisma.marketingHubConfig.upsert({
      where: {
        tenantId_branchId: {
          tenantId: ctx.tenantId,
          branchId,
        },
      },
      create: {
        tenantId: ctx.tenantId,
        branchId,
        config: merged as any,
      },
      update: {
        config: merged as any,
        updatedAt: new Date(),
      },
    })

    // Invalidate cache for this specific branch
    await this.invalidateBranchCache(ctx.tenantId, branchId)

    // Log changes
    const changes = calculateConfigDiff(existing, merged)
    logger.info(
      {
        tenantId: ctx.tenantId,
        branchId,
        userId: ctx.userId,
        scope: 'branch',
        changeCount: changes.length,
      },
      'Branch config updated'
    )

    return this.getConfig({ ...ctx, branchId })
  }

  /**
   * Reset tenant configuration to system defaults.
   */
  async resetTenantConfig(ctx: ConfigContext): Promise<MarketingHubConfig> {
    await prisma.marketingHubConfig.deleteMany({
      where: {
        tenantId: ctx.tenantId,
        branchId: null,
      },
    })

    await this.invalidateTenantCache(ctx.tenantId)

    logger.info({ tenantId: ctx.tenantId, userId: ctx.userId }, 'Tenant config reset to defaults')

    return this.getConfig(ctx)
  }

  /**
   * Reset branch configuration (removes all overrides).
   */
  async resetBranchConfig(ctx: ConfigContext, branchId: string): Promise<MarketingHubConfig> {
    await prisma.marketingHubConfig.deleteMany({
      where: {
        tenantId: ctx.tenantId,
        branchId,
      },
    })

    await this.invalidateBranchCache(ctx.tenantId, branchId)

    logger.info({ tenantId: ctx.tenantId, branchId, userId: ctx.userId }, 'Branch config reset')

    return this.getConfig({ ...ctx, branchId })
  }

  /**
   * Get system default configuration.
   */
  getDefaults(): MarketingHubConfig {
    return { ...DEFAULT_MARKETING_HUB_CONFIG }
  }

  // ============================================
  // PRIVATE METHODS
  // ============================================

  private async loadTenantConfig(tenantId: string): Promise<PartialMarketingHubConfig | null> {
    try {
      // Note: branchId null requires cast due to Prisma's nullable compound unique limitation
      const record = await prisma.marketingHubConfig.findUnique({
        where: {
          tenantId_branchId: {
            tenantId,
            branchId: null as unknown as string,
          },
        },
      })

      return record ? (record.config as PartialMarketingHubConfig) : null
    } catch (error) {
      logger.error({ err: error, tenantId }, 'Failed to load tenant config')
      return null
    }
  }

  private async loadBranchConfig(branchId: string): Promise<PartialMarketingHubConfig | null> {
    try {
      const record = await prisma.marketingHubConfig.findFirst({
        where: { branchId },
      })

      return record ? (record.config as PartialMarketingHubConfig) : null
    } catch (error) {
      logger.error({ err: error, branchId }, 'Failed to load branch config')
      return null
    }
  }

  private getCacheKey(tenantId: string, branchId?: string): string {
    return `${this.CACHE_KEY_PREFIX}:${tenantId}:${branchId || 'tenant'}`
  }

  private async getFromCache(key: string): Promise<MarketingHubConfig | null> {
    const redis = getRedis()
    if (!redis) {
      return null
    }

    try {
      const cached = await redis.get(key)
      if (cached) {
        return JSON.parse(cached)
      }
    } catch (error) {
      logger.warn({ err: error, key }, 'Failed to get config from cache')
    }

    return null
  }

  private async setInCache(key: string, config: MarketingHubConfig): Promise<void> {
    const redis = getRedis()
    if (!redis) {
      return
    }

    try {
      await redis.setex(key, this.CACHE_TTL_SECONDS, JSON.stringify(config))
    } catch (error) {
      logger.warn({ err: error, key }, 'Failed to set config in cache')
    }
  }

  private async invalidateTenantCache(tenantId: string): Promise<void> {
    const redis = getRedis()
    if (!redis) {
      return
    }

    try {
      // Delete tenant-level cache
      await redis.del(this.getCacheKey(tenantId))

      // Delete all branch-level caches for this tenant
      const pattern = `${this.CACHE_KEY_PREFIX}:${tenantId}:*`
      const keys = await redis.keys(pattern)
      if (keys.length > 0) {
        await redis.del(...keys)
      }
    } catch (error) {
      logger.warn({ err: error, tenantId }, 'Failed to invalidate tenant cache')
    }
  }

  private async invalidateBranchCache(tenantId: string, branchId: string): Promise<void> {
    const redis = getRedis()
    if (!redis) {
      return
    }

    try {
      await redis.del(this.getCacheKey(tenantId, branchId))
    } catch (error) {
      logger.warn({ err: error, tenantId, branchId }, 'Failed to invalidate branch cache')
    }
  }

  private trackSources(
    resolved: any,
    systemDefaults: any,
    tenantConfig: any,
    branchConfig: any,
    sources: Record<string, 'system' | 'tenant' | 'branch'>,
    prefix = ''
  ): void {
    for (const key in resolved) {
      const path = prefix ? `${prefix}.${key}` : key
      const resolvedValue = resolved[key]

      if (typeof resolvedValue === 'object' && resolvedValue !== null && !Array.isArray(resolvedValue)) {
        this.trackSources(resolvedValue, systemDefaults?.[key], tenantConfig?.[key], branchConfig?.[key], sources, path)
      } else {
        // Determine source by checking which level has the value
        if (branchConfig && getValueAtPath(branchConfig, key) !== undefined) {
          sources[path] = 'branch'
        } else if (tenantConfig && getValueAtPath(tenantConfig, key) !== undefined) {
          sources[path] = 'tenant'
        } else {
          sources[path] = 'system'
        }
      }
    }
  }
}
