// Phase 8.3 — POST /v1/security/jobs.
//
// Single endpoint mounted under /security/jobs. The shape mirrors the form's
// 3-step output, the service runs everything in one transaction.

import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify'
import { authenticate } from '../../middleware/authenticate.js'
import { requireTenant } from '../../middleware/requireTenant.js'
import { requirePermission } from '../../middleware/requirePermission.js'
import { createJobSchema } from './security-jobs.schema.js'
import { securityJobsService } from './security-jobs.service.js'

export async function securityJobsRoutes(app: FastifyInstance) {
  app.post('/', {
    preHandler: [authenticate, requireTenant, requirePermission('deals', 'create')],
    handler: async (request: FastifyRequest<{ Body: unknown }>, reply: FastifyReply) => {
      const body = createJobSchema.parse(request.body)
      const result = await securityJobsService.create(request, body)
      reply.status(201).send({ success: true, data: result })
    },
  })
}
