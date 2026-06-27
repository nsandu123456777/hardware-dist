import type { FastifyInstance } from 'fastify'
import { tenantBillingController } from './tenant-billing.controller.js'
import { authenticate } from '../../middleware/authenticate.js'
import { requireTenant } from '../../middleware/requireTenant.js'
import { requirePermission } from '../../middleware/requirePermission.js'

export async function tenantBillingRoutes(app: FastifyInstance) {
  // GET /settings/billing - Get billing settings
  app.get('/', {
    preHandler: [authenticate, requireTenant, requirePermission('settings', 'read')],
    handler: tenantBillingController.getSettings.bind(tenantBillingController),
  })

  // PUT /settings/billing - Update billing settings
  app.put('/', {
    preHandler: [authenticate, requireTenant, requirePermission('settings', 'update')],
    handler: tenantBillingController.updateSettings.bind(tenantBillingController),
  })

  // GET /settings/billing/payfast - Get PayFast settings
  app.get('/payfast', {
    preHandler: [authenticate, requireTenant, requirePermission('settings', 'read')],
    handler: tenantBillingController.getPayfastSettings.bind(tenantBillingController),
  })

  // PUT /settings/billing/payfast - Update PayFast settings
  app.put('/payfast', {
    preHandler: [authenticate, requireTenant, requirePermission('settings', 'update')],
    handler: tenantBillingController.updatePayfastSettings.bind(tenantBillingController),
  })

  // POST /settings/billing/payfast/test - Test PayFast connection
  app.post('/payfast/test', {
    preHandler: [authenticate, requireTenant, requirePermission('settings', 'read')],
    handler: tenantBillingController.testPayfastConnection.bind(tenantBillingController),
  })
}

export default tenantBillingRoutes
