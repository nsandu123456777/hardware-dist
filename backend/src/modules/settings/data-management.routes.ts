import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { authenticate } from '../../middleware/authenticate.js'
import * as dataManagementService from './data-management.service.js'
import * as storageService from '../../services/storage.service.js'

const exportSchema = z.object({
  entities: z.array(z.enum(['contacts', 'companies', 'deals', 'activities', 'invoices', 'quotes', 'products'])).min(1),
  format: z.enum(['json', 'csv']),
  dateRange: z
    .object({
      start: z.string().datetime(),
      end: z.string().datetime(),
    })
    .optional(),
  includeDeleted: z.boolean().optional(),
})

const importSchema = z.object({
  entity: z.enum(['contacts', 'companies', 'products']),
  data: z.array(z.record(z.unknown())),
})

const gdprRequestSchema = z.object({
  email: z.string().email(),
})

export default async function dataManagementRoutes(app: FastifyInstance) {
  app.addHook('preHandler', authenticate)

  // ============================================
  // STORAGE HEALTH CHECK
  // ============================================

  app.get('/storage/health', async (request, reply) => {
    try {
      const isConfigured = storageService.isStorageConfigured()

      if (!isConfigured) {
        return reply.status(503).send({
          success: false,
          status: 'unavailable',
          message: 'Storage is not configured',
        })
      }

      // Try to list files to verify connection
      // This will throw if credentials are invalid or bucket doesn't exist
      await storageService.listFiles('health-check', { limit: 1 })

      return reply.send({
        success: true,
        status: 'healthy',
        provider: 'supabase',
        bucket: process.env.STORAGE_BUCKET || 'zorah-files',
      })
    } catch (error) {
      return reply.status(503).send({
        success: false,
        status: 'unhealthy',
        error: error instanceof Error ? error.message : 'Unknown error',
      })
    }
  })

  // ============================================
  // EXPORT
  // ============================================

  // Create export (returns job)
  app.post('/exports', async (request, reply) => {
    const input = exportSchema.parse(request.body)
    const job = await dataManagementService.createExportJob(request.tenantId!, request.userId!, {
      ...input,
      dateRange: input.dateRange
        ? {
            start: new Date(input.dateRange.start),
            end: new Date(input.dateRange.end),
          }
        : undefined,
    })

    return reply.status(201).send({
      success: true,
      data: {
        jobId: job.id,
        status: job.status,
        totalRecords: job.totalRecords,
        // Include URL if sync export completed
        downloadUrl: job.fileUrl || undefined,
      },
    })
  })

  // Get job status (for polling)
  app.get('/exports/:jobId', async (request, reply) => {
    const { jobId } = request.params as { jobId: string }

    const job = await dataManagementService.getExportJob(jobId, request.tenantId!)

    if (!job) {
      return reply.status(404).send({
        success: false,
        error: 'Export job not found',
      })
    }

    const progress = job.totalRecords ? Math.round((job.processedRecords / job.totalRecords) * 100) : 0

    return reply.send({
      success: true,
      data: {
        jobId: job.id,
        status: job.status,
        totalRecords: job.totalRecords,
        processedRecords: job.processedRecords,
        progress,
        downloadUrl: job.fileUrl || undefined,
        error: job.error || undefined,
        expiresAt: job.expiresAt?.toISOString(),
      },
    })
  })

  // List export history
  app.get('/exports', async (request) => {
    const jobs = await dataManagementService.getExportHistory(request.tenantId!, request.userId!)

    return { success: true, data: { exports: jobs } }
  })

  // ============================================
  // IMPORT
  // ============================================

  app.post('/imports', async (request) => {
    const { entity, data } = importSchema.parse(request.body)

    let result: dataManagementService.ImportResult

    switch (entity) {
      case 'contacts':
        result = await dataManagementService.importContacts(request.tenantId!, request.userId!, data)
        break
      // Companies import removed - Automotive separation (Feb 2026)
      default:
        throw new Error(`Import not supported for entity: ${entity}`)
    }

    return { success: result.success, data: result }
  })

  // ============================================
  // GDPR
  // ============================================

  app.post('/gdpr/access', async (request, reply) => {
    const { email } = gdprRequestSchema.parse(request.body)
    const data = await dataManagementService.getContactDataForGdpr(request.tenantId!, email)

    if (!data) {
      return reply.status(404).send({
        success: false,
        error: 'No data found for this email address',
      })
    }

    return { success: true, data }
  })

  app.post('/gdpr/delete', async (request, reply) => {
    const { email } = gdprRequestSchema.parse(request.body)
    const result = await dataManagementService.anonymizeContact(request.tenantId!, email)

    if (!result.success) {
      return reply.status(404).send({
        success: false,
        error: result.message,
      })
    }

    return { success: true, message: result.message }
  })

  app.get('/gdpr/retention-stats', async (request) => {
    const stats = await dataManagementService.getDataRetentionStats(request.tenantId!)
    return { success: true, data: stats }
  })
}
