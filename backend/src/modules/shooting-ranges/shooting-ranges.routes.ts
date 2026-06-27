import type { FastifyInstance } from 'fastify'
import { requirePermission } from '../../middleware/requirePermission.js'
import { ShootingRangesController } from './shooting-ranges.controller.js'
import { shootingRangesService } from './shooting-ranges.service.js'

export default async function shootingRangesRoutes(app: FastifyInstance) {
  const controller = new ShootingRangesController(shootingRangesService)

  app.get('/', {
    preHandler: [requirePermission('recruitment', 'read')],
    handler: controller.list.bind(controller),
  })

  app.get('/:id', {
    preHandler: [requirePermission('recruitment', 'read')],
    handler: controller.getById.bind(controller),
  })

  app.get('/:id/threads', {
    preHandler: [requirePermission('recruitment', 'read')],
    handler: controller.getThreads.bind(controller),
  })

  app.post('/', {
    preHandler: [requirePermission('recruitment', 'create')],
    handler: controller.create.bind(controller),
  })

  app.patch('/:id', {
    preHandler: [requirePermission('recruitment', 'update')],
    handler: controller.update.bind(controller),
  })

  app.delete('/:id', {
    preHandler: [requirePermission('recruitment', 'delete')],
    handler: controller.softDelete.bind(controller),
  })
}
