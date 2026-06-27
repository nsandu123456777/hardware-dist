import { z } from 'zod'

// Line item for creating a part invoice
export const partInvoiceItemInputSchema = z.object({
  partId: z.string().uuid(),
  quantity: z.number().int().positive(),
  unitPrice: z.number().positive().optional(), // If not provided, use part's retail price
})

// Create part invoice (counter sale)
export const createPartInvoiceSchema = z.object({
  branchId: z.string().uuid(),
  customerId: z.string().uuid().optional(),
  customerName: z.string().min(1).max(200).optional(),
  items: z.array(partInvoiceItemInputSchema).min(1, 'At least one item is required'),
  taxRate: z.number().min(0).max(100).default(15), // Default 15% VAT
  paymentMethod: z.enum(['cash', 'card', 'account']).optional(),
  notes: z.string().max(1000).optional(),
})

// Record payment for a part invoice
export const recordPartInvoicePaymentSchema = z.object({
  paymentMethod: z.enum(['cash', 'card', 'account']),
})

// Query parameters for listing part invoices
export const listPartInvoicesQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(50),
  branchId: z.string().uuid().optional(),
  customerId: z.string().uuid().optional(),
  paymentMethod: z.enum(['cash', 'card', 'account']).optional(),
  paid: z.enum(['true', 'false']).optional(),
  fromDate: z.string().datetime().optional(),
  toDate: z.string().datetime().optional(),
  search: z.string().optional(), // Search by invoice number or customer name
  sortBy: z.enum(['createdAt', 'total', 'invoiceNumber']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
})

// Summary query parameters
export const partInvoiceSummaryQuerySchema = z.object({
  branchId: z.string().uuid().optional(),
  fromDate: z.string().datetime().optional(),
  toDate: z.string().datetime().optional(),
})

export type CreatePartInvoiceInput = z.infer<typeof createPartInvoiceSchema>
export type PartInvoiceItemInput = z.infer<typeof partInvoiceItemInputSchema>
export type RecordPartInvoicePaymentInput = z.infer<typeof recordPartInvoicePaymentSchema>
export type ListPartInvoicesQuery = z.infer<typeof listPartInvoicesQuerySchema>
export type PartInvoiceSummaryQuery = z.infer<typeof partInvoiceSummaryQuerySchema>
