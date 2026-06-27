import { z } from 'zod'

// Re-use existing field types from custom-field module
export const pipelineFieldTypes = [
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

export type PipelineFieldType = (typeof pipelineFieldTypes)[number]

// Field key validation: lowercase letters, numbers, underscores, must start with letter
const fieldKeySchema = z
  .string()
  .min(1, 'Field key is required')
  .max(50, 'Field key must be at most 50 characters')
  .regex(
    /^[a-z][a-z0-9_]*$/,
    'Field key must start with a letter and contain only lowercase letters, numbers, and underscores'
  )

// Create pipeline field definition schema
export const createPipelineFieldSchema = z
  .object({
    fieldKey: fieldKeySchema,
    name: z.string().min(1, 'Name is required').max(100, 'Name must be at most 100 characters'),
    description: z.string().max(500).optional().nullable(),
    fieldType: z.enum(pipelineFieldTypes),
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

export type CreatePipelineFieldInput = z.infer<typeof createPipelineFieldSchema>

// Update pipeline field definition schema
export const updatePipelineFieldSchema = z
  .object({
    name: z.string().min(1).max(100).optional(),
    description: z.string().max(500).optional().nullable(),
    fieldType: z.enum(pipelineFieldTypes).optional(),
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

export type UpdatePipelineFieldInput = z.infer<typeof updatePipelineFieldSchema>

// Reorder pipeline fields schema
export const reorderPipelineFieldsSchema = z.object({
  fieldIds: z.array(z.string().uuid()).min(1, 'At least one field ID is required'),
})

export type ReorderPipelineFieldsInput = z.infer<typeof reorderPipelineFieldsSchema>

// List pipeline fields query schema
export const listPipelineFieldsQuerySchema = z.object({
  includeInactive: z
    .string()
    .transform((val) => val === 'true')
    .optional()
    .default('false'),
})

export type ListPipelineFieldsQuery = z.infer<typeof listPipelineFieldsQuerySchema>

// Response types
export interface PipelineFieldResponse {
  id: string
  pipelineId: string
  fieldKey: string
  name: string
  description: string | null
  fieldType: PipelineFieldType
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

export interface PipelineFieldValidationResult {
  valid: boolean
  errors: Record<string, string>
}
