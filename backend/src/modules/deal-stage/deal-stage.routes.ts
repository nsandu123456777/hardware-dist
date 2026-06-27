// deal-stage.routes.ts — Phase 8.1 endpoints.
//
// Mounts:
//   POST   /deals/:id/transition-stage
//   POST   /deals/:id/cancel
//   GET    /deals/:id/staffing-status
//   POST   /deals/:id/staffing-requirements
//   GET    /deals/:id/staffing-requirements
//   PATCH  /security/staffing-requirements/:id
//   DELETE /security/staffing-requirements/:id

import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify'
import { z } from 'zod'
import { authenticate } from '../../middleware/authenticate.js'
import { requireTenant } from '../../middleware/requireTenant.js'
import { requirePermission } from '../../middleware/requirePermission.js'
import { dealStageService } from './deal-stage.service.js'
import {
  staffingService,
  createStaffingRequirementSchema,
  updateStaffingRequirementSchema,
} from './staffing.service.js'
import { prisma } from '../../config/index.js'
import { NotFoundError } from '../../utils/errors.js'

const transitionStageBody = z.object({
  targetStageId: z.string().uuid(),
  reason: z.string().min(1).max(2000).optional(),
})

const cancelBody = z.object({
  reason: z.string().min(1).max(2000),
})

// Resolve a stage by name in the deal's pipeline — used by POST /cancel.
async function resolveStageByName(tenantId: string, dealId: string, name: string): Promise<string> {
  const deal = await prisma.deal.findFirst({
    where: { id: dealId, tenantId, deletedAt: null },
    include: { pipeline: { include: { stages: { where: { name }, select: { id: true } } } } },
  })
  if (!deal) throw new NotFoundError('Deal', dealId)
  const stage = deal.pipeline.stages[0]
  if (!stage) {
    throw new NotFoundError(`Stage '${name}' in pipeline ${deal.pipelineId}`)
  }
  return stage.id
}

/** Routes mounted under /v1/deals. */
export async function dealStageDealRoutes(app: FastifyInstance) {
  // POST /deals/:id/transition-stage
  app.post('/:id/transition-stage', {
    preHandler: [authenticate, requireTenant, requirePermission('deals', 'update')],
    handler: async (request: FastifyRequest<{ Params: { id: string }; Body: unknown }>, reply: FastifyReply) => {
      const tenantId = request.tenant!.id
      const userId = request.user!.userId
      const body = transitionStageBody.parse(request.body)
      const result = await dealStageService.transitionStage(tenantId, request.params.id, body.targetStageId, {
        transitionedBy: userId,
        reason: body.reason,
      })
      reply.send({ success: true, data: result })
    },
  })

  // POST /deals/:id/cancel
  app.post('/:id/cancel', {
    preHandler: [authenticate, requireTenant, requirePermission('deals', 'update')],
    handler: async (request: FastifyRequest<{ Params: { id: string }; Body: unknown }>, reply: FastifyReply) => {
      const tenantId = request.tenant!.id
      const userId = request.user!.userId
      const body = cancelBody.parse(request.body)
      const cancelledStageId = await resolveStageByName(tenantId, request.params.id, 'Cancelled')
      const result = await dealStageService.transitionStage(tenantId, request.params.id, cancelledStageId, {
        transitionedBy: userId,
        reason: body.reason,
      })
      reply.send({ success: true, data: result })
    },
  })

  // GET /deals/:id/staffing-status
  app.get('/:id/staffing-status', {
    preHandler: [authenticate, requireTenant, requirePermission('deals', 'read')],
    handler: async (request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
      const tenantId = request.tenant!.id
      const status = await dealStageService.countFilledSlots(tenantId, request.params.id)
      reply.send({ success: true, data: status })
    },
  })

  // POST /deals/:id/staffing-requirements
  app.post('/:id/staffing-requirements', {
    preHandler: [authenticate, requireTenant, requirePermission('deals', 'update')],
    handler: async (request: FastifyRequest<{ Params: { id: string }; Body: unknown }>, reply: FastifyReply) => {
      const tenantId = request.tenant!.id
      const userId = request.user!.userId
      const data = createStaffingRequirementSchema.parse(request.body)
      const created = await staffingService.create(tenantId, request.params.id, userId, data)
      reply.code(201).send({ success: true, data: created })
    },
  })

  // GET /deals/:id/staffing-requirements
  app.get('/:id/staffing-requirements', {
    preHandler: [authenticate, requireTenant, requirePermission('deals', 'read')],
    handler: async (request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
      const tenantId = request.tenant!.id
      const requirements = await staffingService.listForDeal(tenantId, request.params.id)
      reply.send({ success: true, data: { requirements } })
    },
  })
}

/** Routes mounted under /v1/security/staffing-requirements. */
export async function staffingRequirementRoutes(app: FastifyInstance) {
  app.patch('/:id', {
    preHandler: [authenticate, requireTenant, requirePermission('deals', 'update')],
    handler: async (request: FastifyRequest<{ Params: { id: string }; Body: unknown }>, reply: FastifyReply) => {
      const tenantId = request.tenant!.id
      const data = updateStaffingRequirementSchema.parse(request.body)
      const updated = await staffingService.update(tenantId, request.params.id, data)
      reply.send({ success: true, data: updated })
    },
  })

  app.delete('/:id', {
    preHandler: [authenticate, requireTenant, requirePermission('deals', 'update')],
    handler: async (request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
      const tenantId = request.tenant!.id
      await staffingService.delete(tenantId, request.params.id)
      reply.code(204).send()
    },
  })
}
