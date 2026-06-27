/**
 * Promotion Validation Schemas
 * Zod schemas for promotional offers
 */

import { z } from 'zod'

/**
 * Offer types enum
 */
export const offerTypeSchema = z.enum([
  'percentage_discount',
  'fixed_discount',
  'trade_in_bonus',
  'finance_special',
  'service_package',
  'accessory_bundle',
  'cash_back',
  'loyalty_reward',
])

/**
 * Promotion status enum
 */
export const promotionStatusSchema = z.enum([
  'draft',
  'pending_approval',
  'approved',
  'active',
  'paused',
  'expired',
  'rejected',
])

/**
 * Target audience criteria
 */
export const targetingCriteriaSchema = z.object({
  vehicleTypes: z.array(z.string()).optional(), // SUV, Sedan, Truck, etc.
  priceRange: z
    .object({
      min: z.number().optional(),
      max: z.number().optional(),
    })
    .optional(),
  customerSegments: z.array(z.string()).optional(), // first_time_buyer, returning, high_value, etc.
  demographics: z
    .object({
      ageRange: z
        .object({
          min: z.number().optional(),
          max: z.number().optional(),
        })
        .optional(),
      locations: z.array(z.string()).optional(),
    })
    .optional(),
  behaviors: z
    .object({
      hasVisitedRecently: z.boolean().optional(),
      hasTradeIn: z.boolean().optional(),
      needsFinancing: z.boolean().optional(),
    })
    .optional(),
})

/**
 * Offer details structure
 */
export const offerDetailsSchema = z.object({
  type: offerTypeSchema,
  value: z.number(), // Percentage (10) or Amount (5000)
  description: z.string(),
  terms: z.string(),
  restrictions: z.array(z.string()).optional(),
  minimumPurchase: z.number().optional(),
  maximumDiscount: z.number().optional(),
  applicableVehicleIds: z.array(z.string()).optional(),
  applicableCategories: z.array(z.string()).optional(),
  combinableWith: z.array(z.string()).optional(), // IDs of other offers this can combine with
  excludesWith: z.array(z.string()).optional(), // IDs of offers this cannot combine with
})

/**
 * Create promotion request
 */
export const createPromotionSchema = z.object({
  name: z.string().min(1).max(255),
  branchId: z.string().uuid().optional(),
  description: z.string().optional(),
  offerDetails: offerDetailsSchema,
  targeting: targetingCriteriaSchema.optional(),
  validFrom: z.coerce.date(),
  validUntil: z.coerce.date(),
  maxRedemptions: z.number().int().positive().optional(),
  priority: z.number().int().min(1).max(10).default(5),
  autoApprove: z.boolean().default(false),
})

/**
 * Update promotion request
 */
export const updatePromotionSchema = createPromotionSchema.partial()

/**
 * Submit for approval request
 */
export const submitForApprovalSchema = z.object({
  message: z.string().optional(),
})

/**
 * Approve/reject request
 */
export const reviewPromotionSchema = z.object({
  approved: z.boolean(),
  reviewNotes: z.string().optional(),
})

/**
 * Create from insight request
 */
export const createFromInsightSchema = z.object({
  insightId: z.string().uuid(),
  name: z.string().min(1).max(255),
  branchId: z.string().uuid().optional(),
  offerDetails: offerDetailsSchema,
  validFrom: z.coerce.date(),
  validUntil: z.coerce.date(),
  maxRedemptions: z.number().int().positive().optional(),
  priority: z.number().int().min(1).max(10).default(5),
})

/**
 * Query params for listing promotions
 */
export const listPromotionsQuerySchema = z.object({
  branchId: z.string().uuid().optional(),
  status: promotionStatusSchema.optional(),
  offerType: offerTypeSchema.optional(),
  active: z.enum(['true', 'false']).optional(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  sortBy: z.enum(['createdAt', 'validFrom', 'validUntil', 'priority', 'name']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
})

export type OfferType = z.infer<typeof offerTypeSchema>
export type PromotionStatus = z.infer<typeof promotionStatusSchema>
export type TargetingCriteria = z.infer<typeof targetingCriteriaSchema>
export type OfferDetails = z.infer<typeof offerDetailsSchema>
export type CreatePromotionInput = z.infer<typeof createPromotionSchema>
export type UpdatePromotionInput = z.infer<typeof updatePromotionSchema>
export type SubmitForApprovalInput = z.infer<typeof submitForApprovalSchema>
export type ReviewPromotionInput = z.infer<typeof reviewPromotionSchema>
export type CreateFromInsightInput = z.infer<typeof createFromInsightSchema>
export type ListPromotionsQuery = z.infer<typeof listPromotionsQuerySchema>
