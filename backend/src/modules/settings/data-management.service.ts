import { prisma } from '../../config/database.js'
import crypto from 'crypto'
import * as storageService from '../../services/storage.service.js'
import { generateExportStream, countRecordsForExport } from './export-stream.service.js'
import type { ExportJob as PrismaExportJob } from '../../generated/prisma/client.js'

// ============================================
// DATA EXPORT
// ============================================

const SYNC_THRESHOLD = 1000 // Records above this use async
const MAX_EXPORT_RECORDS = 100000
const SIGNED_URL_EXPIRY_HOURS = 24
const RATE_LIMIT_WINDOW_HOURS = 1
const MAX_EXPORTS_PER_WINDOW = 5

export type ExportFormat = 'json' | 'csv'
export type ExportEntity = 'contacts' | 'companies' | 'deals' | 'activities' | 'invoices' | 'quotes' | 'products'

export interface ExportRequest {
  entities: ExportEntity[]
  format: ExportFormat
  dateRange?: {
    start: Date
    end: Date
  }
  includeDeleted?: boolean
  filters?: Record<string, unknown>
}

/**
 * Check rate limit for exports
 */
async function checkRateLimit(userId: string): Promise<void> {
  const windowStart = new Date()
  windowStart.setHours(windowStart.getHours() - RATE_LIMIT_WINDOW_HOURS)

  const recentExports = await prisma.exportJob.count({
    where: {
      userId,
      createdAt: { gte: windowStart },
    },
  })

  if (recentExports >= MAX_EXPORTS_PER_WINDOW) {
    throw new Error(
      `Export rate limit exceeded. Maximum ${MAX_EXPORTS_PER_WINDOW} exports per hour. ` +
        `Please wait before creating another export.`
    )
  }
}

/**
 * Create an export job and process it (sync or async depending on size)
 */
export async function createExportJob(
  tenantId: string,
  userId: string,
  request: ExportRequest
): Promise<PrismaExportJob> {
  // Check rate limit first
  await checkRateLimit(userId)

  // Count records to determine sync vs async
  const recordCount = await countRecordsForExport(tenantId, request.entities, request.filters)

  if (recordCount > MAX_EXPORT_RECORDS) {
    throw new Error(
      `Export limit is ${MAX_EXPORT_RECORDS} records. Your export has ${recordCount} records. Please apply filters to reduce the dataset.`
    )
  }

  // Create job record
  const job = await prisma.exportJob.create({
    data: {
      tenantId,
      userId,
      format: request.format,
      entities: request.entities,
      filters: (request.filters || {}) as any,
      totalRecords: recordCount,
      status: recordCount <= SYNC_THRESHOLD ? 'processing' : 'pending',
    },
  })

  if (recordCount <= SYNC_THRESHOLD) {
    // Sync export - process immediately
    await processExport(job.id)
    const updatedJob = await prisma.exportJob.findUnique({ where: { id: job.id } })
    return updatedJob!
  } else {
    // Async export - queue background job
    await queueExportJob(job.id)
    return job
  }
}

/**
 * Process an export job (sync or async)
 */
async function processExport(jobId: string): Promise<void> {
  const job = await prisma.exportJob.findUnique({ where: { id: jobId } })
  if (!job) throw new Error('Export job not found')

  try {
    // Update status
    await prisma.exportJob.update({
      where: { id: jobId },
      data: { status: 'processing', startedAt: new Date() },
    })

    // Generate file content
    const chunks: string[] = []
    let processedRecords = 0

    for (const entity of job.entities) {
      const stream = generateExportStream({
        tenantId: job.tenantId,
        entity,
        format: job.format as 'csv' | 'json',
        filters: job.filters as Record<string, unknown>,
      })

      for await (const chunk of stream) {
        chunks.push(chunk)
        processedRecords++

        // Update progress every 100 records
        if (processedRecords % 100 === 0) {
          await prisma.exportJob.update({
            where: { id: jobId },
            data: { processedRecords },
          })
        }
      }
    }

    const content = chunks.join('')
    const buffer = Buffer.from(content, 'utf-8')

    // Upload to GCS
    const filename = `export-${job.entities.join('-')}-${jobId}.${job.format}`
    const folder = `exports/${job.tenantId}/${new Date().toISOString().slice(0, 10)}`
    const contentType = job.format === 'csv' ? 'text/csv' : 'application/json'

    const uploadResult = await storageService.uploadFile(buffer, filename, contentType, folder)

    // Calculate expiry
    const expiresAt = new Date()
    expiresAt.setHours(expiresAt.getHours() + SIGNED_URL_EXPIRY_HOURS)

    // Update job with result
    await prisma.exportJob.update({
      where: { id: jobId },
      data: {
        status: 'completed',
        fileUrl: uploadResult.url,
        fileSize: buffer.length,
        processedRecords: job.totalRecords || 0,
        completedAt: new Date(),
        expiresAt,
      },
    })
  } catch (error) {
    // Update job with error
    await prisma.exportJob.update({
      where: { id: jobId },
      data: {
        status: 'failed',
        error: error instanceof Error ? error.message : 'Unknown error',
        completedAt: new Date(),
      },
    })
    throw error
  }
}

/**
 * Queue an export job for background processing
 * TODO: Replace with Cloud Tasks for production
 */
async function queueExportJob(jobId: string): Promise<void> {
  // For now, process in background using setImmediate
  // TODO: Replace with Cloud Tasks for production
  setImmediate(async () => {
    try {
      await processExport(jobId)
    } catch (error) {
      console.error('Background export failed:', error)
    }
  })
}

/**
 * Get an export job by ID (with tenant isolation)
 */
export async function getExportJob(jobId: string, tenantId: string): Promise<PrismaExportJob | null> {
  return prisma.exportJob.findFirst({
    where: {
      id: jobId,
      tenantId,
    },
  })
}

/**
 * Get export history for a user
 */
export async function getExportHistory(tenantId: string, userId: string): Promise<PrismaExportJob[]> {
  return prisma.exportJob.findMany({
    where: {
      tenantId,
      userId,
    },
    orderBy: { createdAt: 'desc' },
    take: 20,
  })
}

// ============================================
// DATA IMPORT
// ============================================

export type ImportEntity = 'contacts' | 'companies' | 'products'

export interface ImportResult {
  success: boolean
  totalRows: number
  imported: number
  skipped: number
  errors: Array<{ row: number; error: string }>
}

export async function importContacts(
  tenantId: string,
  userId: string,
  data: Array<Record<string, unknown>>
): Promise<ImportResult> {
  const result: ImportResult = {
    success: true,
    totalRows: data.length,
    imported: 0,
    skipped: 0,
    errors: [],
  }

  for (let i = 0; i < data.length; i++) {
    const row = data[i]
    try {
      // Required fields
      const email = row.email as string
      if (!email) {
        result.errors.push({ row: i + 1, error: 'Email is required' })
        result.skipped++
        continue
      }

      // Check for existing contact
      const existing = await prisma.contact.findFirst({
        where: { tenantId, email },
      })

      if (existing) {
        // Update existing
        await prisma.contact.update({
          where: { id: existing.id },
          data: {
            firstName: (row.firstName as string) || existing.firstName,
            lastName: (row.lastName as string) || existing.lastName,
            phone: (row.phone as string) || existing.phone,
            mobile: (row.mobile as string) || existing.mobile,
            jobTitle: (row.jobTitle as string) || existing.jobTitle,
          },
        })
      } else {
        // Create new
        await prisma.contact.create({
          data: {
            tenantId,
            ownerId: userId,
            createdBy: userId,
            email,
            firstName: (row.firstName as string) || '',
            lastName: (row.lastName as string) || '',
            phone: row.phone as string,
            mobile: row.mobile as string,
            jobTitle: row.jobTitle as string,
            source: 'import',
          },
        })
      }

      result.imported++
    } catch (error) {
      result.errors.push({
        row: i + 1,
        error: error instanceof Error ? error.message : 'Import failed',
      })
      result.skipped++
    }
  }

  result.success = result.errors.length === 0
  return result
}

export async function importCompanies(
  tenantId: string,
  userId: string,
  data: Array<Record<string, unknown>>
): Promise<ImportResult> {
  const result: ImportResult = {
    success: true,
    totalRows: data.length,
    imported: 0,
    skipped: 0,
    errors: [],
  }

  for (let i = 0; i < data.length; i++) {
    const row = data[i]
    try {
      const name = row.name as string
      if (!name) {
        result.errors.push({ row: i + 1, error: 'Company name is required' })
        result.skipped++
        continue
      }

      const existing = await prisma.company.findFirst({
        where: { tenantId, name },
      })

      if (existing) {
        await prisma.company.update({
          where: { id: existing.id },
          data: {
            website: (row.website as string) || existing.website,
            industry: (row.industry as string) || existing.industry,
            size: (row.size as string) || existing.size,
            phone: (row.phone as string) || existing.phone,
          },
        })
      } else {
        await prisma.company.create({
          data: {
            tenantId,
            ownerId: userId,
            createdBy: userId,
            name,
            website: row.website as string,
            industry: row.industry as string,
            size: row.size as string,
            phone: row.phone as string,
          },
        })
      }

      result.imported++
    } catch (error) {
      result.errors.push({
        row: i + 1,
        error: error instanceof Error ? error.message : 'Import failed',
      })
      result.skipped++
    }
  }

  result.success = result.errors.length === 0
  return result
}

// ============================================
// GDPR DATA MANAGEMENT
// ============================================

export interface DataSubjectRequest {
  id: string
  tenantId: string
  requestType: 'access' | 'deletion' | 'portability'
  subjectEmail: string
  status: 'pending' | 'processing' | 'completed' | 'rejected'
  requestedAt: Date
  completedAt: Date | null
  notes: string | null
}

export async function getContactDataForGdpr(tenantId: string, email: string): Promise<Record<string, unknown> | null> {
  const contact = await prisma.contact.findFirst({
    where: { tenantId, email },
    include: {
      // company relation removed - Automotive separation (Feb 2026)
      deals: true,
      activities: true,
      invoices: true,
      quotes: true,
      sequenceEnrollments: true,
    },
  })

  if (!contact) return null

  return {
    personalData: {
      firstName: contact.firstName,
      lastName: contact.lastName,
      email: contact.email,
      phone: contact.phone,
      mobile: contact.mobile,
      jobTitle: contact.jobTitle,
    },
    // company data removed - Automotive separation (Feb 2026)
    deals: contact.deals.map((d) => ({
      name: d.name,
      value: d.value,
      currency: d.currency,
      createdAt: d.createdAt,
    })),
    activities: contact.activities.map((a) => ({
      type: a.type,
      subject: a.subject,
      createdAt: a.createdAt,
    })),
    invoices: contact.invoices.map((i) => ({
      invoiceNumber: i.invoiceNumber,
      total: i.total,
      status: i.status,
      createdAt: i.createdAt,
    })),
    quotes: contact.quotes.map((q) => ({
      quoteNumber: q.quoteNumber,
      total: q.total,
      status: q.status,
      createdAt: q.createdAt,
    })),
    collectedAt: contact.createdAt,
    lastUpdatedAt: contact.updatedAt,
  }
}

export async function anonymizeContact(
  tenantId: string,
  email: string
): Promise<{ success: boolean; message: string }> {
  const contact = await prisma.contact.findFirst({
    where: { tenantId, email },
  })

  if (!contact) {
    return { success: false, message: 'Contact not found' }
  }

  // Anonymize personal data
  const anonymizedId = crypto.randomBytes(8).toString('hex')

  await prisma.contact.update({
    where: { id: contact.id },
    data: {
      firstName: 'Anonymized',
      lastName: anonymizedId,
      email: `anonymized-${anonymizedId}@deleted.local`,
      phone: null,
      mobile: null,
      jobTitle: null,
      addressLine1: null,
      addressLine2: null,
      city: null,
      state: null,
      country: null,
      postalCode: null,
      linkedinUrl: null,
      twitterHandle: null,
      customFields: {},
      deletedAt: new Date(),
    },
  })

  return { success: true, message: 'Contact data anonymized' }
}

export async function getDataRetentionStats(tenantId: string) {
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
  const ninetyDaysAgo = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000)
  const oneYearAgo = new Date(Date.now() - 365 * 24 * 60 * 60 * 1000)

  const [totalContacts, deletedContacts, inactiveContacts30d, inactiveContacts90d, oldContacts1y] = await Promise.all([
    prisma.contact.count({ where: { tenantId, deletedAt: null } }),
    prisma.contact.count({ where: { tenantId, deletedAt: { not: null } } }),
    prisma.contact.count({
      where: { tenantId, deletedAt: null, lastActivityAt: { lt: thirtyDaysAgo } },
    }),
    prisma.contact.count({
      where: { tenantId, deletedAt: null, lastActivityAt: { lt: ninetyDaysAgo } },
    }),
    prisma.contact.count({
      where: { tenantId, deletedAt: null, createdAt: { lt: oneYearAgo } },
    }),
  ])

  return {
    totalContacts,
    deletedContacts,
    inactiveContacts30d,
    inactiveContacts90d,
    oldContacts1y,
  }
}
