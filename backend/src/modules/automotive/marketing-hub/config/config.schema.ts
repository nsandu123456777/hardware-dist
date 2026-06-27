import { z } from 'zod'

/**
 * Complete Marketing Hub configuration schema with Zod validation.
 * This schema defines all configurable aspects of the Marketing Hub system.
 */

// ============================================
// RESEARCH AGENTS
// ============================================

const researchAgentsSchema = z.object({
  enabled: z.boolean().default(true),

  inventory: z.object({
    enabled: z.boolean().default(true),
    scheduleHours: z.array(z.number().min(0).max(23)).default([2, 8, 14, 20]),
    staleDaysThreshold: z.number().min(7).max(180).default(30),
    overpricedThresholdPercent: z.number().min(1).max(50).default(10),
  }),

  lifecycle: z.object({
    enabled: z.boolean().default(true),
    scheduleCron: z.string().default('0 3 * * *'), // Daily 3am
    leaseEndDaysAhead: z.array(z.number()).default([90, 60, 30]),
    inactivityDaysThreshold: z.number().default(180),
  }),

  market: z.object({
    enabled: z.boolean().default(false), // Requires external data
    scheduleHours: z.array(z.number()).default([6, 12, 18]),
  }),

  competitive: z.object({
    enabled: z.boolean().default(false), // Requires setup
    competitors: z.array(z.string()).default([]),
    scheduleCron: z.string().default('0 4 * * *'),
  }),
})

// ============================================
// PROMOTION ENGINE
// ============================================

const promotionRulesSchema = z.object({
  // Approval thresholds (in ZAR)
  autoApproveDiscountBelow: z.number().default(10000),
  requireManagerDiscountAbove: z.number().default(50000),
  requireDirectorDiscountAbove: z.number().default(100000),

  // Timing rules
  minDaysBetweenContactOffers: z.number().default(14),
  maxActiveOffersPerVehicle: z.number().default(1),

  // Stacking rules
  allowOfferStacking: z.boolean().default(false),
  maxStackedDiscountPercent: z.number().default(20),

  // Brand exclusions
  neverDiscountBrands: z.array(z.string()).default([]),
  premiumBrandsMaxDiscount: z.number().default(5), // 5% max for premium
  premiumBrands: z.array(z.string()).default(['Mercedes-Benz', 'BMW', 'Audi', 'Porsche']),

  // Compliance
  requiredDisclaimers: z
    .array(z.string())
    .default(['Terms and conditions apply', 'Subject to credit approval', 'While stocks last']),
})

// ============================================
// CREATIVE GENERATION
// ============================================

const creativeGenerationSchema = z.object({
  // Quality settings
  minBrandComplianceScore: z.number().min(0).max(100).default(80),
  autoApproveAboveScore: z.number().min(0).max(100).default(90),

  // Generation limits
  maxVariantsPerOffer: z.number().default(5),
  maxRegenerationsPerCreative: z.number().default(3),

  // Default styles
  defaultImageStyle: z.enum(['showroom', 'lifestyle', 'promotional']).default('showroom'),
  defaultBackgroundStyle: z.enum(['studio_white', 'studio_gray', 'outdoor', 'brand_colors']).default('studio_white'),

  // Copy settings
  defaultCopyTone: z.enum(['professional', 'friendly', 'urgent', 'luxury']).default('professional'),
  maxCopyLength: z.object({
    short: z.number().default(100),
    medium: z.number().default(300),
    long: z.number().default(1000),
  }),
})

// ============================================
// CAMPAIGN ORCHESTRATION
// ============================================

const campaignsSchema = z.object({
  // Channels
  enabledChannels: z
    .array(z.enum(['email', 'facebook', 'instagram', 'google_ads', 'sms', 'whatsapp']))
    .default(['email']),

  // Email settings
  email: z.object({
    fromName: z.string().optional(),
    replyTo: z.string().email().optional(),
    defaultSendTime: z.enum(['immediate', 'optimal', 'scheduled']).default('optimal'),
    optimalSendTimeWindow: z.object({
      startHour: z.number().min(0).max(23).default(8),
      endHour: z.number().min(0).max(23).default(18),
    }),
  }),

  // Facebook settings
  facebook: z.object({
    adAccountId: z.string().optional(),
    pageId: z.string().optional(),
    defaultPlacements: z.array(z.string()).default(['feed', 'stories']),
    defaultBidStrategy: z.enum(['lowest_cost', 'cost_cap']).default('lowest_cost'),
  }),

  // Budget limits
  maxDailyBudgetPerCampaign: z.number().default(10000),
  maxTotalBudgetPerCampaign: z.number().default(100000),

  // A/B testing
  abTestDefaults: z.object({
    minSampleSize: z.number().default(100),
    confidenceLevel: z.number().default(0.95),
    testDurationHours: z.number().default(24),
  }),
})

// ============================================
// INQUIRY HANDLING
// ============================================

const inquiryHandlingSchema = z.object({
  // Auto-response settings
  autoResponseEnabled: z.boolean().default(true),
  autoResponseMinConfidence: z.number().min(0).max(1).default(0.85),
  autoResponseEnabledIntents: z
    .array(z.enum(['availability', 'test_drive', 'general_info', 'price_question']))
    .default(['availability', 'test_drive']),

  // Never auto-respond to these
  humanRequiredIntents: z.array(z.string()).default(['complaint', 'financing', 'trade_in']),

  // Response time SLAs (minutes)
  slaFirstResponse: z.object({
    low: z.number().default(240), // 4 hours
    medium: z.number().default(60), // 1 hour
    high: z.number().default(15), // 15 minutes
  }),

  // Escalation
  escalateAfterMinutes: z.number().default(30),
  escalateNegativeSentiment: z.boolean().default(true),
  escalateKeywords: z.array(z.string()).default(['urgent', 'lawyer', 'complaint', 'refund', 'cancel']),

  // Routing
  defaultAssignmentStrategy: z
    .enum(['round_robin', 'branch_manager', 'campaign_owner', 'least_loaded'])
    .default('round_robin'),
})

// ============================================
// AI BUDGET
// ============================================

const aiBudgetSchema = z.object({
  enabled: z.boolean().default(true),
  monthlyLimitCents: z.number().default(100000), // R1,000/month default
  alertThresholdPercent: z.number().default(80),
  hardLimitEnabled: z.boolean().default(true), // Block when exhausted
})

// ============================================
// ANALYTICS
// ============================================

const analyticsSchema = z.object({
  attributionModel: z.enum(['first_touch', 'last_touch', 'linear']).default('last_touch'),
  attributionWindowDays: z.number().default(30),
  retainDetailedDataDays: z.number().default(90),
})

// ============================================
// MAIN CONFIGURATION SCHEMA
// ============================================

export const marketingHubConfigSchema = z.object({
  researchAgents: researchAgentsSchema,
  promotionRules: promotionRulesSchema,
  creativeGeneration: creativeGenerationSchema,
  campaigns: campaignsSchema,
  inquiryHandling: inquiryHandlingSchema,
  aiBudget: aiBudgetSchema,
  analytics: analyticsSchema,
})

// Partial schema for updates (all fields optional)
export const partialMarketingHubConfigSchema = marketingHubConfigSchema.deepPartial()

export type MarketingHubConfig = z.infer<typeof marketingHubConfigSchema>
export type PartialMarketingHubConfig = z.infer<typeof partialMarketingHubConfigSchema>
