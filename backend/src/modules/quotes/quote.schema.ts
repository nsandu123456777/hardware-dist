import { z } from 'zod'
import type { PaginationMeta } from '../../utils/pagination.js'

// Constants
export const MAX_QUOTE_LINE_ITEMS = 100

// Quote status enum
export const quoteStatuses = ['draft', 'sent', 'viewed', 'accepted', 'rejected', 'expired'] as const

export type QuoteStatus = (typeof quoteStatuses)[number]

// Quote type for automotive transactions (reuses invoice types)
export const quoteTypeSchema = z.enum(['vehicle_sale', 'service', 'general'])
export type QuoteType = z.infer<typeof quoteTypeSchema>

// Line item types for automotive categorization
export const lineItemTypeSchema = z.enum([
  'vehicle',
  'addon',
  'trade_in_allowance',
  'warranty',
  'service',
  'fee',
  'part',
  'sublet',
  'discount',
])
export type LineItemType = z.infer<typeof lineItemTypeSchema>

// Fulfillment status for parts sourced from other branches
export const fulfillmentStatusSchema = z.enum(['available', 'pending_transfer', 'in_transit', 'received', 'fulfilled'])
export type FulfillmentStatus = z.infer<typeof fulfillmentStatusSchema>

// Quote line item schema
export const quoteLineItemSchema = z.object({
  productId: z.string().uuid().optional().nullable(), // Reference to Product (simple or dynamic)
  description: z.string().min(1, 'Description is required').max(500),
  quantity: z.coerce.number().min(0).default(1), // Changed to number to support decimal quantities
  unitPrice: z.coerce.number().min(0),
  discount: z.coerce.number().min(0).optional().default(0),
  taxRate: z.coerce.number().min(0).max(100).optional().default(15),
  sortOrder: z.number().int().min(0).optional().default(0),
  // Dynamic pricing fields (used when product has variables)
  variableValues: z.record(z.unknown()).optional().nullable(), // Variable values at time of quote
  calculationBreakdown: z.any().optional().nullable(), // Full calculation response snapshot
  // Automotive extensions
  itemType: lineItemTypeSchema.optional().default('addon'),
  partId: z.string().uuid().optional().nullable(), // Reference to Part for inventory tracking
  sourceBranchId: z.string().uuid().optional().nullable(), // Branch where part is sourced from
  fulfillmentStatus: fulfillmentStatusSchema.optional().nullable(), // Transfer/fulfillment tracking
  laborHours: z.number().min(0).optional().nullable(), // For service items
  laborRate: z.number().min(0).optional().nullable(), // Hourly rate for labor
})

// Create quote schema
export const createQuoteSchema = z.object({
  dealId: z.string().uuid().optional().nullable(),
  companyId: z.string().uuid().optional().nullable(),
  contactId: z.string().uuid().optional().nullable(),
  templateId: z.string().uuid().optional().nullable(),
  validUntil: z.string().optional().nullable(),
  currency: z.string().max(3).optional().default('ZAR'),
  terms: z.string().max(5000).optional().nullable(),
  notes: z.string().max(2000).optional().nullable(),
  lineItems: z
    .array(quoteLineItemSchema)
    .max(MAX_QUOTE_LINE_ITEMS, `Maximum ${MAX_QUOTE_LINE_ITEMS} line items allowed per quote`)
    .optional()
    .default([]),
  // Automotive extensions (optional - null for standard CRM quotes)
  type: quoteTypeSchema.optional(), // vehicle_sale, service, general
  vehicleId: z.string().uuid().optional().nullable(),
  branchId: z.string().uuid().optional().nullable(),
})

// Update quote schema
export const updateQuoteSchema = z.object({
  dealId: z.string().uuid().optional().nullable(),
  companyId: z.string().uuid().optional().nullable(),
  contactId: z.string().uuid().optional().nullable(),
  templateId: z.string().uuid().optional().nullable(),
  status: z.enum(quoteStatuses).optional(),
  validUntil: z.string().optional().nullable(),
  currency: z.string().max(3).optional(),
  terms: z.string().max(5000).optional().nullable(),
  notes: z.string().max(2000).optional().nullable(),
  lineItems: z
    .array(quoteLineItemSchema)
    .max(MAX_QUOTE_LINE_ITEMS, `Maximum ${MAX_QUOTE_LINE_ITEMS} line items allowed per quote`)
    .optional(),
  // Automotive extensions
  type: quoteTypeSchema.optional(),
  vehicleId: z.string().uuid().nullish(),
  branchId: z.string().uuid().nullish(),
})

// List quotes query schema
export const listQuotesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
  search: z.string().max(200).optional(),
  status: z.enum(quoteStatuses).optional(),
  dealId: z.string().uuid().optional(),
  companyId: z.string().uuid().optional(),
  contactId: z.string().uuid().optional(),
  // Automotive filters
  type: quoteTypeSchema.optional(), // Filter by quote type (vehicle_sale, service, general)
  branchId: z.string().uuid().optional(), // Filter by branch
  vehicleId: z.string().uuid().optional(), // Filter by vehicle
  sortBy: z.string().optional().default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).optional().default('desc'),
})

// Send quote schema (for changing status to sent with email)
// Supports dynamic fields: {Contact Name}, {Contact First Name}, {Contact Last Name},
// {Company Name}, {Quote Number}, {Quote Total}, {Sender Name}, {Sender Email}
export const sendQuoteSchema = z.object({
  to: z.array(z.string().email()).min(1, 'At least one recipient is required').optional(),
  cc: z.array(z.string().email()).optional(),
  bcc: z.array(z.string().email()).optional(),
  // Email content - split into greeting, body, and signoff for flexibility
  // All support dynamic field replacement
  greeting: z.string().max(500).optional(), // e.g., "Dear {Contact Name},"
  message: z.string().max(5000).optional(), // Main body text
  signoff: z.string().max(500).optional(), // e.g., "Best regards,\n{Sender Name}"
  subject: z.string().max(200).optional(),
  includePublicLink: z.boolean().optional().default(true),
  linkExpiresInDays: z.number().int().min(1).max(365).optional().default(30),
})

export type SendQuoteInput = z.infer<typeof sendQuoteSchema>

// Types
export type CreateQuoteInput = z.infer<typeof createQuoteSchema>
export type UpdateQuoteInput = z.infer<typeof updateQuoteSchema>
export type ListQuotesQuery = z.infer<typeof listQuotesQuerySchema>
export type QuoteLineItemInput = z.infer<typeof quoteLineItemSchema>

// Response types
export interface QuoteLineItemResponse {
  id: string
  productId: string | null // Reference to Product (simple or dynamic)
  description: string
  quantity: number
  unitPrice: number
  discount: number
  taxRate: number
  total: number
  sortOrder: number
  originalQuantity: number | null // User-entered quantity before configured package pattern (qty=1)
  primaryUnit: string | null // Unit type from the product (e.g., "hour", "guard", "day")
  variableValues: Record<string, unknown> | null // Variable values for dynamic products
  calculationBreakdown: unknown | null // Full CalculatePriceResponse snapshot for dynamic products
  product?: {
    id: string
    name: string
    sku: string | null
  } | null
  // Automotive extensions
  itemType: LineItemType
  partId: string | null
  sourceBranchId: string | null
  fulfillmentStatus: FulfillmentStatus | null
  laborHours: number | null
  laborRate: number | null
  sourceBranch?: { id: string; name: string; code: string } | null
}

export interface QuoteResponse {
  id: string
  quoteNumber: string
  status: QuoteStatus
  validUntil: Date | null
  subtotal: number
  taxAmount: number
  discount: number
  total: number
  currency: string
  terms: string | null
  notes: string | null
  sentAt: Date | null
  viewedAt: Date | null
  respondedAt: Date | null
  ownerId: string
  createdAt: Date
  updatedAt: Date
  priceLocked: boolean
  priceLockedAt: Date | null
  priceLockedBy: string | null
  lastPriceChange: Date | null // P2.4: Track when prices were last modified
  invoiceId?: string | null // R.12 — forward link to the converted invoice
  deal?: { id: string; name: string } | null
  company?: { id: string; name: string } | null
  contact?: { id: string; firstName: string; lastName: string; email: string | null } | null
  lineItems: QuoteLineItemResponse[]
  // Automotive extensions
  type: QuoteType | null
  vehicleId: string | null
  branchId: string | null
  vehicle?: {
    id: string
    stockNumber: string
    make: string
    model: string
    year: number
    variant: string | null
  } | null
  branch?: {
    id: string
    name: string
    code: string
    phone?: string | null
    email?: string | null
    supportEmail?: string | null
    billingEmail?: string | null
  } | null
  // Tenant for public responses (vendor contact info)
  tenant?: {
    companyName: string | null
    name: string
    phone?: string | null
    supportEmail?: string | null
    billingEmail?: string | null
  } | null
}

export interface ListQuotesResponse {
  quotes: QuoteResponse[]
  pagination: PaginationMeta
}

// ============================================
// Public Quote Response Schemas
// ============================================

// Rejection categories for analytics and follow-up
export const rejectionCategories = [
  'price_too_high',
  'timeline_doesnt_work',
  'chose_competitor',
  'project_cancelled',
  'scope_changed',
  'other',
] as const

export type RejectionCategory = (typeof rejectionCategories)[number]

// Human-readable labels for rejection categories
export const REJECTION_CATEGORY_LABELS: Record<RejectionCategory, string> = {
  price_too_high: 'Price is too high',
  timeline_doesnt_work: "Timeline doesn't work",
  chose_competitor: 'Chose another vendor',
  project_cancelled: 'Project cancelled',
  scope_changed: 'Scope has changed',
  other: 'Other reason',
}

// Public accept quote schema
export const publicAcceptQuoteSchema = z.object({
  message: z.string().max(2000).optional(), // Optional message with acceptance
  respondentName: z.string().max(200).optional(),
})

export type PublicAcceptQuoteInput = z.infer<typeof publicAcceptQuoteSchema>

// Public reject quote schema
export const publicRejectQuoteSchema = z.object({
  category: z.enum(rejectionCategories, {
    required_error: 'Please select a reason for declining',
  }),
  reason: z.string().max(2000).optional(), // Free text explanation
  respondentName: z.string().max(200).optional(),
})

export type PublicRejectQuoteInput = z.infer<typeof publicRejectQuoteSchema>

// Public comment schema
export const publicCommentSchema = z.object({
  content: z.string().min(1, 'Comment cannot be empty').max(5000),
  authorName: z.string().max(200).optional(),
})

export type PublicCommentInput = z.infer<typeof publicCommentSchema>

// Quote comment response type
export interface QuoteCommentResponse {
  id: string
  quoteId: string
  authorEmail: string
  authorName: string | null
  content: string
  isInternal: boolean
  createdAt: Date
}

// Template branding for quote preview
export interface QuoteTemplateBranding {
  logo?: string | null
  primaryColor?: string | null
  accentColor?: string | null
  companyNameOverride?: string | null
  headerText?: string | null
  footerText?: string | null
  showPageNumbers?: boolean
  showCompanyAddress?: boolean
  showWebsite?: boolean
}

// Embedded template data for quote detail
export interface QuoteTemplateEmbed {
  id: string
  name: string
  pdfLayout: 'standard' | 'modern' | 'minimal'
  branding: QuoteTemplateBranding
  defaultCurrency: string
  defaultTaxRate: number
}

// Extended quote response with response tracking fields
export interface QuoteResponseExtended extends QuoteResponse {
  rejectionReason: string | null
  rejectionCategory: RejectionCategory | null
  respondedByEmail: string | null
  respondedByName: string | null
  conversationId: string | null
  comments?: QuoteCommentResponse[]
  // Template data for preview
  templateId: string | null
  template: QuoteTemplateEmbed | null
}
