import { z } from 'zod'

export const activityTypeSchema = z.enum(['task', 'note', 'call', 'meeting', 'email', 'quote_event'])
export const quoteEventTypeSchema = z.enum(['sent', 'viewed', 'accepted', 'rejected'])
export const prioritySchema = z.enum(['low', 'medium', 'high', 'urgent'])
export const callDirectionSchema = z.enum(['inbound', 'outbound'])
export const meetingStatusSchema = z.enum(['scheduled', 'completed', 'cancelled', 'no_show'])
export const completionTypeSchema = z.enum(['manual', 'document_upload'])
export const recurrenceFrequencySchema = z.enum(['none', 'daily', 'weekly', 'monthly', 'custom'])
export const recurrenceUnitSchema = z.enum(['days', 'weeks', 'months'])

// Base schema without refinement (for partial to work)
const baseActivitySchema = z.object({
  type: activityTypeSchema,
  subject: z.string().min(1, 'Subject is required'),
  description: z.string().optional(),

  // Task fields
  dueDate: z.string().datetime().optional(),
  priority: prioritySchema.optional(),

  // Completion criteria fields
  completionType: completionTypeSchema.optional(),
  requiredDocumentLabel: z.string().optional(),
  completionEmailTo: z.string().email().optional().or(z.literal('')),

  // Call fields
  callDirection: callDirectionSchema.optional(),
  callDuration: z.number().int().min(0).optional(),
  callOutcome: z.string().optional(),
  phoneNumber: z.string().optional(),

  // Meeting fields
  meetingStartTime: z.string().datetime().optional(),
  meetingEndTime: z.string().datetime().optional(),
  meetingLocation: z.string().optional(),
  meetingLink: z.string().url().optional().or(z.literal('')),
  meetingStatus: meetingStatusSchema.optional(),

  // Relationships
  contactId: z.string().uuid().optional(),
  companyId: z.string().uuid().optional(),
  dealId: z.string().uuid().optional(),
  assignedToId: z.string().uuid().optional(),

  // Quote event fields
  quoteId: z.string().uuid().optional(),
  quoteEventType: quoteEventTypeSchema.optional(),

  // Email conversation reference for navigation
  conversationId: z.string().uuid().optional(),

  // Recurrence fields
  recurrenceFrequency: recurrenceFrequencySchema.optional(),
  recurrenceDayOfWeek: z.number().int().min(0).max(6).optional(), // 0=Sunday, 6=Saturday
  recurrenceDayOfMonth: z.number().int().min(1).max(31).optional(),
  recurrenceInterval: z.number().int().min(1).max(365).optional(),
  recurrenceUnit: recurrenceUnitSchema.optional(),
  recurrenceEndDate: z.string().datetime().optional(),
})

// Create schema with recurrence validation
export const createActivitySchema = baseActivitySchema.refine(
  (data) => {
    // Validate recurrence config based on frequency
    if (data.recurrenceFrequency === 'weekly' && data.recurrenceDayOfWeek === undefined) {
      return false
    }
    if (data.recurrenceFrequency === 'monthly' && data.recurrenceDayOfMonth === undefined) {
      return false
    }
    if (data.recurrenceFrequency === 'custom') {
      return data.recurrenceInterval !== undefined && data.recurrenceUnit !== undefined
    }
    return true
  },
  {
    message: 'Missing required recurrence configuration for selected frequency',
    path: ['recurrenceFrequency'],
  }
)

export const updateActivitySchema = baseActivitySchema.partial().extend({
  completedAt: z.string().datetime().nullable().optional(),
})

export const listActivitiesQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  type: activityTypeSchema.optional(),
  contactId: z.string().uuid().optional(),
  companyId: z.string().uuid().optional(),
  dealId: z.string().uuid().optional(),
  conversationId: z.string().uuid().optional(),
  ownerId: z.string().uuid().optional(),
  assignedToId: z.string().uuid().optional(),
  completed: z.enum(['true', 'false']).optional(),
  overdue: z.enum(['true', 'false']).optional(),
  // Date range filtering
  dueBefore: z.string().datetime().optional(),
  dueAfter: z.string().datetime().optional(),
  dueToday: z.enum(['true', 'false']).optional(),
  sortBy: z.enum(['createdAt', 'dueDate', 'subject', 'type']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
})

export type CreateActivityInput = z.infer<typeof createActivitySchema>
export type UpdateActivityInput = z.infer<typeof updateActivitySchema>
export type ListActivitiesQuery = z.infer<typeof listActivitiesQuerySchema>
