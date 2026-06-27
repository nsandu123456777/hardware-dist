/**
 * Chatwoot Integration Schemas
 *
 * Zod schemas for request/response validation in Chatwoot endpoints.
 */

import { z } from 'zod'

// ============================================
// Connection Schemas
// ============================================

/**
 * Schema for creating a new Chatwoot connection
 */
export const createConnectionSchema = z.object({
  name: z.string().min(1, 'Name is required').max(100, 'Name must be 100 characters or less'),
  baseUrl: z
    .string()
    .url('Must be a valid URL')
    .refine(
      (url) => url.startsWith('https://') || url.includes('localhost'),
      'URL must use HTTPS (except localhost for development)'
    ),
  accountId: z.number().int().positive('Account ID must be a positive integer'),
  apiAccessToken: z.string().min(1, 'API access token is required').max(500, 'API token is too long'),
  webhookSecret: z
    .string()
    .min(16, 'Webhook secret must be at least 16 characters')
    .max(256, 'Webhook secret is too long')
    .optional(),
})

export type CreateConnectionInput = z.infer<typeof createConnectionSchema>

/**
 * Schema for updating a Chatwoot connection
 */
export const updateConnectionSchema = z.object({
  name: z.string().min(1, 'Name is required').max(100, 'Name must be 100 characters or less').optional(),
  apiAccessToken: z.string().min(1, 'API access token is required').max(500, 'API token is too long').optional(),
  webhookSecret: z
    .string()
    .min(16, 'Webhook secret must be at least 16 characters')
    .max(256, 'Webhook secret is too long')
    .nullable()
    .optional(),
})

export type UpdateConnectionInput = z.infer<typeof updateConnectionSchema>

/**
 * Schema for connection ID parameter
 */
export const connectionParamsSchema = z.object({
  id: z.string().uuid('Invalid connection ID'),
})

export type ConnectionParams = z.infer<typeof connectionParamsSchema>

// ============================================
// Inbox Schemas
// ============================================

/**
 * Channel scope enum for controlling inbox access
 */
export const channelScopeSchema = z.enum(['personal', 'department', 'branch', 'workspace'])
export type ChannelScope = z.infer<typeof channelScopeSchema>

/**
 * Schema for updating inbox settings
 */
export const updateInboxSchema = z.object({
  isActive: z.boolean().optional(),
  autoAssign: z.boolean().optional(),
  defaultAssigneeId: z.string().uuid().nullable().optional(),
  // Scope settings
  scope: channelScopeSchema.optional(),
  branchId: z.string().uuid().nullable().optional(),
  departmentId: z.string().uuid().nullable().optional(),
})

export type UpdateInboxInput = z.infer<typeof updateInboxSchema>

/**
 * Schema for inbox ID parameter
 */
export const inboxParamsSchema = z.object({
  connectionId: z.string().uuid('Invalid connection ID'),
  inboxId: z.string().uuid('Invalid inbox ID'),
})

export type InboxParams = z.infer<typeof inboxParamsSchema>

// ============================================
// Query Schemas
// ============================================

/**
 * Schema for listing connections query
 */
export const listConnectionsQuerySchema = z.object({
  status: z.enum(['active', 'error', 'disconnected', 'pending']).optional(),
})

export type ListConnectionsQuery = z.infer<typeof listConnectionsQuerySchema>

/**
 * Schema for listing inboxes query
 */
export const listInboxesQuerySchema = z.object({
  channelType: z
    .enum(['web_widget', 'api', 'email', 'facebook', 'twitter', 'telegram', 'whatsapp', 'sms', 'line', 'instagram'])
    .optional(),
  isActive: z
    .string()
    .transform((val) => val === 'true')
    .optional(),
})

export type ListInboxesQuery = z.infer<typeof listInboxesQuerySchema>

// ============================================
// Validation Test Schema
// ============================================

/**
 * Schema for testing connection credentials
 */
export const testConnectionSchema = z.object({
  baseUrl: z
    .string()
    .url('Must be a valid URL')
    .refine(
      (url) => url.startsWith('https://') || url.includes('localhost'),
      'URL must use HTTPS (except localhost for development)'
    ),
  accountId: z.number().int().positive('Account ID must be a positive integer'),
  apiAccessToken: z.string().min(1, 'API access token is required').max(500, 'API token is too long'),
})

export type TestConnectionInput = z.infer<typeof testConnectionSchema>

// ============================================
// Response Types
// ============================================

/**
 * Connection response (sanitized, no sensitive data)
 */
export interface ConnectionResponse {
  id: string
  tenantId: string
  name: string
  baseUrl: string
  accountId: number
  webhookUrl: string | null
  hasWebhookSecret: boolean
  status: string
  lastSyncAt: Date | null
  lastError: string | null
  errorCount: number
  createdAt: Date
  updatedAt: Date
  inboxCount?: number
}

/**
 * Inbox response
 */
export interface InboxResponse {
  id: string
  connectionId: string
  externalInboxId: number
  name: string
  channelType: string
  channelIdentifier: string | null
  isActive: boolean
  autoAssign: boolean
  defaultAssigneeId: string | null
  lastMessageAt: Date | null
  createdAt: Date
  updatedAt: Date
  // Scope settings
  scope: ChannelScope
  branchId: string | null
  departmentId: string | null
}
