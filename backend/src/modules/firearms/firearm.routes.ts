import type { FastifyInstance } from 'fastify'
import { firearmController } from './firearm.controller.js'
import { authenticate } from '../../middleware/authenticate.js'
import { requireTenant } from '../../middleware/requireTenant.js'
import { requirePermission } from '../../middleware/requirePermission.js'

// Firearm registry (NSA fork). Operational resource — gated on the existing
// 'deals' permission key (owner role has wildcard, covering the demo).
export default async function firearmRoutes(app: FastifyInstance) {
  app.get('/', {
    preHandler: [authenticate, requireTenant, requirePermission('deals', 'read')],
    handler: firearmController.list.bind(firearmController),
  })

  app.get('/:id', {
    preHandler: [authenticate, requireTenant, requirePermission('deals', 'read')],
    handler: firearmController.getById.bind(firearmController),
  })

  app.get('/:id/allocations', {
    preHandler: [authenticate, requireTenant, requirePermission('deals', 'read')],
    handler: firearmController.allocations.bind(firearmController),
  })

  app.post('/', {
    preHandler: [authenticate, requireTenant, requirePermission('deals', 'create')],
    handler: firearmController.create.bind(firearmController),
  })

  app.patch('/:id', {
    preHandler: [authenticate, requireTenant, requirePermission('deals', 'update')],
    handler: firearmController.update.bind(firearmController),
  })

  app.post('/:id/service-events', {
    preHandler: [authenticate, requireTenant, requirePermission('deals', 'update')],
    handler: firearmController.addServiceEvent.bind(firearmController),
  })
}
