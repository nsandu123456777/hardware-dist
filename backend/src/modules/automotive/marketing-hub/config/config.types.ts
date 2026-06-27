/**
 * TypeScript types for Marketing Hub configuration.
 * These are inferred from Zod schemas to ensure type safety.
 */

import type { MarketingHubConfig, PartialMarketingHubConfig } from './config.schema.js'

// Re-export the main types
export type { MarketingHubConfig, PartialMarketingHubConfig }

/**
 * Configuration with source tracking for admin UI.
 * Shows where each config value comes from (system/tenant/branch).
 */
export interface ConfigWithSources {
  config: MarketingHubConfig
  sources: {
    [key: string]: 'system' | 'tenant' | 'branch'
  }
}

/**
 * Configuration scope for updates.
 */
export type ConfigScope = 'tenant' | 'branch'

/**
 * Configuration context for service methods.
 */
export interface ConfigContext {
  tenantId: string
  branchId?: string
  userId: string
}

/**
 * Configuration audit event.
 */
export interface ConfigAuditEvent {
  ctx: ConfigContext
  scope: ConfigScope
  changes: ConfigChange[]
  timestamp: Date
}

/**
 * Individual configuration change for audit trail.
 */
export interface ConfigChange {
  path: string
  oldValue: any
  newValue: any
}

/**
 * Branch-level configuration overrides.
 * Only certain fields can be overridden at branch level.
 */
export type BranchConfigOverrides = {
  campaigns?: {
    email?: {
      fromName?: string
      replyTo?: string
    }
    facebook?: {
      pageId?: string
    }
  }
  inquiryHandling?: {
    defaultAssignmentStrategy?: 'round_robin' | 'branch_manager' | 'campaign_owner' | 'least_loaded'
    escalateAfterMinutes?: number
  }
}
