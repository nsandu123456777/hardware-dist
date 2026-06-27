import { z } from 'zod'
import { flexibleDatetime } from '../../utils/schema.js'
import type { PaginationMeta } from '../../utils/pagination.js'

// Product configuration schema (for dynamic products)
export const productConfigSchema = z.object({
  productQuantity: z.number().min(0).optional().nullable(),
  productVariableValues: z.record(z.unknown()).optional().nullable(),
  productCalculation: z.record(z.unknown()).optional().nullable(),
})

// Deal contact input schema (for multi-contact support)
export const dealContactInputSchema = z.object({
  contactId: z.string().uuid('Invalid contact ID'),
  role: z.string().max(100).optional().nullable(),
  isPrimary: z.boolean().optional().default(false),
})

// Deal assignee input schema (for multi-assignee support)
export const dealAssigneeInputSchema = z.object({
  userId: z.string().uuid('Invalid user ID'),
  role: z.string().max(100).optional().nullable(),
  isPrimary: z.boolean().optional().default(false),
})

// Create deal schema
export const createDealSchema = z.object({
  name: z.string().min(1, 'Deal name is required').max(200),
  description: z.string().max(2000).optional().nullable(),
  value: z.number().min(0).optional().default(0),
  currency: z.string().length(3).optional().default('ZAR'),
  pipelineId: z.string().uuid('Invalid pipeline ID'),
  stageId: z.string().uuid('Invalid stage ID'),
  expectedCloseDate: flexibleDatetime,
  probability: z.number().int().min(0).max(100).optional().nullable(),
  // Legacy single contact/owner fields (backward compatible)
  contactId: z.string().uuid('Invalid contact ID').optional().nullable(),
  ownerId: z.string().uuid('Invalid owner ID').optional(),
  // Multi-contact and multi-assignee support
  contacts: z.array(dealContactInputSchema).optional(),
  assignees: z.array(dealAssigneeInputSchema).optional(),
  // Product fields
  productId: z.string().uuid('Invalid product ID').optional().nullable(),
  customFields: z.record(z.unknown()).optional(),
  tags: z.array(z.string()).optional(),
  // Product configuration for dynamic products
  productQuantity: z.number().min(0).optional().nullable(),
  productVariableValues: z.record(z.unknown()).optional().nullable(),
  productCalculation: z.record(z.unknown()).optional().nullable(),
  // Automotive extensions
  vehicleId: z.string().uuid('Invalid vehicle ID').optional().nullable(),
  branchId: z.string().uuid('Invalid branch ID').optional().nullable(),
})

// Update deal schema
export const updateDealSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  description: z.string().max(2000).optional().nullable(),
  value: z.number().min(0).optional(),
  currency: z.string().length(3).optional(),
  stageId: z.string().uuid('Invalid stage ID').optional(),
  expectedCloseDate: flexibleDatetime,
  probability: z.number().int().min(0).max(100).optional().nullable(),
  // Legacy single contact/owner fields (backward compatible)
  contactId: z.string().uuid('Invalid contact ID').optional().nullable(),
  ownerId: z.string().uuid('Invalid owner ID').optional(),
  // Multi-contact and multi-assignee support (replaces existing when provided)
  contacts: z.array(dealContactInputSchema).optional(),
  assignees: z.array(dealAssigneeInputSchema).optional(),
  // Product fields
  productId: z.string().uuid('Invalid product ID').optional().nullable(),
  customFields: z.record(z.unknown()).optional(),
  tags: z.array(z.string()).optional(),
  // Product configuration for dynamic products
  productQuantity: z.number().min(0).optional().nullable(),
  productVariableValues: z.record(z.unknown()).optional().nullable(),
  productCalculation: z.record(z.unknown()).optional().nullable(),
  // Automotive extensions
  vehicleId: z.string().uuid('Invalid vehicle ID').optional().nullable(),
  branchId: z.string().uuid('Invalid branch ID').optional().nullable(),
})

// Move deal stage schema
export const moveDealStageSchema = z.object({
  stageId: z.string().uuid('Invalid stage ID'),
  order: z.number().int().min(0).optional(), // Position within the stage (0-based)
})

// Mark deal won/lost schema
export const markDealOutcomeSchema = z
  .object({
    isWon: z.boolean().optional(),
    isLost: z.boolean().optional(),
    lostReason: z.string().max(500).optional().nullable(),
  })
  .refine(
    (data) => {
      const hasWon = data.isWon !== undefined
      const hasLost = data.isLost !== undefined
      const bothFalse = !data.isWon && !data.isLost
      return hasWon !== hasLost || bothFalse
    },
    { message: 'Must specify either isWon or isLost, not both' }
  )

// List deals query params
export const listDealsQuerySchema = z.object({
  pipelineId: z.string().uuid().optional(),
  stageId: z.string().uuid().optional(),
  ownerId: z.string().uuid().optional(),
  contactId: z.string().uuid().optional(),
  vehicleId: z.string().uuid().optional(),
  branchId: z.string().uuid().optional(),
  isWon: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  isLost: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  search: z.string().optional(),
  minValue: z.string().transform(Number).optional(),
  maxValue: z.string().transform(Number).optional(),
  page: z.string().transform(Number).default('1'),
  limit: z.string().transform(Number).default('50'),
  sortBy: z
    .enum(['name', 'value', 'createdAt', 'updatedAt', 'expectedCloseDate', 'stageEnteredAt'])
    .optional()
    .default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).optional().default('desc'),
})

// Kanban view query
export const kanbanQuerySchema = z.object({
  pipelineId: z.string().uuid('Pipeline ID is required'),
  search: z.string().max(200).optional(),
  branchId: z.string().uuid().optional(),
})

// Types
export type CreateDealInput = z.infer<typeof createDealSchema>
export type UpdateDealInput = z.infer<typeof updateDealSchema>
export type MoveDealStageInput = z.infer<typeof moveDealStageSchema>
export type MarkDealOutcomeInput = z.infer<typeof markDealOutcomeSchema>
export type ListDealsQuery = z.infer<typeof listDealsQuerySchema>
export type KanbanQuery = z.infer<typeof kanbanQuerySchema>

// Input types for contacts/assignees
export type DealContactInput = z.infer<typeof dealContactInputSchema>
export type DealAssigneeInput = z.infer<typeof dealAssigneeInputSchema>

// Response types for multi-contact/assignee
export interface DealContactResponse {
  id: string
  contactId: string
  role: string | null
  isPrimary: boolean
  contact: {
    id: string
    firstName: string
    lastName: string
    email: string | null
  }
}

export interface DealAssigneeResponse {
  id: string
  userId: string
  role: string | null
  isPrimary: boolean
  user: {
    id: string
    firstName: string
    lastName: string
    email: string
  }
}

// Trade-in link response type
export interface DealTradeInResponse {
  id: string
  tradeInId: string
  isPrimary: boolean
  tradeIn: {
    id: string
    vin: string | null
    registrationNo: string | null
    make: string
    model: string
    year: number
    mileage: number
    offeredValue: number | null
    acceptedValue: number | null
    status: string
  }
}

// Response types
export interface DealResponse {
  id: string
  name: string
  description: string | null
  value: number
  currency: string
  pipelineId: string
  stageId: string
  expectedCloseDate: Date | null
  actualCloseDate: Date | null
  probability: number | null
  isWon: boolean | null
  isLost: boolean | null
  lostReason: string | null
  contactId: string | null
  productId: string | null
  ownerId: string
  stageEnteredAt: Date
  customFields: Record<string, unknown>
  tags: string[]
  createdBy: string
  createdAt: Date
  updatedAt: Date
  // Product configuration for dynamic products
  productQuantity: number | null
  productVariableValues: Record<string, unknown> | null
  productCalculation: Record<string, unknown> | null
  // Automotive extensions
  vehicleId: string | null
  branchId: string | null
  // R.12 commercial chain (NSA fork) — the Invoice whose payment created this Job
  sourceInvoiceId?: string | null
  sourceInvoice?: { id: string; invoiceNumber: string } | null
  // Optional includes
  vehicle?: {
    id: string
    stockNumber: string
    make: string
    model: string
    year: number
    listPrice: number | null
  }
  branch?: {
    id: string
    name: string
    code: string
  }
  stage?: {
    id: string
    name: string
    color: string
    probability: number
  }
  pipeline?: {
    id: string
    name: string
  }
  contact?: {
    id: string
    firstName: string
    lastName: string
    email: string | null
  }
  company?: {
    id: string
    name: string
  }
  product?: {
    id: string
    name: string
    price: number
    sku: string | null
  }
  owner?: {
    id: string
    firstName: string
    lastName: string
    email: string
  }
  // Multi-contact and multi-assignee
  contacts: DealContactResponse[]
  assignees: DealAssigneeResponse[]
  // Trade-in integration
  tradeIns: DealTradeInResponse[]
  tradeInTotal: number
  netDealValue: number
}

export interface DealListResponse {
  deals: DealResponse[]
  pagination: PaginationMeta
}

export interface KanbanStageResponse {
  id: string
  name: string
  order: number
  color: string
  probability: number
  isWon: boolean
  isLost: boolean
  deals: DealResponse[]
  totalValue: number
  dealsCount: number
}

export interface KanbanResponse {
  pipeline: {
    id: string
    name: string
  }
  stages: KanbanStageResponse[]
  summary: {
    totalDeals: number
    totalValue: number
    weightedValue: number
  }
}

export interface StageHistoryResponse {
  id: string
  fromStage: { id: string; name: string } | null
  toStage: { id: string; name: string }
  movedBy: { id: string; firstName: string; lastName: string }
  movedAt: Date
  duration: number | null // seconds in previous stage
}

// Timeline query params
export const timelineQuerySchema = z.object({
  limit: z.string().transform(Number).default('50'),
})

export type TimelineQuery = z.infer<typeof timelineQuerySchema>

// Timeline item types
export type TimelineItemType = 'activity' | 'stage_change' | 'quote_event'

// Navigation context for timeline items
export interface TimelineNavigation {
  type: 'inbox' | 'quote' | 'deal' | 'contact' | 'company' | 'external'
  path: string
  params?: Record<string, string>
}

// Activity in timeline format
export interface TimelineActivity {
  id: string
  type: 'task' | 'note' | 'call' | 'meeting' | 'email'
  subject: string
  description: string | null
  dueDate: string | null
  priority: string | null
  completedAt: string | null
  callDirection: string | null
  callDuration: number | null
  callOutcome: string | null
  meetingStartTime: string | null
  meetingEndTime: string | null
  meetingLocation: string | null
  meetingStatus: string | null
  owner: { id: string; firstName: string; lastName: string }
  assignedTo: { id: string; firstName: string; lastName: string } | null
  contact: { id: string; firstName: string; lastName: string } | null
}

// Stage change in timeline format
export interface TimelineStageChange {
  id: string
  fromStage: { id: string; name: string; color: string } | null
  toStage: { id: string; name: string; color: string }
  movedBy: { id: string; firstName: string; lastName: string }
  duration: number | null // seconds in previous stage
}

// Quote event in timeline format
export interface TimelineQuoteEvent {
  id: string
  eventType: 'sent' | 'viewed' | 'accepted' | 'rejected'
  quoteId: string
  quoteNumber: string
  quoteName: string | null
  quoteValue: number
  recipientEmail: string | null
  performedBy: { id: string; firstName: string; lastName: string } | null
}

// Unified timeline item
export interface TimelineItem {
  id: string
  itemType: TimelineItemType
  timestamp: string // ISO datetime for sorting

  // Type-specific data (only one will be present)
  activity?: TimelineActivity
  stageChange?: TimelineStageChange
  quoteEvent?: TimelineQuoteEvent

  // Navigation context
  navigation?: TimelineNavigation
}

export interface TimelineResponse {
  items: TimelineItem[]
  hasMore: boolean
}
