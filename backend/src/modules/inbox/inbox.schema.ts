import { z } from 'zod'

// Conversation channel enum (all Chatwoot channels)
export const conversationChannels = ['email', 'sms', 'whatsapp', 'chat', 'instagram', 'facebook', 'telegram'] as const
export type ConversationChannel = (typeof conversationChannels)[number]

// Conversation status enum
export const conversationStatuses = ['pending', 'open', 'closed', 'archived'] as const
export type ConversationStatus = (typeof conversationStatuses)[number]

// Message direction enum
export const messageDirections = ['inbound', 'outbound'] as const
export type MessageDirection = (typeof messageDirections)[number]

// Assignment filter enum (for Mine/Unassigned/All tabs)
export const assignmentFilters = ['mine', 'unassigned', 'all'] as const
export type AssignmentFilterValue = (typeof assignmentFilters)[number]

// Workflow filter (Phase R.4) — derived from the intake email a conversation
// landed on. Used by the inbox All/Quoting/Recruitment chip and to swap the
// parse CTA in the conversation header.
export const conversationWorkflows = ['quoting', 'recruitment'] as const
export type ConversationWorkflowValue = (typeof conversationWorkflows)[number]

// Create conversation schema
export const createConversationSchema = z.object({
  channel: z.enum(conversationChannels),
  subject: z.string().max(500).optional().nullable(),
  contactId: z.string().uuid('Invalid contact ID').optional().nullable(),
  assignedTo: z.string().uuid('Invalid user ID').optional().nullable(),
  emailConnectionId: z.string().uuid('Invalid email connection ID').optional().nullable(),
})

// Update conversation schema
export const updateConversationSchema = z.object({
  status: z.enum(conversationStatuses).optional(),
  subject: z.string().max(500).optional().nullable(),
  assignedTo: z.string().uuid('Invalid user ID').optional().nullable(),
  contactId: z.string().uuid('Invalid contact ID').optional().nullable(),
})

// List conversations query schema
export const listConversationsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
  cursor: z.string().optional(), // For cursor-based pagination
  status: z.enum(conversationStatuses).optional(),
  channel: z.enum(conversationChannels).optional(),
  contactId: z.string().uuid().optional(),
  assignedTo: z.string().uuid().optional(),
  assignment: z.enum(assignmentFilters).optional().default('all'),
  search: z.string().max(200).optional(),
  sortBy: z.string().optional().default('lastMessageAt'),
  sortOrder: z.enum(['asc', 'desc']).optional().default('desc'),
  folderId: z.string().uuid().optional(),
  tagId: z.string().uuid().optional(),
  tagIds: z.array(z.string().uuid()).optional(),
  // Branch filtering (optional - if not set, uses user's branch access automatically)
  branchId: z.string().uuid().optional(),
  // Workflow filter (Phase R.4): narrow to conversations whose intake address
  // matches one of the tenant's configured workflows.
  workflow: z.enum(conversationWorkflows).optional(),
  // Workflow sub-filter (Phase R.9): within a workflow, distinguish inbound
  // inquiries (Applications / quote requests) from outbound correspondence
  // (call-in / scheduled / booking emails — anything firing through the
  // recruitment-conversations or future quoting-conversations services).
  // Resolution rule (see inbox.service.ts):
  //   inquiry      → emailThreadId IS NULL
  //   correspondence → emailThreadId matches the workflow's threadKey prefix
  //                    (recr:* for recruitment; quot:* once quoting wires up)
  // 'all' (default) returns everything within the workflow. Used by the
  // quoting workflow chip row; recruitment switched to recruitmentStage in R.10.
  workflowType: z.enum(['all', 'inquiry', 'correspondence']).optional(),
  // Recruitment stage chip (Phase R.10) — replaces workflowType inside the
  // recruitment workflow with operationally meaningful buckets. Mapping in
  // inbox.service.ts joins to RecruitmentCandidate.status for candidate
  // chips, or matches emailThreadId LIKE 'recr:group:%' for range_bookings.
  recruitmentStage: z
    .enum([
      'all',
      'pending_review', // includes pending_review + flagged_for_review
      'called_in',
      'awaiting_assessment',
      'booked', // grouped + assessment_booked
      'manpower', // passed_assessment
      'rejected', // rejected + do_not_use
      'range_bookings',
    ])
    .optional(),
  // R.15: read-state sub-filter. 'unread' → conversation.unreadCount > 0;
  // 'read' → unreadCount === 0; 'all' → no filter. Defaults to 'all' so
  // existing callers are unaffected; the frontend defaults to 'unread'.
  readState: z.enum(['all', 'unread', 'read']).optional().default('all'),
})

// Attachment schema for outbound messages
export const attachmentSchema = z.object({
  key: z.string().min(1, 'Attachment key is required'),
  filename: z.string().max(255, 'Filename too long'),
  contentType: z.string().min(1, 'Content type is required'),
  size: z
    .number()
    .int()
    .min(0)
    .max(50 * 1024 * 1024, 'Attachment too large (max 50MB)'),
})

// Create message schema
export const createMessageSchema = z.object({
  content: z.string().min(1, 'Message content is required'),
  channel: z.enum(conversationChannels).optional(),
  htmlContent: z.string().max(100000, 'HTML content too large').optional(),
  attachments: z.array(attachmentSchema).max(10, 'Too many attachments (max 10)').optional(),
  isPrivate: z.boolean().optional().default(false),
  mentions: z.array(z.string().uuid()).optional(),
  emailConnectionId: z.string().uuid('Invalid email connection ID').optional(),
})

// Get conversation params schema
export const conversationParamsSchema = z.object({
  id: z.string().uuid('Invalid conversation ID'),
})

// Upload URL schema
export const uploadUrlSchema = z.object({
  filename: z.string().min(1).max(255, 'Filename too long'),
  contentType: z.string().min(1, 'Content type is required'),
})

// Link contact to conversation
export const linkContactInputSchema = z.object({
  contactId: z.string().uuid(),
})

// Contact channels response
export const contactChannelsResponseSchema = z.object({
  channels: z.array(z.string()),
})

// ============================================
// Scheduled Message Schemas
// ============================================

// Scheduled message status enum
export const scheduledMessageStatuses = ['pending', 'sent', 'cancelled', 'failed'] as const
export type ScheduledMessageStatus = (typeof scheduledMessageStatuses)[number]

// Create scheduled message schema
export const createScheduledMessageSchema = z.object({
  conversationId: z.string().uuid('Invalid conversation ID'),
  content: z.string().min(1, 'Message content is required'),
  htmlContent: z.string().max(100000, 'HTML content too large').optional(),
  attachments: z.array(attachmentSchema).max(10, 'Too many attachments (max 10)').optional(),
  scheduledFor: z.string().datetime({ message: 'Invalid datetime format' }),
  emailConnectionId: z.string().uuid('Invalid email connection ID').optional(),
})

// List scheduled messages query schema
export const listScheduledMessagesQuerySchema = z.object({
  conversationId: z.string().uuid().optional(),
  status: z.enum(scheduledMessageStatuses).optional(),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
})

// Scheduled message params schema
export const scheduledMessageParamsSchema = z.object({
  id: z.string().uuid('Invalid scheduled message ID'),
})

// Export types
export type CreateConversationInput = z.infer<typeof createConversationSchema>
export type UpdateConversationInput = z.infer<typeof updateConversationSchema>
export type ListConversationsQuery = z.infer<typeof listConversationsQuerySchema>
export type CreateMessageInput = z.infer<typeof createMessageSchema>
export type AttachmentInput = z.infer<typeof attachmentSchema>
export type UploadUrlInput = z.infer<typeof uploadUrlSchema>
export type LinkContactInput = z.infer<typeof linkContactInputSchema>
export type ContactChannelsResponse = z.infer<typeof contactChannelsResponseSchema>
