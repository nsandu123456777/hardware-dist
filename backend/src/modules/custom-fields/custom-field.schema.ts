import { z } from 'zod'

// CRM custom field types
export const crmCustomFieldTypes = [
  'text',
  'long_text',
  'number',
  'currency',
  'date',
  'datetime',
  'single_select',
  'multi_select',
  'checkbox',
  'url',
  'email',
  'phone',
] as const

export type CrmCustomFieldType = (typeof crmCustomFieldTypes)[number]

// CRM entity types that support custom fields
export const crmEntityTypes = ['contact', 'deal', 'company'] as const
export type CrmEntityType = (typeof crmEntityTypes)[number]

// Field key validation: lowercase letters, numbers, underscores, must start with letter
const fieldKeySchema = z
  .string()
  .min(1, 'Field key is required')
  .max(50, 'Field key must be at most 50 characters')
  .regex(
    /^[a-z][a-z0-9_]*$/,
    'Field key must start with a letter and contain only lowercase letters, numbers, and underscores'
  )

// Create custom field definition schema
export const createCustomFieldSchema = z
  .object({
    entityType: z.enum(crmEntityTypes),
    fieldKey: fieldKeySchema,
    name: z.string().min(1, 'Name is required').max(100, 'Name must be at most 100 characters'),
    description: z.string().max(500).optional().nullable(),
    fieldType: z.enum(crmCustomFieldTypes),
    options: z.array(z.string().min(1).max(100)).optional().nullable(),
    isRequired: z.boolean().optional().default(false),
    minValue: z.number().optional().nullable(),
    maxValue: z.number().optional().nullable(),
    maxLength: z.number().int().positive().optional().nullable(),
    order: z.number().int().min(0).optional(),
  })
  .refine(
    (data) => {
      // Require options for select types
      if (['single_select', 'multi_select'].includes(data.fieldType)) {
        return data.options && data.options.length > 0
      }
      return true
    },
    {
      message: 'Options are required for select field types',
      path: ['options'],
    }
  )
  .refine(
    (data) => {
      // Validate min/max for numeric types
      if (['number', 'currency'].includes(data.fieldType)) {
        if (
          data.minValue !== null &&
          data.maxValue !== null &&
          data.minValue !== undefined &&
          data.maxValue !== undefined
        ) {
          return data.minValue <= data.maxValue
        }
      }
      return true
    },
    {
      message: 'Minimum value must be less than or equal to maximum value',
      path: ['minValue'],
    }
  )

export type CreateCustomFieldInput = z.infer<typeof createCustomFieldSchema>

// Update custom field definition schema
export const updateCustomFieldSchema = z
  .object({
    name: z.string().min(1).max(100).optional(),
    description: z.string().max(500).optional().nullable(),
    fieldType: z.enum(crmCustomFieldTypes).optional(),
    options: z.array(z.string().min(1).max(100)).optional().nullable(),
    isRequired: z.boolean().optional(),
    minValue: z.number().optional().nullable(),
    maxValue: z.number().optional().nullable(),
    maxLength: z.number().int().positive().optional().nullable(),
    isActive: z.boolean().optional(),
    order: z.number().int().min(0).optional(),
  })
  .refine(
    (data) => {
      // Require options for select types (only if fieldType is being updated)
      if (data.fieldType && ['single_select', 'multi_select'].includes(data.fieldType)) {
        return data.options && data.options.length > 0
      }
      return true
    },
    {
      message: 'Options are required for select field types',
      path: ['options'],
    }
  )

export type UpdateCustomFieldInput = z.infer<typeof updateCustomFieldSchema>

// Reorder custom fields schema
export const reorderCustomFieldsSchema = z.object({
  fieldIds: z.array(z.string().uuid()).min(1, 'At least one field ID is required'),
})

export type ReorderCustomFieldsInput = z.infer<typeof reorderCustomFieldsSchema>

// List custom fields query schema
export const listCustomFieldsQuerySchema = z.object({
  entityType: z.enum(crmEntityTypes),
  includeInactive: z
    .string()
    .transform((val) => val === 'true')
    .optional()
    .default('false'),
})

export type ListCustomFieldsQuery = z.infer<typeof listCustomFieldsQuerySchema>

// Response types
export interface CustomFieldResponse {
  id: string
  tenantId: string
  entityType: CrmEntityType
  fieldKey: string
  name: string
  description: string | null
  fieldType: CrmCustomFieldType
  options: string[] | null
  isRequired: boolean
  minValue: number | null
  maxValue: number | null
  maxLength: number | null
  isActive: boolean
  order: number
  createdBy: string | null
  createdAt: Date
  updatedAt: Date
  creator?: {
    id: string
    firstName: string
    lastName: string
  } | null
}

export interface CustomFieldValidationResult {
  valid: boolean
  errors: Record<string, string>
}
