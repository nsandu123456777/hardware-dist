import type { FastifyInstance } from 'fastify'
import { MarketingHubConfigController } from './config.controller.js'

/**
 * Marketing Hub Configuration Routes.
 * All routes require authentication and tenant context.
 */
export default async function configRoutes(app: FastifyInstance) {
  const controller = new MarketingHubConfigController()

  // ============================================
  // CONFIGURATION ENDPOINTS
  // ============================================

  // Get effective configuration
  app.get('/', {
    handler: controller.getConfig.bind(controller),
  })

  // Get configuration with source tracking
  app.get('/with-sources', {
    handler: controller.getConfigWithSources.bind(controller),
  })

  // Get system defaults
  app.get('/defaults', {
    handler: controller.getDefaults.bind(controller),
  })

  // Update tenant configuration
  app.patch('/', {
    handler: controller.updateTenantConfig.bind(controller),
  })

  // Reset tenant configuration
  app.post('/reset', {
    handler: controller.resetTenantConfig.bind(controller),
  })

  // Update branch configuration
  app.patch('/branch/:branchId', {
    handler: controller.updateBranchConfig.bind(controller),
  })

  // Reset branch configuration
  app.post('/branch/:branchId/reset', {
    handler: controller.resetBranchConfig.bind(controller),
  })

  // ============================================
  // FEATURE FLAG ENDPOINTS
  // ============================================

  // Get all feature flags with status
  app.get('/feature-flags', {
    handler: controller.getFeatureFlags.bind(controller),
  })

  // Get feature flag definitions
  app.get('/feature-flags/definitions', {
    handler: controller.getFeatureFlagDefinitions.bind(controller),
  })

  // Get feature flag overrides for tenant
  app.get('/feature-flags/overrides', {
    handler: controller.getFeatureFlagOverrides.bind(controller),
  })

  // Set feature flag override (admin only - add permission check in production)
  app.post('/feature-flags/:flagKey/override', {
    handler: controller.setFeatureFlagOverride.bind(controller),
  })

  // Remove feature flag override
  app.delete('/feature-flags/:flagKey/override', {
    handler: controller.removeFeatureFlagOverride.bind(controller),
  })
}
