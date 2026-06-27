import { z } from 'zod'

// Custom field types enum
export const customFieldTypes = [
  'text',
  'long_text',
  'number',
  'currency',
  'percent',
  'date',
  'datetime',
  'checkbox',
  'select',
  'multi_select',
  'url',
  'email',
  'phone',
  'user',
  'contact',
  'company',
  'deal',
  'file',
  'formula',
] as const

export const customFieldTypeSchema = z.enum(customFieldTypes)
export type CustomFieldType = z.infer<typeof customFieldTypeSchema>

// View types
export const viewTypes = ['table', 'kanban', 'calendar', 'gallery'] as const
export const viewTypeSchema = z.enum(viewTypes)
export type ViewType = z.infer<typeof viewTypeSchema>

// ============================================
// Table Schemas
// ============================================

export const createTableSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().max(500).optional(),
  icon: z.string().max(50).optional(),
  color: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/)
    .optional(),
})

export const updateTableSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  description: z.string().max(500).optional(),
  icon: z.string().max(50).optional(),
  color: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/)
    .optional(),
  defaultView: viewTypeSchema.optional(),
})

export const tableParamsSchema = z.object({
  id: z.string().uuid(),
})

export const tableSlugParamsSchema = z.object({
  idOrSlug: z.string().min(1),
})

export type CreateTableInput = z.infer<typeof createTableSchema>
export type UpdateTableInput = z.infer<typeof updateTableSchema>

// ============================================
// Field Schemas
// ============================================

// Select option schema for select/multi_select fields
export const selectOptionSchema = z.object({
  id: z.string(),
  label: z.string(),
  color: z.string().optional(),
})

// Field config schema (varies by field type)
export const fieldConfigSchema = z
  .object({
    // For select/multi_select
    options: z.array(selectOptionSchema).optional(),
    // For currency
    currency: z.string().optional(),
    decimals: z.number().int().min(0).max(10).optional(),
    // For number
    min: z.number().optional(),
    max: z.number().optional(),
    // For formula
    formula: z.string().optional(),
    // For user/contact/company/deal
    multiple: z.boolean().optional(),
  })
  .passthrough()

export const createFieldSchema = z.object({
  name: z.string().min(1).max(100),
  type: customFieldTypeSchema,
  config: fieldConfigSchema.optional(),
  isRequired: z.boolean().optional(),
  order: z.number().int().optional(),
  defaultValue: z.unknown().optional(),
})

export const updateFieldSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  type: customFieldTypeSchema.optional(),
  config: fieldConfigSchema.optional(),
  isRequired: z.boolean().optional(),
  width: z.number().int().min(50).max(1000).optional(),
  defaultValue: z.unknown().optional(),
})

export const reorderFieldsSchema = z.object({
  fieldIds: z.array(z.string().uuid()),
})

export const fieldParamsSchema = z.object({
  id: z.string().uuid(),
  fieldId: z.string().uuid(),
})

export type CreateFieldInput = z.infer<typeof createFieldSchema>
export type UpdateFieldInput = z.infer<typeof updateFieldSchema>
export type ReorderFieldsInput = z.infer<typeof reorderFieldsSchema>

// ============================================
// Record Schemas
// ============================================

export const createRecordSchema = z.object({
  data: z.record(z.string(), z.unknown()),
})

export const updateRecordSchema = z.object({
  data: z.record(z.string(), z.unknown()),
})

export const bulkCreateRecordsSchema = z.object({
  records: z.array(
    z.object({
      data: z.record(z.string(), z.unknown()),
    })
  ),
})

export const bulkUpdateRecordsSchema = z.object({
  recordIds: z.array(z.string().uuid()),
  data: z.record(z.string(), z.unknown()),
})

export const bulkDeleteRecordsSchema = z.object({
  recordIds: z.array(z.string().uuid()),
})

export const recordParamsSchema = z.object({
  id: z.string().uuid(),
  recordId: z.string().uuid(),
})

// Record list query params
export const listRecordsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  sortBy: z.string().optional(),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
  filters: z.string().optional(), // JSON string of filters
})

export type CreateRecordInput = z.infer<typeof createRecordSchema>
export type UpdateRecordInput = z.infer<typeof updateRecordSchema>
export type BulkCreateRecordsInput = z.infer<typeof bulkCreateRecordsSchema>
export type BulkUpdateRecordsInput = z.infer<typeof bulkUpdateRecordsSchema>
export type BulkDeleteRecordsInput = z.infer<typeof bulkDeleteRecordsSchema>
export type ListRecordsQuery = z.infer<typeof listRecordsQuerySchema>

// ============================================
// View Schemas
// ============================================

export const viewConfigSchema = z
  .object({
    // For table view
    columns: z.array(z.string()).optional(),
    sortBy: z.string().optional(),
    sortOrder: z.enum(['asc', 'desc']).optional(),
    filters: z
      .array(
        z.object({
          field: z.string(),
          operator: z.string(),
          value: z.unknown(),
        })
      )
      .optional(),
    // For kanban view
    groupByField: z.string().optional(),
    // For calendar view
    dateField: z.string().optional(),
    titleField: z.string().optional(),
    // For gallery view
    coverField: z.string().optional(),
  })
  .passthrough()

export const createViewSchema = z.object({
  name: z.string().min(1).max(100),
  type: viewTypeSchema,
  config: viewConfigSchema.optional(),
})

export const updateViewSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  config: viewConfigSchema.optional(),
  isDefault: z.boolean().optional(),
})

export const viewParamsSchema = z.object({
  id: z.string().uuid(),
  viewId: z.string().uuid(),
})

export type CreateViewInput = z.infer<typeof createViewSchema>
export type UpdateViewInput = z.infer<typeof updateViewSchema>

// ============================================
// Export Schemas
// ============================================

export const exportFormats = ['csv', 'json'] as const
export const exportFormatSchema = z.enum(exportFormats)
export type ExportFormat = z.infer<typeof exportFormatSchema>

export const exportQuerySchema = z.object({
  format: exportFormatSchema.default('csv'),
})

export type ExportQuery = z.infer<typeof exportQuerySchema>

// ============================================
// Import Schemas
// ============================================

export const importRecordsSchema = z.object({
  // CSV content as string
  csvContent: z.string().min(1, 'CSV content is required'),
  // Mapping of CSV columns to field slugs (optional - auto-maps if not provided)
  columnMapping: z.record(z.string(), z.string()).optional(),
  // Options
  skipFirstRow: z.boolean().default(true), // Skip header row
  updateExisting: z.boolean().default(false), // Update if unique field matches
  uniqueFieldSlug: z.string().optional(), // Field to match for updates
})

export type ImportRecordsInput = z.infer<typeof importRecordsSchema>

// ============================================
// File Upload Schemas
// ============================================

export const uploadUrlSchema = z.object({
  filename: z.string().min(1).max(255),
  contentType: z.string().min(1),
})

export type UploadUrlInput = z.infer<typeof uploadUrlSchema>

// ============================================
// Search Schemas
// ============================================

export const searchRecordsSchema = z.object({
  query: z.string().min(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
})

export type SearchRecordsInput = z.infer<typeof searchRecordsSchema>
