import { z } from 'zod'
import { FinanceType, FinanceApplicationStatus } from '../../../generated/prisma/client.js'

// Enums as Zod enums
const financeTypeEnum = z.nativeEnum(FinanceType)
const financeApplicationStatusEnum = z.nativeEnum(FinanceApplicationStatus)

// Helper for empty string to null conversion
const emptyToNull = <T extends z.ZodTypeAny>(schema: T) => z.preprocess((val) => (val === '' ? null : val), schema)

const optionalString = (maxLen?: number) => {
  const base = maxLen ? z.string().max(maxLen) : z.string()
  return emptyToNull(base.optional().nullable())
}

// Common finance providers in South Africa
export const FINANCE_PROVIDERS = [
  'WesBank',
  'MFC',
  'Absa Vehicle Finance',
  'Standard Bank Vehicle Finance',
  'Nedbank Vehicle Finance',
  'FNB Vehicle Finance',
  'SA Taxi Finance',
  'Bidvest Bank',
  'Other',
] as const

// Base schema for finance application
export const createFinanceApplicationSchema = z
  .object({
    dealId: z.string().min(1, 'Deal ID is required'),
    financeType: financeTypeEnum,
    provider: z.string().min(1, 'Provider is required').max(100),
    applicationRef: optionalString(100),

    // Vehicle price is required
    vehiclePrice: z.number().positive('Vehicle price must be positive'),

    // Deposit
    depositAmount: z.number().min(0).optional().nullable(),
    depositPercent: z.number().min(0).max(100).optional().nullable(),

    // Loan Terms (required for non-CASH types)
    loanTermMonths: z.number().int().positive().optional().nullable(),
    interestRate: z.number().min(0).max(100).optional().nullable(),

    // Balloon/Residual (for BALLOON, GFV)
    balloonPercent: z.number().min(0).max(100).optional().nullable(),
    balloonAmount: z.number().min(0).optional().nullable(),

    // Calculated Values (may be set by provider response)
    monthlyPayment: z.number().min(0).optional().nullable(),
    totalRepayment: z.number().min(0).optional().nullable(),

    // GFV Specific
    gfvMileageLimit: z.number().int().positive().optional().nullable(),

    // Rent-to-Own Specific
    rtoIncludesInsurance: z.boolean().optional().nullable(),
    rtoIncludesTracker: z.boolean().optional().nullable(),
    rtoBuyoutAmount: z.number().min(0).optional().nullable(),

    // Notes
    notes: optionalString(),
  })
  .refine(
    (data) => {
      // Non-CASH finance types require loan term
      if (data.financeType !== 'CASH' && !data.loanTermMonths) {
        return false
      }
      return true
    },
    {
      message: 'Loan term is required for financed purchases',
      path: ['loanTermMonths'],
    }
  )
  .refine(
    (data) => {
      // BALLOON and GFV require balloon percent
      if ((data.financeType === 'BALLOON' || data.financeType === 'GFV') && !data.balloonPercent) {
        return false
      }
      return true
    },
    {
      message: 'Balloon percentage is required for balloon/GFV finance',
      path: ['balloonPercent'],
    }
  )

// Update schema - partial but maintains refinements
export const updateFinanceApplicationSchema = z.object({
  financeType: financeTypeEnum.optional(),
  provider: z.string().min(1).max(100).optional(),
  applicationRef: optionalString(100),
  vehiclePrice: z.number().positive().optional(),
  depositAmount: z.number().min(0).optional().nullable(),
  depositPercent: z.number().min(0).max(100).optional().nullable(),
  loanTermMonths: z.number().int().positive().optional().nullable(),
  interestRate: z.number().min(0).max(100).optional().nullable(),
  balloonPercent: z.number().min(0).max(100).optional().nullable(),
  balloonAmount: z.number().min(0).optional().nullable(),
  monthlyPayment: z.number().min(0).optional().nullable(),
  totalRepayment: z.number().min(0).optional().nullable(),
  gfvMileageLimit: z.number().int().positive().optional().nullable(),
  rtoIncludesInsurance: z.boolean().optional().nullable(),
  rtoIncludesTracker: z.boolean().optional().nullable(),
  rtoBuyoutAmount: z.number().min(0).optional().nullable(),
  notes: optionalString(),
})

// Update status schema
export const updateFinanceApplicationStatusSchema = z.object({
  status: financeApplicationStatusEnum,
  applicationRef: optionalString(100),
  interestRate: z.number().min(0).max(100).optional().nullable(),
  monthlyPayment: z.number().min(0).optional().nullable(),
  totalRepayment: z.number().min(0).optional().nullable(),
  declineReason: optionalString(),
  notes: optionalString(),
})

// Query schema for listing finance applications
export const listFinanceApplicationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  dealId: z.string().optional(),
  status: z.union([financeApplicationStatusEnum, z.array(financeApplicationStatusEnum)]).optional(),
  financeType: financeTypeEnum.optional(),
  provider: z.string().optional(),
  sortBy: z.enum(['createdAt', 'updatedAt', 'status', 'monthlyPayment', 'provider']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
})

// Export inferred types
export type CreateFinanceApplicationInput = z.infer<typeof createFinanceApplicationSchema>
export type UpdateFinanceApplicationInput = z.infer<typeof updateFinanceApplicationSchema>
export type UpdateFinanceApplicationStatusInput = z.infer<typeof updateFinanceApplicationStatusSchema>
export type ListFinanceApplicationQuery = z.infer<typeof listFinanceApplicationQuerySchema>
