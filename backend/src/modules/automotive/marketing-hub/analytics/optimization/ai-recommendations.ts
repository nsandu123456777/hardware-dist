/**
 * AI Recommendations
 * Generate AI-powered optimization suggestions
 */

import { aiClient } from '../../integrations/ai/ai-client.js'
import { logger } from '../../../../../utils/logger.js'
import type { TenantContext } from '../../services/base.service.js'
import type { DateRange } from '../analytics.schema.js'
import { campaignAggregator, type CampaignMetrics } from '../aggregators/campaign-aggregator.js'
import { inquiryAggregator, type InquiryMetrics } from '../aggregators/inquiry-aggregator.js'
import { funnelEngine, type FunnelAnalysis } from '../engines/funnel-engine.js'
import { roiCalculator, type ROIMetrics } from '../engines/roi-calculator.js'

export interface Recommendation {
  id: string
  category: 'campaign' | 'inquiry' | 'funnel' | 'cost' | 'general'
  priority: 'high' | 'medium' | 'low'
  title: string
  description: string
  expectedImpact: string
  actionItems: string[]
  metrics?: {
    current: number
    target: number
    unit: string
  }
}

export interface RecommendationResult {
  recommendations: Recommendation[]
  generatedAt: Date
  basedOnPeriod: DateRange
  aiGenerated: boolean
}

/**
 * AI recommendation generator
 */
export class AIRecommendations {
  private readonly systemPrompt = `You are a marketing optimization expert for automotive dealerships. Analyze the provided metrics and generate actionable recommendations to improve marketing performance.

For each recommendation, provide:
1. A clear, specific title
2. A detailed description of the issue
3. Expected impact if addressed
4. 2-4 concrete action items

Focus on:
- Improving conversion rates
- Reducing costs
- Speeding up response times
- Optimizing campaign performance
- Addressing funnel bottlenecks

Return your recommendations as a JSON array with this structure:
[
  {
    "category": "campaign|inquiry|funnel|cost|general",
    "priority": "high|medium|low",
    "title": "Brief title",
    "description": "Detailed description",
    "expectedImpact": "What improvement to expect",
    "actionItems": ["Action 1", "Action 2"],
    "metrics": {
      "current": number,
      "target": number,
      "unit": "string like '%' or 'minutes'"
    }
  }
]`

  /**
   * Generate recommendations
   */
  async generateRecommendations(dateRange: DateRange, ctx: TenantContext): Promise<RecommendationResult> {
    try {
      // Gather all metrics
      const [campaigns, inquiries, funnel, roi] = await Promise.all([
        campaignAggregator.getMetrics(dateRange, ctx),
        inquiryAggregator.getMetrics(dateRange, ctx),
        funnelEngine.analyzeFunnel(dateRange, ctx),
        roiCalculator.calculateROI(dateRange, ctx),
      ])

      // Try AI-powered recommendations
      if (aiClient.isAvailable()) {
        try {
          const aiRecommendations = await this.getAIRecommendations(campaigns, inquiries, funnel, roi, ctx)

          return {
            recommendations: aiRecommendations,
            generatedAt: new Date(),
            basedOnPeriod: dateRange,
            aiGenerated: true,
          }
        } catch (error) {
          logger.warn({ err: error }, 'AI recommendations failed, using rule-based')
        }
      }

      // Fallback to rule-based recommendations
      const ruleBasedRecommendations = this.getRuleBasedRecommendations(campaigns, inquiries, funnel, roi)

      return {
        recommendations: ruleBasedRecommendations,
        generatedAt: new Date(),
        basedOnPeriod: dateRange,
        aiGenerated: false,
      }
    } catch (error) {
      logger.error({ err: error, tenantId: ctx.tenantId }, 'Failed to generate recommendations')
      throw error
    }
  }

  /**
   * Get AI-powered recommendations
   */
  private async getAIRecommendations(
    campaigns: CampaignMetrics,
    inquiries: InquiryMetrics,
    funnel: FunnelAnalysis,
    roi: ROIMetrics,
    ctx: TenantContext
  ): Promise<Recommendation[]> {
    const prompt = `Analyze these marketing metrics and provide optimization recommendations:

## Campaign Performance
- Campaigns Sent: ${campaigns.campaigns}
- Emails Sent: ${campaigns.sent}
- Delivery Rate: ${campaigns.deliveryRate.toFixed(1)}%
- Open Rate: ${campaigns.openRate.toFixed(1)}%
- Click Rate: ${campaigns.clickRate.toFixed(1)}%
- Bounce Rate: ${campaigns.bounceRate.toFixed(1)}%
- Unsubscribe Rate: ${campaigns.unsubscribeRate.toFixed(1)}%

## Inquiry Performance
- Total Inquiries: ${inquiries.total}
- Response Rate: ${inquiries.responseRate.toFixed(1)}%
- Conversion Rate: ${inquiries.conversionRate.toFixed(1)}%
- Average Response Time: ${inquiries.avgResponseMinutes.toFixed(0)} minutes
- Converted to Deals: ${inquiries.converted}

## Funnel Analysis
- Overall Conversion: ${funnel.overallConversionRate.toFixed(1)}%
- Total Dropoff: ${funnel.totalDropoff.toFixed(1)}%
- Bottleneck Stage: ${funnel.bottleneckStage || 'None identified'}
${funnel.stages.map((s) => `- ${s.label}: ${s.count} (${s.conversionRate.toFixed(1)}% from start)`).join('\n')}

## ROI Metrics
- Total Costs: R${roi.costs.totalCosts.toFixed(2)}
- Revenue from Marketing: R${roi.revenue.totalDealValue.toLocaleString()}
- ROI: ${roi.roiPercentage.toFixed(1)}%
- Cost Per Lead: R${roi.costPerLead.toFixed(2)}
- Cost Per Deal: R${roi.costPerDeal.toFixed(2)}

Generate 3-5 specific, actionable recommendations to improve these metrics. Return as JSON array.`

    const response = await aiClient.complete(
      {
        prompt,
        systemPrompt: this.systemPrompt,
        maxTokens: 2048,
        temperature: 0.7,
      },
      ctx,
      'ai-recommendations',
      'generate_recommendations'
    )

    try {
      // Parse AI response
      let jsonStr = response.content.trim()
      if (jsonStr.startsWith('```')) {
        const match = jsonStr.match(/```(?:json)?\s*([\s\S]*?)\s*```/)
        if (match) jsonStr = match[1]
      }

      const parsed = JSON.parse(jsonStr) as Array<{
        category: string
        priority: string
        title: string
        description: string
        expectedImpact: string
        actionItems: string[]
        metrics?: { current: number; target: number; unit: string }
      }>

      return parsed.map((rec, i) => ({
        id: `ai_${Date.now()}_${i}`,
        category: this.validateCategory(rec.category),
        priority: this.validatePriority(rec.priority),
        title: rec.title,
        description: rec.description,
        expectedImpact: rec.expectedImpact,
        actionItems: rec.actionItems || [],
        metrics: rec.metrics,
      }))
    } catch {
      throw new Error('Failed to parse AI recommendations')
    }
  }

  /**
   * Rule-based recommendations fallback
   */
  private getRuleBasedRecommendations(
    campaigns: CampaignMetrics,
    inquiries: InquiryMetrics,
    funnel: FunnelAnalysis,
    roi: ROIMetrics
  ): Recommendation[] {
    const recommendations: Recommendation[] = []

    // Low open rate
    if (campaigns.openRate < 20 && campaigns.sent > 100) {
      recommendations.push({
        id: 'rule_low_open_rate',
        category: 'campaign',
        priority: 'high',
        title: 'Improve Email Open Rates',
        description: `Your email open rate is ${campaigns.openRate.toFixed(1)}%, which is below the industry average of 20-25%. This means your subject lines may not be compelling enough.`,
        expectedImpact: 'Increasing open rate by 5% could generate 15-20% more inquiries',
        actionItems: [
          'A/B test subject lines with different approaches (urgency, curiosity, personalization)',
          'Segment your audience and personalize subject lines',
          'Optimize send times based on when your audience is most active',
          'Review and clean your email list to remove inactive subscribers',
        ],
        metrics: {
          current: campaigns.openRate,
          target: 25,
          unit: '%',
        },
      })
    }

    // High bounce rate
    if (campaigns.bounceRate > 3) {
      recommendations.push({
        id: 'rule_high_bounce',
        category: 'campaign',
        priority: 'high',
        title: 'Reduce Email Bounce Rate',
        description: `Your bounce rate of ${campaigns.bounceRate.toFixed(1)}% is too high. This damages sender reputation and reduces deliverability.`,
        expectedImpact: 'Reducing bounce rate improves deliverability and protects sender reputation',
        actionItems: [
          'Implement email verification for new contacts',
          'Remove invalid emails from your database',
          'Use double opt-in for new subscribers',
          'Regularly clean inactive contacts',
        ],
        metrics: {
          current: campaigns.bounceRate,
          target: 2,
          unit: '%',
        },
      })
    }

    // Slow response time
    if (inquiries.avgResponseMinutes > 30) {
      recommendations.push({
        id: 'rule_slow_response',
        category: 'inquiry',
        priority: 'high',
        title: 'Speed Up Inquiry Response Time',
        description: `Average response time of ${inquiries.avgResponseMinutes.toFixed(0)} minutes is too slow. Studies show 78% of customers buy from the first responder.`,
        expectedImpact: 'Reducing response time to under 15 minutes can increase conversion by 30%',
        actionItems: [
          'Enable auto-response for immediate acknowledgment',
          'Set up real-time notifications for new inquiries',
          'Implement workload balancing to distribute inquiries evenly',
          'Consider dedicated inquiry response shifts during peak hours',
        ],
        metrics: {
          current: inquiries.avgResponseMinutes,
          target: 15,
          unit: 'minutes',
        },
      })
    }

    // Low conversion rate
    if (inquiries.conversionRate < 10 && inquiries.total > 20) {
      recommendations.push({
        id: 'rule_low_conversion',
        category: 'inquiry',
        priority: 'high',
        title: 'Improve Lead Conversion Rate',
        description: `Only ${inquiries.conversionRate.toFixed(1)}% of inquiries are converting to deals. There may be issues with lead quality or follow-up process.`,
        expectedImpact: 'Improving conversion by 5% could significantly increase revenue',
        actionItems: [
          'Review inquiry sources to identify highest quality leads',
          'Implement lead scoring to prioritize hot leads',
          'Ensure consistent follow-up process',
          'Train sales team on effective lead nurturing',
        ],
        metrics: {
          current: inquiries.conversionRate,
          target: 15,
          unit: '%',
        },
      })
    }

    // Funnel bottleneck
    if (funnel.bottleneckStage) {
      const bottleneckStageData = funnel.stages.find((s) => s.stage === funnel.bottleneckStage)
      recommendations.push({
        id: 'rule_funnel_bottleneck',
        category: 'funnel',
        priority: 'medium',
        title: `Address Funnel Bottleneck: ${bottleneckStageData?.label}`,
        description: `The highest dropoff in your marketing funnel occurs at ${bottleneckStageData?.label} (${bottleneckStageData?.dropoff.toFixed(1)}% dropoff). Focus optimization efforts here.`,
        expectedImpact: 'Reducing this bottleneck by 10% could improve overall conversion significantly',
        actionItems: [
          `Analyze why prospects are dropping off at ${bottleneckStageData?.label}`,
          'Review messaging and offers at this stage',
          'Implement targeted campaigns for prospects at this stage',
          'Consider A/B testing different approaches',
        ],
      })
    }

    // Negative ROI
    if (roi.roiPercentage < 0) {
      recommendations.push({
        id: 'rule_negative_roi',
        category: 'cost',
        priority: 'high',
        title: 'Improve Marketing ROI',
        description: `Your marketing ROI is ${roi.roiPercentage.toFixed(1)}%, meaning you're spending more than you're earning from marketing. Immediate optimization needed.`,
        expectedImpact: 'Positive ROI ensures sustainable marketing investment',
        actionItems: [
          'Review and cut underperforming campaigns',
          'Focus budget on highest-converting channels',
          'Improve lead quality to reduce cost per conversion',
          'Negotiate better rates with marketing vendors',
        ],
        metrics: {
          current: roi.roiPercentage,
          target: 100,
          unit: '%',
        },
      })
    }

    // High cost per lead
    if (roi.costPerLead > 500 && roi.leadCount > 10) {
      recommendations.push({
        id: 'rule_high_cpl',
        category: 'cost',
        priority: 'medium',
        title: 'Reduce Cost Per Lead',
        description: `Your cost per lead is R${roi.costPerLead.toFixed(2)}, which may be too high. Look for efficiency improvements.`,
        expectedImpact: 'Reducing CPL by 20% increases marketing efficiency significantly',
        actionItems: [
          'Analyze which channels deliver lowest cost leads',
          'Optimize targeting to reach more qualified prospects',
          'Reduce AI costs by optimizing prompt efficiency',
          'Consider organic content marketing to supplement paid',
        ],
        metrics: {
          current: roi.costPerLead,
          target: roi.costPerLead * 0.8,
          unit: 'R',
        },
      })
    }

    return recommendations
  }

  private validateCategory(category: string): Recommendation['category'] {
    const valid: Recommendation['category'][] = ['campaign', 'inquiry', 'funnel', 'cost', 'general']
    return valid.includes(category as Recommendation['category']) ? (category as Recommendation['category']) : 'general'
  }

  private validatePriority(priority: string): Recommendation['priority'] {
    const valid: Recommendation['priority'][] = ['high', 'medium', 'low']
    return valid.includes(priority as Recommendation['priority']) ? (priority as Recommendation['priority']) : 'medium'
  }
}

// Export singleton
export const aiRecommendations = new AIRecommendations()
