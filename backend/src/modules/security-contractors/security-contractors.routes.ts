import type { FastifyInstance } from 'fastify'
import { SecurityContractorsService } from './security-contractors.service.js'
import { SecurityContractorsController } from './security-contractors.controller.js'
import { requirePermission } from '../../middleware/requirePermission.js'

// Permissions: contractors are stored as Contacts (contactType='contractor'),
// so we gate access on the existing 'contacts' permission resource rather
// than introducing a parallel 'contractors' permission key. Owner role
// has wildcard permissions, which covers this for the demo.
export default async function securityContractorsRoutes(app: FastifyInstance) {
  const service = new SecurityContractorsService()
  const controller = new SecurityContractorsController(service)

  app.get('/', {
    preHandler: [requirePermission('contacts', 'read')],
    handler: controller.list.bind(controller),
  })

  app.get('/:id', {
    preHandler: [requirePermission('contacts', 'read')],
    handler: controller.getById.bind(controller),
  })

  app.post('/', {
    preHandler: [requirePermission('contacts', 'create')],
    handler: controller.create.bind(controller),
  })

  app.patch('/:id', {
    preHandler: [requirePermission('contacts', 'update')],
    handler: controller.update.bind(controller),
  })

  app.delete('/:id', {
    preHandler: [requirePermission('contacts', 'delete')],
    handler: controller.delete.bind(controller),
  })

  // Phase 8.5 — operational endpoints powering the contractor detail page.
  app.get('/:id/status', {
    preHandler: [requirePermission('contacts', 'read')],
    handler: controller.status.bind(controller),
  })

  app.get('/:id/assignments', {
    preHandler: [requirePermission('contacts', 'read')],
    handler: controller.assignments.bind(controller),
  })
}
