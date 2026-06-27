import type { FastifyInstance } from 'fastify'
import { requirePermission } from '../../middleware/requirePermission.js'
import { RecruitmentCandidatesController } from './recruitment-candidates.controller.js'
import { recruitmentCandidatesService } from './recruitment-candidates.service.js'

// Permission resource: 'recruitment'. For the demo the Owner role's wildcard
// (`*: ['*']`) covers this; production-style narrower roles would gate the
// status-changing endpoints (transition, evaluate, delete) on
// 'recruitment:update' specifically. Mirrors the deal/contractor split.
export default async function recruitmentCandidatesRoutes(app: FastifyInstance) {
  const controller = new RecruitmentCandidatesController(recruitmentCandidatesService)

  app.get('/', {
    preHandler: [requirePermission('recruitment', 'read')],
    handler: controller.list.bind(controller),
  })

  // R.4: tab-counts for the CandidatesList header. Cheap single-query groupBy.
  app.get('/stats', {
    preHandler: [requirePermission('recruitment', 'read')],
    handler: controller.stats.bind(controller),
  })

  app.get('/:id', {
    preHandler: [requirePermission('recruitment', 'read')],
    handler: controller.getById.bind(controller),
  })

  app.get('/:id/history', {
    preHandler: [requirePermission('recruitment', 'read')],
    handler: controller.history.bind(controller),
  })

  // R.4: render-log of every recruitment email associated with a candidate.
  app.get('/:id/emails', {
    preHandler: [requirePermission('recruitment', 'read')],
    handler: controller.emails.bind(controller),
  })

  app.post('/', {
    preHandler: [requirePermission('recruitment', 'create')],
    handler: controller.create.bind(controller),
  })

  // R.4: inbox-driven parse → new candidate. Accepts a conversationId plus
  // optional cacheKey (the seeded demo path). The endpoint is `create`-scoped
  // since it creates a new RecruitmentCandidate row.
  app.post('/parse', {
    preHandler: [requirePermission('recruitment', 'create')],
    handler: controller.parse.bind(controller),
  })

  app.patch('/:id', {
    preHandler: [requirePermission('recruitment', 'update')],
    handler: controller.update.bind(controller),
  })

  app.post('/:id/transition', {
    preHandler: [requirePermission('recruitment', 'update')],
    handler: controller.transition.bind(controller),
  })

  app.post('/:id/evaluate', {
    preHandler: [requirePermission('recruitment', 'update')],
    handler: controller.evaluate.bind(controller),
  })

  app.delete('/:id', {
    preHandler: [requirePermission('recruitment', 'delete')],
    handler: controller.softDelete.bind(controller),
  })
}
