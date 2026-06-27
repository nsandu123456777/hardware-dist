/**
 * Team Channel Schemas
 *
 * Zod validation schemas for team channel operations.
 */

import { z } from 'zod'

export const channelTypeSchema = z.enum(['public', 'private', 'branch', 'dynamic'])

export const createChannelSchema = z.object({
  name: z
    .string()
    .min(1)
    .max(80)
    .transform((s) => s.toLowerCase().trim().replace(/\s+/g, '-')),
  description: z.string().max(500).optional(),
  isPrivate: z.boolean().optional().default(false),
  channelType: channelTypeSchema.optional(),
  branchId: z.string().uuid().optional(), // For branch channels
  filterRules: z.record(z.unknown()).optional(), // For dynamic channels
  initialMemberIds: z.array(z.string().uuid()).optional(),
})

export const updateChannelSchema = z.object({
  name: z.string().min(1).max(80).optional(),
  description: z.string().max(500).nullable().optional(),
})

export const channelIdParamsSchema = z.object({
  channelId: z.string().uuid(),
})

export const memberIdParamsSchema = z.object({
  channelId: z.string().uuid(),
  userId: z.string().uuid(),
})

export const messageIdParamsSchema = z.object({
  channelId: z.string().uuid(),
  messageId: z.string().uuid(),
})

export const addMembersSchema = z.object({
  userIds: z.array(z.string().uuid()).min(1).max(50),
})

export const updateMemberRoleSchema = z.object({
  role: z.enum(['admin', 'member']),
})

export const updateNotificationPrefSchema = z.object({
  notificationPref: z.enum(['all', 'mentions', 'none']),
})

export const sendMessageSchema = z.object({
  content: z.string().min(1).max(10000),
  attachments: z
    .array(
      z.object({
        key: z.string().min(1), // Storage key (not URL)
        name: z.string().min(1).max(255), // Original filename
        type: z.string().min(1), // MIME type
        size: z.number().int().positive(), // File size in bytes
        width: z.number().int().positive().optional(), // Image/video width
        height: z.number().int().positive().optional(), // Image/video height
        duration: z.number().positive().optional(), // Audio/video duration
      })
    )
    .max(10)
    .optional(),
})

export const getMessagesQuerySchema = z.object({
  limit: z.string().transform(Number).pipe(z.number().min(1).max(100)).optional(),
  before: z.string().datetime().optional(),
})

export type CreateChannelInput = z.infer<typeof createChannelSchema>
export type UpdateChannelInput = z.infer<typeof updateChannelSchema>
export type AddMembersInput = z.infer<typeof addMembersSchema>
export type SendMessageInput = z.infer<typeof sendMessageSchema>
