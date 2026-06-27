import { z } from 'zod'
import { FIProductType, FIPricingType } from '../../../generated/prisma/client.js'

const emptyToNull = <T extends z.ZodTypeAny>(schema: T) => z.preprocess((val) => (val === '' ? null : val), schema)

const optionalString = (maxLen?: number) => {
  const base = maxLen ? z.string().max(maxLen) : z.string()
  return emptyToNull(base.optional().nullable())
}

// ============================================================================
// FI Product Category Schemas
// ============================================================================

export const createFIProductCategorySchema = z.object({
  name: z.string().min(1, 'Name is required').max(255),
  code: optionalString(50),
  description: optionalString(),
  type: z.nativeEnum(FIProductType),
  sortOrder: z.number().int().min(0).default(0),
  icon: optionalString(100),
  color: optionalString(7), // Hex color
  isActive: z.boolean().default(true),
})

export const updateFIProductCategorySchema = createFIProductCategorySchema.partial()

export const listFIProductCategoryQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  search: z.string().optional(),
  type: z.nativeEnum(FIProductType).optional(),
  isActive: z.preprocess((val) => (val === 'true' ? true : val === 'false' ? false : val), z.boolean().optional()),
  sortBy: z.enum(['name', 'sortOrder', 'createdAt']).default('sortOrder'),
  sortOrder: z.enum(['asc', 'desc']).default('asc'),
})

export type CreateFIProductCategoryInput = z.infer<typeof createFIProductCategorySchema>
export type UpdateFIProductCategoryInput = z.infer<typeof updateFIProductCategorySchema>
export type ListFIProductCategoryQuery = z.infer<typeof listFIProductCategoryQuerySchema>

// ============================================================================
// FI Product Schemas
// ============================================================================

export const createFIProductSchema = z.object({
  categoryId: z.string().uuid('Invalid category ID'),
  providerId: emptyToNull(z.string().uuid('Invalid provider ID').optional().nullable()),

  // Identity
  name: z.string().min(1, 'Name is required').max(255),
  code: optionalString(50),
  description: optionalString(),
  type: z.nativeEnum(FIProductType),

  // Pricing
  pricingType: z.nativeEnum(FIPricingType).default(FIPricingType.MANUAL),
  retailPrice: z.number().min(0).optional().nullable(),
  minPrice: z.number().min(0).optional().nullable(),
  maxPrice: z.number().min(0).optional().nullable(),
  costPrice: z.number().min(0).optional().nullable(),
  rateTable: z.array(z.record(z.unknown())).default([]),

  // Tax
  taxable: z.boolean().default(true),
  vatInclusive: z.boolean().default(true),

  // Contract Terms
  termMonthsOptions: z.array(z.number().int().min(1).max(120)).default([]),
  coverageKmOptions: z.array(z.number().int().min(0)).default([]),
  maxVehicleAge: z.number().int().min(0).optional().nullable(),
  maxVehicleMileage: z.number().int().min(0).optional().nullable(),

  // Eligibility
  newVehiclesOnly: z.boolean().default(false),
  usedVehiclesOnly: z.boolean().default(false),
  eligibleMakes: z.array(z.string().max(50)).default([]),
  excludedMakes: z.array(z.string().max(50)).default([]),
  eligibilityRules: z.record(z.unknown()).default({}),

  // Commission
  commissionable: z.boolean().default(true),
  commissionType: optionalString(20), // 'FLAT', 'PERCENTAGE', 'TIERED'
  commissionValue: z.number().min(0).optional().nullable(),
  commissionRules: z.record(z.unknown()).default({}),

  // Accounting
  glRevenueAccount: optionalString(50),
  glCostAccount: optionalString(50),

  // Display
  sortOrder: z.number().int().min(0).default(0),
  isActive: z.boolean().default(true),
  isFeatured: z.boolean().default(false),
})

export const updateFIProductSchema = createFIProductSchema.partial()

export const listFIProductQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().optional(),
  categoryId: z.string().uuid().optional(),
  providerId: z.string().uuid().optional(),
  type: z.nativeEnum(FIProductType).optional(),
  pricingType: z.nativeEnum(FIPricingType).optional(),
  isActive: z.preprocess((val) => (val === 'true' ? true : val === 'false' ? false : val), z.boolean().optional()),
  isFeatured: z.preprocess((val) => (val === 'true' ? true : val === 'false' ? false : val), z.boolean().optional()),
  commissionable: z.preprocess(
    (val) => (val === 'true' ? true : val === 'false' ? false : val),
    z.boolean().optional()
  ),
  branchId: z.string().uuid().optional(), // For branch-specific pricing
  sortBy: z.enum(['name', 'code', 'retailPrice', 'sortOrder', 'createdAt', 'updatedAt']).default('sortOrder'),
  sortOrder: z.enum(['asc', 'desc']).default('asc'),
})

export type CreateFIProductInput = z.infer<typeof createFIProductSchema>
export type UpdateFIProductInput = z.infer<typeof updateFIProductSchema>
export type ListFIProductQuery = z.infer<typeof listFIProductQuerySchema>

// ============================================================================
// Branch Override Schemas
// ============================================================================

export const createBranchOverrideSchema = z.object({
  branchId: z.string().uuid('Invalid branch ID'),
  isActive: z.boolean().optional().nullable(),
  retailPrice: z.number().min(0).optional().nullable(),
  minPrice: z.number().min(0).optional().nullable(),
  maxPrice: z.number().min(0).optional().nullable(),
  costPrice: z.number().min(0).optional().nullable(),
  commissionValue: z.number().min(0).optional().nullable(),
})

export const updateBranchOverrideSchema = createBranchOverrideSchema.omit({ branchId: true })

export type CreateBranchOverrideInput = z.infer<typeof createBranchOverrideSchema>
export type UpdateBranchOverrideInput = z.infer<typeof updateBranchOverrideSchema>
