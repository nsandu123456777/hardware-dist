import type { FastifyInstance } from 'fastify'
import { analyticsController } from './analytics.controller.js'
import { authenticate } from '../../middleware/authenticate.js'
import { requireTenant } from '../../middleware/requireTenant.js'
import { requirePermission } from '../../middleware/requirePermission.js'

// Analytics & visibility (R.13). Read-only; gated on the 'deals' permission
// (owner role has wildcard, covering the demo). Direct Prisma queries — the
// schema audit confirmed no perf risk / rollups needed at current scale.
export default async function analyticsRoutes(app: FastifyInstance) {
  const guard = [authenticate, requireTenant, requirePermission('deals', 'read')]

  app.get('/dashboard', { preHandler: guard, handler: analyticsController.dashboard.bind(analyticsController) })
  app.get('/revenue', { preHandler: guard, handler: analyticsController.revenue.bind(analyticsController) })
  app.get('/operations', { preHandler: guard, handler: analyticsController.operations.bind(analyticsController) })
  app.get('/people', { preHandler: guard, handler: analyticsController.people.bind(analyticsController) })
  app.get('/compliance', { preHandler: guard, handler: analyticsController.compliance.bind(analyticsController) })
}
