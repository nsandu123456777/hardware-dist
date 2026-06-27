/**
 * Base Research Agent
 * Abstract base class for all Marketing Hub research agents
 *
 * Provides:
 * - Common agent lifecycle (initialize → analyze → generate insights)
 * - AI integration for insight generation
 * - Tenant context handling
 * - Error handling and logging
 * - Result formatting
 */

import { aiClient } from '../../integrations/ai/ai-client.js'
import { logger } from '../../../../../utils/logger.js'
import type { TenantContext } from '../../services/base.service.js'

/**
 * Data point structure for insights
 */
export interface DataPoint {
  label: string
  value: number | string
  unit?: string
  trend?: 'up' | 'down' | 'stable'
}

/**
 * Generated insight from agent analysis
 */
export interface GeneratedInsight {
  type: InsightType
  priority: 'low' | 'medium' | 'high' | 'critical'
  targetType: 'vehicle' | 'contact' | 'market'
  targetId?: string
  title: string
  description: string
  reasoning: string
  confidence: number
  suggestedAction?: {
    type: string
    parameters: Record<string, unknown>
  }
  dataPoints: DataPoint[]
  sourceAgentId?: string
  sourceRunId?: string
}

/**
 * Agent run result
 */
export interface ResearchAgentResult {
  agentId: string
  runId: string
  insights: GeneratedInsight[]
  metadata: {
    itemsAnalyzed: number
    duration: number
    errors?: string[]
  }
}

/**
 * Insight types
 */
export type InsightType =
  | 'stale_inventory'
  | 'price_adjustment'
  | 'service_reminder'
  | 'lease_expiry'
  | 'trade_in_opportunity'
  | 'cross_sell'
  | 'market_trend'
  | 'competitive_insight'

/**
 * Agent configuration
 */
export interface AgentConfig {
  enabled: boolean
  scheduleExpression?: string // Cron expression
  parameters?: Record<string, unknown>
}

/**
 * Abstract base class for research agents
 */
export abstract class BaseResearchAgent {
  protected abstract agentId: string
  protected abstract agentName: string
  protected abstract description: string

  constructor() {
    // Note: Cannot access abstract properties in constructor
    // Subclasses should call logInitialization() after construction if needed
  }

  /**
   * Log agent initialization (call from subclass constructor)
   */
  protected logInitialization(): void {
    logger.info(
      {
        agentId: this.agentId,
        agentName: this.agentName,
      },
      'Research agent initialized'
    )
  }

  /**
   * Get agent metadata
   */
  getMetadata(): {
    id: string
    name: string
    description: string
    supportedInsightTypes: InsightType[]
  } {
    return {
      id: this.agentId,
      name: this.agentName,
      description: this.description,
      supportedInsightTypes: this.getSupportedInsightTypes(),
    }
  }

  /**
   * Run the agent
   * @param ctx - Tenant context
   * @param runId - Unique run identifier
   * @param params - Optional parameters to override defaults
   * @returns Agent run result with insights
   */
  async run(ctx: TenantContext, runId: string, params?: Record<string, unknown>): Promise<ResearchAgentResult> {
    const startTime = Date.now()

    logger.info(
      {
        agentId: this.agentId,
        runId,
        tenantId: ctx.tenantId,
        branchId: ctx.branchId,
      },
      'Starting agent run'
    )

    try {
      // Run the agent-specific analysis
      const rawInsights = await this.analyze(ctx, params)

      // Add sourceAgentId and sourceRunId to each insight
      const insights = rawInsights.map((insight) => ({
        ...insight,
        sourceAgentId: this.agentId,
        sourceRunId: runId,
      }))

      const duration = Date.now() - startTime

      logger.info(
        {
          agentId: this.agentId,
          runId,
          tenantId: ctx.tenantId,
          insightsGenerated: insights.length,
          duration,
        },
        'Agent run completed'
      )

      return {
        agentId: this.agentId,
        runId,
        insights,
        metadata: {
          itemsAnalyzed: insights.length,
          duration,
        },
      }
    } catch (error) {
      const duration = Date.now() - startTime
      const err = error as Error

      logger.error(
        {
          agentId: this.agentId,
          runId,
          tenantId: ctx.tenantId,
          error: err.message,
          stack: err.stack,
          duration,
        },
        'Agent run failed'
      )

      return {
        agentId: this.agentId,
        runId,
        insights: [],
        metadata: {
          itemsAnalyzed: 0,
          duration,
          errors: [err.message],
        },
      }
    }
  }

  /**
   * Abstract method: Analyze data and generate insights
   * Must be implemented by subclasses
   */
  protected abstract analyze(ctx: TenantContext, params?: Record<string, unknown>): Promise<GeneratedInsight[]>

  /**
   * Abstract method: Get supported insight types
   * Must be implemented by subclasses
   */
  protected abstract getSupportedInsightTypes(): InsightType[]

  /**
   * Use AI to enhance insight description and reasoning
   */
  protected async enhanceWithAI(
    ctx: TenantContext,
    insight: Partial<GeneratedInsight>,
    context: string
  ): Promise<{ description: string; reasoning: string }> {
    try {
      const prompt = `Analyze this automotive inventory/customer insight and provide:
1. A clear, action-oriented description (1-2 sentences)
2. The reasoning/rationale behind this insight (2-3 sentences)

Context: ${context}

Insight Type: ${insight.type}
Title: ${insight.title}
Data Points: ${JSON.stringify(insight.dataPoints, null, 2)}

Format your response as JSON:
{
  "description": "...",
  "reasoning": "..."
}`

      const response = await aiClient.complete(
        {
          prompt,
          systemPrompt: 'You are an automotive marketing analyst providing actionable insights to dealership staff.',
          maxTokens: 500,
          temperature: 0.7,
        },
        ctx,
        'research_agent',
        `enhance_insight_${insight.type}`
      )

      const parsed = JSON.parse(response.content)
      return {
        description: parsed.description || insight.title || 'Insight detected',
        reasoning: parsed.reasoning || 'Analysis suggests action may be beneficial',
      }
    } catch (error) {
      logger.warn(
        {
          err: error,
          tenantId: ctx.tenantId,
          insightType: insight.type,
        },
        'Failed to enhance insight with AI, using defaults'
      )

      // Fallback to basic descriptions
      return {
        description: insight.title || 'Insight detected',
        reasoning: 'Analysis based on current inventory and market data',
      }
    }
  }

  /**
   * Calculate confidence score based on data quality
   * @param dataPoints - Number of data points analyzed
   * @param consistency - How consistent the data is (0-1)
   * @returns Confidence score (0-1)
   */
  protected calculateConfidence(dataPoints: number, consistency: number = 0.8): number {
    // More data points = higher confidence, capped at consistency level
    const dataConfidence = Math.min(dataPoints / 10, 1)
    return Math.min(dataConfidence * consistency, 1)
  }

  /**
   * Determine priority based on urgency and impact
   */
  protected determinePriority(
    urgency: 'low' | 'medium' | 'high',
    impact: 'low' | 'medium' | 'high'
  ): 'low' | 'medium' | 'high' | 'critical' {
    const urgencyScore = { low: 1, medium: 2, high: 3 }[urgency]
    const impactScore = { low: 1, medium: 2, high: 3 }[impact]
    const totalScore = urgencyScore + impactScore

    if (totalScore >= 6) return 'critical'
    if (totalScore >= 5) return 'high'
    if (totalScore >= 3) return 'medium'
    return 'low'
  }
}
