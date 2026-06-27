import type { FastifyInstance } from 'fastify'
import { AutomotiveProvisioningService } from './provisioning.service.js'
import { AutomotiveProvisioningController } from './provisioning.controller.js'
import { requireAdmin } from '../../../middleware/requireTenant.js'

export default async function provisioningRoutes(app: FastifyInstance) {
  const provisioningService = new AutomotiveProvisioningService()
  const provisioningController = new AutomotiveProvisioningController(provisioningService)

  // Set up automotive infrastructure (idempotent)
  // Creates default branch and vehicle sales pipeline if not exists
  app.post('/setup', {
    preHandler: [requireAdmin],
    handler: provisioningController.setupAutomotive.bind(provisioningController),
  })

  // Get provisioning status
  app.get('/status', {
    preHandler: [requireAdmin],
    handler: provisioningController.getStatus.bind(provisioningController),
  })

  // Repair provisioning (fix missing pipeline/fields)
  app.post('/repair', {
    preHandler: [requireAdmin],
    handler: provisioningController.repairProvisioning.bind(provisioningController),
  })
}
