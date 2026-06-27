import { z } from 'zod'
import { SmartFolderFilterSchema } from '../smart-filters/filter.schema.js'

// Inbox folder type enum
export const InboxFolderTypeSchema = z.enum(['manual', 'smart'])
export type InboxFolderType = z.infer<typeof InboxFolderTypeSchema>

// Create folder schema
export const createInboxFolderSchema = z.object({
  name: z.string().min(1, 'Name is required').max(100),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, 'Invalid color format')
    .optional()
    .default('#6b7280'),
  type: InboxFolderTypeSchema.optional().default('manual'),
  filterCriteria: SmartFolderFilterSchema.optional(),
  contactGroupId: z.string().uuid().optional(),
})

// Update folder schema
export const updateInboxFolderSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, 'Invalid color format')
    .optional(),
  filterCriteria: SmartFolderFilterSchema.optional(),
  // Note: type cannot be changed after creation
})

// List folders query schema
export const listInboxFoldersQuerySchema = z.object({
  includeCount: z.coerce.boolean().optional().default(true),
})

// Reorder folders schema
export const reorderFoldersSchema = z.object({
  folderIds: z.array(z.string().uuid()).min(1, 'At least one folder ID is required'),
})

// Add conversations to folder schema
export const addConversationsToFolderSchema = z.object({
  conversationIds: z.array(z.string().uuid()).min(1).max(100),
})

// Remove conversations from folder schema
export const removeConversationsFromFolderSchema = z.object({
  conversationIds: z.array(z.string().uuid()).min(1).max(100),
})

// Get smart folder conversations schema
export const getSmartFolderConversationsSchema = z.object({
  skip: z.coerce.number().int().min(0).optional().default(0),
  take: z.coerce.number().int().min(1).max(100).optional().default(50),
})

// Filter template schema
export const FilterTemplateSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  category: z.enum(['inbox', 'contacts']),
  icon: z.string(),
  filterCriteria: SmartFolderFilterSchema,
  requiresConfiguration: z
    .array(
      z.object({
        field: z.string(),
        type: z.enum(['select', 'multiselect', 'number']),
        label: z.string(),
      })
    )
    .optional(),
})

// Types
export type CreateInboxFolderInput = z.infer<typeof createInboxFolderSchema>
export type UpdateInboxFolderInput = z.infer<typeof updateInboxFolderSchema>
export type ListInboxFoldersQuery = z.infer<typeof listInboxFoldersQuerySchema>
export type ReorderFoldersInput = z.infer<typeof reorderFoldersSchema>
export type AddConversationsToFolderInput = z.infer<typeof addConversationsToFolderSchema>
export type RemoveConversationsFromFolderInput = z.infer<typeof removeConversationsFromFolderSchema>
export type GetSmartFolderConversationsQuery = z.infer<typeof getSmartFolderConversationsSchema>
export type FilterTemplate = z.infer<typeof FilterTemplateSchema>

// Response types
export interface InboxFolderResponse {
  id: string
  name: string
  color: string
  order: number
  type: InboxFolderType
  conversationCount?: number
  filterCriteria?: any
  contactGroupId?: string | null
  createdAt: Date
  updatedAt: Date
}

export interface ListInboxFoldersResponse {
  folders: InboxFolderResponse[]
}

export interface AddConversationsToFolderResponse {
  added: number
  alreadyInFolder: number
}

export interface RemoveConversationsFromFolderResponse {
  removed: number
}
