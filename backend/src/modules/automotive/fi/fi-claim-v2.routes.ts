import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify'
import { FIClaimV2Service } from './fi-claim-v2.service.js'
import {
  createFIClaimV2Schema,
  updateFIClaimV2Schema,
  resolveFIClaimV2Schema,
  markClaimPaidV2Schema,
  generateClaimLinkSchema,
  listFIClaimV2QuerySchema,
  summaryQuerySchema,
  sendClaimFormSchema,
} from './fi-claim-v2.schema.js'
import { requireCorporate } from '../../../utils/branchAccess.js'

const service = new FIClaimV2Service()

/**
 * F&I Claims V2 Routes
 *
 * Access Control:
 * - READ operations (list, get, summary): All authenticated users, filtered by branch access
 *   - Corporate users see all claims
 *   - Branch users only see claims for their assigned branches
 * - WRITE operations (create, update, delete, resolve, etc.): Corporate users only
 */
export default async function fiClaimV2Routes(app: FastifyInstance) {
  // =========================================================================
  // Summary (must be before /:id to avoid conflict)
  // READ - All users, filtered by branch access
  // =========================================================================
  app.get('/summary', async (request: FastifyRequest, reply: FastifyReply) => {
    const query = summaryQuerySchema.parse(request.query)
    const summary = await service.getSummary(request, query.branchId, query.fromDate, query.toDate)
    return reply.send({ data: summary })
  })

  // =========================================================================
  // Generate Public Link (create new claim with link)
  // WRITE - Corporate only
  // =========================================================================
  app.post('/generate-link', {
    preHandler: [requireCorporate()],
    handler: async (request: FastifyRequest, reply: FastifyReply) => {
      const data = generateClaimLinkSchema.parse(request.body)
      const result = await service.generatePublicLink(request, data)
      return reply.status(201).send({ data: result })
    },
  })

  // =========================================================================
  // List Claims
  // READ - All users, filtered by branch access in service
  // =========================================================================
  app.get('/', async (request: FastifyRequest, reply: FastifyReply) => {
    const query = listFIClaimV2QuerySchema.parse(request.query)
    const result = await service.list(request, query)
    return reply.send({ data: result.items, pagination: result.pagination })
  })

  // =========================================================================
  // Create Claim
  // WRITE - Corporate only
  // =========================================================================
  app.post('/', {
    preHandler: [requireCorporate()],
    handler: async (request: FastifyRequest, reply: FastifyReply) => {
      const data = createFIClaimV2Schema.parse(request.body)
      const claim = await service.create(request, data)
      return reply.status(201).send({ data: claim })
    },
  })

  // =========================================================================
  // Get Claim by ID
  // READ - All users, branch access checked in service
  // =========================================================================
  app.get('/:id', async (request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
    const claim = await service.getById(request, request.params.id)
    return reply.send({ data: claim })
  })

  // =========================================================================
  // Update Claim
  // WRITE - Corporate only
  // =========================================================================
  app.patch<{ Params: { id: string } }>('/:id', {
    preHandler: [requireCorporate()],
    handler: async (request, reply) => {
      const data = updateFIClaimV2Schema.parse(request.body)
      const claim = await service.update(request, request.params.id, data)
      return reply.send({ data: claim })
    },
  })

  // =========================================================================
  // Delete Claim
  // WRITE - Corporate only
  // =========================================================================
  app.delete<{ Params: { id: string } }>('/:id', {
    preHandler: [requireCorporate()],
    handler: async (request, reply) => {
      await service.delete(request, request.params.id)
      return reply.status(204).send()
    },
  })

  // =========================================================================
  // Submit Claim (DRAFT -> SUBMITTED)
  // WRITE - Corporate only
  // =========================================================================
  app.post<{ Params: { id: string } }>('/:id/submit', {
    preHandler: [requireCorporate()],
    handler: async (request, reply) => {
      const claim = await service.submit(request, request.params.id)
      return reply.send({ data: claim })
    },
  })

  // =========================================================================
  // Mark Under Review
  // WRITE - Corporate only
  // =========================================================================
  app.post<{ Params: { id: string } }>('/:id/review', {
    preHandler: [requireCorporate()],
    handler: async (request, reply) => {
      const claim = await service.markUnderReview(request, request.params.id)
      return reply.send({ data: claim })
    },
  })

  // =========================================================================
  // Resolve Claim (Approve/Deny)
  // WRITE - Corporate only
  // =========================================================================
  app.post<{ Params: { id: string } }>('/:id/resolve', {
    preHandler: [requireCorporate()],
    handler: async (request, reply) => {
      const data = resolveFIClaimV2Schema.parse(request.body)
      const claim = await service.resolve(request, request.params.id, data)
      return reply.send({ data: claim })
    },
  })

  // =========================================================================
  // Mark as Paid
  // WRITE - Corporate only
  // =========================================================================
  app.post<{ Params: { id: string } }>('/:id/mark-paid', {
    preHandler: [requireCorporate()],
    handler: async (request, reply) => {
      const data = markClaimPaidV2Schema.parse(request.body)
      const claim = await service.markPaid(request, request.params.id, data)
      return reply.send({ data: claim })
    },
  })

  // =========================================================================
  // Generate Public Link for Existing Claim
  // WRITE - Corporate only
  // =========================================================================
  app.post<{ Params: { id: string } }>('/:id/generate-link', {
    preHandler: [requireCorporate()],
    handler: async (request, reply) => {
      const result = await service.generateLinkForClaim(request, request.params.id)
      return reply.send({ data: result })
    },
  })

  // =========================================================================
  // Send Claim Form via Email
  // WRITE - Corporate only
  // =========================================================================
  app.post<{ Params: { id: string } }>('/:id/send-form', {
    preHandler: [requireCorporate()],
    handler: async (request, reply) => {
      const data = sendClaimFormSchema.parse(request.body)
      const result = await service.sendClaimForm(request, request.params.id, data)
      return reply.send({ data: result })
    },
  })
}
