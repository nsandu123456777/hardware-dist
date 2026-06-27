import { z } from 'zod'
import type { PaginationMeta } from '../../utils/pagination.js'

// ============================================
// Enums (must match Prisma enums)
// ============================================

export const promotionTypes = ['percentage', 'fixed_amount'] as const
export type PromotionType = (typeof promotionTypes)[number]

// ============================================
// Promotion Schemas
// ============================================

// Create promotion schema
export const createPromotionSchema = z.object({
  code: z.string().min(1, 'Code is required').max(50).toUpperCase(),
  name: z.string().min(1, 'Name is required').max(200),
  description: z.string().max(2000).optional().nullable(),
  type: z.enum(promotionTypes),
  value: z.coerce.number().min(0.01, 'Value must be greater than 0'),
  minPurchase: z.coerce.number().min(0).optional().nullable(),
  maxDiscount: z.coerce.number().min(0).optional().nullable(),
  startsAt: z.coerce.date(),
  endsAt: z.coerce.date().optional().nullable(),
  usageLimit: z.coerce.number().int().min(1).optional().nullable(),
  perCustomerLimit: z.coerce.number().int().min(1).optional().nullable(),
  productIds: z.array(z.string().uuid()).optional().default([]),
  isActive: z.boolean().optional().default(true),
})

// Update promotion schema
export const updatePromotionSchema = z.object({
  code: z.string().min(1).max(50).toUpperCase().optional(),
  name: z.string().min(1).max(200).optional(),
  description: z.string().max(2000).optional().nullable(),
  type: z.enum(promotionTypes).optional(),
  value: z.coerce.number().min(0.01).optional(),
  minPurchase: z.coerce.number().min(0).optional().nullable(),
  maxDiscount: z.coerce.number().min(0).optional().nullable(),
  startsAt: z.coerce.date().optional(),
  endsAt: z.coerce.date().optional().nullable(),
  usageLimit: z.coerce.number().int().min(1).optional().nullable(),
  perCustomerLimit: z.coerce.number().int().min(1).optional().nullable(),
  productIds: z.array(z.string().uuid()).optional(),
  isActive: z.boolean().optional(),
})

// List promotions query schema
export const listPromotionsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
  search: z.string().max(200).optional(),
  isActive: z.coerce.boolean().optional(),
  type: z.enum(promotionTypes).optional(),
  sortBy: z.string().optional().default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).optional().default('desc'),
})

// Validate promotion code schema
export const validatePromotionCodeSchema = z.object({
  code: z.string().min(1).max(50),
  contactId: z.string().uuid().optional(),
  productIds: z.array(z.string().uuid()).optional(),
  subtotal: z.coerce.number().min(0),
})

// Apply promotion schema
export const applyPromotionSchema = z.object({
  code: z.string().min(1).max(50),
  contactId: z.string().uuid().optional(),
  quoteId: z.string().uuid().optional(),
  invoiceId: z.string().uuid().optional(),
  bookingId: z.string().uuid().optional(),
  discountAmount: z.coerce.number().min(0),
})

// ============================================
// Types
// ============================================

export type CreatePromotionInput = z.infer<typeof createPromotionSchema>
export type UpdatePromotionInput = z.infer<typeof updatePromotionSchema>
export type ListPromotionsQuery = z.infer<typeof listPromotionsQuerySchema>
export type ValidatePromotionCodeInput = z.infer<typeof validatePromotionCodeSchema>
export type ApplyPromotionInput = z.infer<typeof applyPromotionSchema>

// ============================================
// Response Types
// ============================================

export interface PromotionResponse {
  id: string
  tenantId: string
  code: string
  name: string
  description: string | null
  type: PromotionType
  value: number
  minPurchase: number | null
  maxDiscount: number | null
  startsAt: Date
  endsAt: Date | null
  usageLimit: number | null
  usageCount: number
  perCustomerLimit: number | null
  productIds: string[]
  isActive: boolean
  createdBy: string
  createdAt: Date
  updatedAt: Date
}

export interface ListPromotionsResponse {
  promotions: PromotionResponse[]
  pagination: PaginationMeta
}

export interface ValidatePromotionResult {
  valid: boolean
  promotion?: PromotionResponse
  discountAmount?: number
  errorCode?:
    | 'NOT_FOUND'
    | 'INACTIVE'
    | 'EXPIRED'
    | 'NOT_STARTED'
    | 'USAGE_LIMIT'
    | 'CUSTOMER_LIMIT'
    | 'MIN_PURCHASE'
    | 'PRODUCT_RESTRICTED'
  errorMessage?: string
}

export interface PromotionUsageResponse {
  id: string
  promotionId: string
  contactId: string | null
  quoteId: string | null
  invoiceId: string | null
  bookingId: string | null
  discountAmount: number
  usedAt: Date
}
