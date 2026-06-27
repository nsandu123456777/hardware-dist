import { z } from 'zod'
import { FIProductStatus, FICommissionStatus } from '../../../generated/prisma/client.js'

const emptyToNull = <T extends z.ZodTypeAny>(schema: T) => z.preprocess((val) => (val === '' ? null : val), schema)

const optionalString = (maxLen?: number) => {
  const base = maxLen ? z.string().max(maxLen) : z.string()
  return emptyToNull(base.optional().nullable())
}

// ============================================================================
// Add F&I Product to Deal (Quote/Sell)
// ============================================================================

export const addFIProductToDealSchema = z.object({
  fiProductId: z.string().uuid('Invalid F&I product ID'),
  branchId: z.string().uuid('Invalid branch ID'),

  // Pricing (can be overridden from product defaults)
  sellPrice: z.number().min(0),
  costPrice: z.number().min(0).optional().default(0),

  // Contract Details
  termMonths: z.number().int().min(1).max(120).optional().nullable(),
  coverageKm: z.number().int().min(0).optional().nullable(),
  contractNumber: optionalString(100),
  policyNumber: optionalString(100),
  contractStartDate: z.string().datetime().optional().nullable(),
  contractEndDate: z.string().datetime().optional().nullable(),

  // Attribution
  soldByUserId: z.string().uuid().optional(), // Defaults to current user

  // Commission (can be overridden)
  commissionAmount: z.number().min(0).optional(),

  // Notes
  notes: optionalString(),

  // Initial status
  status: z.nativeEnum(FIProductStatus).optional().default(FIProductStatus.QUOTED),
})

export const updateDealFIProductSchema = z.object({
  // Pricing
  sellPrice: z.number().min(0).optional(),
  costPrice: z.number().min(0).optional(),

  // Contract Details
  termMonths: z.number().int().min(1).max(120).optional().nullable(),
  coverageKm: z.number().int().min(0).optional().nullable(),
  contractNumber: optionalString(100),
  policyNumber: optionalString(100),
  contractStartDate: z.string().datetime().optional().nullable(),
  contractEndDate: z.string().datetime().optional().nullable(),

  // Attribution
  soldByUserId: z.string().uuid().optional(),

  // Commission
  commissionAmount: z.number().min(0).optional(),

  // Notes
  notes: optionalString(),
})

// ============================================================================
// Status Transitions
// ============================================================================

export const markAsSoldSchema = z.object({
  soldAt: z.string().datetime().optional(), // Defaults to now
  contractNumber: optionalString(100),
  policyNumber: optionalString(100),
})

export const markAsFundedSchema = z.object({
  fundedAt: z.string().datetime().optional(), // Defaults to now
})

export const markAsActiveSchema = z.object({
  activatedAt: z.string().datetime().optional(), // Defaults to now
  contractStartDate: z.string().datetime().optional(),
  contractEndDate: z.string().datetime().optional(),
})

export const cancelFIProductSchema = z.object({
  cancelReason: z.string().min(1, 'Cancel reason is required').max(500),
  refundAmount: z.number().min(0).optional(),
  refundDate: z.string().datetime().optional(),
})

export const chargebackFIProductSchema = z.object({
  chargebackAmount: z.number().min(0),
  chargebackReason: z.string().min(1, 'Chargeback reason is required').max(500),
})

// ============================================================================
// Commission Management
// ============================================================================

export const updateCommissionStatusSchema = z.object({
  commissionStatus: z.nativeEnum(FICommissionStatus),
  commissionPaidAt: z.string().datetime().optional(),
  commissionClawedAmount: z.number().min(0).optional(),
})

// ============================================================================
// Query Schemas
// ============================================================================

export const listDealFIProductsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  dealId: z.string().uuid().optional(),
  branchId: z.string().uuid().optional(),
  soldByUserId: z.string().uuid().optional(),
  status: z.union([z.nativeEnum(FIProductStatus), z.array(z.nativeEnum(FIProductStatus))]).optional(),
  commissionStatus: z.nativeEnum(FICommissionStatus).optional(),
  productType: z.string().optional(),
  fromDate: z.string().datetime().optional(),
  toDate: z.string().datetime().optional(),
  sortBy: z.enum(['createdAt', 'soldAt', 'sellPrice', 'grossProfit', 'commissionAmount']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
})

export type AddFIProductToDealInput = z.infer<typeof addFIProductToDealSchema>
export type UpdateDealFIProductInput = z.infer<typeof updateDealFIProductSchema>
export type MarkAsSoldInput = z.infer<typeof markAsSoldSchema>
export type MarkAsFundedInput = z.infer<typeof markAsFundedSchema>
export type MarkAsActiveInput = z.infer<typeof markAsActiveSchema>
export type CancelFIProductInput = z.infer<typeof cancelFIProductSchema>
export type ChargebackFIProductInput = z.infer<typeof chargebackFIProductSchema>
export type UpdateCommissionStatusInput = z.infer<typeof updateCommissionStatusSchema>
export type ListDealFIProductsQuery = z.infer<typeof listDealFIProductsQuerySchema>
