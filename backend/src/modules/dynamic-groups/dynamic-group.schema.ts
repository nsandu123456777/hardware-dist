/**
 * Dynamic Group Schemas
 *
 * Zod validation schemas for dynamic group API endpoints.
 */

import { z } from 'zod'

// ============ Filter Rule Schemas ============

export const FilterOperatorSchema = z.enum(['equals', 'notEquals', 'contains', 'in', 'notIn'])

export const FilterRuleSchema = z.object({
  field: z.string().min(1),
  operator: FilterOperatorSchema,
  value: z.union([z.string(), z.array(z.string()), z.boolean()]),
})

export const FilterRulesSchema = z.object({
  rules: z.array(FilterRuleSchema).min(1).max(10),
  logic: z.enum(['AND', 'OR']).optional().default('AND'),
})

// ============ Request Schemas ============

export const CreateGroupSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().max(500).optional(),
  filterRules: FilterRulesSchema,
})

export const UpdateGroupSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  description: z.string().max(500).nullable().optional(),
  filterRules: FilterRulesSchema.optional(),
})

export const SendMessageSchema = z.object({
  content: z.string().min(1).max(10000),
  attachments: z
    .array(
      z.object({
        key: z.string(),
        name: z.string(),
        type: z.string(),
        size: z.number(),
        width: z.number().optional(),
        height: z.number().optional(),
        duration: z.number().optional(),
      })
    )
    .max(10)
    .optional(),
})

export const PreviewFilterSchema = z.object({
  filterRules: FilterRulesSchema,
})

export const GetMessagesQuerySchema = z.object({
  limit: z.coerce.number().min(1).max(100).default(50),
  before: z.string().datetime().optional(),
})

// ============ Param Schemas ============

export const GroupIdParamSchema = z.object({
  groupId: z.string().uuid(),
})

export const MessageIdParamSchema = z.object({
  groupId: z.string().uuid(),
  messageId: z.string().uuid(),
})

// ============ Types ============

export type CreateGroupInput = z.infer<typeof CreateGroupSchema>
export type UpdateGroupInput = z.infer<typeof UpdateGroupSchema>
export type SendMessageInput = z.infer<typeof SendMessageSchema>
export type PreviewFilterInput = z.infer<typeof PreviewFilterSchema>
export type FilterRules = z.infer<typeof FilterRulesSchema>
export type GetMessagesQuery = z.infer<typeof GetMessagesQuerySchema>
