import type { FastifyInstance } from 'fastify'
import { BranchService } from './branch.service.js'
import { BranchController } from './branch.controller.js'
import { requirePermission } from '../../../middleware/requirePermission.js'
import { requireCorporate } from '../../../utils/branchAccess.js'
import branchStaffRoutes from '../branch-staff/branch-staff.routes.js'

export default async function branchRoutes(app: FastifyInstance) {
  const branchService = new BranchService()
  const branchController = new BranchController(branchService)

  // List branches
  app.get('/', {
    preHandler: [requirePermission('branches', 'read')],
    handler: branchController.list.bind(branchController),
  })

  // Get branch by ID
  app.get('/:id', {
    preHandler: [requirePermission('branches', 'read')],
    handler: branchController.getById.bind(branchController),
  })

  // Create branch - requires corporate access
  app.post('/', {
    preHandler: [requirePermission('branches', 'create'), requireCorporate()],
    handler: branchController.create.bind(branchController),
  })

  // Update branch - requires corporate access
  app.patch('/:id', {
    preHandler: [requirePermission('branches', 'update'), requireCorporate()],
    handler: branchController.update.bind(branchController),
  })

  // Delete branch - requires corporate access
  app.delete('/:id', {
    preHandler: [requirePermission('branches', 'delete'), requireCorporate()],
    handler: branchController.delete.bind(branchController),
  })

  // Nested staff routes
  await app.register(branchStaffRoutes, { prefix: '/:branchId/staff' })
}
