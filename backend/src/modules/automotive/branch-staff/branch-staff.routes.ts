import type { FastifyInstance } from 'fastify'
import { BranchStaffService } from './branch-staff.service.js'
import { BranchStaffController } from './branch-staff.controller.js'
import { requirePermission } from '../../../middleware/requirePermission.js'

export default async function branchStaffRoutes(app: FastifyInstance) {
  const branchStaffService = new BranchStaffService()
  const branchStaffController = new BranchStaffController(branchStaffService)

  // List staff by branch - mounted at /branches/:branchId/staff
  app.get('/', {
    preHandler: [requirePermission('branchStaff', 'read')],
    handler: branchStaffController.listByBranch.bind(branchStaffController),
  })

  // Assign user to branch
  app.post('/', {
    preHandler: [requirePermission('branchStaff', 'create')],
    handler: branchStaffController.assign.bind(branchStaffController),
  })

  // Bulk assign users to branch
  app.post('/bulk', {
    preHandler: [requirePermission('branchStaff', 'create')],
    handler: branchStaffController.bulkAssign.bind(branchStaffController),
  })

  // Update staff assignment
  app.patch('/:userId', {
    preHandler: [requirePermission('branchStaff', 'update')],
    handler: branchStaffController.update.bind(branchStaffController),
  })

  // Remove user from branch
  app.delete('/:userId', {
    preHandler: [requirePermission('branchStaff', 'delete')],
    handler: branchStaffController.remove.bind(branchStaffController),
  })
}

export async function userBranchRoutes(app: FastifyInstance) {
  const branchStaffService = new BranchStaffService()
  const branchStaffController = new BranchStaffController(branchStaffService)

  // List branches for a user - mounted at /users/:userId/branches
  app.get('/', {
    preHandler: [requirePermission('branchStaff', 'read')],
    handler: branchStaffController.listByUser.bind(branchStaffController),
  })

  // Set user's primary branch
  app.post('/:branchId/primary', {
    preHandler: [requirePermission('branchStaff', 'update')],
    handler: branchStaffController.setPrimary.bind(branchStaffController),
  })
}
