/**
 * Feedback Loop
 * Capture and apply learnings to improve future performance
 */

import { prisma } from '../../../../../config/database.js'
import { logger } from '../../../../../utils/logger.js'
import type { TenantContext } from '../../services/base.service.js'

export interface FeedbackEvent {
  type: 'campaign_result' | 'inquiry_outcome' | 'response_effectiveness' | 'ai_accuracy'
  entityType: string
  entityId: string
  outcome: 'positive' | 'negative' | 'neutral'
  metrics: Record<string, number>
  context: Record<string, unknown>
}

export interface LearningInsight {
  category: string
  insight: string
  confidence: number
  basedOn: number
  actionable: boolean
  suggestedAction?: string
}

export interface FeedbackSummary {
  totalEvents: number
  positiveRate: number
  negativeRate: number
  insights: LearningInsight[]
  topPerformingPatterns: Array<{
    pattern: string
    successRate: number
    sampleSize: number
  }>
  underperformingPatterns: Array<{
    pattern: string
    successRate: number
    sampleSize: number
  }>
}

/**
 * Feedback loop processor
 */
export class FeedbackLoop {
  private readonly MIN_SAMPLE_SIZE = 10
  private readonly CONFIDENCE_THRESHOLD = 0.7

  /**
   * Record a feedback event
   */
  async recordFeedback(event: FeedbackEvent, ctx: TenantContext): Promise<void> {
    try {
      await prisma.marketingHubFeedbackEvent.create({
        data: {
          tenantId: ctx.tenantId,
          branchId: ctx.branchId,
          type: event.type,
          entityType: event.entityType,
          entityId: event.entityId,
          outcome: event.outcome,
          metrics: event.metrics as object,
          context: event.context as object,
          recordedAt: new Date(),
        },
      })

      logger.debug({ event, tenantId: ctx.tenantId }, 'Feedback event recorded')
    } catch (error) {
      logger.error({ err: error, event }, 'Failed to record feedback event')
      throw error
    }
  }

  /**
   * Record campaign result feedback
   */
  async recordCampaignResult(
    campaignId: string,
    metrics: {
      openRate: number
      clickRate: number
      conversionRate: number
      unsubscribeRate: number
    },
    campaignContext: {
      type: string
      audienceSize: number
      dayOfWeek: number
      hourOfDay: number
      subjectLineLength: number
      hasPersonalization: boolean
    },
    ctx: TenantContext
  ): Promise<void> {
    // Determine outcome based on performance
    let outcome: 'positive' | 'negative' | 'neutral' = 'neutral'

    // Industry benchmarks for automotive
    const isGoodOpen = metrics.openRate > 20
    const isGoodClick = metrics.clickRate > 3
    const isGoodConversion = metrics.conversionRate > 5
    const isLowUnsubscribe = metrics.unsubscribeRate < 0.5

    const positiveIndicators = [isGoodOpen, isGoodClick, isGoodConversion, isLowUnsubscribe].filter(Boolean).length

    if (positiveIndicators >= 3) {
      outcome = 'positive'
    } else if (positiveIndicators <= 1) {
      outcome = 'negative'
    }

    await this.recordFeedback(
      {
        type: 'campaign_result',
        entityType: 'campaign',
        entityId: campaignId,
        outcome,
        metrics,
        context: campaignContext,
      },
      ctx
    )
  }

  /**
   * Record inquiry outcome feedback
   */
  async recordInquiryOutcome(
    inquiryId: string,
    outcome: {
      converted: boolean
      responseTime: number
      touchpoints: number
      dealValue?: number
    },
    inquiryContext: {
      source: string
      intent: string
      urgency: string
      hasVehicleInterest: boolean
      assignedToExperienced: boolean
    },
    ctx: TenantContext
  ): Promise<void> {
    const feedbackOutcome = outcome.converted ? 'positive' : outcome.touchpoints > 3 ? 'negative' : 'neutral'

    await this.recordFeedback(
      {
        type: 'inquiry_outcome',
        entityType: 'inquiry',
        entityId: inquiryId,
        outcome: feedbackOutcome,
        metrics: {
          responseTime: outcome.responseTime,
          touchpoints: outcome.touchpoints,
          dealValue: outcome.dealValue || 0,
        },
        context: inquiryContext,
      },
      ctx
    )
  }

  /**
   * Record auto-response effectiveness
   */
  async recordResponseEffectiveness(
    responseId: string,
    effectiveness: {
      opened: boolean
      replied: boolean
      positiveReply: boolean
      leadToConversion: boolean
    },
    responseContext: {
      template: string
      hadPersonalization: boolean
      responseTimeSeconds: number
      inquiryIntent: string
    },
    ctx: TenantContext
  ): Promise<void> {
    let outcome: 'positive' | 'negative' | 'neutral' = 'neutral'

    if (effectiveness.leadToConversion || (effectiveness.replied && effectiveness.positiveReply)) {
      outcome = 'positive'
    } else if (!effectiveness.opened) {
      outcome = 'negative'
    }

    await this.recordFeedback(
      {
        type: 'response_effectiveness',
        entityType: 'auto_response',
        entityId: responseId,
        outcome,
        metrics: {
          opened: effectiveness.opened ? 1 : 0,
          replied: effectiveness.replied ? 1 : 0,
          positiveReply: effectiveness.positiveReply ? 1 : 0,
          leadToConversion: effectiveness.leadToConversion ? 1 : 0,
        },
        context: responseContext,
      },
      ctx
    )
  }

  /**
   * Analyze feedback and generate insights
   */
  async analyzeFeedback(
    ctx: TenantContext,
    options?: {
      type?: FeedbackEvent['type']
      daysBack?: number
    }
  ): Promise<FeedbackSummary> {
    const daysBack = options?.daysBack || 30
    const since = new Date()
    since.setDate(since.getDate() - daysBack)

    const events = await prisma.marketingHubFeedbackEvent.findMany({
      where: {
        tenantId: ctx.tenantId,
        ...(ctx.branchId ? { branchId: ctx.branchId } : {}),
        ...(options?.type ? { type: options.type } : {}),
        recordedAt: { gte: since },
      },
      orderBy: { recordedAt: 'desc' },
    })

    const totalEvents = events.length
    const positive = events.filter((e) => e.outcome === 'positive').length
    const negative = events.filter((e) => e.outcome === 'negative').length

    const positiveRate = totalEvents > 0 ? (positive / totalEvents) * 100 : 0
    const negativeRate = totalEvents > 0 ? (negative / totalEvents) * 100 : 0

    // Analyze patterns
    const patterns = this.analyzePatterns(events)
    const insights = this.generateInsights(events, patterns)

    return {
      totalEvents,
      positiveRate,
      negativeRate,
      insights,
      topPerformingPatterns: patterns
        .filter((p) => p.successRate > 60 && p.sampleSize >= this.MIN_SAMPLE_SIZE)
        .sort((a, b) => b.successRate - a.successRate)
        .slice(0, 5),
      underperformingPatterns: patterns
        .filter((p) => p.successRate < 40 && p.sampleSize >= this.MIN_SAMPLE_SIZE)
        .sort((a, b) => a.successRate - b.successRate)
        .slice(0, 5),
    }
  }

  /**
   * Analyze patterns in feedback events
   */
  private analyzePatterns(
    events: Array<{
      type: string
      outcome: string
      context: unknown
    }>
  ): Array<{
    pattern: string
    successRate: number
    sampleSize: number
  }> {
    const patternCounts = new Map<string, { total: number; positive: number }>()

    for (const event of events) {
      const context = event.context as Record<string, unknown>

      // Extract key patterns based on event type
      const patterns = this.extractPatterns(event.type, context)

      for (const pattern of patterns) {
        const existing = patternCounts.get(pattern) || { total: 0, positive: 0 }
        existing.total++
        if (event.outcome === 'positive') {
          existing.positive++
        }
        patternCounts.set(pattern, existing)
      }
    }

    return Array.from(patternCounts.entries()).map(([pattern, counts]) => ({
      pattern,
      successRate: (counts.positive / counts.total) * 100,
      sampleSize: counts.total,
    }))
  }

  /**
   * Extract patterns from event context
   */
  private extractPatterns(type: string, context: Record<string, unknown>): string[] {
    const patterns: string[] = []

    switch (type) {
      case 'campaign_result':
        if (context.dayOfWeek !== undefined) {
          patterns.push(`campaign:day_${context.dayOfWeek}`)
        }
        if (context.hourOfDay !== undefined) {
          const timeSlot =
            (context.hourOfDay as number) < 12
              ? 'morning'
              : (context.hourOfDay as number) < 17
                ? 'afternoon'
                : 'evening'
          patterns.push(`campaign:time_${timeSlot}`)
        }
        if (context.hasPersonalization !== undefined) {
          patterns.push(`campaign:personalization_${context.hasPersonalization}`)
        }
        if (context.type) {
          patterns.push(`campaign:type_${context.type}`)
        }
        break

      case 'inquiry_outcome':
        if (context.source) {
          patterns.push(`inquiry:source_${context.source}`)
        }
        if (context.intent) {
          patterns.push(`inquiry:intent_${context.intent}`)
        }
        if (context.urgency) {
          patterns.push(`inquiry:urgency_${context.urgency}`)
        }
        if (context.assignedToExperienced !== undefined) {
          patterns.push(`inquiry:experienced_${context.assignedToExperienced}`)
        }
        break

      case 'response_effectiveness':
        if (context.template) {
          patterns.push(`response:template_${context.template}`)
        }
        if (context.hadPersonalization !== undefined) {
          patterns.push(`response:personalized_${context.hadPersonalization}`)
        }
        if (context.inquiryIntent) {
          patterns.push(`response:intent_${context.inquiryIntent}`)
        }
        break
    }

    return patterns
  }

  /**
   * Generate actionable insights from patterns
   */
  private generateInsights(
    events: Array<{ type: string; outcome: string; context: unknown }>,
    patterns: Array<{ pattern: string; successRate: number; sampleSize: number }>
  ): LearningInsight[] {
    const insights: LearningInsight[] = []

    // Find significant patterns
    const significantPositive = patterns.filter((p) => p.successRate > 70 && p.sampleSize >= this.MIN_SAMPLE_SIZE)

    const significantNegative = patterns.filter((p) => p.successRate < 30 && p.sampleSize >= this.MIN_SAMPLE_SIZE)

    // Generate insights for positive patterns
    for (const pattern of significantPositive.slice(0, 3)) {
      const [category, detail] = pattern.pattern.split(':')
      const confidence = Math.min(0.9, 0.5 + (pattern.sampleSize / 100) * 0.4)

      insights.push({
        category,
        insight: this.describePattern(pattern.pattern, pattern.successRate, true),
        confidence,
        basedOn: pattern.sampleSize,
        actionable: true,
        suggestedAction: this.suggestAction(pattern.pattern, true),
      })
    }

    // Generate insights for negative patterns
    for (const pattern of significantNegative.slice(0, 3)) {
      const [category, detail] = pattern.pattern.split(':')
      const confidence = Math.min(0.9, 0.5 + (pattern.sampleSize / 100) * 0.4)

      insights.push({
        category,
        insight: this.describePattern(pattern.pattern, pattern.successRate, false),
        confidence,
        basedOn: pattern.sampleSize,
        actionable: true,
        suggestedAction: this.suggestAction(pattern.pattern, false),
      })
    }

    return insights
  }

  /**
   * Describe a pattern in human-readable format
   */
  private describePattern(pattern: string, successRate: number, positive: boolean): string {
    const [category, detail] = pattern.split(':')
    const [key, value] = detail.split('_')

    const descriptions: Record<string, Record<string, (v: string, positive: boolean) => string>> = {
      campaign: {
        day: (v, p) => {
          const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
          return p
            ? `Campaigns sent on ${days[parseInt(v)]} perform well`
            : `Campaigns sent on ${days[parseInt(v)]} underperform`
        },
        time: (v, p) =>
          p
            ? `${v.charAt(0).toUpperCase() + v.slice(1)} campaigns show strong engagement`
            : `${v.charAt(0).toUpperCase() + v.slice(1)} campaigns have lower engagement`,
        personalization: (v, p) =>
          v === 'true'
            ? p
              ? 'Personalized campaigns significantly outperform generic ones'
              : "Personalization alone isn't driving results"
            : p
              ? 'Generic campaigns are working well'
              : 'Non-personalized campaigns underperform',
        type: (v, p) => (p ? `"${v}" campaigns are highly effective` : `"${v}" campaigns need optimization`),
      },
      inquiry: {
        source: (v, p) => (p ? `Leads from "${v}" convert at high rates` : `Leads from "${v}" have low conversion`),
        intent: (v, p) => (p ? `"${v}" intent inquiries convert well` : `"${v}" intent inquiries need better handling`),
        urgency: (v, p) =>
          p ? `"${v}" urgency leads respond well to current approach` : `"${v}" urgency leads need different handling`,
        experienced: (v, p) =>
          v === 'true'
            ? p
              ? 'Experienced reps achieve better outcomes'
              : "Experience alone isn't determining success"
            : p
              ? 'Newer reps are performing well'
              : 'Consider routing complex leads to experienced reps',
      },
      response: {
        template: (v, p) => (p ? `"${v}" template drives positive engagement` : `"${v}" template needs improvement`),
        personalized: (v, p) =>
          v === 'true'
            ? p
              ? 'Personalized responses are effective'
              : 'Personalization quality may need improvement'
            : p
              ? 'Standard responses work for these scenarios'
              : 'Consider adding personalization',
        intent: (v, p) =>
          p ? `Responses to "${v}" inquiries are effective` : `Responses to "${v}" inquiries need refinement`,
      },
    }

    try {
      return (
        descriptions[category]?.[key]?.(value, positive) ||
        `${positive ? 'High' : 'Low'} success rate (${successRate.toFixed(0)}%) for ${pattern}`
      )
    } catch {
      return `${positive ? 'High' : 'Low'} success rate (${successRate.toFixed(0)}%) for ${pattern}`
    }
  }

  /**
   * Suggest action based on pattern
   */
  private suggestAction(pattern: string, positive: boolean): string {
    const [category, detail] = pattern.split(':')
    const [key, value] = detail.split('_')

    if (positive) {
      // Amplify positive patterns
      if (category === 'campaign') {
        return `Increase campaign frequency using this approach`
      }
      if (category === 'inquiry') {
        return `Prioritize and route similar inquiries for maximum conversion`
      }
      if (category === 'response') {
        return `Use this approach as a template for similar scenarios`
      }
    } else {
      // Improve negative patterns
      if (category === 'campaign') {
        if (key === 'day' || key === 'time') {
          return `Test alternative send times for better engagement`
        }
        return `A/B test different approaches for this campaign type`
      }
      if (category === 'inquiry') {
        if (key === 'source') {
          return `Review lead quality from this source or adjust qualification criteria`
        }
        return `Develop specialized handling process for this inquiry type`
      }
      if (category === 'response') {
        return `Revise template with more compelling content or clearer CTA`
      }
    }

    return positive ? 'Continue and expand this approach' : 'Review and improve this process'
  }

  /**
   * Get optimization suggestions based on feedback
   */
  async getOptimizationSuggestions(ctx: TenantContext): Promise<{
    campaigns: string[]
    inquiries: string[]
    responses: string[]
  }> {
    const summary = await this.analyzeFeedback(ctx, { daysBack: 30 })

    const suggestions = {
      campaigns: [] as string[],
      inquiries: [] as string[],
      responses: [] as string[],
    }

    for (const insight of summary.insights) {
      if (insight.suggestedAction) {
        if (insight.category === 'campaign') {
          suggestions.campaigns.push(insight.suggestedAction)
        } else if (insight.category === 'inquiry') {
          suggestions.inquiries.push(insight.suggestedAction)
        } else if (insight.category === 'response') {
          suggestions.responses.push(insight.suggestedAction)
        }
      }
    }

    return suggestions
  }
}

// Export singleton
export const feedbackLoop = new FeedbackLoop()
