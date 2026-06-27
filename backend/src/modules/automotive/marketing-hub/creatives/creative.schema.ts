/**
 * Creative Validation Schemas
 * Zod schemas for marketing creatives
 */

import { z } from 'zod'

/**
 * Creative channel enum
 */
export const creativeChannelSchema = z.enum(['email', 'sms', 'whatsapp', 'social_facebook', 'social_instagram'])

/**
 * Creative status enum
 */
export const creativeStatusSchema = z.enum([
  'draft',
  'generating',
  'pending_review',
  'approved',
  'rejected',
  'archived',
])

/**
 * Content structure for email
 */
export const emailContentSchema = z.object({
  subject: z.string().max(150),
  previewText: z.string().max(200).optional(),
  headline: z.string(),
  body: z.string(),
  callToAction: z.object({
    text: z.string(),
    url: z.string().url().optional(),
  }),
  disclaimer: z.string().optional(),
  html: z.string().optional(), // Rendered HTML
})

/**
 * Content structure for SMS
 */
export const smsContentSchema = z.object({
  message: z.string().max(160),
  shortUrl: z.string().url().optional(),
})

/**
 * Content structure for WhatsApp
 */
export const whatsappContentSchema = z.object({
  message: z.string().max(1000),
  mediaUrl: z.string().url().optional(),
  ctaText: z.string().optional(),
  ctaUrl: z.string().url().optional(),
})

/**
 * Content structure for social media
 */
export const socialContentSchema = z.object({
  caption: z.string().max(2200), // Instagram limit
  hashtags: z.array(z.string()).optional(),
  imageUrl: z.string().url().optional(),
  videoUrl: z.string().url().optional(),
  link: z.string().url().optional(),
  linkDescription: z.string().optional(),
})

/**
 * Unified content schema
 */
export const creativeContentSchema = z.union([
  emailContentSchema,
  smsContentSchema,
  whatsappContentSchema,
  socialContentSchema,
])

/**
 * Brand compliance result
 */
export const complianceResultSchema = z.object({
  passed: z.boolean(),
  score: z.number().min(0).max(100),
  issues: z.array(
    z.object({
      severity: z.enum(['error', 'warning', 'info']),
      category: z.string(),
      message: z.string(),
      suggestion: z.string().optional(),
    })
  ),
  checkedAt: z.coerce.date(),
})

/**
 * Performance metrics
 */
export const performanceMetricsSchema = z.object({
  impressions: z.number().int().min(0).default(0),
  clicks: z.number().int().min(0).default(0),
  opens: z.number().int().min(0).optional(),
  conversions: z.number().int().min(0).default(0),
  revenue: z.number().min(0).default(0),
  ctr: z.number().min(0).max(100).optional(), // Click-through rate
  conversionRate: z.number().min(0).max(100).optional(),
})

/**
 * Create creative request
 */
export const createCreativeSchema = z.object({
  name: z.string().min(1).max(255),
  branchId: z.string().uuid().optional(),
  promotionalOfferId: z.string().uuid().optional(),
  channel: creativeChannelSchema,
  content: creativeContentSchema,
  brandIdentityId: z.string().uuid().optional(),
  notes: z.string().optional(),
})

/**
 * Update creative request
 */
export const updateCreativeSchema = createCreativeSchema.partial()

/**
 * Generate creative request
 */
export const generateCreativeSchema = z.object({
  name: z.string().min(1).max(255),
  branchId: z.string().uuid().optional(),
  promotionalOfferId: z.string().uuid(),
  channel: creativeChannelSchema,
  brandIdentityId: z.string().uuid().optional(),
  targetAudience: z.string().optional(),
  tone: z.enum(['professional', 'friendly', 'urgent', 'luxury', 'casual']).optional(),
  variantCount: z.number().int().min(1).max(5).default(1),
})

/**
 * Check compliance request
 */
export const checkComplianceSchema = z.object({
  content: creativeContentSchema.optional(), // If not provided, uses creative's content
})

/**
 * Approve/reject creative request
 */
export const reviewCreativeSchema = z.object({
  approved: z.boolean(),
  reviewNotes: z.string().optional(),
})

/**
 * Generate A/B variants request
 */
export const generateVariantsSchema = z.object({
  variantCount: z.number().int().min(2).max(5).default(2),
  variantTypes: z.array(z.enum(['subject', 'cta', 'headline', 'tone'])).optional(),
})

/**
 * Query params for listing creatives
 */
export const listCreativesQuerySchema = z.object({
  branchId: z.string().uuid().optional(),
  promotionalOfferId: z.string().uuid().optional(),
  channel: creativeChannelSchema.optional(),
  status: creativeStatusSchema.optional(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  sortBy: z.enum(['createdAt', 'name', 'status', 'channel']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
})

export type CreativeChannel = z.infer<typeof creativeChannelSchema>
export type CreativeStatus = z.infer<typeof creativeStatusSchema>
export type EmailContent = z.infer<typeof emailContentSchema>
export type SmsContent = z.infer<typeof smsContentSchema>
export type WhatsappContent = z.infer<typeof whatsappContentSchema>
export type SocialContent = z.infer<typeof socialContentSchema>
export type CreativeContent = z.infer<typeof creativeContentSchema>
export type ComplianceResult = z.infer<typeof complianceResultSchema>
export type PerformanceMetrics = z.infer<typeof performanceMetricsSchema>
export type CreateCreativeInput = z.infer<typeof createCreativeSchema>
export type UpdateCreativeInput = z.infer<typeof updateCreativeSchema>
export type GenerateCreativeInput = z.infer<typeof generateCreativeSchema>
export type CheckComplianceInput = z.infer<typeof checkComplianceSchema>
export type ReviewCreativeInput = z.infer<typeof reviewCreativeSchema>
export type GenerateVariantsInput = z.infer<typeof generateVariantsSchema>
export type ListCreativesQuery = z.infer<typeof listCreativesQuerySchema>
