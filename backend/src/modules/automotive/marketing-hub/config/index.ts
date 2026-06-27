/**
 * Marketing Hub Configuration Module.
 *
 * This module provides:
 * - Tenant/branch configuration management with inheritance
 * - Feature flag system with gradual rollout
 * - Configuration validation via Zod schemas
 * - Redis caching for performance
 * - Audit trail for configuration changes
 */

export { MarketingHubConfigService } from './config.service.js'
export { MarketingHubConfigController } from './config.controller.js'
export { FeatureFlagService, FEATURE_FLAGS } from './feature-flags.js'
export { DEFAULT_MARKETING_HUB_CONFIG, ALLOWED_BRANCH_OVERRIDE_PATHS } from './config.defaults.js'
export { marketingHubConfigSchema, partialMarketingHubConfigSchema } from './config.schema.js'
export type {
  MarketingHubConfig,
  PartialMarketingHubConfig,
  ConfigContext,
  ConfigScope,
  ConfigWithSources,
  ConfigAuditEvent,
  ConfigChange,
  BranchConfigOverrides,
} from './config.types.js'
export type { FeatureFlag } from './feature-flags.js'
export { default as configRoutes } from './config.routes.js'
