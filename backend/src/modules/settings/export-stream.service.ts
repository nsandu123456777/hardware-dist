import { prisma } from '../../config/database.js'

const BATCH_SIZE = 1000

interface StreamExportOptions {
  tenantId: string
  entity: string
  format: 'csv' | 'json'
  filters?: Record<string, unknown>
}

/**
 * Generator function for streaming records in batches
 * Uses Prisma cursor pagination to avoid loading all data into memory
 */
export async function* generateExportStream(options: StreamExportOptions) {
  const { tenantId, entity, format, filters } = options

  let cursor: string | undefined
  let isFirst = true

  // JSON array opening
  if (format === 'json') {
    yield '[\n'
  }

  while (true) {
    // Fetch batch with cursor pagination
    const batch = await fetchBatch(tenantId, entity, cursor, filters)

    if (batch.length === 0) break

    for (const record of batch) {
      if (format === 'csv') {
        // CSV row (header written separately on first row)
        if (isFirst) {
          // Write CSV header
          const headers = Object.keys(record).join(',')
          yield headers + '\n'
        }
        const values = Object.values(record).map(formatCsvValue).join(',')
        yield values + '\n'
        isFirst = false
      } else {
        // JSON with proper comma handling
        const prefix = isFirst ? '' : ',\n'
        isFirst = false
        yield prefix + '  ' + JSON.stringify(record)
      }
    }

    // Update cursor for next batch
    cursor = batch[batch.length - 1].id

    // If batch is smaller than limit, we're done
    if (batch.length < BATCH_SIZE) break
  }

  // JSON array closing
  if (format === 'json') {
    yield '\n]'
  }
}

/**
 * Fetch a batch of records using cursor pagination
 */
async function fetchBatch(
  tenantId: string,
  entity: string,
  cursor?: string,
  filters?: Record<string, unknown>
): Promise<any[]> {
  const model = getModelForEntity(entity)

  const whereClause: any = {
    tenantId,
    deletedAt: null,
    ...filters,
  }

  const results = await model.findMany({
    where: whereClause,
    take: BATCH_SIZE,
    skip: cursor ? 1 : 0,
    cursor: cursor ? { id: cursor } : undefined,
    orderBy: { id: 'asc' },
    select: getSelectFieldsForEntity(entity),
  })

  return results
}

/**
 * Get the Prisma model for a given entity name
 */
function getModelForEntity(entity: string): any {
  const models: Record<string, any> = {
    contacts: prisma.contact,
    companies: prisma.company,
    deals: prisma.deal,
    invoices: prisma.invoice,
    activities: prisma.activity,
    quotes: prisma.quote,
  }

  const model = models[entity]
  if (!model) {
    throw new Error(`Unknown entity: ${entity}`)
  }

  return model
}

/**
 * Get select fields for a given entity (only essential fields)
 */
function getSelectFieldsForEntity(entity: string): Record<string, boolean> {
  const fields: Record<string, Record<string, boolean>> = {
    contacts: {
      id: true,
      firstName: true,
      lastName: true,
      email: true,
      phone: true,
      mobile: true,

      jobTitle: true,
      lifecycleStage: true,
      leadScore: true,
      totalRevenue: true,
      outstandingBalance: true,
      createdAt: true,
      updatedAt: true,
    },
    companies: {
      id: true,
      name: true,
      website: true,
      industry: true,
      employeeCount: true,
      createdAt: true,
      updatedAt: true,
    },
    deals: {
      id: true,
      name: true,
      value: true,
      currency: true,
      stage: true,
      probability: true,
      expectedCloseDate: true,
      createdAt: true,
      updatedAt: true,
    },
    invoices: {
      id: true,
      invoiceNumber: true,
      status: true,
      billingName: true,
      billingEmail: true,
      subtotal: true,
      taxAmount: true,
      total: true,
      currency: true,
      issueDate: true,
      dueDate: true,
      paidAt: true,
      createdAt: true,
      updatedAt: true,
    },
    activities: {
      id: true,
      type: true,
      subject: true,
      description: true,
      dueDate: true,
      completedAt: true,
      createdAt: true,
      updatedAt: true,
    },
    quotes: {
      id: true,
      quoteNumber: true,
      status: true,
      customerName: true,
      customerEmail: true,
      subtotal: true,
      taxAmount: true,
      total: true,
      currency: true,
      validUntil: true,
      createdAt: true,
      updatedAt: true,
    },
  }

  return fields[entity] || { id: true }
}

/**
 * Count total records for export (across all entities)
 */
export async function countRecordsForExport(
  tenantId: string,
  entities: string[],
  filters?: Record<string, unknown>
): Promise<number> {
  let total = 0

  for (const entity of entities) {
    const model = getModelForEntity(entity)
    const count = await model.count({
      where: {
        tenantId,
        deletedAt: null,
        ...filters,
      },
    })
    total += count
  }

  return total
}

/**
 * Format a value for CSV output
 * Escapes commas and quotes properly
 */
function formatCsvValue(value: any): string {
  if (value === null || value === undefined) {
    return ''
  }

  const str = String(value)

  // If contains comma, newline, or quote, wrap in quotes and escape existing quotes
  if (str.includes(',') || str.includes('\n') || str.includes('"')) {
    return '"' + str.replace(/"/g, '""') + '"'
  }

  return str
}
