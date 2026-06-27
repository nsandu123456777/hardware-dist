import type { FastifyRequest, FastifyReply } from 'fastify'
import { tenantBillingService } from './tenant-billing.service.js'
import { updateTenantBillingSettingsSchema, updatePayfastSettingsSchema } from './tenant-billing.schema.js'

class TenantBillingController {
  /**
   * GET /settings/billing - Get billing settings for current tenant
   */
  async getSettings(request: FastifyRequest, reply: FastifyReply) {
    const settings = await tenantBillingService.getSettings(request)

    return reply.send({
      success: true,
      data: { settings },
    })
  }

  /**
   * PUT /settings/billing - Update billing settings for current tenant
   */
  async updateSettings(request: FastifyRequest, reply: FastifyReply) {
    const input = updateTenantBillingSettingsSchema.parse(request.body)
    const settings = await tenantBillingService.updateSettings(request, input)

    return reply.send({
      success: true,
      data: { settings },
      message: 'Billing settings updated successfully',
    })
  }

  /**
   * GET /settings/billing/payfast - Get PayFast settings
   */
  async getPayfastSettings(request: FastifyRequest, reply: FastifyReply) {
    const settings = await tenantBillingService.getPayfastSettings(request)

    return reply.send({
      success: true,
      data: { settings },
    })
  }

  /**
   * PUT /settings/billing/payfast - Update PayFast settings
   */
  async updatePayfastSettings(request: FastifyRequest, reply: FastifyReply) {
    const input = updatePayfastSettingsSchema.parse(request.body)
    await tenantBillingService.updatePayfastSettings(request, input)

    return reply.send({
      success: true,
      message: 'PayFast settings updated successfully',
    })
  }

  /**
   * POST /settings/billing/payfast/test - Test PayFast connection
   */
  async testPayfastConnection(request: FastifyRequest, reply: FastifyReply) {
    const result = await tenantBillingService.testPayfastConnection(request)

    return reply.send({
      success: result.success,
      data: result,
      message: result.success ? 'Connection test successful' : result.error,
    })
  }
}

export const tenantBillingController = new TenantBillingController()
