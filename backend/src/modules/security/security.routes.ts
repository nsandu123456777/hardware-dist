import type { FastifyInstance } from 'fastify'
import { authenticate } from '../../middleware/authenticate.js'
import { requireTenant } from '../../middleware/requireTenant.js'
import securityContractorsRoutes from '../security-contractors/security-contractors.routes.js'
import {
  dealAssignmentsRoutes,
  assignmentsRoutes,
  contractorAvailabilityRoutes,
} from '../security-assignments/security-assignments.routes.js'
import quoteRequestRoutes from '../security-quoting/quote-request.routes.js'
import { securityJobsRoutes } from '../security-jobs/security-jobs.routes.js'

// NSA Security module — top-level router. All routes require auth + tenant
// context. Sub-modules (contractors, assignments, quoting) mount under their
// own paths. Mirrors backend/src/modules/automotive/automotive.routes.ts.
export default async function securityRoutes(app: FastifyInstance) {
  app.addHook('preHandler', authenticate)
  app.addHook('preHandler', requireTenant)

  // Health probe — also a sanity check that the module loaded.
  app.get('/health', async () => ({ status: 'ok', module: 'security' }))

  // Contractors module (Phase 2). The availability subroute is registered
  // alongside as it shares the /contractors/:id namespace.
  await app.register(securityContractorsRoutes, { prefix: '/contractors' })
  await app.register(contractorAvailabilityRoutes, { prefix: '/contractors' })

  // Assignments module (Phase 3): nested under deals for list+create, flat
  // for individual mutations + calendar.
  await app.register(dealAssignmentsRoutes, { prefix: '/deals/:dealId/assignments' })
  await app.register(assignmentsRoutes, { prefix: '/assignments' })

  // Quote requests (Phase 4): parser + approval workflow.
  await app.register(quoteRequestRoutes, { prefix: '/quote-requests' })

  // Atomic job creation (Phase 8.3) — backs the multi-step form.
  await app.register(securityJobsRoutes, { prefix: '/jobs' })
}
