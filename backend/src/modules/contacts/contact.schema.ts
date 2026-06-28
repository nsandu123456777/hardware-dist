/**
 * contact.schema.ts - Zod Validation Schemas for Contacts API
 *
 * This module defines all validation schemas and types for the contacts API.
 * Uses Zod for runtime validation and TypeScript type inference.
 *
 * Schema Categories:
 * 1. Core Schemas - Create, update, list query schemas
 * 2. Bulk Operation Schemas - For batch create/update/delete
 * 3. Tag Schemas - For tag management
 * 4. Response Schemas - For API response structure
 * 5. Timeline Schemas - For activity timeline
 * 6. Conversation Schemas - For messaging conversations
 *
 * Key Concepts:
 * - Lifecycle Stages: Contact progression (lead -> mql -> customer)
 * - Tags: User-defined labels for categorization
 * - Custom Fields: Flexible key-value storage
 * - Financial Metrics: Cached aggregates for reporting
 * - Automotive Extensions: Customer profile, vehicles
 *
 * All schemas support both validation and OpenAPI documentation.
 *
 * @module contact.schema
 */

import { z } from 'zod'
import type { PaginationMeta } from '../../utils/pagination.js'

// =============================================================================
// CONSTANTS & ENUMS
// =============================================================================

/**
 * Contact lifecycle stages
 *
 * Represents the journey of a contact through the sales funnel:
 * - lead: Initial interest, not yet qualified
 * - mql: Marketing Qualified Lead (engaged with marketing)
 * - sql: Sales Qualified Lead (ready for sales engagement)
 * - opportunity: Active sales discussion
 * - customer: Converted to paying customer
 * - evangelist: Happy customer who refers others
 * - churned: Former customer who left
 */
export const lifecycleStages = ['lead', 'mql', 'sql', 'opportunity', 'customer', 'evangelist', 'churned'] as const

/** TypeScript type derived from lifecycle stages array */
export type LifecycleStage = (typeof lifecycleStages)[number]

/**
 * ContactType discriminator — added in the Contact.contactType field
 * migration (20260518135056). Verticals use this to classify people sets
 * without parallel tables.
 */
export const contactTypes = ['client', 'contractor', 'lead', 'vendor', 'other'] as const
export type ContactType = (typeof contactTypes)[number]

// =============================================================================
// CORE INPUT SCHEMAS
// =============================================================================

/**
 * Schema for creating a new contact
 *
 * Required fields: firstName, lastName
 * All other fields are optional but validated when present.
 *
 * Notable validations:
 * - Email must be valid format
 * - Lead score must be 0-100
 * - customFields accepts any key-value pairs
 */
export const createContactSchema = z.object({
  firstName: z.string().min(1, 'First name is required').max(100),
  lastName: z.string().min(1, 'Last name is required').max(100),
  email: z.string().email('Invalid email address').optional().nullable(),
  phone: z.string().max(50).optional().nullable(),
  mobile: z.string().max(50).optional().nullable(),
  jobTitle: z.string().max(200).optional().nullable(),
  department: z.string().max(200).optional().nullable(),
  addressLine1: z.string().max(500).optional().nullable(),
  addressLine2: z.string().max(500).optional().nullable(),
  city: z.string().max(200).optional().nullable(),
  state: z.string().max(200).optional().nullable(),
  postalCode: z.string().max(20).optional().nullable(),
  country: z.string().max(100).optional().nullable(),
  linkedinUrl: z.string().url().optional().nullable(),
  twitterHandle: z.string().max(100).optional().nullable(),
  lifecycleStage: z.enum(lifecycleStages).optional().default('lead'),
  // Hardware demo (S2/3): account record fields
  contactType: z.enum(contactTypes).optional().nullable(),
  tradingName: z.string().max(300).optional().nullable(),
  legalName: z.string().max(300).optional().nullable(),
  territory: z.string().max(50).optional().nullable(),
  creditTermsDays: z.number().int().min(0).optional().nullable(),
  creditLimit: z.number().min(0).optional().nullable(),
  leadScore: z.number().int().min(0).max(100).optional().default(0),
  source: z.string().max(200).optional().nullable(),
  customFields: z.record(z.unknown()).optional().default({}),
  tags: z.array(z.string().max(100)).optional().default([]),
  primaryBranchId: z.string().uuid().optional().nullable(),
})

/**
 * Schema for updating an existing contact
 *
 * All fields are optional (partial update support).
 * Only specified fields are updated.
 */
export const updateContactSchema = z.object({
  firstName: z.string().min(1).max(100).optional(),
  lastName: z.string().min(1).max(100).optional(),
  email: z.string().email('Invalid email address').optional().nullable(),
  phone: z.string().max(50).optional().nullable(),
  mobile: z.string().max(50).optional().nullable(),
  jobTitle: z.string().max(200).optional().nullable(),
  department: z.string().max(200).optional().nullable(),
  addressLine1: z.string().max(500).optional().nullable(),
  addressLine2: z.string().max(500).optional().nullable(),
  city: z.string().max(200).optional().nullable(),
  state: z.string().max(200).optional().nullable(),
  postalCode: z.string().max(20).optional().nullable(),
  country: z.string().max(100).optional().nullable(),
  linkedinUrl: z.string().url().optional().nullable(),
  twitterHandle: z.string().max(100).optional().nullable(),
  lifecycleStage: z.enum(lifecycleStages).optional(),
  leadScore: z.number().int().min(0).max(100).optional(),
  source: z.string().max(200).optional().nullable(),
  customFields: z.record(z.unknown()).optional(),
  tags: z.array(z.string().max(100)).optional(),
  ownerId: z.string().uuid('Invalid owner ID').optional(),
  primaryBranchId: z.string().uuid().optional().nullable(),
})

/**
 * Schema for list contacts query parameters
 *
 * Supports:
 * - Pagination (page, limit)
 * - Sorting (sortBy, sortOrder)
 * - Full-text search (search)
 * - Filtering by various fields
 * - Financial metric filters
 * - Email consent filters
 *
 * Boolean query params use "true"/"false" strings transformed to booleans.
 */
export const listContactsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
  search: z.string().max(200).optional(),
  lifecycleStage: z.enum(lifecycleStages).optional(),
  contactType: z.enum(contactTypes).optional(),
  ownerId: z.string().uuid().optional(),
  groupId: z.string().uuid().optional(), // Filter by contact group
  tags: z.string().optional(), // comma-separated
  sortBy: z.string().optional().default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).optional().default('desc'),
  includeGroups: z
    .enum(['true', 'false'])
    .optional()
    .transform((val) => val === 'true'), // Include group memberships in response
  // Financial filters
  minRevenue: z.coerce.number().optional(),
  maxRevenue: z.coerce.number().optional(),
  minOutstanding: z.coerce.number().optional(),
  maxOutstanding: z.coerce.number().optional(),
  hasOutstanding: z
    .enum(['true', 'false'])
    .optional()
    .transform((val) => val === 'true'), // Filter contacts with outstanding > 0
  emailConsent: z
    .enum(['true', 'false'])
    .optional()
    .transform((val) => (val === undefined ? undefined : val === 'true')), // Filter by email consent
  doNotEmail: z
    .enum(['true', 'false'])
    .optional()
    .transform((val) => (val === undefined ? undefined : val === 'true')), // Filter by do not email flag
  branchId: z.string().uuid().optional(), // Filter by primary branch
})

// =============================================================================
// BULK OPERATION SCHEMAS
// =============================================================================

/**
 * Schema for bulk creating contacts
 * Maximum 100 contacts per request for performance
 */
export const bulkCreateContactsSchema = z.object({
  contacts: z.array(createContactSchema).min(1).max(100),
})

/**
 * Schema for bulk updating contacts
 * Applies the same updates to all specified contacts
 */
export const bulkUpdateContactsSchema = z.object({
  ids: z.array(z.string().uuid()).min(1).max(100),
  updates: updateContactSchema,
})

/**
 * Schema for bulk deleting contacts
 * Performs soft delete on all specified contacts
 */
export const bulkDeleteContactsSchema = z.object({
  ids: z.array(z.string().uuid()).min(1).max(100),
})

// =============================================================================
// TAG SCHEMAS
// =============================================================================

/**
 * Schema for tag add/remove operations
 * Maximum 50 tags per operation
 */
export const tagsSchema = z.object({
  tags: z.array(z.string().max(100)).min(1).max(50),
})

// =============================================================================
// RESPONSE SCHEMAS
// =============================================================================

/**
 * Schema for contact response in API
 * Defines the shape of contact data returned by API endpoints
 */
export const contactResponseSchema = z.object({
  id: z.string().uuid(),
  firstName: z.string(),
  lastName: z.string(),
  email: z.string().nullable(),
  phone: z.string().nullable(),
  mobile: z.string().nullable(),
  jobTitle: z.string().nullable(),
  department: z.string().nullable(),
  addressLine1: z.string().nullable(),
  addressLine2: z.string().nullable(),
  city: z.string().nullable(),
  state: z.string().nullable(),
  postalCode: z.string().nullable(),
  country: z.string().nullable(),
  linkedinUrl: z.string().nullable(),
  twitterHandle: z.string().nullable(),
  lifecycleStage: z.enum(lifecycleStages),
  contactType: z.enum(contactTypes).nullable(),
  leadScore: z.number(),
  source: z.string().nullable(),
  customFields: z.record(z.unknown()),
  tags: z.array(z.string()),
  ownerId: z.string().uuid(),
  lastActivityAt: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
  owner: z
    .object({
      id: z.string().uuid(),
      firstName: z.string(),
      lastName: z.string(),
    })
    .nullable()
    .optional(),
  // Customer Profile (automotive)
  customerSince: z.string().nullable().optional(),
  currentVehicleId: z.string().uuid().nullable().optional(),
  currentVehicle: z
    .object({
      id: z.string().uuid(),
      make: z.string(),
      model: z.string(),
      variant: z.string().nullable(),
      year: z.number(),
      registrationNo: z.string().nullable(),
      mileage: z.number(),
      mileageUnit: z.string(),
      exteriorColor: z.string().nullable(),
      soldDate: z.string().nullable(),
    })
    .nullable()
    .optional(),
})

// =============================================================================
// TYPE EXPORTS
// =============================================================================

/** Input type for creating a contact */
export type CreateContactInput = z.infer<typeof createContactSchema>
export type UpdateContactInput = z.infer<typeof updateContactSchema>
export type ListContactsQuery = z.infer<typeof listContactsQuerySchema>
export type BulkCreateContactsInput = z.infer<typeof bulkCreateContactsSchema>
export type BulkUpdateContactsInput = z.infer<typeof bulkUpdateContactsSchema>
export type BulkDeleteContactsInput = z.infer<typeof bulkDeleteContactsSchema>
export type TagsInput = z.infer<typeof tagsSchema>

// =============================================================================
// RESPONSE INTERFACES
// =============================================================================

/**
 * Minimal group reference for contact list responses
 * Used when includeGroups=true in list query
 */
export interface ContactGroupRef {
  id: string
  name: string
  color: string
}

/**
 * Full contact response interface
 *
 * Includes all contact fields plus:
 * - Related owner
 * - Optional group memberships
 * - Financial metric caches
 * - Email consent fields
 * - Automotive extensions (customer profile, vehicle)
 */
export interface ContactResponse {
  id: string
  firstName: string
  lastName: string
  email: string | null
  phone: string | null
  mobile: string | null
  jobTitle: string | null
  department: string | null
  addressLine1: string | null
  addressLine2: string | null
  city: string | null
  state: string | null
  postalCode: string | null
  country: string | null
  linkedinUrl: string | null
  twitterHandle: string | null
  lifecycleStage: LifecycleStage
  contactType: ContactType | null
  leadScore: number
  source: string | null
  customFields: Record<string, unknown>
  tags: string[]
  ownerId: string
  lastActivityAt: Date | null
  createdAt: Date
  updatedAt: Date
  owner?: { id: string; firstName: string; lastName: string } | null
  groups?: ContactGroupRef[] // Optional: included when includeGroups=true

  // Financial Metrics (denormalized cache fields)
  totalRevenue?: number | null
  outstandingBalance?: number | null
  quoteValuePending?: number | null
  paidBookingsTotal?: number | null
  dealPipelineValue?: number | null
  activeSequencesCount?: number

  // Email Consent
  doNotCall?: boolean
  doNotEmail?: boolean
  emailConsent?: boolean
  emailConsentDate?: Date | null
  unsubscribedAt?: Date | null
  unsubscribeReason?: string | null
  bounceCount?: number
  lastBouncedAt?: Date | null

  // Metadata
  financialMetricsUpdatedAt?: Date | null

  // Automotive extension
  primaryBranchId: string | null
  primaryBranch?: {
    id: string
    name: string
    code: string
  }

  // Customer Profile (automotive - for converted leads who purchased)
  customerSince?: Date | null
  currentVehicleId?: string | null
  currentVehicle?: {
    id: string
    make: string
    model: string
    variant: string | null
    year: number
    registrationNo: string | null
    mileage: number
    mileageUnit: string
    exteriorColor: string | null
    soldDate: Date | null
  } | null
}

export interface ListContactsResponse {
  contacts: ContactResponse[]
  pagination: PaginationMeta
}

export interface BulkCreateResponse {
  created: ContactResponse[]
  errors: Array<{ index: number; error: string }>
}

export interface BulkUpdateResponse {
  updated: number
  errors: Array<{ id: string; error: string }>
}

export interface BulkDeleteResponse {
  deleted: number
}

// =============================================================================
// CONVERSATION SCHEMAS
// =============================================================================

/** Query params for fetching contact conversations */
export const contactConversationsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).optional().default(15),
  offset: z.coerce.number().int().min(0).optional().default(0),
})

/**
 * Schema for a single conversation item
 * Includes channel type, status, and last message preview
 */
export const contactConversationItemSchema = z.object({
  id: z.string(),
  subject: z.string().nullable(),
  channel: z.enum(['email', 'whatsapp', 'instagram', 'facebook', 'telegram', 'sms', 'chat', 'internal', 'line', 'api']),
  status: z.enum(['pending', 'open', 'closed', 'archived']),
  lastMessageAt: z.string().nullable(),
  lastMessagePreview: z.string().nullable(),
  unreadCount: z.number(),
})

/** Schema for paginated conversations response */
export const contactConversationsResponseSchema = z.object({
  conversations: z.array(contactConversationItemSchema),
  total: z.number(),
  limit: z.number(),
  offset: z.number(),
  hasMore: z.boolean(),
})

// Conversation type exports
export type ContactConversationsQuery = z.infer<typeof contactConversationsQuerySchema>
export type ContactConversationItem = z.infer<typeof contactConversationItemSchema>
export type ContactConversationsResponse = z.infer<typeof contactConversationsResponseSchema>

// =============================================================================
// TIMELINE SCHEMAS
// =============================================================================

/**
 * Query params for contact timeline
 * Supports filtering by activity type
 */
export const timelineQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).optional().default(30),
  offset: z.coerce.number().int().min(0).optional().default(0),
  type: z
    .union([
      z.enum([
        'task',
        'note',
        'call',
        'meeting',
        'email',
        'quote_event',
        'invoice_event',
        'deal_event',
        'booking_event',
      ]),
      z.array(
        z.enum([
          'task',
          'note',
          'call',
          'meeting',
          'email',
          'quote_event',
          'invoice_event',
          'deal_event',
          'booking_event',
        ])
      ),
    ])
    .optional(),
})

export type TimelineQuery = z.infer<typeof timelineQuerySchema>

/**
 * Schema for a single timeline item
 *
 * Timeline combines multiple event types:
 * - Activities (task, note, call, meeting, email)
 * - Quote events (sent, viewed, accepted)
 * - Invoice events (sent, paid, overdue)
 * - Deal events (created, won, lost)
 * - Booking events (created, confirmed)
 */
export const timelineItemSchema = z.object({
  id: z.string(),
  type: z.enum([
    'task',
    'note',
    'call',
    'meeting',
    'email',
    'quote_event',
    'invoice_event',
    'deal_event',
    'booking_event',
  ]),
  subject: z.string(),
  description: z.string().nullable().optional(),
  timestamp: z.string(), // ISO 8601
  quoteEventType: z.enum(['sent', 'viewed', 'accepted', 'rejected', 'comment']).nullable().optional(),
  invoiceEventType: z.enum(['sent', 'viewed', 'paid', 'overdue', 'cancelled']).nullable().optional(),
  dealEventType: z.enum(['created', 'won', 'lost', 'stage_changed']).nullable().optional(),
  bookingEventType: z.enum(['created', 'confirmed', 'cancelled', 'completed', 'no_show']).nullable().optional(),
  deal: z
    .object({
      id: z.string(),
      name: z.string(),
      value: z.number(),
      isWon: z.boolean().nullable(),
      isLost: z.boolean().nullable(),
    })
    .nullable()
    .optional(),
  quote: z
    .object({
      id: z.string(),
      quoteNumber: z.string(),
      total: z.number(),
      status: z.string(),
    })
    .nullable()
    .optional(),
  invoice: z
    .object({
      id: z.string(),
      invoiceNumber: z.string(),
      total: z.number(),
      status: z.string(),
    })
    .nullable()
    .optional(),
  owner: z
    .object({
      id: z.string(),
      firstName: z.string(),
      lastName: z.string(),
    })
    .nullable()
    .optional(),
})

export type TimelineItem = z.infer<typeof timelineItemSchema>

/** Schema for paginated timeline response */
export const timelineResponseSchema = z.object({
  items: z.array(timelineItemSchema),
  total: z.number(),
  limit: z.number(),
  offset: z.number(),
  hasMore: z.boolean(),
})

export type TimelineResponse = z.infer<typeof timelineResponseSchema>
