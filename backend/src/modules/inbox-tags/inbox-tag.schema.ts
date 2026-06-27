import { z } from 'zod'

// Create tag schema
export const createInboxTagSchema = z.object({
  name: z.string().min(1, 'Name is required').max(50),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, 'Invalid color format')
    .optional()
    .default('#6b7280'),
})

// Update tag schema
export const updateInboxTagSchema = z.object({
  name: z.string().min(1).max(50).optional(),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, 'Invalid color format')
    .optional(),
})

// List tags query schema
export const listInboxTagsQuerySchema = z.object({
  includeCount: z.coerce.boolean().optional().default(true),
})

// Reorder tags schema
export const reorderTagsSchema = z.object({
  tagIds: z.array(z.string().uuid()).min(1, 'At least one tag ID is required'),
})

// Apply tags to conversation schema (bulk operation)
export const applyTagsToConversationSchema = z.object({
  tagIds: z.array(z.string().uuid()).max(10, 'Maximum 10 tags per conversation'),
})

// Types
export type CreateInboxTagInput = z.infer<typeof createInboxTagSchema>
export type UpdateInboxTagInput = z.infer<typeof updateInboxTagSchema>
export type ListInboxTagsQuery = z.infer<typeof listInboxTagsQuerySchema>
export type ReorderTagsInput = z.infer<typeof reorderTagsSchema>
export type ApplyTagsToConversationInput = z.infer<typeof applyTagsToConversationSchema>

// Response types
export interface InboxTagResponse {
  id: string
  name: string
  color: string
  order: number
  conversationCount?: number
  createdAt: Date
  updatedAt: Date
}

export interface ListInboxTagsResponse {
  tags: InboxTagResponse[]
}
