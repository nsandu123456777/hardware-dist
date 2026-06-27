/**
 * A/B Testing Validation Schemas
 * Zod schemas for request validation
 */

import { z } from 'zod'

// =====================================================
// VARIANT SCHEMA
// =====================================================

export const createVariantSchema = z.object({
  name: z.string().min(1).max(100),
  percentage: z.number().int().min(1).max(100),
  subject: z.string().max(500).optional(),
  previewText: z.string().max(255).optional(),
  content: z.string().optional(),
})

// =====================================================
// CREATE A/B TEST
// =====================================================

export const createABTestSchema = z
  .object({
    campaignId: z.string().uuid(),
    name: z.string().min(1).max(255),
    hypothesis: z.string().max(1000).optional(),
    primaryMetric: z.enum(['open_rate', 'click_rate', 'conversion_rate']).default('open_rate'),
    secondaryMetrics: z.array(z.enum(['open_rate', 'click_rate', 'conversion_rate'])).default([]),
    confidenceLevel: z.number().min(0.8).max(0.99).default(0.95),
    durationType: z.enum(['fixed', 'until_significance']).default('until_significance'),
    durationValue: z.number().int().min(1).max(720).optional(), // Max 30 days in hours
    minSampleSize: z.number().int().min(100).optional(),
    autoSelectWinner: z.boolean().default(false),
    sendWinnerToRemaining: z.boolean().default(false),
    variants: z.array(createVariantSchema).min(2).max(10),
  })
  .refine(
    (data) => {
      // Validate that percentages sum to 100
      const total = data.variants.reduce((sum, v) => sum + v.percentage, 0)
      return total === 100
    },
    {
      message: 'Variant percentages must sum to 100',
      path: ['variants'],
    }
  )
  .refine(
    (data) => {
      // Validate unique variant names
      const names = data.variants.map((v) => v.name)
      return names.length === new Set(names).size
    },
    {
      message: 'Variant names must be unique',
      path: ['variants'],
    }
  )
  .refine(
    (data) => {
      // If durationType is 'fixed', durationValue is required
      if (data.durationType === 'fixed') {
        return data.durationValue !== undefined
      }
      return true
    },
    {
      message: 'Duration value is required for fixed duration type',
      path: ['durationValue'],
    }
  )

export type CreateABTestInput = z.infer<typeof createABTestSchema>

// =====================================================
// UPDATE A/B TEST
// =====================================================

export const updateABTestSchema = z.object({
  name: z.string().min(1).max(255).optional(),
  hypothesis: z.string().max(1000).optional(),
  primaryMetric: z.enum(['open_rate', 'click_rate', 'conversion_rate']).optional(),
  secondaryMetrics: z.array(z.enum(['open_rate', 'click_rate', 'conversion_rate'])).optional(),
  confidenceLevel: z.number().min(0.8).max(0.99).optional(),
  minSampleSize: z.number().int().min(100).optional(),
  autoSelectWinner: z.boolean().optional(),
  sendWinnerToRemaining: z.boolean().optional(),
})

export type UpdateABTestInput = z.infer<typeof updateABTestSchema>

// =====================================================
// SELECT WINNER
// =====================================================

export const selectWinnerSchema = z.object({
  variantId: z.string().uuid(),
})

export type SelectWinnerInput = z.infer<typeof selectWinnerSchema>

// =====================================================
// QUERY SCHEMAS
// =====================================================

export const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  campaignId: z.string().uuid().optional(),
  status: z.enum(['draft', 'running', 'paused', 'completed']).optional(),
})

export type ListQuery = z.infer<typeof listQuerySchema>
