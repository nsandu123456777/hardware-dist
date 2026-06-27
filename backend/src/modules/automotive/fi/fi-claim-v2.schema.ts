import { z } from 'zod'
import { FIClaimStatus, FIClaimType } from '../../../generated/prisma/client.js'

const emptyToNull = <T extends z.ZodTypeAny>(schema: T) => z.preprocess((val) => (val === '' ? null : val), schema)

const optionalString = (maxLen?: number) => {
  const base = maxLen ? z.string().max(maxLen) : z.string()
  return emptyToNull(base.optional().nullable())
}

// Accept both YYYY-MM-DD and full ISO datetime, normalize to ISO datetime
const dateOrDatetime = () =>
  z.preprocess((val) => {
    if (typeof val === 'string') {
      // If it's just a date (YYYY-MM-DD), convert to full ISO datetime at midnight UTC
      if (/^\d{4}-\d{2}-\d{2}$/.test(val)) {
        return `${val}T00:00:00.000Z`
      }
    }
    return val
  }, z.string().datetime())

// =========================================================================
// Create Claim
// =========================================================================

export const createFIClaimV2Schema = z.object({
  branchId: z.string().uuid('Invalid branch ID'),
  dealFIProductId: z.string().uuid('Invalid deal F&I product ID').optional(),
  contactId: z.string().uuid('Invalid contact ID').optional(),
  claimType: z.nativeEnum(FIClaimType),
  claimDate: dateOrDatetime(),
  description: optionalString(),
  estimatedAmount: z.number().min(0, 'Amount must be positive').optional(),
  // Customer details (for standalone claims)
  customerFirstName: optionalString(100),
  customerLastName: optionalString(100),
  customerEmail: optionalString(255),
  customerPhone: optionalString(50),
})

// =========================================================================
// Update Claim
// =========================================================================

export const updateFIClaimV2Schema = z.object({
  contactId: z.string().uuid('Invalid contact ID').optional().nullable(),
  claimType: z.nativeEnum(FIClaimType).optional(),
  claimDate: dateOrDatetime().optional(),
  description: optionalString(),
  estimatedAmount: z.number().min(0).optional(),
  customerFirstName: optionalString(100),
  customerLastName: optionalString(100),
  customerEmail: optionalString(255),
  customerPhone: optionalString(50),
})

// =========================================================================
// Resolve Claim
// =========================================================================

export const resolveFIClaimV2Schema = z.object({
  status: z.enum([FIClaimStatus.APPROVED, FIClaimStatus.DENIED]),
  resolutionNotes: optionalString(),
  approvedAmount: z.number().min(0).optional(), // For approved claims
})

// =========================================================================
// Mark Paid
// =========================================================================

export const markClaimPaidV2Schema = z.object({
  paidAmount: z.number().min(0),
  paidAt: dateOrDatetime().optional(), // Defaults to now
})

// =========================================================================
// Generate Public Link
// =========================================================================

export const generateClaimLinkSchema = z.object({
  branchId: z.string().uuid('Invalid branch ID').optional(),
  claimType: z.nativeEnum(FIClaimType).optional(),
})

// =========================================================================
// List Query
// =========================================================================

export const listFIClaimV2QuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  branchId: z.string().uuid().optional(),
  contactId: z.string().uuid().optional(),
  dealFIProductId: z.string().uuid().optional(),
  claimType: z.union([z.nativeEnum(FIClaimType), z.array(z.nativeEnum(FIClaimType))]).optional(),
  status: z.union([z.nativeEnum(FIClaimStatus), z.array(z.nativeEnum(FIClaimStatus))]).optional(),
  fromDate: dateOrDatetime().optional(),
  toDate: dateOrDatetime().optional(),
  minAmount: z.coerce.number().optional(),
  maxAmount: z.coerce.number().optional(),
  search: z.string().optional(),
  sortBy: z
    .enum(['claimDate', 'estimatedAmount', 'createdAt', 'resolvedAt', 'status', 'claimType'])
    .default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
})

// =========================================================================
// Summary Query
// =========================================================================

export const summaryQuerySchema = z.object({
  branchId: z.string().uuid().optional(),
  fromDate: dateOrDatetime().optional(),
  toDate: dateOrDatetime().optional(),
})

// =========================================================================
// Public Schemas
// =========================================================================

export const publicUpdateFIClaimSchema = z.object({
  branchId: z.string().uuid('Invalid branch ID').optional(), // Allow branch selection on public form
  claimType: z.nativeEnum(FIClaimType).optional(),
  claimDate: dateOrDatetime().optional(),
  description: optionalString(),
  estimatedAmount: z.number().min(0).optional(),
  customerFirstName: z.string().min(1, 'First name is required').max(100).optional(),
  customerLastName: z.string().min(1, 'Last name is required').max(100).optional(),
  customerEmail: z.string().email('Invalid email').max(255).optional(),
  customerPhone: optionalString(50),
})

// =========================================================================
// Send Claim Form (Email)
// =========================================================================

export const sendClaimFormSchema = z.object({
  to: z.array(z.string().email()).min(1, 'At least one recipient required'),
  cc: z.array(z.string().email()).optional(),
  bcc: z.array(z.string().email()).optional(),
  subject: z.string().optional(),
  greeting: z.string().optional(),
  message: z.string().optional(),
  signoff: z.string().optional(),
})

// =========================================================================
// Type Exports
// =========================================================================

export type CreateFIClaimV2Input = z.infer<typeof createFIClaimV2Schema>
export type UpdateFIClaimV2Input = z.infer<typeof updateFIClaimV2Schema>
export type ResolveFIClaimV2Input = z.infer<typeof resolveFIClaimV2Schema>
export type MarkClaimPaidV2Input = z.infer<typeof markClaimPaidV2Schema>
export type GenerateClaimLinkInput = z.infer<typeof generateClaimLinkSchema>
export type ListFIClaimV2Query = z.infer<typeof listFIClaimV2QuerySchema>
export type SummaryQuery = z.infer<typeof summaryQuerySchema>
export type PublicUpdateFIClaimInput = z.infer<typeof publicUpdateFIClaimSchema>
export type SendClaimFormInput = z.infer<typeof sendClaimFormSchema>
