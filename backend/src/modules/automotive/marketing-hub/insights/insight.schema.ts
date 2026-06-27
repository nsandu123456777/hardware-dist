/**
 * Insight Validation Schemas
 * Zod schemas for validating insight data
 */

import { z } from 'zod'

/**
 * Insight type enum
 */
export const insightTypeSchema = z.enum([
  'stale_inventory',
  'price_adjustment',
  'service_reminder',
  'lease_expiry',
  'trade_in_opportunity',
  'cross_sell',
  'market_trend',
  'competitive_insight',
])

/**
 * Priority levels
 */
export const insightPrioritySchema = z.enum(['low', 'medium', 'high', 'critical'])

/**
 * Insight status
 */
export const insightStatusSchema = z.enum(['new', 'reviewed', 'actioned', 'dismissed', 'expired'])

/**
 * Target type
 */
export const targetTypeSchema = z.enum(['vehicle', 'contact', 'market'])

/**
 * Data point schema
 */
export const dataPointSchema = z.object({
  label: z.string(),
  value: z.union([z.number(), z.string()]),
  unit: z.string().optional(),
  trend: z.enum(['up', 'down', 'stable']).optional(),
})

/**
 * Suggested action schema
 */
export const suggestedActionSchema = z.object({
  type: z.string(),
  parameters: z.record(z.unknown()),
})

/**
 * Create insight schema
 */
export const createInsightSchema = z.object({
  type: insightTypeSchema,
  priority: insightPrioritySchema.default('medium'),
  targetType: targetTypeSchema,
  targetId: z.string().optional(),
  title: z.string().min(1).max(255),
  description: z.string(),
  reasoning: z.string().optional(),
  confidence: z.number().min(0).max(1),
  suggestedAction: suggestedActionSchema.optional(),
  sourceAgentId: z.string(),
  sourceRunId: z.string().optional(),
  dataPoints: z.array(dataPointSchema).default([]),
  expiresAt: z.date().optional(),
})

/**
 * Update insight schema
 */
export const updateInsightSchema = z.object({
  priority: insightPrioritySchema.optional(),
  status: insightStatusSchema.optional(),
  reviewedAt: z.date().optional(),
  reviewedBy: z.string().optional(),
  actionedAt: z.date().optional(),
})

/**
 * Insight filter schema
 */
export const insightFilterSchema = z.object({
  type: insightTypeSchema.optional(),
  priority: insightPrioritySchema.optional(),
  status: insightStatusSchema.optional(),
  targetType: targetTypeSchema.optional(),
  targetId: z.string().optional(),
  sourceAgentId: z.string().optional(),
  createdAfter: z.string().optional(), // ISO date string
  createdBefore: z.string().optional(),
  limit: z.number().min(1).max(100).default(50),
  offset: z.number().min(0).default(0),
})

/**
 * Action insight schema (execute suggested action)
 */
export const actionInsightSchema = z.object({
  actionType: z.string().optional(), // If different from suggested action
  parameters: z.record(z.unknown()).optional(),
})

export type InsightType = z.infer<typeof insightTypeSchema>
export type InsightPriority = z.infer<typeof insightPrioritySchema>
export type InsightStatus = z.infer<typeof insightStatusSchema>
export type TargetType = z.infer<typeof targetTypeSchema>
export type DataPoint = z.infer<typeof dataPointSchema>
export type SuggestedAction = z.infer<typeof suggestedActionSchema>
export type CreateInsightInput = z.infer<typeof createInsightSchema>
export type UpdateInsightInput = z.infer<typeof updateInsightSchema>
export type InsightFilter = z.infer<typeof insightFilterSchema>
export type ActionInsightInput = z.infer<typeof actionInsightSchema>
