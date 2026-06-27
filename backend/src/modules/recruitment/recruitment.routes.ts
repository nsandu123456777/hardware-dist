import type { FastifyInstance } from 'fastify'
import { authenticate } from '../../middleware/authenticate.js'
import { requireTenant } from '../../middleware/requireTenant.js'
import recruitmentCandidatesRoutes from '../recruitment-candidates/recruitment-candidates.routes.js'
import shootingRangesRoutes from '../shooting-ranges/shooting-ranges.routes.js'
import assessmentGroupsRoutes from '../assessment-groups/assessment-groups.routes.js'

// NSA Recruitment module — top-level router. Mounted at /recruitment (and
// /v1/recruitment via registerVersionedRoutesWithLegacy). All sub-modules
// require auth + tenant context. Mirrors backend/src/modules/security/security.routes.ts.
export default async function recruitmentRoutes(app: FastifyInstance) {
  app.addHook('preHandler', authenticate)
  app.addHook('preHandler', requireTenant)

  // Health probe — also a sanity check that the module loaded.
  app.get('/health', async () => ({ status: 'ok', module: 'recruitment' }))

  // Candidates (R.2): CRUD + transitions + checklist evaluation.
  await app.register(recruitmentCandidatesRoutes, { prefix: '/candidates' })

  // Shooting ranges (R.2): CRUD + round-robin assignment via formGroup.
  await app.register(shootingRangesRoutes, { prefix: '/ranges' })

  // Assessment groups (R.2): formation, range comms, date selection,
  // outcome recording, cancellation, promotion-to-contractor flow.
  await app.register(assessmentGroupsRoutes, { prefix: '/groups' })
}
