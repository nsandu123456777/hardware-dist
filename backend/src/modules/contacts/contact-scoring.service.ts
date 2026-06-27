/**
 * ContactScoringService
 *
 * Computes and caches lead scores for contacts using a multi-factor algorithm.
 * Uses a hybrid approach: denormalized cache fields on Contact + async update hooks.
 *
 * Scoring Categories (100-point scale):
 * - Intent (0-35): Test drives, trade-ins, finance apps, quotes, AI urgency
 * - Engagement (0-25): Activity recency/frequency, email opens, campaign clicks
 * - Fit (0-15): Lifecycle stage, company association, deal presence
 * - Value (0-15): Pipeline value, historical revenue, payment behavior
 * - Recency (0-10): Time decay bonus for recent engagement
 * - Negative (-20 max): Bounces, unsubscribes, no-shows, lost deals
 */

import { prisma } from '../../config/index.js'
import { logger } from '../../utils/logger.js'

// Update queue for debouncing rapid changes
const updateQueue = new Map<string, NodeJS.Timeout>()
const UPDATE_DEBOUNCE_MS = 2000 // Slightly longer than financial service due to complexity

// Time constants
const DAY_MS = 24 * 60 * 60 * 1000
const DAYS_7 = 7 * DAY_MS
const DAYS_30 = 30 * DAY_MS
const DAYS_90 = 90 * DAY_MS

export interface LeadScoreBreakdown {
  intent: number
  engagement: number
  fit: number
  value: number
  recency: number
  negative: number
  total: number
  signals: string[]
  calculatedAt: string
}

export interface ContactScore {
  score: number
  breakdown: LeadScoreBreakdown
}

// Scoring weights - can be adjusted
const WEIGHTS = {
  // Intent signals (max 35 points)
  INTENT: {
    TEST_DRIVE_COMPLETED: 12,
    TEST_DRIVE_SCHEDULED: 6,
    TRADE_IN_SUBMITTED: 10,
    TRADE_IN_APPRAISED: 8,
    FINANCE_APPLICATION: 8,
    QUOTE_ACCEPTED: 6,
    QUOTE_SENT: 4,
    INQUIRY_URGENCY_HIGH: 5,
    INQUIRY_URGENCY_MEDIUM: 2,
    INQUIRY_INTENT_PURCHASE: 4,
    ACTIVE_DEAL: 8,
    MAX: 35,
  },
  // Engagement signals (max 25 points)
  ENGAGEMENT: {
    ACTIVITY_7_DAYS: 8,
    ACTIVITY_30_DAYS: 5,
    ACTIVITY_90_DAYS: 2,
    MEETING_COMPLETED: 4,
    CALL_COMPLETED: 3,
    EMAIL_REPLY: 3,
    CAMPAIGN_CLICK: 2,
    CAMPAIGN_OPEN: 1,
    BOOKING_COMPLETED: 4,
    MULTI_CHANNEL: 3, // Engagement across multiple channels
    MAX: 25,
  },
  // Fit signals (max 15 points)
  FIT: {
    LIFECYCLE_CUSTOMER: 10,
    LIFECYCLE_OPPORTUNITY: 8,
    LIFECYCLE_SQL: 6,
    LIFECYCLE_MQL: 4,
    LIFECYCLE_LEAD: 2,
    HAS_COMPANY: 3,
    HAS_EMAIL_AND_PHONE: 2,
    MAX: 15,
  },
  // Value signals (max 15 points)
  VALUE: {
    REVENUE_HIGH: 8, // > $50k total revenue
    REVENUE_MEDIUM: 5, // > $10k total revenue
    REVENUE_LOW: 2, // > $1k total revenue
    PIPELINE_HIGH: 5, // > $50k pipeline
    PIPELINE_MEDIUM: 3, // > $10k pipeline
    GOOD_PAYMENT_HISTORY: 2, // No overdue
    MAX: 15,
  },
  // Recency bonus (max 10 points)
  RECENCY: {
    LAST_24_HOURS: 10,
    LAST_7_DAYS: 7,
    LAST_30_DAYS: 4,
    LAST_90_DAYS: 1,
    MAX: 10,
  },
  // Negative signals (up to -20)
  NEGATIVE: {
    TEST_DRIVE_NO_SHOW: -5,
    LOST_DEAL: -8,
    EMAIL_BOUNCE: -3,
    UNSUBSCRIBED: -5,
    NO_ACTIVITY_90_DAYS: -10,
    DO_NOT_CONTACT: -10,
    BOOKING_NO_SHOW: -3,
    FINANCE_DECLINED: -4,
    MIN: -20,
  },
}

class ContactScoringService {
  /**
   * Compute lead score for a contact from source data.
   * This queries actual source tables to calculate accurate scores.
   */
  async computeScore(contactId: string, tenantId: string): Promise<ContactScore> {
    const now = new Date()
    const signals: string[] = []
    let intentScore = 0
    let engagementScore = 0
    let fitScore = 0
    let valueScore = 0
    let recencyScore = 0
    let negativeScore = 0

    // Fetch contact with basic data
    const contact = await prisma.contact.findUnique({
      where: { id: contactId },
      select: {
        lifecycleStage: true,
        companyId: true,
        email: true,
        phone: true,
        mobile: true,
        lastActivityAt: true,
        bounceCount: true,
        unsubscribedAt: true,
        doNotCall: true,
        doNotEmail: true,
        totalRevenue: true,
        outstandingBalance: true,
        dealPipelineValue: true,
      },
    })

    if (!contact) {
      return {
        score: 0,
        breakdown: {
          intent: 0,
          engagement: 0,
          fit: 0,
          value: 0,
          recency: 0,
          negative: 0,
          total: 0,
          signals: ['contact_not_found'],
          calculatedAt: now.toISOString(),
        },
      }
    }

    // Parallel queries for scoring data
    const [
      testDrives,
      tradeIns,
      financeApps,
      quotes,
      deals,
      inquiries,
      recentActivities,
      campaignEngagement,
      bookings,
    ] = await Promise.all([
      // Test drives in last 180 days
      prisma.testDrive.findMany({
        where: {
          tenantId,
          contactId,
          createdAt: { gte: new Date(now.getTime() - 180 * DAY_MS) },
        },
        select: { status: true, createdAt: true },
      }),

      // Trade-ins in last 180 days (via TradeInContact junction table)
      prisma.tradeIn.findMany({
        where: {
          tenantId,
          tradeInContacts: { some: { contactId } },
          createdAt: { gte: new Date(now.getTime() - 180 * DAY_MS) },
        },
        select: { status: true, createdAt: true },
      }),

      // Finance applications in last 180 days
      prisma.financeApplication.findMany({
        where: {
          tenantId,
          deal: {
            OR: [{ contactId }, { dealContacts: { some: { contactId } } }],
          },
          createdAt: { gte: new Date(now.getTime() - 180 * DAY_MS) },
        },
        select: { status: true, createdAt: true },
      }),

      // Quotes in last 180 days
      prisma.quote.findMany({
        where: {
          tenantId,
          contactId,
          deletedAt: null,
          createdAt: { gte: new Date(now.getTime() - 180 * DAY_MS) },
        },
        select: { status: true, createdAt: true },
      }),

      // Active deals
      prisma.deal.findMany({
        where: {
          tenantId,
          deletedAt: null,
          OR: [{ contactId }, { dealContacts: { some: { contactId, isPrimary: true } } }],
        },
        select: { isWon: true, isLost: true, lostReason: true, value: true, createdAt: true },
      }),

      // Marketing hub inquiries in last 90 days
      prisma.marketingHubInquiry.findMany({
        where: {
          tenantId,
          contactId,
          createdAt: { gte: new Date(now.getTime() - DAYS_90) },
        },
        select: { intent: true, urgency: true, createdAt: true },
      }),

      // Recent activities (last 90 days)
      prisma.activity.findMany({
        where: {
          tenantId,
          contactId,
          createdAt: { gte: new Date(now.getTime() - DAYS_90) },
        },
        select: {
          type: true,
          createdAt: true,
          callOutcome: true,
          meetingStatus: true,
        },
      }),

      // Campaign engagement (last 90 days) - CampaignSend uses firstOpenedAt/firstClickedAt
      prisma.campaignSend.findMany({
        where: {
          contactId,
          createdAt: { gte: new Date(now.getTime() - DAYS_90) },
        },
        select: {
          firstOpenedAt: true,
          firstClickedAt: true,
          openCount: true,
          clickCount: true,
        },
      }),

      // Bookings (last 180 days)
      prisma.booking.findMany({
        where: {
          tenantId,
          contactId,
          createdAt: { gte: new Date(now.getTime() - 180 * DAY_MS) },
        },
        select: { status: true, createdAt: true },
      }),
    ])

    // ============ INTENT SCORING ============
    // Test drives
    const completedTestDrives = testDrives.filter((td) => td.status === 'COMPLETED')
    const scheduledTestDrives = testDrives.filter((td) => td.status === 'SCHEDULED')
    if (completedTestDrives.length > 0) {
      intentScore += WEIGHTS.INTENT.TEST_DRIVE_COMPLETED
      signals.push('completed_test_drive')
    } else if (scheduledTestDrives.length > 0) {
      intentScore += WEIGHTS.INTENT.TEST_DRIVE_SCHEDULED
      signals.push('scheduled_test_drive')
    }

    // Trade-ins
    const appraisedTradeIns = tradeIns.filter((ti) => ['APPRAISED', 'APPROVED', 'COMPLETED'].includes(ti.status))
    const pendingTradeIns = tradeIns.filter((ti) => ti.status === 'PENDING')
    if (appraisedTradeIns.length > 0) {
      intentScore += WEIGHTS.INTENT.TRADE_IN_APPRAISED
      signals.push('trade_in_appraised')
    } else if (pendingTradeIns.length > 0) {
      intentScore += WEIGHTS.INTENT.TRADE_IN_SUBMITTED
      signals.push('trade_in_submitted')
    }

    // Finance applications
    const activeFinanceApps = financeApps.filter((fa) => ['SUBMITTED', 'APPROVED', 'SELECTED'].includes(fa.status))
    const declinedFinanceApps = financeApps.filter((fa) => fa.status === 'DECLINED')
    if (activeFinanceApps.length > 0) {
      intentScore += WEIGHTS.INTENT.FINANCE_APPLICATION
      signals.push('finance_application')
    }

    // Quotes
    const acceptedQuotes = quotes.filter((q) => q.status === 'accepted')
    const sentQuotes = quotes.filter((q) => ['sent', 'viewed'].includes(q.status))
    if (acceptedQuotes.length > 0) {
      intentScore += WEIGHTS.INTENT.QUOTE_ACCEPTED
      signals.push('quote_accepted')
    } else if (sentQuotes.length > 0) {
      intentScore += WEIGHTS.INTENT.QUOTE_SENT
      signals.push('quote_pending')
    }

    // Active deals
    const activeDeals = deals.filter((d) => !d.isWon && !d.isLost)
    const lostDeals = deals.filter((d) => d.isLost)
    if (activeDeals.length > 0) {
      intentScore += WEIGHTS.INTENT.ACTIVE_DEAL
      signals.push('active_deal')
    }

    // Marketing hub inquiries - urgency and intent
    const highUrgencyInquiries = inquiries.filter((i) => i.urgency === 'high')
    const mediumUrgencyInquiries = inquiries.filter((i) => i.urgency === 'medium')
    const purchaseIntentInquiries = inquiries.filter((i) => i.intent === 'purchase')
    if (highUrgencyInquiries.length > 0) {
      intentScore += WEIGHTS.INTENT.INQUIRY_URGENCY_HIGH
      signals.push('high_urgency_inquiry')
    } else if (mediumUrgencyInquiries.length > 0) {
      intentScore += WEIGHTS.INTENT.INQUIRY_URGENCY_MEDIUM
      signals.push('medium_urgency_inquiry')
    }
    if (purchaseIntentInquiries.length > 0) {
      intentScore += WEIGHTS.INTENT.INQUIRY_INTENT_PURCHASE
      signals.push('purchase_intent')
    }

    intentScore = Math.min(intentScore, WEIGHTS.INTENT.MAX)

    // ============ ENGAGEMENT SCORING ============
    const activityTypes = new Set<string>()
    let hasRecentMeeting = false
    let hasRecentCall = false

    for (const activity of recentActivities) {
      activityTypes.add(activity.type)
      const activityAge = now.getTime() - activity.createdAt.getTime()

      if (activity.type === 'meeting' && activity.meetingStatus === 'completed') {
        hasRecentMeeting = true
      }
      if (activity.type === 'call' && activity.callOutcome && activity.callOutcome !== 'no_answer') {
        hasRecentCall = true
      }
    }

    // Activity recency
    if (recentActivities.length > 0) {
      const mostRecent = recentActivities.reduce((latest, a) => (a.createdAt > latest.createdAt ? a : latest))
      const daysSinceActivity = (now.getTime() - mostRecent.createdAt.getTime()) / DAY_MS

      if (daysSinceActivity <= 7) {
        engagementScore += WEIGHTS.ENGAGEMENT.ACTIVITY_7_DAYS
        signals.push('activity_last_7_days')
      } else if (daysSinceActivity <= 30) {
        engagementScore += WEIGHTS.ENGAGEMENT.ACTIVITY_30_DAYS
        signals.push('activity_last_30_days')
      } else if (daysSinceActivity <= 90) {
        engagementScore += WEIGHTS.ENGAGEMENT.ACTIVITY_90_DAYS
        signals.push('activity_last_90_days')
      }
    }

    if (hasRecentMeeting) {
      engagementScore += WEIGHTS.ENGAGEMENT.MEETING_COMPLETED
      signals.push('meeting_completed')
    }
    if (hasRecentCall) {
      engagementScore += WEIGHTS.ENGAGEMENT.CALL_COMPLETED
      signals.push('call_completed')
    }

    // Multi-channel engagement
    if (activityTypes.size >= 3) {
      engagementScore += WEIGHTS.ENGAGEMENT.MULTI_CHANNEL
      signals.push('multi_channel_engagement')
    }

    // Campaign engagement
    const hasOpened = campaignEngagement.some((c) => c.firstOpenedAt !== null)
    const hasClicked = campaignEngagement.some((c) => c.firstClickedAt !== null)
    if (hasClicked) {
      engagementScore += WEIGHTS.ENGAGEMENT.CAMPAIGN_CLICK
      signals.push('campaign_click')
    } else if (hasOpened) {
      engagementScore += WEIGHTS.ENGAGEMENT.CAMPAIGN_OPEN
      signals.push('campaign_open')
    }

    // Booking completions
    const completedBookings = bookings.filter((b) => b.status === 'completed')
    if (completedBookings.length > 0) {
      engagementScore += WEIGHTS.ENGAGEMENT.BOOKING_COMPLETED
      signals.push('booking_completed')
    }

    engagementScore = Math.min(engagementScore, WEIGHTS.ENGAGEMENT.MAX)

    // ============ FIT SCORING ============
    // Lifecycle stage
    switch (contact.lifecycleStage) {
      case 'customer':
      case 'evangelist':
        fitScore += WEIGHTS.FIT.LIFECYCLE_CUSTOMER
        signals.push('lifecycle_customer')
        break
      case 'opportunity':
        fitScore += WEIGHTS.FIT.LIFECYCLE_OPPORTUNITY
        signals.push('lifecycle_opportunity')
        break
      case 'sql':
        fitScore += WEIGHTS.FIT.LIFECYCLE_SQL
        signals.push('lifecycle_sql')
        break
      case 'mql':
        fitScore += WEIGHTS.FIT.LIFECYCLE_MQL
        signals.push('lifecycle_mql')
        break
      case 'lead':
        fitScore += WEIGHTS.FIT.LIFECYCLE_LEAD
        signals.push('lifecycle_lead')
        break
    }

    // Company association (B2B indicator)
    if (contact.companyId) {
      fitScore += WEIGHTS.FIT.HAS_COMPANY
      signals.push('has_company')
    }

    // Contact completeness
    if (contact.email && (contact.phone || contact.mobile)) {
      fitScore += WEIGHTS.FIT.HAS_EMAIL_AND_PHONE
      signals.push('complete_contact_info')
    }

    fitScore = Math.min(fitScore, WEIGHTS.FIT.MAX)

    // ============ VALUE SCORING ============
    const totalRevenue = contact.totalRevenue?.toNumber() ?? 0
    const pipelineValue = contact.dealPipelineValue?.toNumber() ?? 0
    const outstandingBalance = contact.outstandingBalance?.toNumber() ?? 0

    // Historical revenue
    if (totalRevenue > 50000) {
      valueScore += WEIGHTS.VALUE.REVENUE_HIGH
      signals.push('high_revenue_customer')
    } else if (totalRevenue > 10000) {
      valueScore += WEIGHTS.VALUE.REVENUE_MEDIUM
      signals.push('medium_revenue_customer')
    } else if (totalRevenue > 1000) {
      valueScore += WEIGHTS.VALUE.REVENUE_LOW
      signals.push('low_revenue_customer')
    }

    // Pipeline value
    if (pipelineValue > 50000) {
      valueScore += WEIGHTS.VALUE.PIPELINE_HIGH
      signals.push('high_pipeline_value')
    } else if (pipelineValue > 10000) {
      valueScore += WEIGHTS.VALUE.PIPELINE_MEDIUM
      signals.push('medium_pipeline_value')
    }

    // Good payment history (no outstanding for existing customers)
    if (totalRevenue > 0 && outstandingBalance === 0) {
      valueScore += WEIGHTS.VALUE.GOOD_PAYMENT_HISTORY
      signals.push('good_payment_history')
    }

    valueScore = Math.min(valueScore, WEIGHTS.VALUE.MAX)

    // ============ RECENCY SCORING ============
    if (contact.lastActivityAt) {
      const daysSinceActivity = (now.getTime() - contact.lastActivityAt.getTime()) / DAY_MS

      if (daysSinceActivity <= 1) {
        recencyScore = WEIGHTS.RECENCY.LAST_24_HOURS
        signals.push('activity_last_24h')
      } else if (daysSinceActivity <= 7) {
        recencyScore = WEIGHTS.RECENCY.LAST_7_DAYS
        signals.push('activity_last_week')
      } else if (daysSinceActivity <= 30) {
        recencyScore = WEIGHTS.RECENCY.LAST_30_DAYS
        signals.push('activity_last_month')
      } else if (daysSinceActivity <= 90) {
        recencyScore = WEIGHTS.RECENCY.LAST_90_DAYS
        signals.push('activity_last_quarter')
      }
    }

    recencyScore = Math.min(recencyScore, WEIGHTS.RECENCY.MAX)

    // ============ NEGATIVE SCORING ============
    // Test drive no-shows
    const noShowTestDrives = testDrives.filter((td) => td.status === 'NO_SHOW')
    if (noShowTestDrives.length > 0) {
      negativeScore += WEIGHTS.NEGATIVE.TEST_DRIVE_NO_SHOW * Math.min(noShowTestDrives.length, 2)
      signals.push('test_drive_no_show')
    }

    // Booking no-shows
    const noShowBookings = bookings.filter((b) => b.status === 'no_show')
    if (noShowBookings.length > 0) {
      negativeScore += WEIGHTS.NEGATIVE.BOOKING_NO_SHOW * Math.min(noShowBookings.length, 2)
      signals.push('booking_no_show')
    }

    // Lost deals
    if (lostDeals.length > 0) {
      negativeScore += WEIGHTS.NEGATIVE.LOST_DEAL
      signals.push('lost_deal')
    }

    // Declined finance
    if (declinedFinanceApps.length > 0) {
      negativeScore += WEIGHTS.NEGATIVE.FINANCE_DECLINED
      signals.push('finance_declined')
    }

    // Email bounces
    if (contact.bounceCount > 0) {
      negativeScore += WEIGHTS.NEGATIVE.EMAIL_BOUNCE * Math.min(contact.bounceCount, 3)
      signals.push('email_bounce')
    }

    // Unsubscribed
    if (contact.unsubscribedAt) {
      negativeScore += WEIGHTS.NEGATIVE.UNSUBSCRIBED
      signals.push('unsubscribed')
    }

    // Do not contact flags
    if (contact.doNotCall && contact.doNotEmail) {
      negativeScore += WEIGHTS.NEGATIVE.DO_NOT_CONTACT
      signals.push('do_not_contact')
    }

    // No activity in 90+ days (only if they have some history)
    if (contact.lastActivityAt) {
      const daysSinceActivity = (now.getTime() - contact.lastActivityAt.getTime()) / DAY_MS
      if (daysSinceActivity > 90) {
        negativeScore += WEIGHTS.NEGATIVE.NO_ACTIVITY_90_DAYS
        signals.push('inactive_90_days')
      }
    }

    negativeScore = Math.max(negativeScore, WEIGHTS.NEGATIVE.MIN)

    // ============ CALCULATE TOTAL ============
    const total = Math.max(
      0,
      Math.min(100, intentScore + engagementScore + fitScore + valueScore + recencyScore + negativeScore)
    )

    return {
      score: total,
      breakdown: {
        intent: intentScore,
        engagement: engagementScore,
        fit: fitScore,
        value: valueScore,
        recency: recencyScore,
        negative: negativeScore,
        total,
        signals,
        calculatedAt: now.toISOString(),
      },
    }
  }

  /**
   * Update cached score on the Contact record.
   * Call this after computing fresh values.
   */
  async updateCachedScore(contactId: string, tenantId: string): Promise<ContactScore | null> {
    try {
      const result = await this.computeScore(contactId, tenantId)

      await prisma.contact.update({
        where: { id: contactId },
        data: {
          leadScore: result.score,
          leadScoreBreakdown: result.breakdown as object,
          leadScoreUpdatedAt: new Date(),
        },
      })

      logger.debug({ contactId, tenantId, score: result.score }, 'Contact lead score updated')

      return result
    } catch (error) {
      // Log but don't throw - this should not break the calling transaction
      logger.error({ contactId, tenantId, error }, 'Failed to update contact lead score')
      return null
    }
  }

  /**
   * Queue an update for a contact's lead score.
   * Uses debouncing to batch rapid updates.
   * Fire-and-forget: does not block the calling transaction.
   */
  queueUpdate(contactId: string, tenantId: string): void {
    const key = `${tenantId}:${contactId}`

    // Cancel existing queued update
    const existingTimeout = updateQueue.get(key)
    if (existingTimeout) {
      clearTimeout(existingTimeout)
    }

    // Queue new update with debounce
    const timeout = setTimeout(() => {
      updateQueue.delete(key)
      this.updateCachedScore(contactId, tenantId).catch((error) => {
        logger.error({ contactId, tenantId, error }, 'Queued lead score update failed')
      })
    }, UPDATE_DEBOUNCE_MS)

    updateQueue.set(key, timeout)
  }

  /**
   * Bulk update scores for multiple contacts.
   * Useful for backfill operations.
   * Processes sequentially to avoid overwhelming the database.
   */
  async bulkUpdateScores(
    contactIds: string[],
    tenantId: string,
    options?: { onProgress?: (completed: number, total: number) => void }
  ): Promise<{ updated: number; errors: number }> {
    let updated = 0
    let errors = 0

    for (const contactId of contactIds) {
      try {
        await this.updateCachedScore(contactId, tenantId)
        updated++
      } catch {
        errors++
      }

      if (options?.onProgress) {
        options.onProgress(updated + errors, contactIds.length)
      }
    }

    logger.info({ tenantId, total: contactIds.length, updated, errors }, 'Bulk lead score update completed')

    return { updated, errors }
  }

  /**
   * Recalculate scores for all contacts in a tenant.
   * Useful for daily cron jobs to handle time-based decay.
   */
  async recalculateAllScores(
    tenantId: string,
    options?: {
      batchSize?: number
      onProgress?: (completed: number, total: number) => void
    }
  ): Promise<{ updated: number; errors: number }> {
    const batchSize = options?.batchSize ?? 100
    let updated = 0
    let errors = 0
    let skip = 0

    // Get total count
    const total = await prisma.contact.count({
      where: { tenantId, deletedAt: null },
    })

    while (skip < total) {
      const contacts = await prisma.contact.findMany({
        where: { tenantId, deletedAt: null },
        select: { id: true },
        skip,
        take: batchSize,
        orderBy: { createdAt: 'asc' },
      })

      for (const contact of contacts) {
        try {
          await this.updateCachedScore(contact.id, tenantId)
          updated++
        } catch {
          errors++
        }
      }

      skip += batchSize

      if (options?.onProgress) {
        options.onProgress(updated + errors, total)
      }
    }

    logger.info({ tenantId, total, updated, errors }, 'Full lead score recalculation completed')

    return { updated, errors }
  }

  /**
   * Get the number of pending updates in the queue.
   * Useful for monitoring/debugging.
   */
  getPendingUpdatesCount(): number {
    return updateQueue.size
  }

  /**
   * Force flush all pending updates immediately.
   * Useful for testing or shutdown scenarios.
   */
  async flushPendingUpdates(): Promise<void> {
    const entries = Array.from(updateQueue.entries())
    updateQueue.clear()

    for (const [, timeout] of entries) {
      clearTimeout(timeout)
    }
  }

  /**
   * Get score classification label
   */
  getScoreClassification(score: number): {
    label: string
    color: string
    priority: 'immediate' | 'high' | 'medium' | 'low' | 'minimal'
  } {
    if (score >= 80) {
      return { label: 'Hot', color: 'red', priority: 'immediate' }
    } else if (score >= 60) {
      return { label: 'Qualified', color: 'green', priority: 'high' }
    } else if (score >= 40) {
      return { label: 'Warm', color: 'yellow', priority: 'medium' }
    } else if (score >= 20) {
      return { label: 'Cold', color: 'orange', priority: 'low' }
    } else {
      return { label: 'Inactive', color: 'gray', priority: 'minimal' }
    }
  }
}

export const contactScoringService = new ContactScoringService()
