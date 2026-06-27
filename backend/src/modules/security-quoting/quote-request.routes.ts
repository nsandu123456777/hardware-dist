import type { FastifyInstance } from 'fastify'
import { QuoteRequestService } from './quote-request.service.js'
import { QuoteRequestController } from './quote-request.controller.js'
import { requirePermission } from '../../middleware/requirePermission.js'

// Permissions: gate on 'quotes' resource for read/write, since the workflow
// produces a Quote and is conceptually the "pre-quote" surface. The
// 'contractors' / 'assignments' permissions logged in DEMO_TO_PRODUCTION_GAP
// as #9 also need their own 'quote-requests' counterpart eventually —
// flagged but not blocking for the demo.
export default async function quoteRequestRoutes(app: FastifyInstance) {
  const service = new QuoteRequestService()
  const controller = new QuoteRequestController(service)

  app.get('/', {
    preHandler: [requirePermission('quotes', 'read')],
    handler: controller.list.bind(controller),
  })

  app.post('/parse', {
    preHandler: [requirePermission('quotes', 'create')],
    handler: controller.parse.bind(controller),
  })

  app.get('/:id', {
    preHandler: [requirePermission('quotes', 'read')],
    handler: controller.getById.bind(controller),
  })

  app.patch('/:id', {
    preHandler: [requirePermission('quotes', 'update')],
    handler: controller.update.bind(controller),
  })

  app.post('/:id/approve', {
    preHandler: [requirePermission('quotes', 'create')],
    handler: controller.approve.bind(controller),
  })

  app.post('/:id/reject', {
    preHandler: [requirePermission('quotes', 'update')],
    handler: controller.reject.bind(controller),
  })
}
