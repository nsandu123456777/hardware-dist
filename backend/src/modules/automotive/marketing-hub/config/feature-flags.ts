/**
 * Feature Flags Service (PARTIAL STUB)
 *
 * The MarketingHubFeatureFlagOverride Prisma model is not yet in the schema.
 * Flag evaluation works using defaults; database overrides are stubbed out.
 */

import { createHash } from 'crypto'
import { logger } from '../../../../utils/logger.js'
import type { ConfigContext } from './config.types.js'

/**
 * Feature flag definition.
 */
export interface FeatureFlag {
  key: string
  description: string
  defaultValue: boolean
  rolloutPercentage?: number // 0-100 for gradual rollout
  allowedTenants?: string[] // Whitelist
  blockedTenants?: string[] // Blacklist
}

/**
 * All Marketing Hub feature flags.
 * These control gradual rollout and experimental features.
 */
export const FEATURE_FLAGS: FeatureFlag[] = [
  {
    key: 'marketing_hub.enabled',
    description: 'Enable Marketing Hub module',
    defaultValue: false,
  },
  {
    key: 'marketing_hub.research_agents.inventory',
    description: 'Enable Inventory Intelligence research agent',
    defaultValue: true,
  },
  {
    key: 'marketing_hub.research_agents.lifecycle',
    description: 'Enable Customer Lifecycle research agent',
    defaultValue: true,
  },
  {
    key: 'marketing_hub.research_agents.market',
    description: 'Enable Market Conditions research agent',
    defaultValue: false,
  },
  {
    key: 'marketing_hub.research_agents.competitive',
    description: 'Enable Competitive Intelligence agent',
    defaultValue: false,
  },
  {
    key: 'marketing_hub.channels.facebook',
    description: 'Enable Facebook Ads integration',
    defaultValue: false,
  },
  {
    key: 'marketing_hub.channels.instagram',
    description: 'Enable Instagram Ads integration',
    defaultValue: false,
  },
  {
    key: 'marketing_hub.channels.google_ads',
    description: 'Enable Google Ads integration',
    defaultValue: false,
  },
  {
    key: 'marketing_hub.channels.sms',
    description: 'Enable SMS campaigns',
    defaultValue: false,
  },
  {
    key: 'marketing_hub.channels.whatsapp',
    description: 'Enable WhatsApp campaigns',
    defaultValue: false,
  },
  {
    key: 'marketing_hub.inquiry_handling.auto_response',
    description: 'Enable AI auto-response to inquiries',
    defaultValue: true,
  },
  {
    key: 'marketing_hub.creative.gemini_imagen',
    description: 'Use Gemini Imagen for image generation',
    defaultValue: true,
  },
  {
    key: 'marketing_hub.creative.video_generation',
    description: 'Enable video creative generation',
    defaultValue: false,
  },
  {
    key: 'marketing_hub.analytics.advanced_attribution',
    description: 'Enable multi-touch attribution',
    defaultValue: false,
  },
  {
    key: 'marketing_hub.ab_testing',
    description: 'Enable A/B testing for campaigns',
    defaultValue: false,
  },
]

/**
 * Feature Flag Service.
 * Manages feature flag evaluation and tenant-specific overrides.
 */
export class FeatureFlagService {
  /**
   * Check if a feature is enabled for a tenant.
   */
  async isEnabled(ctx: ConfigContext, flagKey: string): Promise<boolean> {
    const flag = FEATURE_FLAGS.find((f) => f.key === flagKey)

    if (!flag) {
      logger.warn({ flagKey }, 'Unknown feature flag queried')
      return false
    }

    // NOTE: Database overrides disabled - MarketingHubFeatureFlagOverride model not in schema
    // When the model is added, uncomment the database lookup in this method

    // Check blacklist
    if (flag.blockedTenants?.includes(ctx.tenantId)) {
      return false
    }

    // Check whitelist
    if (flag.allowedTenants?.length && !flag.allowedTenants.includes(ctx.tenantId)) {
      return false
    }

    // Check rollout percentage
    if (flag.rolloutPercentage !== undefined) {
      const hash = this.hashTenantForRollout(ctx.tenantId, flagKey)
      const isInRollout = hash < flag.rolloutPercentage
      logger.debug(
        {
          tenantId: ctx.tenantId,
          flagKey,
          hash,
          rolloutPercentage: flag.rolloutPercentage,
          isInRollout,
        },
        'Feature flag rollout evaluated'
      )
      return isInRollout
    }

    return flag.defaultValue
  }

  /**
   * Get all feature flags with their status for a tenant.
   */
  async getAllFlags(ctx: ConfigContext): Promise<Record<string, boolean>> {
    const results: Record<string, boolean> = {}

    for (const flag of FEATURE_FLAGS) {
      results[flag.key] = await this.isEnabled(ctx, flag.key)
    }

    return results
  }

  /**
   * Get all feature flag definitions (without evaluation).
   */
  getAllFlagDefinitions(): FeatureFlag[] {
    return FEATURE_FLAGS.map((flag) => ({
      ...flag,
      // Don't expose internal lists
      allowedTenants: undefined,
      blockedTenants: undefined,
    }))
  }

  /**
   * Set a tenant-specific override for a feature flag. (STUB)
   */
  async setOverride(_tenantId: string, flagKey: string, _enabled: boolean, _setBy: string): Promise<void> {
    const flag = FEATURE_FLAGS.find((f) => f.key === flagKey)

    if (!flag) {
      throw new Error(`Unknown feature flag: ${flagKey}`)
    }

    logger.warn(
      { flagKey },
      'Feature flag override not persisted - MarketingHubFeatureFlagOverride model not in schema'
    )
  }

  /**
   * Remove a tenant-specific override. (STUB)
   */
  async removeOverride(_tenantId: string, _flagKey: string): Promise<void> {
    // No-op - model not in schema
  }

  /**
   * Get all overrides for a tenant. (STUB)
   */
  async getTenantOverrides(_tenantId: string): Promise<
    Array<{
      flagKey: string
      enabled: boolean
      setBy: string
      updatedAt: Date
    }>
  > {
    // Return empty - no overrides stored
    return []
  }

  /**
   * Hash tenant ID for consistent rollout bucketing.
   * Uses MD5 hash to distribute tenants across 0-100 range.
   */
  private hashTenantForRollout(tenantId: string, flagKey: string): number {
    const hash = createHash('md5').update(`${tenantId}:${flagKey}`).digest('hex')

    // Convert first 8 hex chars to 0-100 range
    return (parseInt(hash.substring(0, 8), 16) / 0xffffffff) * 100
  }
}
