import type { FastifyRequest, FastifyReply } from 'fastify'
import type { AutomotiveProvisioningService } from './provisioning.service.js'
import { success, created, badRequest } from '../../../utils/response.js'
import { z } from 'zod'

const setupAutomotiveSchema = z.object({
  defaultBranchName: z.string().max(100).optional(),
  defaultBranchCode: z.string().max(20).optional(),
  createPipeline: z.boolean().optional(),
})

export class AutomotiveProvisioningController {
  constructor(private provisioningService: AutomotiveProvisioningService) {}

  /**
   * Set up automotive infrastructure for a tenant.
   * Idempotent - returns existing data if already set up.
   */
  async setupAutomotive(request: FastifyRequest, reply: FastifyReply) {
    const parseResult = setupAutomotiveSchema.safeParse(request.body || {})
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const result = await this.provisioningService.setupAutomotive(request, parseResult.data)

    if (result.alreadySetup) {
      return success(reply, {
        message: 'Automotive infrastructure already configured',
        branch: result.branch,
        pipeline: result.pipeline,
        fieldDefinitions: result.fieldDefinitions,
      })
    }

    return created(reply, {
      message: 'Automotive infrastructure created',
      branch: result.branch,
      pipeline: result.pipeline,
      fieldDefinitions: result.fieldDefinitions,
    })
  }

  async getStatus(request: FastifyRequest, reply: FastifyReply) {
    const status = await this.provisioningService.getProvisioningStatus(request)
    return success(reply, { status })
  }

  /**
   * Repair provisioning for a tenant that may be missing
   * the pipeline or field definitions.
   */
  async repairProvisioning(request: FastifyRequest, reply: FastifyReply) {
    const result = await this.provisioningService.repairProvisioning(request)
    return success(reply, {
      message: 'Provisioning repair completed',
      ...result,
    })
  }
}
