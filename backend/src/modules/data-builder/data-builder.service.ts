import { prisma } from '../../config/index.js'
import type { CustomFieldType, Prisma } from '../../generated/prisma/client.js'
import { NotFoundError, BadRequestError, ConflictError, ValidationError } from '../../utils/errors.js'
import { buildPaginationMeta } from '../../utils/pagination.js'
import { logger } from '../../utils/logger.js'
import type {
  CreateTableInput,
  UpdateTableInput,
  CreateFieldInput,
  UpdateFieldInput,
  ReorderFieldsInput,
  CreateRecordInput,
  UpdateRecordInput,
  BulkCreateRecordsInput,
  BulkUpdateRecordsInput,
  BulkDeleteRecordsInput,
  ListRecordsQuery,
  CreateViewInput,
  UpdateViewInput,
  ExportFormat,
  ImportRecordsInput,
} from './data-builder.schema.js'
import Papa from 'papaparse'
import { evaluateFormula, validateFormula } from './formula.service.js'
import {
  getUploadUrl as getStorageUploadUrl,
  getFileUrl,
  isAllowedContentType,
  getAllowedContentTypes,
} from '../../services/storage.service.js'
import { validateFieldSlug, buildJsonbFieldAccessor, buildJsonbFieldJsonAccessor } from '../../lib/sql-sanitize.js'

// ============================================
// Helper Functions
// ============================================

function generateSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
}

interface SelectOption {
  id: string
  label: string
  color?: string
}

interface FieldConfig {
  options?: SelectOption[]
  currency?: string
  decimals?: number
  min?: number
  max?: number
  formula?: string
  multiple?: boolean
}

interface CustomField {
  id: string
  name: string
  slug: string
  type: CustomFieldType
  config: FieldConfig | unknown
  defaultValue: unknown
  isRequired: boolean
  isUnique: boolean
  order: number
  width: number
}

// Import result interface
interface ImportResult {
  imported: number
  skipped: number
  updated: number
  errors: Array<{ row: number; error: string }>
}

// Activity action types
type ActivityAction =
  | 'create'
  | 'update'
  | 'delete'
  | 'restore'
  | 'import'
  | 'bulk_create'
  | 'bulk_update'
  | 'bulk_delete'
type ActivityEntityType = 'table' | 'field' | 'record' | 'view'

// Filter condition for advanced filtering
interface FilterCondition {
  field: string
  operator:
    | 'equals'
    | 'not_equals'
    | 'contains'
    | 'not_contains'
    | 'starts_with'
    | 'ends_with'
    | 'is_empty'
    | 'is_not_empty'
    | 'greater_than'
    | 'less_than'
    | 'greater_or_equal'
    | 'less_or_equal'
    | 'is_true'
    | 'is_false'
    | 'date_is'
    | 'date_before'
    | 'date_after'
    | 'in'
    | 'not_in'
    | 'array_contains'
  value: unknown
}

function validateFieldValue(field: CustomField, value: unknown): { valid: boolean; error?: string } {
  const config = field.config as FieldConfig

  if (field.isRequired && (value === null || value === undefined || value === '')) {
    return { valid: false, error: `${field.name} is required` }
  }

  if (value === null || value === undefined || value === '') {
    return { valid: true }
  }

  switch (field.type) {
    case 'text':
    case 'long_text':
    case 'url':
    case 'email':
    case 'phone':
      if (typeof value !== 'string') {
        return { valid: false, error: `${field.name} must be text` }
      }
      break

    case 'number':
    case 'currency':
    case 'percent':
      if (typeof value !== 'number') {
        return { valid: false, error: `${field.name} must be a number` }
      }
      if (config?.min !== undefined && value < config.min) {
        return { valid: false, error: `${field.name} must be at least ${config.min}` }
      }
      if (config?.max !== undefined && value > config.max) {
        return { valid: false, error: `${field.name} must be at most ${config.max}` }
      }
      break

    case 'checkbox':
      if (typeof value !== 'boolean') {
        return { valid: false, error: `${field.name} must be true/false` }
      }
      break

    case 'date':
    case 'datetime':
      if (typeof value === 'string' && isNaN(Date.parse(value))) {
        return { valid: false, error: `${field.name} must be a valid date` }
      }
      break

    case 'select': {
      const options = config?.options || []
      if (!options.some((o: SelectOption) => o.id === value)) {
        return { valid: false, error: `${field.name} has invalid option` }
      }
      break
    }

    case 'multi_select': {
      if (!Array.isArray(value)) {
        return { valid: false, error: `${field.name} must be an array` }
      }
      const multiOptions = config?.options || []
      for (const v of value) {
        if (!multiOptions.some((o: SelectOption) => o.id === v)) {
          return { valid: false, error: `${field.name} has invalid option` }
        }
      }
      break
    }

    case 'user':
    case 'contact':
    case 'company':
    case 'deal':
      // UUID validation
      if (typeof value === 'string' && !/^[0-9a-f-]{36}$/i.test(value)) {
        return { valid: false, error: `${field.name} has invalid reference` }
      }
      break
  }

  return { valid: true }
}

// ============================================
// Table Service
// ============================================

export class DataBuilderService {
  // ==================== Tables ====================

  async listTables(tenantId: string) {
    const tables = await prisma.customTable.findMany({
      where: {
        tenantId,
        deletedAt: null,
      },
      include: {
        _count: {
          select: {
            fields: true,
            records: {
              where: { deletedAt: null },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    })

    return { tables }
  }

  async getTable(tenantId: string, idOrSlug: string) {
    // Try to find by ID first, then by slug
    const isUuid = /^[0-9a-f-]{36}$/i.test(idOrSlug)

    const table = await prisma.customTable.findFirst({
      where: {
        tenantId,
        deletedAt: null,
        OR: isUuid ? [{ id: idOrSlug }, { slug: idOrSlug }] : [{ slug: idOrSlug }],
      },
      include: {
        fields: {
          orderBy: { order: 'asc' },
        },
        views: {
          orderBy: { createdAt: 'asc' },
        },
        _count: {
          select: {
            records: {
              where: { deletedAt: null },
            },
          },
        },
      },
    })

    if (!table) {
      throw new NotFoundError('Table not found')
    }

    return table
  }

  async createTable(tenantId: string, userId: string, data: CreateTableInput) {
    const slug = generateSlug(data.name)

    // Check for duplicate slug
    const existing = await prisma.customTable.findFirst({
      where: { tenantId, slug, deletedAt: null },
    })

    if (existing) {
      throw new ConflictError('A table with this name already exists')
    }

    // Create table with default "Name" field and default "Table" view
    const table = await prisma.customTable.create({
      data: {
        tenantId,
        name: data.name,
        slug,
        description: data.description,
        icon: data.icon || 'table',
        color: data.color || '#6b7280',
        createdBy: userId,
        fields: {
          create: {
            name: 'Name',
            slug: 'name',
            type: 'text',
            isRequired: true,
            order: 0,
            width: 300,
          },
        },
        views: {
          create: {
            name: 'Table',
            type: 'table',
            config: { columns: ['name'], sortBy: 'createdAt', sortOrder: 'desc' },
            isDefault: true,
          },
        },
      },
      include: {
        fields: true,
        views: true,
      },
    })

    return table
  }

  async updateTable(tenantId: string, tableId: string, data: UpdateTableInput) {
    // Verify table belongs to tenant
    const existing = await prisma.customTable.findFirst({
      where: { id: tableId, tenantId, deletedAt: null },
    })

    if (!existing) {
      throw new NotFoundError('Table not found')
    }

    // If name is changing, update slug
    const updateData: Record<string, unknown> = { ...data }
    if (data.name && data.name !== existing.name) {
      const newSlug = generateSlug(data.name)
      // Check for duplicate slug
      const duplicate = await prisma.customTable.findFirst({
        where: { tenantId, slug: newSlug, deletedAt: null, NOT: { id: tableId } },
      })
      if (duplicate) {
        throw new ConflictError('A table with this name already exists')
      }
      updateData.slug = newSlug
    }

    const table = await prisma.customTable.update({
      where: { id: tableId },
      data: updateData,
      include: {
        fields: { orderBy: { order: 'asc' } },
        views: true,
      },
    })

    return table
  }

  async deleteTable(tenantId: string, tableId: string) {
    // Verify table belongs to tenant
    const existing = await prisma.customTable.findFirst({
      where: { id: tableId, tenantId, deletedAt: null },
    })

    if (!existing) {
      throw new NotFoundError('Table not found')
    }

    // Soft delete table and all records
    await prisma.$transaction([
      prisma.customRecord.updateMany({
        where: { tableId },
        data: { deletedAt: new Date() },
      }),
      prisma.customTable.update({
        where: { id: tableId },
        data: { deletedAt: new Date() },
      }),
    ])
  }

  async listDeletedTables(tenantId: string) {
    const tables = await prisma.customTable.findMany({
      where: {
        tenantId,
        deletedAt: { not: null },
      },
      orderBy: { deletedAt: 'desc' },
      include: {
        _count: {
          select: { fields: true, records: true },
        },
      },
    })

    return { tables }
  }

  async restoreTable(tenantId: string, tableId: string) {
    // Find the deleted table
    const table = await prisma.customTable.findFirst({
      where: {
        id: tableId,
        tenantId,
        deletedAt: { not: null },
      },
    })

    if (!table) {
      throw new NotFoundError('Deleted table not found')
    }

    // Check if slug conflicts with an existing active table
    const existing = await prisma.customTable.findFirst({
      where: {
        tenantId,
        slug: table.slug,
        deletedAt: null,
      },
    })

    if (existing) {
      throw new ConflictError(`A table with slug "${table.slug}" already exists`)
    }

    // Restore table and all its records in a transaction
    const [restoredTable] = await prisma.$transaction([
      prisma.customTable.update({
        where: { id: tableId },
        data: { deletedAt: null },
        include: {
          fields: { orderBy: { order: 'asc' } },
          views: true,
        },
      }),
      prisma.customRecord.updateMany({
        where: { tableId },
        data: { deletedAt: null },
      }),
    ])

    return restoredTable
  }

  // ==================== Fields ====================

  async listFields(tenantId: string, tableId: string) {
    // Verify table belongs to tenant
    const table = await prisma.customTable.findFirst({
      where: { id: tableId, tenantId, deletedAt: null },
    })

    if (!table) {
      throw new NotFoundError('Table not found')
    }

    const fields = await prisma.customField.findMany({
      where: { tableId },
      orderBy: { order: 'asc' },
    })

    return { fields }
  }

  async createField(tenantId: string, tableId: string, data: CreateFieldInput) {
    // Verify table belongs to tenant
    const table = await prisma.customTable.findFirst({
      where: { id: tableId, tenantId, deletedAt: null },
    })

    if (!table) {
      throw new NotFoundError('Table not found')
    }

    const slug = generateSlug(data.name)

    // Check for duplicate slug
    const existing = await prisma.customField.findFirst({
      where: { tableId, slug },
    })

    if (existing) {
      throw new ConflictError('A field with this name already exists')
    }

    // Get next order number if not specified
    let order = data.order
    if (order === undefined) {
      const maxOrder = await prisma.customField.aggregate({
        where: { tableId },
        _max: { order: true },
      })
      order = (maxOrder._max.order ?? -1) + 1
    }

    const field = await prisma.customField.create({
      data: {
        tableId,
        name: data.name,
        slug,
        type: data.type,
        config: (data.config || {}) as Prisma.InputJsonValue,
        defaultValue: data.defaultValue !== undefined ? (data.defaultValue as Prisma.InputJsonValue) : undefined,
        isRequired: data.isRequired || false,
        order,
      },
    })

    return field
  }

  async updateField(tenantId: string, tableId: string, fieldId: string, data: UpdateFieldInput) {
    // Verify table belongs to tenant
    const table = await prisma.customTable.findFirst({
      where: { id: tableId, tenantId, deletedAt: null },
    })

    if (!table) {
      throw new NotFoundError('Table not found')
    }

    // Verify field belongs to table
    const existing = await prisma.customField.findFirst({
      where: { id: fieldId, tableId },
    })

    if (!existing) {
      throw new NotFoundError('Field not found')
    }

    // If name is changing, update slug
    const updateData: Record<string, unknown> = { ...data }

    // Handle defaultValue separately since it can be null to clear the value
    if ('defaultValue' in data) {
      updateData.defaultValue = data.defaultValue as Prisma.InputJsonValue
    }

    if (data.name && data.name !== existing.name) {
      const newSlug = generateSlug(data.name)
      // Check for duplicate slug
      const duplicate = await prisma.customField.findFirst({
        where: { tableId, slug: newSlug, NOT: { id: fieldId } },
      })
      if (duplicate) {
        throw new ConflictError('A field with this name already exists')
      }
      updateData.slug = newSlug

      // Batch update all records to use new slug using raw SQL
      // This is much more efficient than N+1 queries
      await prisma.$executeRaw`
        UPDATE "custom_records"
        SET data = data - ${existing.slug} || jsonb_build_object(${newSlug}::text, data->${existing.slug})
        WHERE "table_id" = ${tableId}::uuid
        AND "deleted_at" IS NULL
        AND data ? ${existing.slug}
      `
    }

    const field = await prisma.customField.update({
      where: { id: fieldId },
      data: updateData,
    })

    return field
  }

  async deleteField(tenantId: string, tableId: string, fieldId: string) {
    // Verify table belongs to tenant
    const table = await prisma.customTable.findFirst({
      where: { id: tableId, tenantId, deletedAt: null },
    })

    if (!table) {
      throw new NotFoundError('Table not found')
    }

    // Verify field belongs to table
    const field = await prisma.customField.findFirst({
      where: { id: fieldId, tableId },
    })

    if (!field) {
      throw new NotFoundError('Field not found')
    }

    // Remove field data from all records using single raw SQL query
    // This is much more efficient than N+1 queries
    await prisma.$executeRaw`
      UPDATE "custom_records"
      SET data = data - ${field.slug}
      WHERE "table_id" = ${tableId}::uuid
      AND "deleted_at" IS NULL
    `

    // Delete the field
    await prisma.customField.delete({
      where: { id: fieldId },
    })
  }

  async reorderFields(tenantId: string, tableId: string, data: ReorderFieldsInput) {
    // Verify table belongs to tenant
    const table = await prisma.customTable.findFirst({
      where: { id: tableId, tenantId, deletedAt: null },
    })

    if (!table) {
      throw new NotFoundError('Table not found')
    }

    // Update order for each field
    const updates = data.fieldIds.map((fieldId, index) =>
      prisma.customField.update({
        where: { id: fieldId },
        data: { order: index },
      })
    )

    await prisma.$transaction(updates)

    const fields = await prisma.customField.findMany({
      where: { tableId },
      orderBy: { order: 'asc' },
    })

    return { fields }
  }

  // ==================== Records ====================

  // Helper to build filter SQL conditions for JSONB filtering
  // SECURITY: All field names are validated before inclusion in SQL
  private buildFilterConditions(filters: FilterCondition[]): { sql: string; params: unknown[] } {
    const conditions: string[] = []
    const params: unknown[] = []
    let paramIndex = 1

    for (const filter of filters) {
      const { field, operator, value } = filter

      // SECURITY: Validate field slug to prevent SQL injection
      const validatedField = validateFieldSlug(field)
      const fieldAccessor = buildJsonbFieldAccessor(validatedField)

      switch (operator) {
        case 'equals':
          conditions.push(`${fieldAccessor} = $${paramIndex}`)
          params.push(String(value))
          paramIndex++
          break

        case 'not_equals':
          conditions.push(`${fieldAccessor} != $${paramIndex}`)
          params.push(String(value))
          paramIndex++
          break

        case 'contains':
          conditions.push(`${fieldAccessor} ILIKE $${paramIndex}`)
          params.push(`%${value}%`)
          paramIndex++
          break

        case 'not_contains':
          conditions.push(`${fieldAccessor} NOT ILIKE $${paramIndex}`)
          params.push(`%${value}%`)
          paramIndex++
          break

        case 'starts_with':
          conditions.push(`${fieldAccessor} ILIKE $${paramIndex}`)
          params.push(`${value}%`)
          paramIndex++
          break

        case 'ends_with':
          conditions.push(`${fieldAccessor} ILIKE $${paramIndex}`)
          params.push(`%${value}`)
          paramIndex++
          break

        case 'is_empty':
          conditions.push(`(${fieldAccessor} IS NULL OR ${fieldAccessor} = '')`)
          break

        case 'is_not_empty':
          conditions.push(`(${fieldAccessor} IS NOT NULL AND ${fieldAccessor} != '')`)
          break

        case 'greater_than':
          conditions.push(`(${fieldAccessor})::numeric > $${paramIndex}`)
          params.push(Number(value))
          paramIndex++
          break

        case 'less_than':
          conditions.push(`(${fieldAccessor})::numeric < $${paramIndex}`)
          params.push(Number(value))
          paramIndex++
          break

        case 'greater_or_equal':
          conditions.push(`(${fieldAccessor})::numeric >= $${paramIndex}`)
          params.push(Number(value))
          paramIndex++
          break

        case 'less_or_equal':
          conditions.push(`(${fieldAccessor})::numeric <= $${paramIndex}`)
          params.push(Number(value))
          paramIndex++
          break

        case 'is_true':
          conditions.push(`(${fieldAccessor})::boolean = true`)
          break

        case 'is_false':
          conditions.push(`(${fieldAccessor})::boolean = false`)
          break

        case 'date_is':
          conditions.push(`(${fieldAccessor})::date = $${paramIndex}::date`)
          params.push(value)
          paramIndex++
          break

        case 'date_before':
          conditions.push(`(${fieldAccessor})::date < $${paramIndex}::date`)
          params.push(value)
          paramIndex++
          break

        case 'date_after':
          conditions.push(`(${fieldAccessor})::date > $${paramIndex}::date`)
          params.push(value)
          paramIndex++
          break

        case 'in':
          if (Array.isArray(value)) {
            const placeholders = value.map(() => `$${paramIndex++}`).join(', ')
            conditions.push(`${fieldAccessor} IN (${placeholders})`)
            params.push(...value.map(String))
          }
          break

        case 'not_in':
          if (Array.isArray(value)) {
            const placeholders = value.map(() => `$${paramIndex++}`).join(', ')
            conditions.push(`${fieldAccessor} NOT IN (${placeholders})`)
            params.push(...value.map(String))
          }
          break

        case 'array_contains': {
          // For multi_select fields stored as JSON arrays
          const jsonAccessor = buildJsonbFieldJsonAccessor(validatedField)
          conditions.push(`${jsonAccessor} @> $${paramIndex}::jsonb`)
          params.push(JSON.stringify([value]))
          paramIndex++
          break
        }
      }
    }

    return {
      sql: conditions.length > 0 ? conditions.join(' AND ') : '1=1',
      params,
    }
  }

  async listRecords(tenantId: string, tableId: string, query: ListRecordsQuery) {
    // Verify table belongs to tenant
    const table = await prisma.customTable.findFirst({
      where: { id: tableId, tenantId, deletedAt: null },
      include: { fields: true },
    })

    if (!table) {
      throw new NotFoundError('Table not found')
    }

    const { page, limit, sortBy, sortOrder, filters: filtersJson } = query
    const skip = (page - 1) * limit

    // Parse filters if provided
    let filters: FilterCondition[] = []
    if (filtersJson) {
      try {
        filters = JSON.parse(filtersJson)
        if (!Array.isArray(filters)) {
          filters = []
        }
      } catch {
        // Invalid JSON, ignore filters
        filters = []
      }
    }

    // If no filters, use simple Prisma query
    if (filters.length === 0) {
      const where = { tableId, deletedAt: null }

      // Determine sort field
      const sortField = sortBy && table.fields.some((f) => f.slug === sortBy) ? sortBy : 'createdAt'

      const [records, total] = await Promise.all([
        prisma.customRecord.findMany({
          where,
          skip,
          take: limit,
          orderBy: sortField === 'createdAt' ? { createdAt: sortOrder } : { createdAt: sortOrder },
        }),
        prisma.customRecord.count({ where }),
      ])

      // If sorting by a custom field, sort in memory
      if (sortField !== 'createdAt' && sortBy) {
        records.sort((a, b) => {
          const aData = a.data as Record<string, unknown>
          const bData = b.data as Record<string, unknown>
          const aVal = aData[sortBy]
          const bVal = bData[sortBy]

          if (aVal === bVal) return 0
          if (aVal === null || aVal === undefined) return sortOrder === 'asc' ? 1 : -1
          if (bVal === null || bVal === undefined) return sortOrder === 'asc' ? -1 : 1

          const comparison = String(aVal).localeCompare(String(bVal))
          return sortOrder === 'asc' ? comparison : -comparison
        })
      }

      return {
        records,
        pagination: buildPaginationMeta(total, { page, limit, sortOrder }),
      }
    }

    // With filters, use raw SQL for JSONB filtering
    const { sql: filterSql, params: filterParams } = this.buildFilterConditions(filters)

    // Build sort clause - SECURITY: Validate field name before using in SQL
    const sortDirection = sortOrder.toUpperCase() === 'DESC' ? 'DESC' : 'ASC'
    let sortClause: string
    if (sortBy && sortBy !== 'createdAt') {
      const validatedSortBy = validateFieldSlug(sortBy)
      sortClause = `ORDER BY ${buildJsonbFieldAccessor(validatedSortBy)} ${sortDirection}`
    } else {
      sortClause = `ORDER BY "created_at" ${sortDirection}`
    }

    // Get total count with filters
    // SECURITY: filterSql is built from validated field names, filterParams are passed as query params
    const countQuery = `
      SELECT COUNT(*) as count FROM "custom_records"
      WHERE "table_id" = $1::uuid
      AND "deleted_at" IS NULL
      AND (${filterSql})
    `
    const countResult = await prisma.$queryRawUnsafe<{ count: bigint }[]>(countQuery, tableId, ...filterParams)
    const total = Number(countResult[0]?.count || 0)

    // Get paginated records with filters
    // SECURITY: All field names validated, all values parameterized
    const recordsQuery = `
      SELECT * FROM "custom_records"
      WHERE "table_id" = $1::uuid
      AND "deleted_at" IS NULL
      AND (${filterSql})
      ${sortClause}
      LIMIT $${filterParams.length + 2}
      OFFSET $${filterParams.length + 3}
    `
    const records = await prisma.$queryRawUnsafe<
      {
        id: string
        table_id: string
        tenant_id: string
        data: Record<string, unknown>
        created_by: string
        created_at: Date
        updated_at: Date
        deleted_at: Date | null
      }[]
    >(recordsQuery, tableId, ...filterParams, limit, skip)

    // Map snake_case to camelCase for consistency
    const mappedRecords = records.map((r) => ({
      id: r.id,
      tableId: r.table_id,
      tenantId: r.tenant_id,
      data: r.data,
      createdBy: r.created_by,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
      deletedAt: r.deleted_at,
    }))

    return {
      records: mappedRecords,
      pagination: buildPaginationMeta(total, { page, limit, sortOrder }),
    }
  }

  async getRecord(tenantId: string, tableId: string, recordId: string) {
    // Verify table belongs to tenant
    const table = await prisma.customTable.findFirst({
      where: { id: tableId, tenantId, deletedAt: null },
    })

    if (!table) {
      throw new NotFoundError('Table not found')
    }

    const record = await prisma.customRecord.findFirst({
      where: { id: recordId, tableId, deletedAt: null },
    })

    if (!record) {
      throw new NotFoundError('Record not found')
    }

    return record
  }

  async createRecord(tenantId: string, tableId: string, userId: string, data: CreateRecordInput) {
    // Verify table belongs to tenant and get fields
    const table = await prisma.customTable.findFirst({
      where: { id: tableId, tenantId, deletedAt: null },
      include: { fields: true },
    })

    if (!table) {
      throw new NotFoundError('Table not found')
    }

    // Apply default values for fields not provided in the input
    const recordData: Record<string, unknown> = { ...data.data }
    for (const field of table.fields) {
      const hasValue =
        field.slug in recordData &&
        recordData[field.slug] !== undefined &&
        recordData[field.slug] !== null &&
        recordData[field.slug] !== ''

      // Apply default value if field has one and no value was provided
      if (!hasValue && field.defaultValue !== null) {
        recordData[field.slug] = field.defaultValue
      }
    }

    // Validate required fields (after applying defaults)
    for (const field of table.fields) {
      const value = recordData[field.slug]
      const validation = validateFieldValue(field as unknown as CustomField, value)
      if (!validation.valid) {
        throw new ValidationError(validation.error || 'Validation failed')
      }
    }

    // Validate unique field constraints
    const uniqueFields = table.fields.filter((f) => f.isUnique)
    for (const field of uniqueFields) {
      const value = recordData[field.slug]
      if (value !== null && value !== undefined && value !== '') {
        const existingRecord = await prisma.$queryRaw<{ id: string }[]>`
          SELECT id FROM "custom_records"
          WHERE "table_id" = ${tableId}::uuid
          AND "deleted_at" IS NULL
          AND data->${field.slug} = ${JSON.stringify(value)}::jsonb
          LIMIT 1
        `
        if (existingRecord.length > 0) {
          throw new ConflictError(`A record with this ${field.name} already exists`)
        }
      }
    }

    const record = await prisma.customRecord.create({
      data: {
        tableId,
        tenantId,
        data: recordData as Prisma.InputJsonValue,
        createdBy: userId,
      },
    })

    return record
  }

  async updateRecord(tenantId: string, tableId: string, recordId: string, data: UpdateRecordInput) {
    // Verify table belongs to tenant and get fields
    const table = await prisma.customTable.findFirst({
      where: { id: tableId, tenantId, deletedAt: null },
      include: { fields: true },
    })

    if (!table) {
      throw new NotFoundError('Table not found')
    }

    // Verify record exists
    const existing = await prisma.customRecord.findFirst({
      where: { id: recordId, tableId, deletedAt: null },
    })

    if (!existing) {
      throw new NotFoundError('Record not found')
    }

    // Merge existing data with new data
    const existingData = existing.data as Record<string, unknown>
    const mergedData = { ...existingData, ...data.data }

    // Validate updated fields
    for (const [slug, value] of Object.entries(data.data)) {
      const field = table.fields.find((f) => f.slug === slug)
      if (field) {
        const validation = validateFieldValue(field as unknown as CustomField, value)
        if (!validation.valid) {
          throw new ValidationError(validation.error || 'Validation failed')
        }
      }
    }

    // Validate unique field constraints (only for fields being updated)
    const uniqueFields = table.fields.filter((f) => f.isUnique && f.slug in data.data)
    for (const field of uniqueFields) {
      const value = data.data[field.slug]
      if (value !== null && value !== undefined && value !== '') {
        const existingRecord = await prisma.$queryRaw<{ id: string }[]>`
          SELECT id FROM "custom_records"
          WHERE "table_id" = ${tableId}::uuid
          AND "deleted_at" IS NULL
          AND id != ${recordId}::uuid
          AND data->${field.slug} = ${JSON.stringify(value)}::jsonb
          LIMIT 1
        `
        if (existingRecord.length > 0) {
          throw new ConflictError(`A record with this ${field.name} already exists`)
        }
      }
    }

    const record = await prisma.customRecord.update({
      where: { id: recordId },
      data: { data: mergedData as Prisma.InputJsonValue },
    })

    return record
  }

  async deleteRecord(tenantId: string, tableId: string, recordId: string) {
    // Verify table belongs to tenant
    const table = await prisma.customTable.findFirst({
      where: { id: tableId, tenantId, deletedAt: null },
    })

    if (!table) {
      throw new NotFoundError('Table not found')
    }

    // Verify record exists
    const record = await prisma.customRecord.findFirst({
      where: { id: recordId, tableId, deletedAt: null },
    })

    if (!record) {
      throw new NotFoundError('Record not found')
    }

    // Soft delete
    await prisma.customRecord.update({
      where: { id: recordId },
      data: { deletedAt: new Date() },
    })
  }

  async listDeletedRecords(tenantId: string, tableId: string) {
    // Verify table belongs to tenant (table can be active or deleted)
    const table = await prisma.customTable.findFirst({
      where: { id: tableId, tenantId },
    })

    if (!table) {
      throw new NotFoundError('Table not found')
    }

    const records = await prisma.customRecord.findMany({
      where: {
        tableId,
        deletedAt: { not: null },
      },
      orderBy: { deletedAt: 'desc' },
      take: 100, // Limit to prevent huge responses
    })

    return { records }
  }

  async restoreRecord(tenantId: string, tableId: string, recordId: string) {
    // Verify table belongs to tenant and is active
    const table = await prisma.customTable.findFirst({
      where: { id: tableId, tenantId, deletedAt: null },
      include: { fields: true },
    })

    if (!table) {
      throw new NotFoundError('Table not found or is deleted')
    }

    // Find the deleted record
    const record = await prisma.customRecord.findFirst({
      where: {
        id: recordId,
        tableId,
        deletedAt: { not: null },
      },
    })

    if (!record) {
      throw new NotFoundError('Deleted record not found')
    }

    // Validate unique fields before restoring
    const uniqueFields = table.fields.filter((f) => f.isUnique)
    const recordData = record.data as Record<string, unknown>

    for (const field of uniqueFields) {
      const value = recordData[field.slug]
      if (value !== null && value !== undefined && value !== '') {
        const existingRecord = await prisma.$queryRaw<{ id: string }[]>`
          SELECT id FROM "custom_records"
          WHERE "table_id" = ${tableId}::uuid
          AND "deleted_at" IS NULL
          AND id != ${recordId}::uuid
          AND data->${field.slug} = ${JSON.stringify(value)}::jsonb
          LIMIT 1
        `
        if (existingRecord.length > 0) {
          throw new ConflictError(`Cannot restore: a record with ${field.name} "${value}" already exists`)
        }
      }
    }

    // Restore the record
    const restoredRecord = await prisma.customRecord.update({
      where: { id: recordId },
      data: { deletedAt: null },
    })

    return restoredRecord
  }

  async bulkCreateRecords(tenantId: string, tableId: string, userId: string, data: BulkCreateRecordsInput) {
    // Verify table belongs to tenant and get fields
    const table = await prisma.customTable.findFirst({
      where: { id: tableId, tenantId, deletedAt: null },
      include: { fields: true },
    })

    if (!table) {
      throw new NotFoundError('Table not found')
    }

    // Apply default values and validate all records
    const processedRecords: Record<string, unknown>[] = []
    for (const recordInput of data.records) {
      // Apply default values for fields not provided
      const recordData: Record<string, unknown> = { ...recordInput.data }
      for (const field of table.fields) {
        const hasValue =
          field.slug in recordData &&
          recordData[field.slug] !== undefined &&
          recordData[field.slug] !== null &&
          recordData[field.slug] !== ''

        if (!hasValue && field.defaultValue !== null) {
          recordData[field.slug] = field.defaultValue
        }
      }

      // Validate fields
      for (const field of table.fields) {
        const value = recordData[field.slug]
        const validation = validateFieldValue(field as unknown as CustomField, value)
        if (!validation.valid) {
          throw new ValidationError(validation.error || 'Validation failed')
        }
      }

      processedRecords.push(recordData)
    }

    // Create all records
    const records = await prisma.customRecord.createMany({
      data: processedRecords.map((r) => ({
        tableId,
        tenantId,
        data: r as Prisma.InputJsonValue,
        createdBy: userId,
      })),
    })

    return { created: records.count }
  }

  async bulkUpdateRecords(tenantId: string, tableId: string, data: BulkUpdateRecordsInput) {
    // Verify table belongs to tenant
    const table = await prisma.customTable.findFirst({
      where: { id: tableId, tenantId, deletedAt: null },
      include: { fields: true },
    })

    if (!table) {
      throw new NotFoundError('Table not found')
    }

    // Validate field values
    for (const [slug, value] of Object.entries(data.data)) {
      const field = table.fields.find((f) => f.slug === slug)
      if (field) {
        const validation = validateFieldValue(field as unknown as CustomField, value)
        if (!validation.valid) {
          throw new ValidationError(validation.error || 'Validation failed')
        }
      }
    }

    // Build JSONB update object using raw SQL for efficiency
    // This merges the new data into existing JSONB in a single query
    const updateData = JSON.stringify(data.data)

    const result = await prisma.$executeRaw`
      UPDATE "custom_records"
      SET data = data || ${updateData}::jsonb,
          "updated_at" = NOW()
      WHERE "table_id" = ${tableId}::uuid
      AND id = ANY(${data.recordIds}::uuid[])
      AND "deleted_at" IS NULL
    `

    return { updated: Number(result) }
  }

  async bulkDeleteRecords(tenantId: string, tableId: string, data: BulkDeleteRecordsInput) {
    // Verify table belongs to tenant
    const table = await prisma.customTable.findFirst({
      where: { id: tableId, tenantId, deletedAt: null },
    })

    if (!table) {
      throw new NotFoundError('Table not found')
    }

    // Soft delete all records
    const result = await prisma.customRecord.updateMany({
      where: {
        id: { in: data.recordIds },
        tableId,
        deletedAt: null,
      },
      data: { deletedAt: new Date() },
    })

    return { deleted: result.count }
  }

  // ==================== Views ====================

  async listViews(tenantId: string, tableId: string) {
    // Verify table belongs to tenant
    const table = await prisma.customTable.findFirst({
      where: { id: tableId, tenantId, deletedAt: null },
    })

    if (!table) {
      throw new NotFoundError('Table not found')
    }

    const views = await prisma.customView.findMany({
      where: { tableId },
      orderBy: { createdAt: 'asc' },
    })

    return { views }
  }

  async createView(tenantId: string, tableId: string, data: CreateViewInput) {
    // Verify table belongs to tenant
    const table = await prisma.customTable.findFirst({
      where: { id: tableId, tenantId, deletedAt: null },
    })

    if (!table) {
      throw new NotFoundError('Table not found')
    }

    const view = await prisma.customView.create({
      data: {
        tableId,
        name: data.name,
        type: data.type,
        config: (data.config || {}) as Prisma.InputJsonValue,
      },
    })

    return view
  }

  async updateView(tenantId: string, tableId: string, viewId: string, data: UpdateViewInput) {
    // Verify table belongs to tenant
    const table = await prisma.customTable.findFirst({
      where: { id: tableId, tenantId, deletedAt: null },
    })

    if (!table) {
      throw new NotFoundError('Table not found')
    }

    // Verify view belongs to table
    const existing = await prisma.customView.findFirst({
      where: { id: viewId, tableId },
    })

    if (!existing) {
      throw new NotFoundError('View not found')
    }

    // If setting as default, unset other defaults
    if (data.isDefault) {
      await prisma.customView.updateMany({
        where: { tableId, NOT: { id: viewId } },
        data: { isDefault: false },
      })
    }

    // Build update data with proper types
    const updateData: Prisma.CustomViewUpdateInput = {}
    if (data.name !== undefined) updateData.name = data.name
    if (data.isDefault !== undefined) updateData.isDefault = data.isDefault
    if (data.config !== undefined) updateData.config = data.config as Prisma.InputJsonValue

    const view = await prisma.customView.update({
      where: { id: viewId },
      data: updateData,
    })

    return view
  }

  async deleteView(tenantId: string, tableId: string, viewId: string) {
    // Verify table belongs to tenant
    const table = await prisma.customTable.findFirst({
      where: { id: tableId, tenantId, deletedAt: null },
    })

    if (!table) {
      throw new NotFoundError('Table not found')
    }

    // Verify view belongs to table
    const view = await prisma.customView.findFirst({
      where: { id: viewId, tableId },
    })

    if (!view) {
      throw new NotFoundError('View not found')
    }

    // Check if this is the last view
    const viewCount = await prisma.customView.count({
      where: { tableId },
    })

    if (viewCount <= 1) {
      throw new BadRequestError('Cannot delete the last view')
    }

    // Delete the view
    await prisma.customView.delete({
      where: { id: viewId },
    })

    // If this was the default view, set another as default
    if (view.isDefault) {
      const firstView = await prisma.customView.findFirst({
        where: { tableId },
        orderBy: { createdAt: 'asc' },
      })
      if (firstView) {
        await prisma.customView.update({
          where: { id: firstView.id },
          data: { isDefault: true },
        })
      }
    }
  }

  // ==================== Export ====================

  async exportRecords(
    tenantId: string,
    tableId: string,
    format: ExportFormat
  ): Promise<{ data: string; filename: string; contentType: string }> {
    // Verify table belongs to tenant and get fields
    const table = await prisma.customTable.findFirst({
      where: { id: tableId, tenantId, deletedAt: null },
      include: { fields: { orderBy: { order: 'asc' } } },
    })

    if (!table) {
      throw new NotFoundError('Table not found')
    }

    // Get all records (no pagination for export)
    const records = await prisma.customRecord.findMany({
      where: { tableId, deletedAt: null },
      orderBy: { createdAt: 'desc' },
    })

    const filename = `${table.slug}_export_${new Date().toISOString().split('T')[0]}`

    if (format === 'json') {
      // JSON export
      const exportData = records.map((record) => {
        const data = record.data as Record<string, unknown>
        return {
          id: record.id,
          ...data,
          createdAt: record.createdAt,
          updatedAt: record.updatedAt,
        }
      })

      return {
        data: JSON.stringify(exportData, null, 2),
        filename: `${filename}.json`,
        contentType: 'application/json',
      }
    } else {
      // CSV export
      const fieldSlugs = table.fields.map((f) => f.slug)
      const fieldNames = table.fields.map((f) => f.name)

      // Build CSV header
      const header = ['ID', ...fieldNames, 'Created At', 'Updated At']

      // Build CSV rows
      const rows = records.map((record) => {
        const data = record.data as Record<string, unknown>
        const values = fieldSlugs.map((slug) => {
          const value = data[slug]
          return this.formatCsvValue(value)
        })
        return [record.id, ...values, record.createdAt.toISOString(), record.updatedAt.toISOString()]
      })

      // Combine header and rows
      const csvContent = [header, ...rows]
        .map((row) => row.map((cell) => this.escapeCsvCell(String(cell ?? ''))).join(','))
        .join('\n')

      return {
        data: csvContent,
        filename: `${filename}.csv`,
        contentType: 'text/csv',
      }
    }
  }

  private formatCsvValue(value: unknown): string {
    if (value === null || value === undefined) {
      return ''
    }
    if (Array.isArray(value)) {
      return value.join('; ')
    }
    if (typeof value === 'object') {
      return JSON.stringify(value)
    }
    return String(value)
  }

  private escapeCsvCell(value: string): string {
    // If the value contains comma, newline, or double quote, wrap in quotes
    if (value.includes(',') || value.includes('\n') || value.includes('"')) {
      // Escape double quotes by doubling them
      return `"${value.replace(/"/g, '""')}"`
    }
    return value
  }

  // ==================== Import ====================

  /**
   * Import records from CSV content
   */
  async importRecords(
    tenantId: string,
    tableId: string,
    userId: string,
    input: ImportRecordsInput
  ): Promise<ImportResult> {
    // Get table with fields
    const table = await prisma.customTable.findFirst({
      where: { id: tableId, tenantId, deletedAt: null },
      include: {
        fields: { orderBy: { order: 'asc' } },
      },
    })

    if (!table) {
      throw new NotFoundError('Table not found')
    }

    // Parse CSV
    const parseResult = Papa.parse<Record<string, string>>(input.csvContent, {
      header: input.skipFirstRow !== false,
      skipEmptyLines: true,
      transformHeader: (header: string) => header.trim(),
    })

    if (parseResult.errors.length > 0) {
      throw new BadRequestError(`CSV parsing error: ${parseResult.errors[0].message}`)
    }

    const rows = parseResult.data

    if (rows.length === 0) {
      return { imported: 0, skipped: 0, updated: 0, errors: [] }
    }

    // Build field maps for efficient lookup
    const fieldMap = new Map(table.fields.map((f) => [f.slug, f]))
    const fieldsByName = new Map(table.fields.map((f) => [f.name.toLowerCase(), f]))

    // Determine column mapping
    const mapping: Record<string, string> = input.columnMapping || {}

    // Auto-map if no mapping provided
    if (Object.keys(mapping).length === 0) {
      const csvColumns = Object.keys(rows[0] || {})
      for (const col of csvColumns) {
        const colLower = col.toLowerCase().trim()
        const colSlug = col.replace(/[^a-z0-9]+/gi, '_').toLowerCase()

        // Try to match by slug
        if (fieldMap.has(colSlug)) {
          mapping[col] = colSlug
        }
        // Try to match by name
        else if (fieldsByName.has(colLower)) {
          mapping[col] = fieldsByName.get(colLower)!.slug
        }
        // Try to match by exact column name as slug
        else if (fieldMap.has(col)) {
          mapping[col] = col
        }
      }
    }

    const result: ImportResult = {
      imported: 0,
      skipped: 0,
      updated: 0,
      errors: [],
    }

    // Process rows
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i]
      const rowNum = i + (input.skipFirstRow !== false ? 2 : 1) // Account for header

      try {
        // Transform row to record data
        const data: Record<string, unknown> = {}

        for (const [csvCol, fieldSlug] of Object.entries(mapping)) {
          const field = fieldMap.get(fieldSlug)
          if (!field) continue

          const rawValue = row[csvCol]
          if (rawValue === undefined || rawValue === '') continue

          // Convert value based on field type
          data[fieldSlug] = this.convertImportValue(rawValue, field.type as CustomFieldType)
        }

        // Apply default values for missing fields
        for (const field of table.fields) {
          if (data[field.slug] === undefined && field.defaultValue !== null) {
            data[field.slug] = field.defaultValue
          }
        }

        // Check for update vs create
        if (input.updateExisting && input.uniqueFieldSlug) {
          const uniqueValue = data[input.uniqueFieldSlug]
          if (uniqueValue !== undefined && uniqueValue !== null && uniqueValue !== '') {
            const existing = await prisma.$queryRaw<{ id: string }[]>`
              SELECT id FROM "custom_records"
              WHERE "table_id" = ${tableId}::uuid
              AND "deleted_at" IS NULL
              AND data->${input.uniqueFieldSlug} = ${JSON.stringify(uniqueValue)}::jsonb
              LIMIT 1
            `

            if (existing.length > 0) {
              // Update existing record
              await this.updateRecord(tenantId, tableId, existing[0].id, { data })
              result.updated++
              continue
            }
          }
        }

        // Create new record
        await this.createRecord(tenantId, tableId, userId, { data })
        result.imported++
      } catch (error) {
        result.skipped++
        result.errors.push({
          row: rowNum,
          error: error instanceof Error ? error.message : 'Unknown error',
        })

        // Stop after too many errors
        if (result.errors.length >= 100) {
          result.errors.push({
            row: 0,
            error: 'Too many errors, import stopped. Please fix the CSV and try again.',
          })
          break
        }
      }
    }

    // Log activity
    await this.logActivity(tenantId, userId, 'import', 'record', tableId, {
      tableName: table.name,
      imported: result.imported,
      updated: result.updated,
      skipped: result.skipped,
    })

    return result
  }

  /**
   * Convert string value from CSV to appropriate type
   */
  private convertImportValue(value: string, fieldType: CustomFieldType): unknown {
    const trimmed = value.trim()

    switch (fieldType) {
      case 'number':
      case 'currency':
      case 'percent': {
        // Remove common formatting characters
        const cleaned = trimmed.replace(/[$,€£¥%\s]/g, '')
        const num = parseFloat(cleaned)
        if (isNaN(num)) throw new Error(`Invalid number: ${trimmed}`)
        return num
      }

      case 'checkbox': {
        const lower = trimmed.toLowerCase()
        return ['true', 'yes', '1', 'x', '✓', 'y'].includes(lower)
      }

      case 'date':
      case 'datetime': {
        const date = new Date(trimmed)
        if (isNaN(date.getTime())) throw new Error(`Invalid date: ${trimmed}`)
        return date.toISOString()
      }

      case 'multi_select':
        // Split by comma or semicolon
        return trimmed
          .split(/[,;]/)
          .map((s) => s.trim())
          .filter(Boolean)

      case 'select':
      case 'text':
      case 'long_text':
      case 'email':
      case 'url':
      case 'phone':
      case 'user':
      case 'contact':
      case 'company':
      case 'deal':
      case 'file':
      default:
        return trimmed
    }
  }

  // ==================== Formula Evaluation ====================

  /**
   * Evaluate formula fields for a record
   */
  private evaluateFormulaFields(
    fields: Array<{
      slug: string
      type: CustomFieldType
      config: unknown
    }>,
    data: Record<string, unknown>
  ): Record<string, unknown> {
    const result = { ...data }

    const formulaFields = fields.filter((f) => f.type === 'formula' && f.config)

    for (const field of formulaFields) {
      const config = field.config as { formula?: string }
      if (!config.formula) continue

      const value = evaluateFormula(config.formula, { fields: result })
      result[field.slug] = value
    }

    return result
  }

  /**
   * Get record with computed formula fields
   */
  async getRecordWithFormulas(tenantId: string, tableId: string, recordId: string) {
    // Verify table belongs to tenant and get fields
    const table = await prisma.customTable.findFirst({
      where: { id: tableId, tenantId, deletedAt: null },
      include: { fields: { orderBy: { order: 'asc' } } },
    })

    if (!table) {
      throw new NotFoundError('Table not found')
    }

    const record = await prisma.customRecord.findFirst({
      where: { id: recordId, tableId, deletedAt: null },
    })

    if (!record) {
      throw new NotFoundError('Record not found')
    }

    // Evaluate formula fields
    const computedData = this.evaluateFormulaFields(table.fields, record.data as Record<string, unknown>)

    return {
      ...record,
      data: computedData,
    }
  }

  /**
   * Validate formula when creating/updating a formula field
   */
  async validateFormulaField(tableId: string, formula: string): Promise<void> {
    const existingFields = await prisma.customField.findMany({
      where: { tableId },
      select: { slug: true, type: true },
    })

    const fieldSlugs = existingFields.map((f) => f.slug)
    const validation = validateFormula(formula, fieldSlugs)

    if (!validation.valid) {
      throw new ValidationError(`Invalid formula: ${validation.error}`)
    }
  }

  // ==================== File Upload ====================

  /**
   * Get a presigned URL for file upload
   */
  async getUploadUrl(
    tenantId: string,
    tableId: string,
    filename: string,
    contentType: string
  ): Promise<{ uploadUrl: string; key: string; expiresIn: number }> {
    // Verify table exists
    const table = await prisma.customTable.findFirst({
      where: { id: tableId, tenantId, deletedAt: null },
    })

    if (!table) {
      throw new NotFoundError('Table not found')
    }

    // Validate content type
    if (!isAllowedContentType(contentType)) {
      throw new BadRequestError(
        `File type not allowed: ${contentType}. Allowed types: ${getAllowedContentTypes().join(', ')}`
      )
    }

    // Generate upload URL with tenant-specific folder
    const folder = `data-builder/${tenantId}/${tableId}`
    return getStorageUploadUrl(filename, contentType, folder)
  }

  /**
   * Get a signed URL for downloading a file
   */
  async getFileDownloadUrl(tenantId: string, tableId: string, fileKey: string): Promise<string> {
    // Verify table exists
    const table = await prisma.customTable.findFirst({
      where: { id: tableId, tenantId, deletedAt: null },
    })

    if (!table) {
      throw new NotFoundError('Table not found')
    }

    // Security check: ensure the file key belongs to this tenant
    if (!fileKey.includes(`/${tenantId}/`)) {
      throw new BadRequestError('Invalid file key')
    }

    return getFileUrl(fileKey)
  }

  // ==================== Full-Text Search ====================

  /**
   * Search records across all text fields
   */
  async searchRecords(tenantId: string, tableId: string, query: string, limit: number = 20) {
    // Verify table belongs to tenant and get text fields
    const table = await prisma.customTable.findFirst({
      where: { id: tableId, tenantId, deletedAt: null },
      include: { fields: true },
    })

    if (!table) {
      throw new NotFoundError('Table not found')
    }

    // Get text-searchable fields
    const textFields = table.fields.filter((f) => ['text', 'long_text', 'email', 'url', 'phone'].includes(f.type))

    if (textFields.length === 0) {
      return { records: [], total: 0 }
    }

    // Build search conditions for each text field
    // SECURITY: Validate all field slugs before using in SQL
    const searchConditions = textFields
      .map((f) => {
        const validatedSlug = validateFieldSlug(f.slug)
        return `${buildJsonbFieldAccessor(validatedSlug)} ILIKE $2`
      })
      .join(' OR ')

    const searchPattern = `%${query}%`

    // Execute search query
    // SECURITY: All field names validated, search pattern parameterized
    const searchQuery = `
      SELECT * FROM "custom_records"
      WHERE "table_id" = $1::uuid
      AND "deleted_at" IS NULL
      AND (${searchConditions})
      ORDER BY "updated_at" DESC
      LIMIT $3
    `
    const records = await prisma.$queryRawUnsafe<
      {
        id: string
        table_id: string
        tenant_id: string
        data: Record<string, unknown>
        created_by: string
        created_at: Date
        updated_at: Date
      }[]
    >(searchQuery, tableId, searchPattern, limit)

    // Map to camelCase
    const mappedRecords = records.map((r) => ({
      id: r.id,
      tableId: r.table_id,
      tenantId: r.tenant_id,
      data: r.data,
      createdBy: r.created_by,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    }))

    return { records: mappedRecords, total: mappedRecords.length }
  }

  // ==================== Activity Logging ====================

  /**
   * Log activity for audit trail
   * Uses the existing Activity model with 'note' type to store audit data
   */
  private async logActivity(
    tenantId: string,
    userId: string,
    action: ActivityAction,
    entityType: ActivityEntityType,
    entityId: string,
    details?: Record<string, unknown>
  ): Promise<void> {
    try {
      // Use the Activity model with 'note' type for data builder audit logs
      // Store the audit details in the description field as JSON
      const activityData = {
        tenantId,
        type: 'note' as const,
        subject: `Data Builder: ${action} ${entityType}`,
        description: JSON.stringify({
          module: 'data-builder',
          action,
          entityType,
          entityId,
          timestamp: new Date().toISOString(),
          ...details,
        }),
        ownerId: userId,
        createdBy: userId,
      }

      await prisma.activity.create({ data: activityData })
    } catch (error) {
      // Don't fail the main operation if logging fails
      // This could happen if there are schema differences
      logger.error({ error }, 'Failed to log data builder activity')
    }
  }

  /**
   * Get activity history for an entity
   */
  async getActivityHistory(tenantId: string, entityType: ActivityEntityType, entityId: string, limit: number = 50) {
    try {
      const activities = await prisma.activity.findMany({
        where: {
          tenantId,
          subject: {
            startsWith: 'Data Builder:',
          },
          description: {
            contains: entityId,
          },
        },
        orderBy: { createdAt: 'desc' },
        take: limit,
        include: {
          createdByUser: {
            select: { id: true, firstName: true, lastName: true, email: true },
          },
        },
      })

      // Parse and filter activities
      return activities
        .filter((a) => {
          try {
            const details = JSON.parse(a.description || '{}')
            return details.module === 'data-builder' && details.entityId === entityId
          } catch {
            return false
          }
        })
        .map((a) => {
          const details = JSON.parse(a.description || '{}')
          return {
            id: a.id,
            action: details.action,
            details,
            createdBy: a.createdByUser,
            createdAt: a.createdAt,
          }
        })
    } catch (error) {
      logger.error({ error, entityType, entityId }, 'Failed to get activity history')
      return []
    }
  }
}

export const dataBuilderService = new DataBuilderService()
