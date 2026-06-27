import type { FastifyInstance } from 'fastify'
import { alertsController } from './alerts.controller.js'
import { authenticate } from '../../middleware/authenticate.js'
import { requireTenant } from '../../middleware/requireTenant.js'
import { requirePermission } from '../../middleware/requirePermission.js'

// Alert rules (R.13). Settings-level config — gated on 'settings' read/update.
export default async function alertRoutes(app: FastifyInstance) {
  app.get('/rules', {
    preHandler: [authenticate, requireTenant, requirePermission('settings', 'read')],
    handler: alertsController.listRules.bind(alertsController),
  })
  app.post('/rules', {
    preHandler: [authenticate, requireTenant, requirePermission('settings', 'update')],
    handler: alertsController.createRule.bind(alertsController),
  })
  app.patch('/rules/:id', {
    preHandler: [authenticate, requireTenant, requirePermission('settings', 'update')],
    handler: alertsController.updateRule.bind(alertsController),
  })
  app.delete('/rules/:id', {
    preHandler: [authenticate, requireTenant, requirePermission('settings', 'update')],
    handler: alertsController.deleteRule.bind(alertsController),
  })
  // Manual trigger (demo / smoke): run the evaluator now
  app.post('/evaluate', {
    preHandler: [authenticate, requireTenant, requirePermission('settings', 'update')],
    handler: alertsController.evaluateNow.bind(alertsController),
  })
}
