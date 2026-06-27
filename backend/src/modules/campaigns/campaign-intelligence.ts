import type { FastifyRequest } from 'fastify'
import { prisma } from '../../config/index.js'
import { logger } from '../../utils/logger.js'
import type { CampaignType } from './campaign.types.js'

/**
 * Optimal Send Time Result
 */
export interface OptimalSendTime {
  day: string
  time: string
  score: number
  reason: string
}

/**
 * Suggested Segment Result
 */
export interface SuggestedSegment {
  name: string
  description: string
  estimatedSize: number
  engagementScore: number
}

/**
 * Performance Prediction Parameters
 */
export interface PerformancePredictionParams {
  subjectLine: string
  audienceSize: number
  campaignType: string
  brandId?: string
}

/**
 * Performance Prediction Result
 */
export interface PerformancePrediction {
  estimatedOpenRate: number
  estimatedClicks: number
  confidenceScore: number
  factors: string[]
}

/**
 * Time Slot for analysis
 */
interface TimeSlot {
  day: number // 0-6 (Sunday-Saturday)
  hour: number // 0-23
  openRate: number
  totalSends: number
}

/**
 * Get day name from day number
 */
function getDayName(day: number): string {
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
  return days[day]
}

/**
 * Format hour to readable time
 */
function formatTime(hour: number): string {
  const period = hour >= 12 ? 'PM' : 'AM'
  const displayHour = hour === 0 ? 12 : hour > 12 ? hour - 12 : hour
  return `${displayHour}:00 ${period}`
}

/**
 * Get default send times when no data available
 */
function getDefaultSendTimes(): OptimalSendTime[] {
  return [
    {
      day: 'Tuesday',
      time: '10:00 AM',
      score: 75,
      reason: 'Industry best practice: Mid-morning on Tuesday typically shows high engagement',
    },
    {
      day: 'Thursday',
      time: '2:00 PM',
      score: 72,
      reason: 'Industry best practice: Early afternoon on Thursday shows good open rates',
    },
    {
      day: 'Wednesday',
      time: '9:00 AM',
      score: 70,
      reason: 'Industry best practice: Mid-week mornings are generally effective',
    },
  ]
}

/**
 * Analyze subject line for performance indicators
 */
function analyzeSubjectLine(subjectLine: string): {
  score: number
  factors: string[]
} {
  const factors: string[] = []
  let score = 50 // Base score

  const lower = subjectLine.toLowerCase()

  // Length analysis
  if (subjectLine.length >= 30 && subjectLine.length <= 50) {
    score += 10
    factors.push('Optimal subject line length (30-50 characters)')
  } else if (subjectLine.length > 70) {
    score -= 10
    factors.push('Subject line may be too long (over 70 characters)')
  }

  // Personalization indicators
  if (lower.includes('{{') || lower.includes('{first')) {
    score += 15
    factors.push('Contains personalization tokens')
  }

  // Urgency/scarcity
  if (lower.match(/\b(limited|today|now|hurry|ending|expires)\b/)) {
    score += 5
    factors.push('Contains urgency indicators')
  }

  // Question format
  if (subjectLine.includes('?')) {
    score += 5
    factors.push('Question format can increase curiosity')
  }

  // Numbers
  if (subjectLine.match(/\d+/)) {
    score += 5
    factors.push('Contains numbers (often performs well)')
  }

  // Spam triggers (negative impact)
  if (lower.match(/\b(free|buy|click|order|act now|limited time)\b/)) {
    score -= 10
    factors.push('Contains potential spam triggers')
  }

  // All caps (negative)
  if (subjectLine === subjectLine.toUpperCase() && subjectLine.length > 5) {
    score -= 15
    factors.push('All caps may appear spammy')
  }

  // Excessive punctuation (negative)
  if ((subjectLine.match(/!/g) || []).length > 2) {
    score -= 5
    factors.push('Excessive exclamation marks')
  }

  return { score: Math.max(0, Math.min(100, score)), factors }
}

class CampaignIntelligenceService {
  /**
   * Get optimal send times based on historical campaign performance
   */
  async getOptimalSendTimes(request: FastifyRequest, campaignType?: string): Promise<OptimalSendTime[]> {
    const tenantId = request.tenant!.id

    try {
      // Build filter for campaign sends
      const campaignFilter: any = {
        tenantId,
        status: { in: ['completed', 'sending'] },
      }

      if (campaignType) {
        campaignFilter.type = campaignType
      }

      // Get all campaign sends with open data
      const sends = await prisma.campaignSend.findMany({
        where: {
          campaign: campaignFilter,
          sentAt: { not: null },
          status: { in: ['delivered', 'opened', 'clicked'] },
        },
        select: {
          sentAt: true,
          firstOpenedAt: true,
          openCount: true,
        },
      })

      // If no data, return defaults
      if (sends.length < 50) {
        logger.info({ tenantId, campaignType }, 'Insufficient data for send time analysis, returning defaults')
        return getDefaultSendTimes()
      }

      // Group by day of week and hour
      const timeSlots: Map<string, TimeSlot> = new Map()

      for (const send of sends) {
        if (!send.sentAt) continue

        const sentDate = new Date(send.sentAt)
        const day = sentDate.getDay() // 0-6
        const hour = sentDate.getHours() // 0-23

        const key = `${day}-${hour}`
        const existing = timeSlots.get(key)

        if (existing) {
          existing.totalSends++
          if (send.firstOpenedAt) {
            existing.openRate = (existing.openRate * (existing.totalSends - 1) + 1) / existing.totalSends
          }
        } else {
          timeSlots.set(key, {
            day,
            hour,
            openRate: send.firstOpenedAt ? 1 : 0,
            totalSends: 1,
          })
        }
      }

      // Convert to array and filter out slots with too few sends
      const slots = Array.from(timeSlots.values())
        .filter((slot) => slot.totalSends >= 10) // At least 10 sends for statistical relevance
        .map((slot) => ({
          ...slot,
          score: Math.round(slot.openRate * 100),
        }))
        .sort((a, b) => b.score - a.score)

      // If we don't have enough quality data, return defaults
      if (slots.length < 3) {
        logger.info(
          { tenantId, campaignType, slotsFound: slots.length },
          'Insufficient quality time slots, returning defaults'
        )
        return getDefaultSendTimes()
      }

      // Return top 3 time slots
      return slots.slice(0, 3).map((slot) => ({
        day: getDayName(slot.day),
        time: formatTime(slot.hour),
        score: slot.score,
        reason: `Based on ${slot.totalSends} sends with ${slot.score}% open rate from your campaigns`,
      }))
    } catch (error) {
      logger.error({ error, tenantId, campaignType }, 'Error analyzing optimal send times')
      return getDefaultSendTimes()
    }
  }

  /**
   * Get suggested segments based on engagement patterns
   */
  async getSuggestedSegments(request: FastifyRequest, campaignType?: string): Promise<SuggestedSegment[]> {
    const tenantId = request.tenant!.id

    try {
      const segments: SuggestedSegment[] = []

      // 1. High Engagement Segment
      // Contacts who opened 3+ of the last 5 campaigns they received
      const recentCampaigns = await prisma.campaign.findMany({
        where: {
          tenantId,
          status: 'completed',
          ...(campaignType ? { type: campaignType } : {}),
        },
        orderBy: { completedAt: 'desc' },
        take: 5,
        select: { id: true },
      })

      if (recentCampaigns.length >= 3) {
        const campaignIds = recentCampaigns.map((c) => c.id)

        const highEngagement = await prisma.contact.findMany({
          where: {
            tenantId,
            email: { not: null },
            emailConsent: true,
            doNotEmail: false,
            campaignSends: {
              some: {
                campaignId: { in: campaignIds },
                openCount: { gte: 1 },
              },
            },
          },
          select: {
            id: true,
            campaignSends: {
              where: {
                campaignId: { in: campaignIds },
              },
              select: {
                openCount: true,
              },
            },
          },
        })

        // Filter to contacts who opened 3+ campaigns
        const highEngagers = highEngagement.filter(
          (contact) => contact.campaignSends.filter((s) => s.openCount > 0).length >= 3
        )

        if (highEngagers.length > 0) {
          segments.push({
            name: 'High Engagement',
            description: 'Contacts who opened 3+ of your last 5 campaigns',
            estimatedSize: highEngagers.length,
            engagementScore: 95,
          })
        }
      }

      // 2. Active Shoppers - Recent activity but not purchased
      const thirtyDaysAgo = new Date()
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30)

      const activeShoppers = await prisma.contact.count({
        where: {
          tenantId,
          email: { not: null },
          emailConsent: true,
          doNotEmail: false,
          lastActivityAt: { gte: thirtyDaysAgo },
          lifecycleStage: { in: ['lead', 'opportunity'] },
        },
      })

      if (activeShoppers > 0) {
        segments.push({
          name: 'Active Shoppers',
          description: 'Leads and opportunities active in the last 30 days',
          estimatedSize: activeShoppers,
          engagementScore: 75,
        })
      }

      // 3. At Risk - Haven't engaged in 60+ days
      const sixtyDaysAgo = new Date()
      sixtyDaysAgo.setDate(sixtyDaysAgo.getDate() - 60)

      const atRisk = await prisma.contact.count({
        where: {
          tenantId,
          email: { not: null },
          emailConsent: true,
          doNotEmail: false,
          OR: [{ lastActivityAt: { lt: sixtyDaysAgo } }, { lastActivityAt: null }],
          lifecycleStage: { in: ['customer', 'opportunity'] },
        },
      })

      if (atRisk > 0) {
        segments.push({
          name: 'At Risk',
          description: 'Customers and opportunities with no activity in 60+ days',
          estimatedSize: atRisk,
          engagementScore: 35,
        })
      }

      // 4. New Contacts - Added in last 14 days
      const fourteenDaysAgo = new Date()
      fourteenDaysAgo.setDate(fourteenDaysAgo.getDate() - 14)

      const newContacts = await prisma.contact.count({
        where: {
          tenantId,
          email: { not: null },
          emailConsent: true,
          doNotEmail: false,
          createdAt: { gte: fourteenDaysAgo },
        },
      })

      if (newContacts > 0) {
        segments.push({
          name: 'New Contacts',
          description: 'Contacts added in the last 14 days',
          estimatedSize: newContacts,
          engagementScore: 80,
        })
      }

      // 5. VIP Customers - High total revenue
      const vipCustomers = await prisma.contact.count({
        where: {
          tenantId,
          email: { not: null },
          emailConsent: true,
          doNotEmail: false,
          lifecycleStage: 'customer',
          totalRevenue: { gt: 10000 }, // $10k+ lifetime value
        },
      })

      if (vipCustomers > 0) {
        segments.push({
          name: 'VIP Customers',
          description: 'Customers with $10,000+ in total revenue',
          estimatedSize: vipCustomers,
          engagementScore: 90,
        })
      }

      // Sort by engagement score descending
      segments.sort((a, b) => b.engagementScore - a.engagementScore)

      return segments
    } catch (error) {
      logger.error({ error, tenantId, campaignType }, 'Error generating segment suggestions')

      // Return basic fallback segments
      return [
        {
          name: 'All Active Contacts',
          description: 'All contacts with email consent',
          estimatedSize: await prisma.contact.count({
            where: {
              tenantId,
              email: { not: null },
              emailConsent: true,
              doNotEmail: false,
            },
          }),
          engagementScore: 50,
        },
      ]
    }
  }

  /**
   * Predict campaign performance based on parameters
   */
  async predictPerformance(
    request: FastifyRequest,
    params: PerformancePredictionParams
  ): Promise<PerformancePrediction> {
    const tenantId = request.tenant!.id
    const { subjectLine, audienceSize, campaignType, brandId } = params

    try {
      const factors: string[] = []

      // Analyze subject line
      const subjectAnalysis = analyzeSubjectLine(subjectLine)
      factors.push(...subjectAnalysis.factors)

      // Get historical performance for this campaign type
      const historicalCampaigns = await prisma.campaign.findMany({
        where: {
          tenantId,
          type: campaignType,
          status: 'completed',
          totalRecipients: { gt: 0 },
          ...(brandId ? { brandId } : {}),
        },
        select: {
          totalRecipients: true,
          openedCount: true,
          clickedCount: true,
        },
        orderBy: { completedAt: 'desc' },
        take: 10, // Last 10 campaigns of this type
      })

      let baseOpenRate = 0.22 // Industry baseline: 22%
      let baseClickRate = 0.03 // Industry baseline: 3%

      if (historicalCampaigns.length >= 3) {
        // Calculate average open and click rates from history
        const totalRecipients = historicalCampaigns.reduce((sum, c) => sum + c.totalRecipients, 0)
        const totalOpens = historicalCampaigns.reduce((sum, c) => sum + c.openedCount, 0)
        const totalClicks = historicalCampaigns.reduce((sum, c) => sum + c.clickedCount, 0)

        baseOpenRate = totalRecipients > 0 ? totalOpens / totalRecipients : baseOpenRate
        baseClickRate = totalRecipients > 0 ? totalClicks / totalRecipients : baseClickRate

        factors.push(`Based on your last ${historicalCampaigns.length} ${campaignType} campaigns`)
      } else {
        factors.push('Using industry benchmarks (limited historical data)')
      }

      // Adjust based on subject line quality
      const subjectImpact = (subjectAnalysis.score - 50) / 100 // -0.5 to +0.5
      let adjustedOpenRate = baseOpenRate * (1 + subjectImpact)

      // Adjust based on audience size (larger audiences tend to have lower engagement)
      let sizeAdjustment = 1
      if (audienceSize > 10000) {
        sizeAdjustment = 0.9
        factors.push('Large audience size may reduce engagement rates')
      } else if (audienceSize < 100) {
        sizeAdjustment = 1.1
        factors.push('Smaller, targeted audience may increase engagement')
      }

      adjustedOpenRate *= sizeAdjustment

      // Click rate is typically proportional to open rate
      const adjustedClickRate = baseClickRate * (adjustedOpenRate / baseOpenRate)

      // Calculate confidence based on available data
      let confidenceScore = 50 // Base confidence
      if (historicalCampaigns.length >= 10) {
        confidenceScore += 30
      } else if (historicalCampaigns.length >= 5) {
        confidenceScore += 20
      } else if (historicalCampaigns.length >= 3) {
        confidenceScore += 10
      }

      // Subject line quality adds to confidence
      if (subjectAnalysis.score >= 70) {
        confidenceScore += 10
      }

      // Audience size affects confidence
      if (audienceSize >= 100 && audienceSize <= 5000) {
        confidenceScore += 10
      }

      return {
        estimatedOpenRate: Math.round(adjustedOpenRate * 100) / 100, // Round to 2 decimals
        estimatedClicks: Math.round(audienceSize * adjustedClickRate),
        confidenceScore: Math.min(100, confidenceScore),
        factors,
      }
    } catch (error) {
      logger.error({ error, tenantId, params }, 'Error predicting campaign performance')

      // Return conservative baseline prediction
      return {
        estimatedOpenRate: 0.2,
        estimatedClicks: Math.round(audienceSize * 0.03),
        confidenceScore: 30,
        factors: ['Using industry baseline (error analyzing historical data)'],
      }
    }
  }
}

export default new CampaignIntelligenceService()
