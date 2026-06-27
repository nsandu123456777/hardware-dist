/**
 * Insight Priority Scoring
 *
 * Calculates and adjusts priority scores for insights based on:
 * - Type-specific urgency
 * - Data confidence
 * - Business impact
 * - Time sensitivity
 */

import type { InsightType, InsightPriority } from './insight.schema.js'
import type { GeneratedInsight } from '../research/agents/base.agent.js'

/**
 * Type-specific urgency weights
 * Higher weight = more urgent
 */
const TYPE_URGENCY_WEIGHTS: Record<InsightType, number> = {
  stale_inventory: 0.7, // Important - affects cash flow
  price_adjustment: 0.6, // Medium - affects sales velocity
  service_reminder: 0.4, // Lower - relationship maintenance
  lease_expiry: 0.8, // High - time-sensitive opportunity
  trade_in_opportunity: 0.6, // Medium - sales opportunity
  cross_sell: 0.5, // Medium - revenue opportunity
  market_trend: 0.3, // Lower - informational
  competitive_insight: 0.4, // Lower - strategic
}

/**
 * Business impact multipliers
 * Based on potential revenue/cost impact
 */
const IMPACT_MULTIPLIERS = {
  high: 1.5,
  medium: 1.0,
  low: 0.7,
}

/**
 * Time decay factor
 * How quickly insights lose relevance
 */
const TIME_DECAY_DAYS: Record<InsightType, number> = {
  stale_inventory: 7, // Stays relevant for a week
  price_adjustment: 7,
  service_reminder: 30, // Long-term relationship
  lease_expiry: 90, // Several months to expiry
  trade_in_opportunity: 30,
  cross_sell: 14,
  market_trend: 3, // Market changes quickly
  competitive_insight: 7,
}

/**
 * Calculate priority score for an insight
 * Returns a numeric score (0-100) that can be used for sorting
 */
export function calculatePriorityScore(insight: GeneratedInsight): number {
  // Base score from type urgency
  const typeWeight = TYPE_URGENCY_WEIGHTS[insight.type] || 0.5

  // Confidence multiplier (0.6 to 1.0)
  const confidenceMultiplier = 0.6 + insight.confidence * 0.4

  // Impact multiplier (estimate from priority if no explicit impact)
  const impactMultiplier = getImpactMultiplier(insight.priority)

  // Data quality bonus (more data points = higher score)
  const dataQualityBonus = Math.min(insight.dataPoints.length * 0.05, 0.2)

  // Calculate raw score (0-100)
  const rawScore = typeWeight * confidenceMultiplier * impactMultiplier * 100 + dataQualityBonus * 100

  return Math.min(Math.round(rawScore), 100)
}

/**
 * Adjust priority based on time decay
 * Returns adjusted priority level if insight is getting stale
 */
export function applyTimeDecay(
  insight: { type: string; priority: string; createdAt: Date },
  currentDate: Date = new Date()
): InsightPriority {
  const type = insight.type as InsightType
  const decayDays = TIME_DECAY_DAYS[type] || 7

  const daysSinceCreation = (currentDate.getTime() - insight.createdAt.getTime()) / (1000 * 60 * 60 * 24)

  // If insight is past its decay period, downgrade priority
  if (daysSinceCreation > decayDays) {
    return downgradePriority(insight.priority as InsightPriority)
  }

  return insight.priority as InsightPriority
}

/**
 * Downgrade priority by one level
 */
function downgradePriority(priority: InsightPriority): InsightPriority {
  const downgrades: Record<InsightPriority, InsightPriority> = {
    critical: 'high',
    high: 'medium',
    medium: 'low',
    low: 'low', // Can't go lower
  }
  return downgrades[priority]
}

/**
 * Get impact multiplier from priority level
 */
function getImpactMultiplier(priority: string): number {
  if (priority === 'critical' || priority === 'high') {
    return IMPACT_MULTIPLIERS.high
  }
  if (priority === 'medium') {
    return IMPACT_MULTIPLIERS.medium
  }
  return IMPACT_MULTIPLIERS.low
}

/**
 * Determine if insight should be auto-expired
 * Based on time since creation and type-specific TTL
 */
export function shouldExpire(
  insight: { type: string; createdAt: Date; status: string },
  currentDate: Date = new Date()
): boolean {
  // Don't expire if already actioned or dismissed
  if (insight.status === 'actioned' || insight.status === 'dismissed') {
    return false
  }

  const type = insight.type as InsightType
  const ttlDays = TIME_DECAY_DAYS[type] * 2 // Double the decay period for expiration

  const daysSinceCreation = (currentDate.getTime() - insight.createdAt.getTime()) / (1000 * 60 * 60 * 24)

  return daysSinceCreation > ttlDays
}

/**
 * Batch recalculate priorities for multiple insights
 * Useful for periodic background jobs
 */
export function recalculatePriorities(
  insights: Array<{
    id: string
    type: string
    priority: string
    confidence: number
    dataPoints: any[]
    createdAt: Date
  }>
): Array<{ id: string; newPriority: InsightPriority; newScore: number }> {
  return insights.map((insight) => {
    const adjustedPriority = applyTimeDecay(insight)
    const score = calculatePriorityScore({
      ...insight,
      priority: adjustedPriority,
    } as any)

    return {
      id: insight.id,
      newPriority: adjustedPriority,
      newScore: score,
    }
  })
}
