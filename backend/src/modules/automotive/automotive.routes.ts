import type { FastifyInstance } from 'fastify'
import { authenticate } from '../../middleware/authenticate.js'
import { requireTenant } from '../../middleware/requireTenant.js'
import branchRoutes from './branch/branch.routes.js'
import { userBranchRoutes } from './branch-staff/branch-staff.routes.js'
import { departmentRoutes } from './department/index.js'
import provisioningRoutes from './provisioning/provisioning.routes.js'
import vehicleRoutes from './vehicle/vehicle.routes.js'
import tradeInRoutes from './trade-in/trade-in.routes.js'
import financeApplicationRoutes from './finance-application/finance-application.routes.js'
import testDriveRoutes from './test-drive/test-drive.routes.js'
import testDriveSchedulerRoutes from './test-drive-scheduler/test-drive-scheduler.routes.js'
import partRoutes from './part/part.routes.js'
import { partInvoiceRoutes } from './part-invoice/index.js'
import marketingHubRoutes from './marketing-hub/index.js'
import fiRoutes, { dealNestedFIProductRoutes } from './fi/index.js'

export default async function automotiveRoutes(app: FastifyInstance) {
  // All automotive routes require authentication and tenant context
  // This is an automotive platform - all features are always available
  app.addHook('preHandler', authenticate)
  app.addHook('preHandler', requireTenant)

  // Health check endpoint for automotive module
  app.get('/health', async (request, reply) => {
    return { status: 'ok', module: 'automotive' }
  })

  // Provisioning routes (setup status, repair)
  await app.register(provisioningRoutes, { prefix: '/provisioning' })

  // Departments and positions (system-defined lookup tables)
  await app.register(departmentRoutes, { prefix: '/departments' })

  // Branch routes
  await app.register(branchRoutes, { prefix: '/branches' })

  // User branch routes
  await app.register(userBranchRoutes, { prefix: '/users/:userId/branches' })

  // Vehicle routes
  await app.register(vehicleRoutes, { prefix: '/vehicles' })

  // Trade-in routes
  await app.register(tradeInRoutes, { prefix: '/trade-ins' })

  // Finance application routes
  await app.register(financeApplicationRoutes, { prefix: '/finance-applications' })

  // Test drive routes (legacy)
  await app.register(testDriveRoutes, { prefix: '/test-drives' })

  // Test drive scheduler routes (new - Phase 1)
  await app.register(testDriveSchedulerRoutes, { prefix: '/test-drives/scheduler' })

  // Parts routes
  await app.register(partRoutes, { prefix: '/parts' })

  // Part invoices (Counter Sales / POS) routes
  await app.register(partInvoiceRoutes, { prefix: '/part-invoices' })

  // Marketing Hub routes
  await app.register(marketingHubRoutes, { prefix: '/marketing-hub' })

  // F&I (Finance & Insurance) module routes
  await app.register(fiRoutes, { prefix: '/fi' })
}
