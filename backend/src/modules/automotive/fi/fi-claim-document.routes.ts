import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify'
import { FIClaimDocumentService } from './fi-claim-document.service.js'
import {
  uploadDocumentUrlSchema,
  confirmDocumentUploadSchema,
  updateDocumentSchema,
  reorderDocumentsSchema,
  listDocumentsQuerySchema,
} from './fi-claim-document.schema.js'
import { requireCorporate } from '../../../utils/branchAccess.js'

const service = new FIClaimDocumentService()

/**
 * F&I Claims Document Routes (Internal/Authenticated)
 *
 * Access Control:
 * - READ operations (list): All authenticated users, branch access checked in service
 * - WRITE operations (upload, delete, update, reorder): Corporate users only
 *
 * Note: Public document operations are in fi-claim-public.routes.ts
 */
export default async function fiClaimDocumentRoutes(app: FastifyInstance) {
  // =========================================================================
  // Get Upload URL
  // WRITE - Corporate only
  // =========================================================================
  app.post<{ Params: { claimId: string } }>('/:claimId/documents/upload-url', {
    preHandler: [requireCorporate()],
    handler: async (request, reply) => {
      const data = uploadDocumentUrlSchema.parse(request.body)
      const result = await service.getUploadUrl(request, request.params.claimId, data)
      return reply.send({ data: result })
    },
  })

  // =========================================================================
  // Confirm Upload
  // WRITE - Corporate only
  // =========================================================================
  app.post<{ Params: { claimId: string } }>('/:claimId/documents/confirm', {
    preHandler: [requireCorporate()],
    handler: async (request, reply) => {
      const data = confirmDocumentUploadSchema.parse(request.body)
      const document = await service.confirmUpload(request, request.params.claimId, data)
      return reply.status(201).send({ data: document })
    },
  })

  // =========================================================================
  // List Documents
  // READ - All users, branch access checked in service
  // =========================================================================
  app.get(
    '/:claimId/documents',
    async (request: FastifyRequest<{ Params: { claimId: string } }>, reply: FastifyReply) => {
      const query = listDocumentsQuerySchema.parse(request.query)
      const documents = await service.listByClaimId(request, request.params.claimId, query.category)
      return reply.send({ data: documents })
    }
  )

  // =========================================================================
  // Delete Document
  // WRITE - Corporate only
  // =========================================================================
  app.delete<{ Params: { claimId: string; documentId: string } }>('/:claimId/documents/:documentId', {
    preHandler: [requireCorporate()],
    handler: async (request, reply) => {
      await service.delete(request, request.params.claimId, request.params.documentId)
      return reply.status(204).send()
    },
  })

  // =========================================================================
  // Update Document Metadata
  // WRITE - Corporate only
  // =========================================================================
  app.patch<{ Params: { claimId: string; documentId: string } }>('/:claimId/documents/:documentId', {
    preHandler: [requireCorporate()],
    handler: async (request, reply) => {
      const data = updateDocumentSchema.parse(request.body)
      const document = await service.updateMetadata(request, request.params.claimId, request.params.documentId, data)
      return reply.send({ data: document })
    },
  })

  // =========================================================================
  // Reorder Documents
  // WRITE - Corporate only
  // =========================================================================
  app.patch<{ Params: { claimId: string } }>('/:claimId/documents/reorder', {
    preHandler: [requireCorporate()],
    handler: async (request, reply) => {
      const data = reorderDocumentsSchema.parse(request.body)
      await service.reorder(request, request.params.claimId, data)
      return reply.status(204).send()
    },
  })
}
