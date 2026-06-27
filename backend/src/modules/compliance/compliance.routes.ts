/**
 * Compliance Management Routes
 *
 * Protected routes for managing POPIA/GDPR compliance:
 * - Suppression list management
 * - Consent management
 * - Data Subject Requests (DSR)
 * - Bulk compliance operations
 * - POPIA compliance dashboard and analytics
 * - Compliance audit logs
 */

import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify'
import { z } from 'zod'
import { suppressionService } from './suppression.service.js'
import { consentService } from './consent.service.js'
import { popiaComplianceService } from './popia.service.js'
import { dsrService } from './dsr.service.js'
import { bulkComplianceService } from './bulk-compliance.service.js'
import { authenticate } from '../../middleware/authenticate.js'
import { success, badRequest, notFound, serverError } from '../../utils/response.js'
import type {
  SuppressionReason,
  DataSubjectRequestType,
  DataSubjectRequestStatus,
  DataSubjectRequestPriority,
} from '../../generated/prisma/client.js'

// ============================================================================
// VALIDATION SCHEMAS
// ============================================================================

// Suppression schemas
const addSuppressionSchema = z.object({
  email: z.string().email('Valid email is required'),
  reason: z.enum(['unsubscribed', 'hard_bounce', 'soft_bounce_limit', 'complaint', 'manual', 'invalid_email']),
  source: z.string().optional(),
})

const bulkSuppressionSchema = z.object({
  emails: z.array(z.string().email()).min(1, 'At least one email is required'),
  reason: z.enum(['unsubscribed', 'hard_bounce', 'soft_bounce_limit', 'complaint', 'manual', 'invalid_email']),
})

// Consent schemas
const grantConsentSchema = z.object({
  source: z.string().optional().default('admin'),
})

const revokeConsentSchema = z.object({
  reason: z.string().optional(),
})

const bulkConsentSchema = z.object({
  contactIds: z.array(z.string().uuid()).min(1, 'At least one contact ID is required'),
  action: z.enum(['grant', 'revoke']),
  consentType: z.enum(['email', 'sms', 'call']).default('email'),
  source: z.string().optional().default('admin'),
  reason: z.string().optional(),
})

// DSR schemas
const createDSRSchema = z.object({
  contactId: z.string().uuid(),
  requestType: z.enum(['access', 'rectification', 'deletion', 'portability', 'restriction', 'objection']),
  requestSource: z.string(),
  requestMethod: z.string().optional(),
  requesterName: z.string().optional(),
  requesterEmail: z.string().email().optional(),
  requesterPhone: z.string().optional(),
  priority: z.enum(['low', 'normal', 'high', 'urgent']).optional(),
  internalNotes: z.string().optional(),
})

const updateDSRSchema = z.object({
  status: z.enum(['pending', 'verifying', 'processing', 'completed', 'rejected', 'cancelled']).optional(),
  priority: z.enum(['low', 'normal', 'high', 'urgent']).optional(),
  assignedTo: z.string().uuid().nullable().optional(),
  internalNotes: z.string().optional(),
  responseNotes: z.string().optional(),
  rejectionReason: z.string().optional(),
})

const verifyIdentitySchema = z.object({
  verificationMethod: z.string(),
})

const completeAccessSchema = z.object({
  exportFormat: z.enum(['json', 'csv', 'pdf']),
  exportUrl: z.string().url(),
  exportExpiresAt: z.string().datetime(),
  responseNotes: z.string().optional(),
})

const completeRectificationSchema = z.object({
  rectificationDetails: z.record(
    z.object({
      old: z.unknown().optional(),
      new: z.unknown().optional(),
    })
  ),
  responseNotes: z.string().optional(),
})

const completeDeletionSchema = z.object({
  deletionScope: z.object({
    contacts: z.boolean().optional(),
    deals: z.boolean().optional(),
    activities: z.boolean().optional(),
    quotes: z.boolean().optional(),
    invoices: z.boolean().optional(),
    consentLogs: z.boolean().optional(),
    financeApplications: z.boolean().optional(),
    testDrives: z.boolean().optional(),
    tradeIns: z.boolean().optional(),
  }),
  deletionDetails: z.string().optional(),
  responseNotes: z.string().optional(),
})

// Bulk operations schemas
const bulkAnonymizeSchema = z.object({
  contactIds: z.array(z.string().uuid()).min(1, 'At least one contact ID is required'),
  preserveDeals: z.boolean().optional().default(true),
  reason: z.string(),
})

const bulkDeleteSchema = z.object({
  contactIds: z.array(z.string().uuid()).min(1, 'At least one contact ID is required'),
  deleteDeals: z.boolean().optional().default(false),
  deleteActivities: z.boolean().optional().default(true),
  reason: z.string(),
})

const exportReportSchema = z.object({
  includeConsent: z.boolean().optional().default(true),
  includeConsentLogs: z.boolean().optional().default(false),
  includeDataQuality: z.boolean().optional().default(true),
  includeRetention: z.boolean().optional().default(true),
  includeSpecialPI: z.boolean().optional().default(true),
  branchId: z.string().optional(),
  format: z.enum(['json', 'csv']).optional().default('json'),
})

// ============================================================================
// ROUTES
// ============================================================================

export async function complianceRoutes(app: FastifyInstance) {
  // All routes require authentication
  app.addHook('preHandler', authenticate)

  // ==========================================
  // Suppression List Routes
  // ==========================================

  app.get(
    '/suppression',
    async (
      request: FastifyRequest<{ Querystring: { reason?: string; limit?: string; offset?: string } }>,
      reply: FastifyReply
    ) => {
      const tenantId = request.tenant!.id
      const { reason, limit = '100', offset = '0' } = request.query

      const result = await suppressionService.list(tenantId, {
        reason: reason as SuppressionReason | undefined,
        limit: parseInt(limit),
        offset: parseInt(offset),
      })

      return success(reply, result)
    }
  )

  app.get('/suppression/stats', async (request: FastifyRequest, reply: FastifyReply) => {
    const tenantId = request.tenant!.id
    const stats = await suppressionService.getStats(tenantId)
    return success(reply, stats)
  })

  app.get(
    '/suppression/check/:email',
    async (request: FastifyRequest<{ Params: { email: string } }>, reply: FastifyReply) => {
      const tenantId = request.tenant!.id
      const { email } = request.params

      const isSuppressed = await suppressionService.isEmailSuppressed(tenantId, email)
      return success(reply, { email, isSuppressed })
    }
  )

  app.post(
    '/suppression',
    async (request: FastifyRequest<{ Body: z.infer<typeof addSuppressionSchema> }>, reply: FastifyReply) => {
      const tenantId = request.tenant!.id

      const parseResult = addSuppressionSchema.safeParse(request.body)
      if (!parseResult.success) {
        return badRequest(reply, 'Validation failed', parseResult.error.format())
      }

      const { email, reason, source } = parseResult.data

      const entry = await suppressionService.add({
        tenantId,
        email,
        reason: reason as SuppressionReason,
        source: source || 'manual',
      })

      return success(reply, entry)
    }
  )

  app.post(
    '/suppression/bulk',
    async (request: FastifyRequest<{ Body: z.infer<typeof bulkSuppressionSchema> }>, reply: FastifyReply) => {
      const tenantId = request.tenant!.id

      const parseResult = bulkSuppressionSchema.safeParse(request.body)
      if (!parseResult.success) {
        return badRequest(reply, 'Validation failed', parseResult.error.format())
      }

      const { emails, reason } = parseResult.data

      const result = await suppressionService.bulkAdd(tenantId, emails, reason as SuppressionReason, 'bulk_import')

      return success(reply, result)
    }
  )

  app.delete(
    '/suppression/:email',
    async (request: FastifyRequest<{ Params: { email: string } }>, reply: FastifyReply) => {
      const tenantId = request.tenant!.id
      const { email } = request.params

      await suppressionService.remove(tenantId, email)
      return success(reply, { success: true, email })
    }
  )

  // ==========================================
  // Consent Management Routes
  // ==========================================

  app.get('/consent/stats', async (request: FastifyRequest, reply: FastifyReply) => {
    const tenantId = request.tenant!.id
    const stats = await consentService.getStats(tenantId)
    return success(reply, stats)
  })

  app.get(
    '/contacts/:contactId/can-send',
    async (request: FastifyRequest<{ Params: { contactId: string } }>, reply: FastifyReply) => {
      const tenantId = request.tenant!.id
      const { contactId } = request.params

      const result = await consentService.canSendEmail(tenantId, contactId)
      return success(reply, result)
    }
  )

  app.get(
    '/contacts/:contactId/consent-history',
    async (request: FastifyRequest<{ Params: { contactId: string } }>, reply: FastifyReply) => {
      const tenantId = request.tenant!.id
      const { contactId } = request.params

      const history = await consentService.getConsentHistory(tenantId, contactId)
      return success(reply, { history })
    }
  )

  app.post(
    '/contacts/:contactId/consent',
    async (
      request: FastifyRequest<{ Params: { contactId: string }; Body: z.infer<typeof grantConsentSchema> }>,
      reply: FastifyReply
    ) => {
      const tenantId = request.tenant!.id
      const userId = request.user!.userId
      const { contactId } = request.params

      const parseResult = grantConsentSchema.safeParse(request.body || {})
      if (!parseResult.success) {
        return badRequest(reply, 'Validation failed', parseResult.error.format())
      }

      const { source } = parseResult.data

      await consentService.grantEmailConsent({
        tenantId,
        contactId,
        source,
        userId,
        ipAddress: request.ip,
      })

      return success(reply, { success: true })
    }
  )

  app.delete(
    '/contacts/:contactId/consent',
    async (
      request: FastifyRequest<{ Params: { contactId: string }; Body?: z.infer<typeof revokeConsentSchema> }>,
      reply: FastifyReply
    ) => {
      const tenantId = request.tenant!.id
      const { contactId } = request.params
      const body = request.body as z.infer<typeof revokeConsentSchema> | undefined

      await consentService.revokeEmailConsent({
        tenantId,
        contactId,
        reason: body?.reason,
        source: 'admin',
        ipAddress: request.ip,
      })

      return success(reply, { success: true })
    }
  )

  // Bulk consent operations
  app.post(
    '/consent/bulk',
    async (request: FastifyRequest<{ Body: z.infer<typeof bulkConsentSchema> }>, reply: FastifyReply) => {
      const tenantId = request.tenant!.id
      const userId = request.user!.userId

      const parseResult = bulkConsentSchema.safeParse(request.body)
      if (!parseResult.success) {
        return badRequest(reply, 'Validation failed', parseResult.error.format())
      }

      const result = await bulkComplianceService.bulkUpdateConsent(tenantId, parseResult.data, userId, request.ip)

      return success(reply, result)
    }
  )

  // Legacy bulk grant endpoint (for backwards compatibility)
  app.post(
    '/consent/bulk-grant',
    async (request: FastifyRequest<{ Body: { contactIds: string[]; source?: string } }>, reply: FastifyReply) => {
      const tenantId = request.tenant!.id
      const userId = request.user!.userId
      const { contactIds, source = 'admin' } = request.body

      const result = await consentService.bulkGrantConsent(tenantId, contactIds, source, userId)

      return success(reply, result)
    }
  )

  // ==========================================
  // Data Subject Request (DSR) Routes
  // ==========================================

  // List DSRs
  app.get(
    '/dsr',
    async (
      request: FastifyRequest<{
        Querystring: {
          status?: DataSubjectRequestStatus
          requestType?: DataSubjectRequestType
          assignedTo?: string
          overdueOnly?: string
          page?: string
          limit?: string
        }
      }>,
      reply: FastifyReply
    ) => {
      const tenantId = request.tenant!.id
      const { status, requestType, assignedTo, overdueOnly, page = '1', limit = '20' } = request.query

      const result = await dsrService.list(tenantId, {
        status,
        requestType,
        assignedTo,
        overdueOnly: overdueOnly === 'true',
        page: parseInt(page),
        limit: parseInt(limit),
      })

      return success(reply, result)
    }
  )

  // Get DSR metrics
  app.get('/dsr/metrics', async (request: FastifyRequest, reply: FastifyReply) => {
    const tenantId = request.tenant!.id
    const metrics = await dsrService.getMetrics(tenantId)
    return success(reply, metrics)
  })

  // Get recent DSRs
  app.get('/dsr/recent', async (request: FastifyRequest<{ Querystring: { limit?: string } }>, reply: FastifyReply) => {
    const tenantId = request.tenant!.id
    const limit = parseInt(request.query.limit || '10')
    const requests = await dsrService.getRecentRequests(tenantId, limit)
    return success(reply, requests)
  })

  // Create DSR
  app.post('/dsr', async (request: FastifyRequest<{ Body: z.infer<typeof createDSRSchema> }>, reply: FastifyReply) => {
    const tenantId = request.tenant!.id
    const userId = request.user!.userId

    const parseResult = createDSRSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    try {
      const dsr = await dsrService.create({
        tenantId,
        ...parseResult.data,
        createdBy: userId,
      })

      return success(reply, dsr)
    } catch (error) {
      return serverError(reply, (error as Error).message)
    }
  })

  // Get DSR by ID
  app.get('/dsr/:id', async (request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
    const tenantId = request.tenant!.id
    const { id } = request.params

    const dsr = await dsrService.getById(tenantId, id)

    if (!dsr) {
      return notFound(reply, 'Data Subject Request not found')
    }

    return success(reply, dsr)
  })

  // Update DSR
  app.patch(
    '/dsr/:id',
    async (
      request: FastifyRequest<{ Params: { id: string }; Body: z.infer<typeof updateDSRSchema> }>,
      reply: FastifyReply
    ) => {
      const tenantId = request.tenant!.id
      const userId = request.user!.userId
      const { id } = request.params

      const parseResult = updateDSRSchema.safeParse(request.body)
      if (!parseResult.success) {
        return badRequest(reply, 'Validation failed', parseResult.error.format())
      }

      try {
        const dsr = await dsrService.update(tenantId, id, parseResult.data, userId)
        return success(reply, dsr)
      } catch (error) {
        return serverError(reply, (error as Error).message)
      }
    }
  )

  // Verify DSR identity
  app.post(
    '/dsr/:id/verify',
    async (
      request: FastifyRequest<{ Params: { id: string }; Body: z.infer<typeof verifyIdentitySchema> }>,
      reply: FastifyReply
    ) => {
      const tenantId = request.tenant!.id
      const userId = request.user!.userId
      const { id } = request.params

      const parseResult = verifyIdentitySchema.safeParse(request.body)
      if (!parseResult.success) {
        return badRequest(reply, 'Validation failed', parseResult.error.format())
      }

      try {
        const dsr = await dsrService.verifyIdentity(tenantId, id, {
          ...parseResult.data,
          verifiedBy: userId,
        })
        return success(reply, dsr)
      } catch (error) {
        return serverError(reply, (error as Error).message)
      }
    }
  )

  // Complete access request
  app.post(
    '/dsr/:id/complete-access',
    async (
      request: FastifyRequest<{ Params: { id: string }; Body: z.infer<typeof completeAccessSchema> }>,
      reply: FastifyReply
    ) => {
      const tenantId = request.tenant!.id
      const userId = request.user!.userId
      const { id } = request.params

      const parseResult = completeAccessSchema.safeParse(request.body)
      if (!parseResult.success) {
        return badRequest(reply, 'Validation failed', parseResult.error.format())
      }

      try {
        const dsr = await dsrService.completeAccessRequest(tenantId, id, {
          ...parseResult.data,
          exportExpiresAt: new Date(parseResult.data.exportExpiresAt),
          completedBy: userId,
        })
        return success(reply, dsr)
      } catch (error) {
        return serverError(reply, (error as Error).message)
      }
    }
  )

  // Complete rectification request
  app.post(
    '/dsr/:id/complete-rectification',
    async (
      request: FastifyRequest<{ Params: { id: string }; Body: z.infer<typeof completeRectificationSchema> }>,
      reply: FastifyReply
    ) => {
      const tenantId = request.tenant!.id
      const userId = request.user!.userId
      const { id } = request.params

      const parseResult = completeRectificationSchema.safeParse(request.body)
      if (!parseResult.success) {
        return badRequest(reply, 'Validation failed', parseResult.error.format())
      }

      try {
        const dsr = await dsrService.completeRectificationRequest(tenantId, id, {
          rectificationDetails: parseResult.data.rectificationDetails as Record<string, { old: unknown; new: unknown }>,
          responseNotes: parseResult.data.responseNotes,
          completedBy: userId,
        })
        return success(reply, dsr)
      } catch (error) {
        return serverError(reply, (error as Error).message)
      }
    }
  )

  // Complete deletion request
  app.post(
    '/dsr/:id/complete-deletion',
    async (
      request: FastifyRequest<{ Params: { id: string }; Body: z.infer<typeof completeDeletionSchema> }>,
      reply: FastifyReply
    ) => {
      const tenantId = request.tenant!.id
      const userId = request.user!.userId
      const { id } = request.params

      const parseResult = completeDeletionSchema.safeParse(request.body)
      if (!parseResult.success) {
        return badRequest(reply, 'Validation failed', parseResult.error.format())
      }

      try {
        const dsr = await dsrService.completeDeletionRequest(tenantId, id, {
          ...parseResult.data,
          completedBy: userId,
        })
        return success(reply, dsr)
      } catch (error) {
        return serverError(reply, (error as Error).message)
      }
    }
  )

  // Generate contact export for DSR
  app.get(
    '/dsr/export/:contactId',
    async (
      request: FastifyRequest<{ Params: { contactId: string }; Querystring: { format?: 'json' | 'csv' } }>,
      reply: FastifyReply
    ) => {
      const tenantId = request.tenant!.id
      const { contactId } = request.params
      const format = request.query.format || 'json'

      try {
        const exportData = await dsrService.generateContactExport(tenantId, contactId, format)
        return success(reply, { data: exportData, format })
      } catch (error) {
        return serverError(reply, (error as Error).message)
      }
    }
  )

  // ==========================================
  // Bulk Compliance Operations
  // ==========================================

  // Bulk anonymize contacts
  app.post(
    '/bulk/anonymize',
    async (request: FastifyRequest<{ Body: z.infer<typeof bulkAnonymizeSchema> }>, reply: FastifyReply) => {
      const tenantId = request.tenant!.id
      const userId = request.user!.userId

      const parseResult = bulkAnonymizeSchema.safeParse(request.body)
      if (!parseResult.success) {
        return badRequest(reply, 'Validation failed', parseResult.error.format())
      }

      try {
        const result = await bulkComplianceService.bulkAnonymize(tenantId, parseResult.data, userId, request.ip)
        return success(reply, result)
      } catch (error) {
        return serverError(reply, (error as Error).message)
      }
    }
  )

  // Bulk delete contacts
  app.post(
    '/bulk/delete',
    async (request: FastifyRequest<{ Body: z.infer<typeof bulkDeleteSchema> }>, reply: FastifyReply) => {
      const tenantId = request.tenant!.id
      const userId = request.user!.userId

      const parseResult = bulkDeleteSchema.safeParse(request.body)
      if (!parseResult.success) {
        return badRequest(reply, 'Validation failed', parseResult.error.format())
      }

      try {
        const result = await bulkComplianceService.bulkDelete(tenantId, parseResult.data, userId, request.ip)
        return success(reply, result)
      } catch (error) {
        return serverError(reply, (error as Error).message)
      }
    }
  )

  // Export compliance report
  app.post(
    '/export/report',
    async (request: FastifyRequest<{ Body: z.infer<typeof exportReportSchema> }>, reply: FastifyReply) => {
      const tenantId = request.tenant!.id

      const parseResult = exportReportSchema.safeParse(request.body || {})
      if (!parseResult.success) {
        return badRequest(reply, 'Validation failed', parseResult.error.format())
      }

      try {
        const report = await bulkComplianceService.exportComplianceReport(tenantId, parseResult.data)
        return success(reply, report)
      } catch (error) {
        return serverError(reply, (error as Error).message)
      }
    }
  )

  // Get compliance action logs
  app.get(
    '/audit-logs',
    async (
      request: FastifyRequest<{
        Querystring: {
          actionType?: string
          entityType?: string
          performedBy?: string
          startDate?: string
          endDate?: string
          page?: string
          limit?: string
        }
      }>,
      reply: FastifyReply
    ) => {
      const tenantId = request.tenant!.id
      const { actionType, entityType, performedBy, startDate, endDate, page = '1', limit = '50' } = request.query

      const result = await bulkComplianceService.getComplianceActionLogs(tenantId, {
        actionType,
        entityType,
        performedBy,
        startDate: startDate ? new Date(startDate) : undefined,
        endDate: endDate ? new Date(endDate) : undefined,
        page: parseInt(page),
        limit: parseInt(limit),
      })

      return success(reply, result)
    }
  )

  // ==========================================
  // POPIA Compliance Dashboard Routes
  // ==========================================

  app.get(
    '/popia/dashboard',
    async (request: FastifyRequest<{ Querystring: { branchId?: string } }>, reply: FastifyReply) => {
      const tenantId = request.tenant!.id
      const { branchId } = request.query

      const dashboard = await popiaComplianceService.getDashboard(tenantId, branchId)
      return success(reply, dashboard)
    }
  )

  app.get(
    '/popia/review/:type',
    async (
      request: FastifyRequest<{
        Params: { type: 'stale' | 'no_consent' | 'duplicates' | 'bounced' }
        Querystring: { page?: string; limit?: string }
      }>,
      reply: FastifyReply
    ) => {
      const tenantId = request.tenant!.id
      const { type } = request.params
      const page = parseInt(request.query.page || '1')
      const limit = parseInt(request.query.limit || '20')

      const result = await popiaComplianceService.getContactsForReview(tenantId, type, page, limit)
      return success(reply, result)
    }
  )
}

export default complianceRoutes
