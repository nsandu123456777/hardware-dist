import type { MarketingHubConfig } from './config.schema.js'

/**
 * System default configuration for Marketing Hub.
 * These values are used when no tenant or branch config exists.
 */
export const DEFAULT_MARKETING_HUB_CONFIG: MarketingHubConfig = {
  // ============================================
  // RESEARCH AGENTS
  // ============================================
  researchAgents: {
    enabled: true,

    inventory: {
      enabled: true,
      scheduleHours: [2, 8, 14, 20], // 4 times a day
      staleDaysThreshold: 30,
      overpricedThresholdPercent: 10,
    },

    lifecycle: {
      enabled: true,
      scheduleCron: '0 3 * * *', // Daily at 3am
      leaseEndDaysAhead: [90, 60, 30], // 3 months, 2 months, 1 month
      inactivityDaysThreshold: 180, // 6 months
    },

    market: {
      enabled: false, // Requires external data sources
      scheduleHours: [6, 12, 18],
    },

    competitive: {
      enabled: false, // Requires manual setup
      competitors: [],
      scheduleCron: '0 4 * * *', // Daily at 4am
    },
  },

  // ============================================
  // PROMOTION ENGINE
  // ============================================
  promotionRules: {
    // Approval thresholds (in ZAR)
    autoApproveDiscountBelow: 10000, // R10,000
    requireManagerDiscountAbove: 50000, // R50,000
    requireDirectorDiscountAbove: 100000, // R100,000

    // Timing rules
    minDaysBetweenContactOffers: 14, // 2 weeks
    maxActiveOffersPerVehicle: 1,

    // Stacking rules
    allowOfferStacking: false,
    maxStackedDiscountPercent: 20,

    // Brand exclusions
    neverDiscountBrands: [],
    premiumBrandsMaxDiscount: 5, // 5% max
    premiumBrands: ['Mercedes-Benz', 'BMW', 'Audi', 'Porsche'],

    // Compliance
    requiredDisclaimers: ['Terms and conditions apply', 'Subject to credit approval', 'While stocks last'],
  },

  // ============================================
  // CREATIVE GENERATION
  // ============================================
  creativeGeneration: {
    // Quality settings
    minBrandComplianceScore: 80,
    autoApproveAboveScore: 90,

    // Generation limits
    maxVariantsPerOffer: 5,
    maxRegenerationsPerCreative: 3,

    // Default styles
    defaultImageStyle: 'showroom',
    defaultBackgroundStyle: 'studio_white',

    // Copy settings
    defaultCopyTone: 'professional',
    maxCopyLength: {
      short: 100,
      medium: 300,
      long: 1000,
    },
  },

  // ============================================
  // CAMPAIGN ORCHESTRATION
  // ============================================
  campaigns: {
    // Channels
    enabledChannels: ['email'], // Start with email only

    // Email settings
    email: {
      fromName: undefined,
      replyTo: undefined,
      defaultSendTime: 'optimal',
      optimalSendTimeWindow: {
        startHour: 8, // 8am
        endHour: 18, // 6pm
      },
    },

    // Facebook settings
    facebook: {
      adAccountId: undefined,
      pageId: undefined,
      defaultPlacements: ['feed', 'stories'],
      defaultBidStrategy: 'lowest_cost',
    },

    // Budget limits (in ZAR)
    maxDailyBudgetPerCampaign: 10000, // R10,000/day
    maxTotalBudgetPerCampaign: 100000, // R100,000 total

    // A/B testing
    abTestDefaults: {
      minSampleSize: 100,
      confidenceLevel: 0.95,
      testDurationHours: 24,
    },
  },

  // ============================================
  // INQUIRY HANDLING
  // ============================================
  inquiryHandling: {
    // Auto-response settings
    autoResponseEnabled: true,
    autoResponseMinConfidence: 0.85, // 85% confidence required
    autoResponseEnabledIntents: ['availability', 'test_drive'],

    // Never auto-respond to these
    humanRequiredIntents: ['complaint', 'financing', 'trade_in'],

    // Response time SLAs (minutes)
    slaFirstResponse: {
      low: 240, // 4 hours
      medium: 60, // 1 hour
      high: 15, // 15 minutes
    },

    // Escalation
    escalateAfterMinutes: 30,
    escalateNegativeSentiment: true,
    escalateKeywords: ['urgent', 'lawyer', 'complaint', 'refund', 'cancel'],

    // Routing
    defaultAssignmentStrategy: 'round_robin',
  },

  // ============================================
  // AI BUDGET
  // ============================================
  aiBudget: {
    enabled: true,
    monthlyLimitCents: 100000, // R1,000/month
    alertThresholdPercent: 80, // Alert at 80%
    hardLimitEnabled: true, // Stop when budget exhausted
  },

  // ============================================
  // ANALYTICS
  // ============================================
  analytics: {
    attributionModel: 'last_touch',
    attributionWindowDays: 30,
    retainDetailedDataDays: 90,
  },
}

/**
 * Fields that branches are allowed to override.
 * These are typically operational settings that don't affect business rules.
 */
export const ALLOWED_BRANCH_OVERRIDE_PATHS = [
  'campaigns.email.fromName',
  'campaigns.email.replyTo',
  'campaigns.facebook.pageId',
  'inquiryHandling.defaultAssignmentStrategy',
  'inquiryHandling.escalateAfterMinutes',
]
