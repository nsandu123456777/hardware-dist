import type { FastifyRequest, FastifyReply } from 'fastify'
import { MarketingHubConfigService } from './config.service.js'
import { FeatureFlagService } from './feature-flags.js'
import { success, badRequest } from '../../../../utils/response.js'
import { partialMarketingHubConfigSchema } from './config.schema.js'
import type { ConfigContext } from './config.types.js'

/**
 * Marketing Hub Configuration Controller.
 * Handles HTTP requests for configuration management.
 */
export class MarketingHubConfigController {
  private configService: MarketingHubConfigService
  private featureFlagService: FeatureFlagService

  constructor() {
    this.configService = new MarketingHubConfigService()
    this.featureFlagService = new FeatureFlagService()
  }

  /**
   * GET /marketing-hub/config
   * Get effective configuration for current tenant/branch.
   */
  async getConfig(request: FastifyRequest, reply: FastifyReply) {
    const ctx = this.getContext(request)
    const config = await this.configService.getConfig(ctx)
    return success(reply, { config })
  }

  /**
   * GET /marketing-hub/config/with-sources
   * Get configuration with source tracking (for admin UI).
   */
  async getConfigWithSources(request: FastifyRequest, reply: FastifyReply) {
    const ctx = this.getContext(request)
    const result = await this.configService.getConfigWithSources(ctx)
    return success(reply, result)
  }

  /**
   * GET /marketing-hub/config/defaults
   * Get system default configuration.
   */
  async getDefaults(request: FastifyRequest, reply: FastifyReply) {
    const defaults = this.configService.getDefaults()
    return success(reply, { config: defaults })
  }

  /**
   * PATCH /marketing-hub/config
   * Update tenant-level configuration.
   */
  async updateTenantConfig(request: FastifyRequest, reply: FastifyReply) {
    const ctx = this.getContext(request)

    // Validate request body
    const parseResult = partialMarketingHubConfigSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Invalid configuration', parseResult.error.format())
    }

    const config = await this.configService.updateTenantConfig(ctx, parseResult.data)
    return success(reply, { config })
  }

  /**
   * PATCH /marketing-hub/config/branch/:branchId
   * Update branch-level configuration overrides.
   */
  async updateBranchConfig(request: FastifyRequest<{ Params: { branchId: string } }>, reply: FastifyReply) {
    const ctx = this.getContext(request)
    const { branchId } = request.params

    // Validate request body
    const parseResult = partialMarketingHubConfigSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Invalid configuration', parseResult.error.format())
    }

    const config = await this.configService.updateBranchConfig(ctx, branchId, parseResult.data)
    return success(reply, { config })
  }

  /**
   * POST /marketing-hub/config/reset
   * Reset tenant configuration to system defaults.
   */
  async resetTenantConfig(request: FastifyRequest, reply: FastifyReply) {
    const ctx = this.getContext(request)
    const config = await this.configService.resetTenantConfig(ctx)
    return success(reply, { config })
  }

  /**
   * POST /marketing-hub/config/branch/:branchId/reset
   * Reset branch configuration (remove all overrides).
   */
  async resetBranchConfig(request: FastifyRequest<{ Params: { branchId: string } }>, reply: FastifyReply) {
    const ctx = this.getContext(request)
    const { branchId } = request.params
    const config = await this.configService.resetBranchConfig(ctx, branchId)
    return success(reply, { config })
  }

  /**
   * GET /marketing-hub/config/feature-flags
   * Get all feature flags with their status for current tenant.
   */
  async getFeatureFlags(request: FastifyRequest, reply: FastifyReply) {
    const ctx = this.getContext(request)
    const flags = await this.featureFlagService.getAllFlags(ctx)
    return success(reply, { flags })
  }

  /**
   * GET /marketing-hub/config/feature-flags/definitions
   * Get all feature flag definitions (without evaluation).
   */
  async getFeatureFlagDefinitions(request: FastifyRequest, reply: FastifyReply) {
    const definitions = this.featureFlagService.getAllFlagDefinitions()
    return success(reply, { definitions })
  }

  /**
   * POST /marketing-hub/config/feature-flags/:flagKey/override
   * Set a tenant-specific feature flag override (admin only).
   */
  async setFeatureFlagOverride(
    request: FastifyRequest<{
      Params: { flagKey: string }
      Body: { enabled: boolean }
    }>,
    reply: FastifyReply
  ) {
    const ctx = this.getContext(request)
    const { flagKey } = request.params
    const { enabled } = request.body

    if (typeof enabled !== 'boolean') {
      return badRequest(reply, 'enabled must be a boolean')
    }

    await this.featureFlagService.setOverride(ctx.tenantId, flagKey, enabled, ctx.userId)
    return success(reply, { message: 'Feature flag override set' })
  }

  /**
   * DELETE /marketing-hub/config/feature-flags/:flagKey/override
   * Remove a tenant-specific feature flag override.
   */
  async removeFeatureFlagOverride(request: FastifyRequest<{ Params: { flagKey: string } }>, reply: FastifyReply) {
    const ctx = this.getContext(request)
    const { flagKey } = request.params

    await this.featureFlagService.removeOverride(ctx.tenantId, flagKey)
    return success(reply, { message: 'Feature flag override removed' })
  }

  /**
   * GET /marketing-hub/config/feature-flags/overrides
   * Get all feature flag overrides for current tenant.
   */
  async getFeatureFlagOverrides(request: FastifyRequest, reply: FastifyReply) {
    const ctx = this.getContext(request)
    const overrides = await this.featureFlagService.getTenantOverrides(ctx.tenantId)
    return success(reply, { overrides })
  }

  /**
   * Extract configuration context from request.
   */
  private getContext(request: FastifyRequest): ConfigContext {
    const tenant = (request as any).tenant
    const user = (request as any).user
    const branchId = (request as any).branchId

    return {
      tenantId: tenant?.id,
      branchId,
      userId: user?.id,
    }
  }
}
