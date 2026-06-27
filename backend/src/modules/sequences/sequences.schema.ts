import { z } from 'zod'

// Sequence status enum
export const sequenceStatuses = ['draft', 'active', 'paused'] as const
export type SequenceStatus = (typeof sequenceStatuses)[number]

// Step types
export const stepTypes = ['email', 'wait'] as const
export type StepType = (typeof stepTypes)[number]

// Enrollment statuses
export const enrollmentStatuses = ['active', 'completed', 'replied', 'cancelled'] as const
export type EnrollmentStatus = (typeof enrollmentStatuses)[number]

// Sequence settings schema - for timezone and send window configuration
export const sequenceSettingsSchema = z.object({
  description: z.string().max(500).optional(),
  timezone: z.string().optional().default('Africa/Johannesburg'),
  sendWindowStart: z.number().int().min(0).max(23).optional().default(9),
  sendWindowEnd: z.number().int().min(0).max(23).optional().default(17),
})
export type SequenceSettings = z.infer<typeof sequenceSettingsSchema>

// Create sequence schema
export const createSequenceSchema = z.object({
  name: z.string().min(1, 'Name is required').max(200),
  settings: sequenceSettingsSchema.optional().default({}),
})

// Update sequence schema
export const updateSequenceSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  status: z.enum(sequenceStatuses).optional(),
  settings: sequenceSettingsSchema.optional(),
})

// List sequences query schema
export const listSequencesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
  status: z.enum(sequenceStatuses).optional(),
  search: z.string().max(200).optional(),
  sortBy: z.string().optional().default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).optional().default('desc'),
})

// Create step schema
export const createStepSchema = z
  .object({
    type: z.enum(stepTypes),
    order: z.number().int().min(0).optional(),
    subject: z.string().max(500).optional().nullable(),
    content: z.string().optional().nullable(),
    waitDays: z.number().int().min(0).optional().nullable(),
    waitHours: z.number().int().min(0).max(23).optional().nullable(),
    workingHoursOnly: z.boolean().optional().default(false),
  })
  .refine((data) => data.type !== 'wait' || (data.waitDays || 0) > 0 || (data.waitHours || 0) > 0, {
    message: 'Wait step must have at least 1 hour or 1 day',
  })

// Update step schema
export const updateStepSchema = z
  .object({
    type: z.enum(stepTypes).optional(),
    order: z.number().int().min(0).optional(),
    subject: z.string().max(500).optional().nullable(),
    content: z.string().optional().nullable(),
    waitDays: z.number().int().min(0).optional().nullable(),
    waitHours: z.number().int().min(0).max(23).optional().nullable(),
    workingHoursOnly: z.boolean().optional(),
  })
  .refine(
    (data) => {
      // Only validate if type is explicitly 'wait' in the update
      if (data.type !== 'wait') return true
      return (data.waitDays || 0) > 0 || (data.waitHours || 0) > 0
    },
    { message: 'Wait step must have at least 1 hour or 1 day' }
  )

// Enroll contacts schema
export const enrollContactsSchema = z.object({
  contactIds: z.array(z.string().uuid()).min(1, 'At least one contact is required'),
})

// List enrollments query schema
export const listEnrollmentsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
  status: z.enum(enrollmentStatuses).optional(),
})

// Params schemas
export const sequenceParamsSchema = z.object({
  id: z.string().uuid('Invalid sequence ID'),
})

export const stepParamsSchema = z.object({
  id: z.string().uuid('Invalid sequence ID'),
  stepId: z.string().uuid('Invalid step ID'),
})

export const enrollmentParamsSchema = z.object({
  id: z.string().uuid('Invalid sequence ID'),
  enrollmentId: z.string().uuid('Invalid enrollment ID'),
})

// Export types
export type CreateSequenceInput = z.infer<typeof createSequenceSchema>
export type UpdateSequenceInput = z.infer<typeof updateSequenceSchema>
export type ListSequencesQuery = z.infer<typeof listSequencesQuerySchema>
export type CreateStepInput = z.infer<typeof createStepSchema>
export type UpdateStepInput = z.infer<typeof updateStepSchema>
export type EnrollContactsInput = z.infer<typeof enrollContactsSchema>
export type ListEnrollmentsQuery = z.infer<typeof listEnrollmentsQuerySchema>
