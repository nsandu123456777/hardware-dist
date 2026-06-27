/**
 * Campaign Schemas
 * Zod validation schemas for campaign management
 */

import { z } from 'zod'

// Campaign status enum
export const campaignStatusSchema = z.enum(['draft', 'scheduled', 'running', 'paused', 'completed', 'cancelled'])

export type CampaignStatus = z.infer<typeof campaignStatusSchema>

// Campaign type enum
export const campaignTypeSchema = z.enum(['email', 'sms', 'multi_channel', 'drip', 'triggered'])

export type CampaignType = z.infer<typeof campaignTypeSchema>

// Recipient status enum
export const recipientStatusSchema = z.enum(['pending', 'sent', 'delivered', 'bounced', 'failed'])

export type RecipientStatus = z.infer<typeof recipientStatusSchema>

// Target audience filters
export const targetAudienceSchema = z.object({
  includeAll: z.boolean().optional(),
  branchIds: z.array(z.string()).optional(),
  groupIds: z.array(z.string()).optional(),
  insightIds: z.array(z.string()).optional(),
  contactIds: z.array(z.string()).optional(),
  filters: z
    .object({
      tags: z.array(z.string()).optional(),
      hasEmail: z.boolean().optional(),
      hasSMS: z.boolean().optional(),
      minPurchaseValue: z.number().optional(),
      maxPurchaseValue: z.number().optional(),
      lastContactDays: z.number().optional(),
    })
    .optional(),
})

export type TargetAudience = z.infer<typeof targetAudienceSchema>

// Campaign settings
export const campaignSettingsSchema = z.object({
  batchSize: z.number().int().min(1).max(1000).optional(),
  delayBetweenBatches: z.number().int().min(0).optional(), // seconds
  enableTracking: z.boolean().optional(),
  trackingPixel: z.boolean().optional(),
  trackClicks: z.boolean().optional(),
  replyToEmail: z.string().email().optional(),
  fromName: z.string().optional(),
  fromEmail: z.string().email().optional(),
  sendTestTo: z.array(z.string().email()).optional(),
})

export type CampaignSettings = z.infer<typeof campaignSettingsSchema>

// A/B test configuration
export const abTestConfigSchema = z.object({
  enabled: z.boolean(),
  variantIds: z.array(z.string()).min(2).optional(),
  splitPercentages: z.array(z.number().min(0).max(100)).optional(),
  winnerSelectionCriteria: z.enum(['open_rate', 'click_rate', 'conversion_rate', 'manual']).optional(),
  confidenceThreshold: z.number().min(0).max(1).optional(), // 0.95 = 95%
  minSampleSize: z.number().int().min(10).optional(),
})

export type ABTestConfig = z.infer<typeof abTestConfigSchema>

// List campaigns query
export const listCampaignsQuerySchema = z.object({
  branchId: z.string().optional(),
  status: campaignStatusSchema.optional(),
  type: campaignTypeSchema.optional(),
  promotionalOfferId: z.string().optional(),
  search: z.string().optional(),
  sortBy: z.enum(['createdAt', 'scheduledAt', 'name', 'totalRecipients']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
})

export type ListCampaignsQuery = z.infer<typeof listCampaignsQuerySchema>

// Create campaign input
export const createCampaignInputSchema = z.object({
  name: z.string().min(1).max(255),
  description: z.string().optional(),
  branchId: z.string().optional(),
  type: campaignTypeSchema,
  promotionalOfferId: z.string().optional(),
  creativeId: z.string().optional(),
  targetAudience: targetAudienceSchema,
  settings: campaignSettingsSchema.optional(),
  scheduledAt: z.string().datetime().optional(),
  budgetLimit: z.number().positive().optional(),
})

export type CreateCampaignInput = z.infer<typeof createCampaignInputSchema>

// Update campaign input
export const updateCampaignInputSchema = z.object({
  name: z.string().min(1).max(255).optional(),
  description: z.string().optional(),
  branchId: z.string().optional(),
  targetAudience: targetAudienceSchema.optional(),
  settings: campaignSettingsSchema.optional(),
  scheduledAt: z.string().datetime().optional(),
  budgetLimit: z.number().positive().optional(),
})

export type UpdateCampaignInput = z.infer<typeof updateCampaignInputSchema>

// Build audience input
export const buildAudienceInputSchema = z.object({
  skipConsent: z.boolean().default(false),
  skipFatigue: z.boolean().default(false),
})

export type BuildAudienceInput = z.infer<typeof buildAudienceInputSchema>

// Audience preview response
export const audiencePreviewSchema = z.object({
  totalContacts: z.number(),
  afterConsentFilter: z.number(),
  afterFatigueFilter: z.number(),
  afterEmailValidation: z.number(),
  finalCount: z.number(),
  sampleContacts: z.array(
    z.object({
      id: z.string(),
      email: z.string().email(),
      firstName: z.string().optional(),
      lastName: z.string().optional(),
    })
  ),
})

export type AudiencePreview = z.infer<typeof audiencePreviewSchema>

// Schedule campaign input
export const scheduleCampaignInputSchema = z.object({
  scheduledAt: z.string().datetime(),
})

export type ScheduleCampaignInput = z.infer<typeof scheduleCampaignInputSchema>

// Launch campaign input
export const launchCampaignInputSchema = z.object({
  sendTestOnly: z.boolean().default(false),
})

export type LaunchCampaignInput = z.infer<typeof launchCampaignInputSchema>

// Configure A/B test input
export const configureABTestInputSchema = abTestConfigSchema

export type ConfigureABTestInput = z.infer<typeof configureABTestInputSchema>

// A/B test results
export const abTestResultsSchema = z.object({
  campaignId: z.string(),
  variants: z.array(
    z.object({
      variantId: z.string(),
      name: z.string(),
      recipients: z.number(),
      sent: z.number(),
      delivered: z.number(),
      opens: z.number(),
      clicks: z.number(),
      conversions: z.number(),
      openRate: z.number(),
      clickRate: z.number(),
      conversionRate: z.number(),
    })
  ),
  winner: z
    .object({
      variantId: z.string(),
      confidence: z.number(),
      isSignificant: z.boolean(),
    })
    .optional(),
})

export type ABTestResults = z.infer<typeof abTestResultsSchema>

// Select winner input
export const selectWinnerInputSchema = z.object({
  variantId: z.string(),
})

export type SelectWinnerInput = z.infer<typeof selectWinnerInputSchema>

// Campaign metrics
export const campaignMetricsSchema = z.object({
  totalRecipients: z.number(),
  totalSent: z.number(),
  totalDelivered: z.number(),
  totalBounced: z.number(),
  totalOpened: z.number(),
  totalClicked: z.number(),
  totalConverted: z.number(),
  totalUnsubscribed: z.number(),
  deliveryRate: z.number(),
  openRate: z.number(),
  clickRate: z.number(),
  conversionRate: z.number(),
  unsubscribeRate: z.number(),
  budgetSpent: z.number(),
})

export type CampaignMetrics = z.infer<typeof campaignMetricsSchema>

// List recipients query
export const listRecipientsQuerySchema = z.object({
  status: recipientStatusSchema.optional(),
  variantId: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
})

export type ListRecipientsQuery = z.infer<typeof listRecipientsQuerySchema>

// SES webhook event
export const sesWebhookEventSchema = z.object({
  eventType: z.enum(['Send', 'Delivery', 'Bounce', 'Complaint', 'Open', 'Click', 'Rendering Failure', 'Reject']),
  mail: z.object({
    messageId: z.string(),
    timestamp: z.string(),
    destination: z.array(z.string()),
    tags: z.record(z.array(z.string())).optional(),
  }),
  bounce: z
    .object({
      bounceType: z.string(),
      bounceSubType: z.string(),
      bouncedRecipients: z.array(
        z.object({
          emailAddress: z.string(),
          action: z.string().optional(),
          status: z.string().optional(),
          diagnosticCode: z.string().optional(),
        })
      ),
      timestamp: z.string(),
    })
    .optional(),
  complaint: z
    .object({
      complainedRecipients: z.array(
        z.object({
          emailAddress: z.string(),
        })
      ),
      timestamp: z.string(),
      complaintFeedbackType: z.string().optional(),
    })
    .optional(),
  delivery: z
    .object({
      timestamp: z.string(),
      processingTimeMillis: z.number().optional(),
    })
    .optional(),
  open: z
    .object({
      timestamp: z.string(),
      userAgent: z.string().optional(),
      ipAddress: z.string().optional(),
    })
    .optional(),
  click: z
    .object({
      link: z.string(),
      timestamp: z.string(),
      userAgent: z.string().optional(),
      ipAddress: z.string().optional(),
    })
    .optional(),
})

export type SESWebhookEvent = z.infer<typeof sesWebhookEventSchema>
