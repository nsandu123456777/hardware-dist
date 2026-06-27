/**
 * Direct Message Schemas
 *
 * Zod validation schemas for direct message API endpoints.
 */

import { z } from 'zod'

// ============ Enums ============

export const DirectConversationTypeSchema = z.enum(['direct', 'group'])

// ============ Request Schemas ============

export const CreateConversationSchema = z.object({
  type: DirectConversationTypeSchema,
  name: z.string().max(100).optional(),
  participantIds: z.array(z.string().uuid()).min(1).max(9),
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

export const EditMessageSchema = z.object({
  content: z.string().min(1).max(10000),
})

export const AddParticipantsSchema = z.object({
  userIds: z.array(z.string().uuid()).min(1).max(9),
})

export const GetMessagesQuerySchema = z.object({
  limit: z.coerce.number().min(1).max(100).default(50),
  before: z.string().datetime().optional(),
})

// ============ Param Schemas ============

export const ConversationIdParamSchema = z.object({
  conversationId: z.string().uuid(),
})

export const MessageIdParamSchema = z.object({
  conversationId: z.string().uuid(),
  messageId: z.string().uuid(),
})

// ============ Types ============

export type CreateConversationInput = z.infer<typeof CreateConversationSchema>
export type SendMessageInput = z.infer<typeof SendMessageSchema>
export type EditMessageInput = z.infer<typeof EditMessageSchema>
export type AddParticipantsInput = z.infer<typeof AddParticipantsSchema>
export type GetMessagesQuery = z.infer<typeof GetMessagesQuerySchema>
