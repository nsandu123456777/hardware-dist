/**
 * Group Automation Schemas
 *
 * Zod validation schemas and TypeScript types for group-based automations.
 * Automations trigger actions when contacts enter or leave contact groups.
 */

import { z } from 'zod'

// ============================================================================
// Enums (matching Prisma schema)
// ============================================================================

export const automationTriggers = ['on_group_enter', 'on_group_leave'] as const
export type AutomationTrigger = (typeof automationTriggers)[number]

export const automationActions = ['start_sequence', 'send_notification', 'update_field', 'webhook'] as const
export type AutomationAction = (typeof automationActions)[number]

export const automationExecutionStatuses = ['pending', 'running', 'success', 'failed', 'skipped'] as const
export type AutomationExecutionStatus = (typeof automationExecutionStatuses)[number]

// ============================================================================
// Action Config Schemas
// ============================================================================

/**
 * Config for start_sequence action
 */
export const startSequenceConfigSchema = z.object({
  sequenceId: z.string().uuid('Invalid sequence ID'),
  skipIfEnrolled: z.boolean().default(true),
})
export type StartSequenceConfig = z.infer<typeof startSequenceConfigSchema>

/**
 * Config for send_notification action
 */
export const sendNotificationConfigSchema = z.object({
  userIds: z.array(z.string().uuid()).default([]), // Empty = notify group/contact owner
  message: z.string().min(1, 'Message is required').max(500),
  channel: z.enum(['in_app']).default('in_app'), // Future: 'email', 'slack'
})
export type SendNotificationConfig = z.infer<typeof sendNotificationConfigSchema>

/**
 * Config for update_field action
 */
export const updateFieldConfigSchema = z.object({
  field: z.string().min(1, 'Field name is required'),
  value: z.union([z.string(), z.number(), z.boolean()]),
})
export type UpdateFieldConfig = z.infer<typeof updateFieldConfigSchema>

/**
 * Config for webhook action
 */
export const webhookConfigSchema = z.object({
  url: z.string().url('Invalid webhook URL'),
  method: z.enum(['POST', 'PUT']).default('POST'),
  headers: z.record(z.string()).default({}),
  includeContactData: z.boolean().default(true),
})
export type WebhookConfig = z.infer<typeof webhookConfigSchema>

/**
 * Union of all action configs
 */
export type ActionConfig = StartSequenceConfig | SendNotificationConfig | UpdateFieldConfig | WebhookConfig

// ============================================================================
// CRUD Schemas
// ============================================================================

/**
 * Create automation schema with action-type-specific config validation
 */
export const createGroupAutomationSchema = z
  .object({
    groupId: z.string().uuid('Invalid group ID'),
    name: z.string().min(1, 'Name is required').max(100),
    description: z.string().max(500).optional().nullable(),
    isActive: z.boolean().optional().default(true),
    triggerType: z.enum(automationTriggers),
    actionType: z.enum(automationActions),
    actionConfig: z.record(z.unknown()), // Validated based on actionType below
  })
  .strict()
  .superRefine((data, ctx) => {
    // Validate actionConfig based on actionType
    let result
    switch (data.actionType) {
      case 'start_sequence':
        result = startSequenceConfigSchema.safeParse(data.actionConfig)
        break
      case 'send_notification':
        result = sendNotificationConfigSchema.safeParse(data.actionConfig)
        break
      case 'update_field':
        result = updateFieldConfigSchema.safeParse(data.actionConfig)
        break
      case 'webhook':
        result = webhookConfigSchema.safeParse(data.actionConfig)
        break
    }

    if (!result?.success) {
      result?.error.errors.forEach((err) => {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: err.message,
          path: ['actionConfig', ...err.path],
        })
      })
    }
  })

export type CreateGroupAutomationInput = z.infer<typeof createGroupAutomationSchema>

/**
 * Update automation schema (partial)
 */
export const updateGroupAutomationSchema = z
  .object({
    name: z.string().min(1).max(100).optional(),
    description: z.string().max(500).optional().nullable(),
    isActive: z.boolean().optional(),
    triggerType: z.enum(automationTriggers).optional(),
    actionType: z.enum(automationActions).optional(),
    actionConfig: z.record(z.unknown()).optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    // Only validate actionConfig if both actionType and actionConfig are provided
    if (data.actionType && data.actionConfig) {
      let result
      switch (data.actionType) {
        case 'start_sequence':
          result = startSequenceConfigSchema.safeParse(data.actionConfig)
          break
        case 'send_notification':
          result = sendNotificationConfigSchema.safeParse(data.actionConfig)
          break
        case 'update_field':
          result = updateFieldConfigSchema.safeParse(data.actionConfig)
          break
        case 'webhook':
          result = webhookConfigSchema.safeParse(data.actionConfig)
          break
      }

      if (!result?.success) {
        result?.error.errors.forEach((err) => {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: err.message,
            path: ['actionConfig', ...err.path],
          })
        })
      }
    }
  })

export type UpdateGroupAutomationInput = z.infer<typeof updateGroupAutomationSchema>

/**
 * List automations query params
 */
export const listGroupAutomationsQuerySchema = z.object({
  groupId: z.string().uuid().optional(),
  isActive: z.coerce.boolean().optional(),
  triggerType: z.enum(automationTriggers).optional(),
  actionType: z.enum(automationActions).optional(),
  page: z.coerce.number().int().positive().optional().default(1),
  limit: z.coerce.number().int().positive().max(100).optional().default(20),
})

export type ListGroupAutomationsQuery = z.infer<typeof listGroupAutomationsQuerySchema>

/**
 * List executions query params
 */
export const listAutomationExecutionsQuerySchema = z.object({
  status: z.enum(automationExecutionStatuses).optional(),
  contactId: z.string().uuid().optional(),
  page: z.coerce.number().int().positive().optional().default(1),
  limit: z.coerce.number().int().positive().max(100).optional().default(50),
})

export type ListAutomationExecutionsQuery = z.infer<typeof listAutomationExecutionsQuerySchema>

// ============================================================================
// Response Types
// ============================================================================

export interface GroupAutomationResponse {
  id: string
  groupId: string
  name: string
  description: string | null
  isActive: boolean
  triggerType: AutomationTrigger
  actionType: AutomationAction
  actionConfig: ActionConfig
  createdBy: string
  createdAt: Date
  updatedAt: Date
  group?: {
    id: string
    name: string
    color: string
    type: 'static' | 'smart'
  }
  _count?: {
    executions: number
  }
}

export interface AutomationExecutionResponse {
  id: string
  automationId: string
  contactId: string
  status: AutomationExecutionStatus
  errorMessage: string | null
  executedAt: Date
  completedAt: Date | null
  metadata: Record<string, unknown> | null
  contact?: {
    id: string
    firstName: string
    lastName: string
    email: string | null
  }
}

export interface ListGroupAutomationsResponse {
  automations: GroupAutomationResponse[]
  pagination: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}

export interface ListAutomationExecutionsResponse {
  executions: AutomationExecutionResponse[]
  pagination: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}

export interface AutomationStatsResponse {
  total: number
  active: number
  inactive: number
  byTrigger: Record<AutomationTrigger, number>
  byAction: Record<AutomationAction, number>
  executions: {
    total: number
    success: number
    failed: number
    pending: number
    skipped: number
  }
}
