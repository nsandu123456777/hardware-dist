import { z } from 'zod'
import type {
  InvoiceStatus,
  PaymentMethod,
  InvoiceRecipientType,
  LineItemType,
  InvoiceType,
  FulfillmentStatus,
} from '../../generated/prisma/client.js'
import type { PaginationMeta } from '../../utils/pagination.js'

// ============================================
// Automotive Enums
// ============================================

// Invoice type for automotive transactions
export const invoiceTypeSchema = z.enum(['vehicle_sale', 'service', 'general'])

// Fulfillment status for parts sourced from other branches
export const fulfillmentStatusSchema = z.enum(['available', 'pending_transfer', 'in_transit', 'received', 'fulfilled'])

// ============================================
// Line Item Schemas
// ============================================

// Line item types for automotive categorization (extended with part, sublet, discount)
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

export const invoiceLineItemInputSchema = z.object({
  productId: z.string().uuid().optional(),
  description: z.string().min(1).max(500),
  quantity: z.number().min(0).default(1),
  unitPrice: z.number().min(0),
  discount: z.number().min(0).max(100).default(0), // Percentage
  taxRate: z.number().min(0).max(100).default(15),
  sortOrder: z.number().int().default(0),
  // Automotive categorization
  itemType: lineItemTypeSchema.optional().default('addon'),
  // For dynamic pricing (from products with variables)
  variableValues: z.record(z.unknown()).optional().nullable(),
  calculationBreakdown: z.unknown().optional().nullable(),
  // Automotive extensions for parts and service
  partId: z.string().uuid().optional().nullable(), // Reference to Part for inventory tracking
  sourceBranchId: z.string().uuid().optional().nullable(), // Branch where part is sourced from
  fulfillmentStatus: fulfillmentStatusSchema.optional().nullable(), // Transfer/fulfillment tracking
  laborHours: z.number().min(0).optional().nullable(), // For service items
  laborRate: z.number().min(0).optional().nullable(), // Hourly rate for labor
})

export type InvoiceLineItemInput = z.infer<typeof invoiceLineItemInputSchema>

// ============================================
// Create/Update Schemas
// ============================================

export const createInvoiceSchema = z.object({
  // Customer (at least one required)
  contactId: z.string().uuid().optional(),
  companyId: z.string().uuid().optional(),
  dealId: z.string().uuid().optional(),

  // Billing details (optional - derived from contact/company if not provided)
  billingName: z.string().max(500).optional(),
  billingEmail: z.string().email().optional(),
  billingAddress: z.string().optional(),

  // Dates
  issueDate: z.string().datetime().optional(), // Defaults to now
  dueDate: z.string().datetime().optional(), // Defaults to issueDate + paymentTermsDays

  // Content
  currency: z.string().length(3).default('ZAR'),
  notes: z.string().optional(),
  internalNotes: z.string().optional(),
  terms: z.string().optional(),
  paymentInstructions: z.string().optional(),

  // Template
  templateId: z.string().uuid().optional(),

  // Automotive extensions (optional - null for standard CRM invoices)
  type: invoiceTypeSchema.optional(), // vehicle_sale, service, general
  vehicleId: z.string().uuid().optional().nullable(),
  branchId: z.string().uuid().optional().nullable(),
  repairOrderId: z.string().uuid().optional().nullable(), // Link to service RO
  mileageIn: z.number().int().min(0).optional().nullable(), // Vehicle mileage at service check-in
  mileageOut: z.number().int().min(0).optional().nullable(), // Vehicle mileage at service completion
  technicianId: z.string().uuid().optional().nullable(), // Primary technician (for service invoices)

  // Line items
  lineItems: z.array(invoiceLineItemInputSchema).min(1).max(100),
})

export const updateInvoiceSchema = z.object({
  // Customer
  contactId: z.string().uuid().optional(),
  companyId: z.string().uuid().optional(),
  dealId: z.string().uuid().nullish(),

  // Billing details
  billingName: z.string().max(500).optional(),
  billingEmail: z.string().email().optional(),
  billingAddress: z.string().nullish(),

  // Dates
  dueDate: z.string().datetime().optional(),

  // Content
  notes: z.string().nullish(),
  internalNotes: z.string().nullish(),
  terms: z.string().nullish(),
  paymentInstructions: z.string().nullish(),

  // Automotive extensions
  type: invoiceTypeSchema.optional(),
  vehicleId: z.string().uuid().nullish(),
  branchId: z.string().uuid().nullish(),
  repairOrderId: z.string().uuid().nullish(),
  mileageIn: z.number().int().min(0).nullish(),
  mileageOut: z.number().int().min(0).nullish(),
  technicianId: z.string().uuid().nullish(),

  // Line items (full replacement)
  lineItems: z.array(invoiceLineItemInputSchema).min(1).max(100).optional(),
})

export type CreateInvoiceInput = z.infer<typeof createInvoiceSchema>
export type UpdateInvoiceInput = z.infer<typeof updateInvoiceSchema>

// ============================================
// Send Invoice Schema
// ============================================

export const sendInvoiceSchema = z.object({
  to: z.array(z.string().email()).min(1).max(10).optional(), // Uses contact email if not provided
  cc: z.array(z.string().email()).max(10).optional(),
  bcc: z.array(z.string().email()).max(10).optional(),
  subject: z.string().max(200).optional(),
  greeting: z.string().max(500).optional(),
  message: z.string().max(5000).optional(),
  signoff: z.string().max(500).optional(),
  includePublicLink: z.boolean().default(true),
  linkExpiresInDays: z.number().int().min(1).max(365).default(30),
})

export type SendInvoiceInput = z.infer<typeof sendInvoiceSchema>

// ============================================
// Record Payment Schema
// ============================================

export const recordPaymentSchema = z.object({
  amount: z.number().positive(),
  paymentMethod: z.enum(['bank_transfer', 'card', 'cash', 'payfast', 'eft', 'cheque', 'other']),
  reference: z.string().max(255).optional(),
  paidAt: z.string().datetime().optional(), // Defaults to now
  notes: z.string().optional(),
})

export type RecordPaymentInput = z.infer<typeof recordPaymentSchema>

// ============================================
// List Query Schema
// ============================================

export const listInvoicesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().optional(),
  status: z
    .enum(['draft', 'pending', 'sent', 'viewed', 'paid', 'partially_paid', 'overdue', 'cancelled', 'written_off'])
    .optional(),
  contactId: z.string().uuid().optional(),
  companyId: z.string().uuid().optional(),
  dealId: z.string().uuid().optional(),
  fromDate: z.string().datetime().optional(),
  toDate: z.string().datetime().optional(),
  overdue: z.coerce.boolean().optional(),
  // Automotive filters
  type: invoiceTypeSchema.optional(), // Filter by invoice type (vehicle_sale, service, general)
  branchId: z.string().uuid().optional(), // Filter by branch
  vehicleId: z.string().uuid().optional(), // Filter by vehicle
  sortBy: z.enum(['createdAt', 'updatedAt', 'invoiceNumber', 'dueDate', 'total', 'status']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
})

export type ListInvoicesQuery = z.infer<typeof listInvoicesQuerySchema>

// ============================================
// Response Types
// ============================================

export interface InvoiceLineItemResponse {
  id: string
  productId: string | null
  description: string
  quantity: number
  unitPrice: number
  discount: number
  taxRate: number
  total: number
  sortOrder: number
  itemType: LineItemType
  originalQuantity: number | null
  primaryUnit: string | null
  variableValues: Record<string, unknown> | null
  calculationBreakdown: unknown
  product?: { id: string; name: string; sku: string | null } | null
  // Automotive extensions for parts and service
  partId: string | null
  sourceBranchId: string | null
  fulfillmentStatus: FulfillmentStatus | null
  laborHours: number | null
  laborRate: number | null
  sourceBranch?: { id: string; name: string; code: string } | null
}

export interface InvoiceResponse {
  id: string
  tenantId: string
  invoiceNumber: string

  // Source
  quoteId: string | null
  bookingId: string | null
  dealId: string | null

  // Customer
  companyId: string | null
  contactId: string | null

  // Automotive extensions (optional - null for standard CRM invoices)
  type: InvoiceType | null
  vehicleId: string | null
  branchId: string | null
  repairOrderId: string | null
  mileageIn: number | null
  mileageOut: number | null
  technicianId: string | null

  // Billing details
  billingName: string
  billingEmail: string
  billingAddress: string | null

  // Status
  status: InvoiceStatus

  // Dates
  issueDate: Date
  dueDate: Date
  paidAt: Date | null

  // Amounts
  subtotal: number
  taxAmount: number
  discount: number
  total: number
  currency: string
  amountPaid: number
  amountDue: number

  // Promotion
  promotionId: string | null
  promotionCode: string | null
  promotionDiscount: number | null

  // Content
  notes: string | null
  internalNotes: string | null
  terms: string | null
  paymentInstructions: string | null

  // Public access
  publicToken: string | null
  publicTokenExpiresAt: Date | null

  // PDF
  pdfKey: string | null
  pdfGeneratedAt: Date | null

  // Communication
  sentAt: Date | null
  viewedAt: Date | null

  // Overdue
  lastReminderSentAt: Date | null
  reminderCount: number

  // Finalization
  finalizedAt: Date | null
  finalizedBy: string | null

  // Audit
  ownerId: string
  createdBy: string
  createdAt: Date
  updatedAt: Date

  // Relations
  lineItems: InvoiceLineItemResponse[]
  deal?: { id: string; name: string } | null
  company?: { id: string; name: string } | null
  contact?: { id: string; firstName: string; lastName: string; email: string | null } | null
  sourceQuote?: { id: string; quoteNumber: string } | null
  createdJob?: { id: string; name: string; stageName: string } | null
  // Automotive relations
  vehicle?: {
    id: string
    stockNumber: string
    make: string
    model: string
    year: number
    variant: string | null
  } | null
  branch?: { id: string; name: string; code: string } | null
}

export interface ListInvoicesResponse {
  invoices: InvoiceResponse[]
  pagination: PaginationMeta
}

export interface PaymentTransactionResponse {
  id: string
  invoiceId: string | null
  bookingId: string | null
  amount: number
  currency: string
  paymentMethod: PaymentMethod
  reference: string | null
  status: string
  paidAt: Date
  notes: string | null
  recordedBy: string
  createdAt: Date
}

// ============================================
// Public Invoice Response (limited fields)
// ============================================

export interface PublicInvoiceResponse {
  id: string
  invoiceNumber: string
  status: InvoiceStatus
  issueDate: Date
  dueDate: Date
  subtotal: number
  taxAmount: number
  discount: number
  total: number
  currency: string
  amountPaid: number
  amountDue: number
  notes: string | null
  terms: string | null
  paymentInstructions: string | null
  lineItems: InvoiceLineItemResponse[]
  company?: { name: string } | null
  branch?: {
    id: string
    name: string
    phone: string | null
    email: string | null
    supportEmail: string | null
    billingEmail: string | null
  } | null
  tenant: {
    companyName: string | null
    name: string
    phone: string | null
    supportEmail: string | null
    billingEmail: string | null
  }
  // Payment gateway availability
  paymentAvailable: boolean
  paymentProvider?: 'payfast' | 'native'
}
