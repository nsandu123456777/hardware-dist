/**
 * AI Client
 * Unified interface for AI providers (Claude, Gemini) with cost tracking
 */

import Anthropic from '@anthropic-ai/sdk'
import { prisma } from '../../../../../config/database.js'
import { logger } from '../../../../../utils/logger.js'
import { CircuitBreaker } from './circuit-breaker.js'
import type { TenantContext } from '../../services/base.service.js'

// Pricing per 1M tokens (USD)
const CLAUDE_SONNET_INPUT_COST = 3.0
const CLAUDE_SONNET_OUTPUT_COST = 15.0

// Google Gemini pricing (if enabled in future)
const GEMINI_INPUT_COST = 0.35
const GEMINI_OUTPUT_COST = 1.05

export type AIProvider = 'claude' | 'gemini'
export type AIModel = 'claude-sonnet-4-20250514' | 'gemini-2.0-flash'

export interface AIRequest {
  prompt: string
  systemPrompt?: string
  maxTokens?: number
  temperature?: number
  model?: AIModel
}

export interface AIResponse {
  content: string
  model: AIModel
  provider: AIProvider
  inputTokens: number
  outputTokens: number
  totalTokens: number
  costUsd: number
  durationMs: number
}

export interface AIUsageLog {
  tenantId: string
  branchId?: string
  component: string
  operation: string
  model: string
  inputTokens: number
  outputTokens: number
  estimatedCost: number
  latencyMs: number
  success: boolean
  errorMessage?: string
  metadata?: Record<string, unknown>
}

/**
 * Unified AI client with provider fallback and cost tracking
 *
 * Features:
 * - Claude (Anthropic) as primary provider
 * - Circuit breaker for resilience
 * - Token and cost tracking
 * - Automatic logging to MarketingHubAiUsageLog
 * - Timeout handling
 */
export class AIClient {
  private claudeClient: Anthropic | null = null
  private claudeCircuitBreaker: CircuitBreaker

  constructor() {
    // Initialize Claude circuit breaker
    this.claudeCircuitBreaker = new CircuitBreaker('Claude', {
      failureThreshold: 3,
      successThreshold: 2,
      timeout: 60000, // 1 minute
    })

    // Initialize Claude client if API key available
    const claudeApiKey = process.env.ANTHROPIC_API_KEY
    if (claudeApiKey) {
      this.claudeClient = new Anthropic({ apiKey: claudeApiKey })
    }
  }

  /**
   * Generate AI completion
   */
  async complete(request: AIRequest, ctx: TenantContext, component: string, operation: string): Promise<AIResponse> {
    const startTime = Date.now()

    try {
      // Use Claude as primary provider
      const response = await this.completeClaude(request)

      // Log usage
      await this.logUsage({
        tenantId: ctx.tenantId,
        branchId: ctx.branchId,
        component,
        operation,
        model: response.model,
        inputTokens: response.inputTokens,
        outputTokens: response.outputTokens,
        estimatedCost: response.costUsd,
        latencyMs: response.durationMs,
        success: true,
      })

      return response
    } catch (error) {
      const latencyMs = Date.now() - startTime

      // Log failed attempt
      await this.logUsage({
        tenantId: ctx.tenantId,
        branchId: ctx.branchId,
        component,
        operation,
        model: request.model || 'claude-sonnet-4-20250514',
        inputTokens: 0,
        outputTokens: 0,
        estimatedCost: 0,
        latencyMs,
        success: false,
        errorMessage: error instanceof Error ? error.message : 'Unknown error',
      })

      logger.error(
        {
          err: error,
          tenantId: ctx.tenantId,
          component,
          operation,
        },
        'AI completion failed'
      )
      throw error
    }
  }

  /**
   * Complete using Claude (Anthropic)
   */
  private async completeClaude(request: AIRequest): Promise<AIResponse> {
    if (!this.claudeClient) {
      throw new Error('Claude API key not configured')
    }

    const startTime = Date.now()

    return this.claudeCircuitBreaker.execute(async () => {
      const model = request.model || 'claude-sonnet-4-20250514'
      const maxTokens = request.maxTokens || 4096
      const temperature = request.temperature ?? 0.7

      const response = await this.claudeClient!.messages.create({
        model,
        max_tokens: maxTokens,
        temperature,
        system: request.systemPrompt || 'You are a helpful AI assistant for automotive marketing.',
        messages: [
          {
            role: 'user',
            content: request.prompt,
          },
        ],
      })

      const content = response.content[0]
      if (content.type !== 'text') {
        throw new Error('Unexpected response type from Claude')
      }

      const inputTokens = response.usage.input_tokens
      const outputTokens = response.usage.output_tokens
      const totalTokens = inputTokens + outputTokens

      // Calculate cost
      const costUsd =
        (inputTokens * CLAUDE_SONNET_INPUT_COST) / 1_000_000 + (outputTokens * CLAUDE_SONNET_OUTPUT_COST) / 1_000_000

      const durationMs = Date.now() - startTime

      return {
        content: content.text,
        model: model as AIModel,
        provider: 'claude' as AIProvider,
        inputTokens,
        outputTokens,
        totalTokens,
        costUsd,
        durationMs,
      }
    })
  }

  /**
   * Log AI usage to database
   */
  private async logUsage(log: AIUsageLog): Promise<void> {
    try {
      await prisma.marketingHubAiUsageLog.create({
        data: {
          tenantId: log.tenantId,
          branchId: log.branchId ?? null,
          component: log.component,
          operation: log.operation,
          model: log.model,
          inputTokens: log.inputTokens,
          outputTokens: log.outputTokens,
          estimatedCost: log.estimatedCost,
          latencyMs: log.latencyMs,
          success: log.success,
          errorMessage: log.errorMessage ?? null,
          metadata: (log.metadata ?? {}) as any,
          timestamp: new Date(),
        },
      })
    } catch (error) {
      // Don't throw - logging should not break main operation
      logger.error({ err: error }, 'Failed to log AI usage')
    }
  }

  /**
   * Get usage statistics for tenant
   */
  async getUsageStats(
    ctx: TenantContext,
    startDate: Date,
    endDate: Date
  ): Promise<{
    totalTokens: number
    totalCost: number
    requestCount: number
    averageTokens: number
    byComponent: Record<string, { tokens: number; cost: number; count: number }>
  }> {
    const logs = await prisma.marketingHubAiUsageLog.findMany({
      where: {
        tenantId: ctx.tenantId,
        timestamp: {
          gte: startDate,
          lte: endDate,
        },
      },
    })

    const stats = {
      totalTokens: 0,
      totalCost: 0,
      requestCount: logs.length,
      averageTokens: 0,
      byComponent: {} as Record<string, { tokens: number; cost: number; count: number }>,
    }

    for (const log of logs) {
      const totalTokens = log.inputTokens + log.outputTokens
      const cost = Number(log.estimatedCost)

      stats.totalTokens += totalTokens
      stats.totalCost += cost

      if (!stats.byComponent[log.component]) {
        stats.byComponent[log.component] = { tokens: 0, cost: 0, count: 0 }
      }

      stats.byComponent[log.component].tokens += totalTokens
      stats.byComponent[log.component].cost += cost
      stats.byComponent[log.component].count++
    }

    stats.averageTokens = logs.length > 0 ? stats.totalTokens / logs.length : 0

    return stats
  }

  /**
   * Check circuit breaker status
   */
  getCircuitStatus(): {
    claude: ReturnType<CircuitBreaker['getMetrics']>
  } {
    return {
      claude: this.claudeCircuitBreaker.getMetrics(),
    }
  }

  /**
   * Check if AI is available
   */
  isAvailable(): boolean {
    return this.claudeClient !== null
  }
}

// Export singleton instance
export const aiClient = new AIClient()
