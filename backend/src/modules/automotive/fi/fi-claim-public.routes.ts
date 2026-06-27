import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify'
import rateLimit from '@fastify/rate-limit'
import { FIClaimV2Service } from './fi-claim-v2.service.js'
import { FIClaimDocumentService } from './fi-claim-document.service.js'
import { publicUpdateFIClaimSchema } from './fi-claim-v2.schema.js'
import { uploadDocumentUrlSchema, confirmDocumentUploadSchema } from './fi-claim-document.schema.js'
import { prisma } from '../../../config/index.js'

const claimService = new FIClaimV2Service()
const documentService = new FIClaimDocumentService()

/**
 * Public F&I Claims routes - NO AUTHENTICATION REQUIRED
 * These routes are for customers to submit claims via unique links
 */
export async function registerPublicFIClaimRoutes(app: FastifyInstance) {
  // Rate limiting for public endpoints
  await app.register(rateLimit, {
    max: 30,
    timeWindow: '1 minute',
    keyGenerator: (request: FastifyRequest) => {
      return `fi-claims:public:${request.ip}`
    },
  })

  // =========================================================================
  // Get Branches for Tenant (for branch selection dropdown)
  // =========================================================================
  app.get(
    '/:tenantSlug/branches',
    async (request: FastifyRequest<{ Params: { tenantSlug: string } }>, reply: FastifyReply) => {
      const tenant = await prisma.tenant.findFirst({
        where: { slug: request.params.tenantSlug },
        select: { id: true },
      })

      if (!tenant) {
        return reply.status(404).send({ error: 'Tenant not found' })
      }

      const branches = await prisma.branch.findMany({
        where: { tenantId: tenant.id, deletedAt: null, isActive: true },
        select: {
          id: true,
          name: true,
          code: true,
          city: true,
          province: true,
        },
        orderBy: { name: 'asc' },
      })

      return reply.send({ data: branches })
    }
  )

  // =========================================================================
  // Get Claim by Token
  // =========================================================================
  app.get(
    '/:tenantSlug/:claimToken',
    async (request: FastifyRequest<{ Params: { tenantSlug: string; claimToken: string } }>, reply: FastifyReply) => {
      const claim = await claimService.getByToken(request.params.tenantSlug, request.params.claimToken)
      return reply.send({ data: claim })
    }
  )

  // =========================================================================
  // Update Draft Claim
  // =========================================================================
  app.patch(
    '/:claimToken',
    {
      config: {
        rateLimit: {
          max: 20,
          timeWindow: '1 minute',
        },
      },
    },
    async (request: FastifyRequest<{ Params: { claimToken: string } }>, reply: FastifyReply) => {
      const data = publicUpdateFIClaimSchema.parse(request.body)
      const claim = await claimService.updatePublicClaim(request.params.claimToken, data)
      return reply.send({ data: claim })
    }
  )

  // =========================================================================
  // Submit Claim (move from DRAFT to SUBMITTED)
  // =========================================================================
  app.post(
    '/:claimToken/submit',
    {
      config: {
        rateLimit: {
          max: 5,
          timeWindow: '1 hour',
        },
      },
    },
    async (request: FastifyRequest<{ Params: { claimToken: string } }>, reply: FastifyReply) => {
      const claim = await claimService.submitPublicClaim(request.params.claimToken)
      return reply.send({ data: claim })
    }
  )

  // =========================================================================
  // Get Document Upload URL
  // =========================================================================
  app.post(
    '/:claimToken/documents/upload-url',
    async (request: FastifyRequest<{ Params: { claimToken: string } }>, reply: FastifyReply) => {
      const data = uploadDocumentUrlSchema.parse(request.body)
      const result = await documentService.getPublicUploadUrl(request.params.claimToken, data)
      return reply.send({ data: result })
    }
  )

  // =========================================================================
  // Confirm Document Upload
  // =========================================================================
  app.post(
    '/:claimToken/documents/confirm',
    async (request: FastifyRequest<{ Params: { claimToken: string } }>, reply: FastifyReply) => {
      const data = confirmDocumentUploadSchema.parse(request.body)
      const document = await documentService.confirmPublicUpload(request.params.claimToken, data)
      return reply.status(201).send({ data: document })
    }
  )

  // =========================================================================
  // List Documents
  // =========================================================================
  app.get(
    '/:claimToken/documents',
    async (request: FastifyRequest<{ Params: { claimToken: string } }>, reply: FastifyReply) => {
      const documents = await documentService.listByClaimToken(request.params.claimToken)
      return reply.send({ data: documents })
    }
  )

  // =========================================================================
  // Delete Document (public)
  // =========================================================================
  app.delete(
    '/:claimToken/documents/:documentId',
    async (request: FastifyRequest<{ Params: { claimToken: string; documentId: string } }>, reply: FastifyReply) => {
      await documentService.deletePublicDocument(request.params.claimToken, request.params.documentId)
      return reply.status(204).send()
    }
  )
}
