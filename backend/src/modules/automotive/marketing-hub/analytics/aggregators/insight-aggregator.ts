/**
 * Insight Aggregator
 * Aggregate insight generation and AI usage metrics
 */

import { prisma } from '../../../../../config/database.js'
import { Prisma } from '../../../../../generated/prisma/client.js'

import type { TenantContext } from '../../services/base.service.js'
import type { DateRange, Granularity } from '../analytics.schema.js'
import { generateTimeBuckets, truncateToGranularity } from './time-series.js'

export interface InsightMetrics {
  total: number
  pending: number
  approved: number
  rejected: number
  implemented: number
  byType: Record<string, number>
  approvalRate: number
  implementationRate: number
}

export interface AIUsageMetrics {
  totalRequests: number
  totalTokens: number
  totalCostUsd: number
  avgLatencyMs: number
  successRate: number
  byComponent: Record<
    string,
    {
      requests: number
      tokens: number
      cost: number
      avgLatencyMs: number
    }
  >
  byModel: Record<
    string,
    {
      requests: number
      tokens: number
      cost: number
    }
  >
}

export interface InsightByType {
  type: string
  count: number
  approved: number
  implemented: number
  approvalRate: number
}

/**
 * Insight metrics aggregator
 */
export class InsightAggregator {
  /**
   * Get insight generation metrics
   */
  async getMetrics(dateRange: DateRange, ctx: TenantContext): Promise<InsightMetrics> {
    const insights = await prisma.marketingHubInsight.findMany({
      where: {
        tenantId: ctx.tenantId,
        ...(ctx.branchId ? { branchId: ctx.branchId } : {}),
        createdAt: {
          gte: new Date(dateRange.start),
          lte: new Date(dateRange.end),
        },
      },
      select: {
        id: true,
        type: true,
        status: true,
      },
    })

    const total = insights.length
    const pending = insights.filter((i) => i.status === 'pending').length
    const approved = insights.filter((i) => i.status === 'approved').length
    const rejected = insights.filter((i) => i.status === 'rejected').length
    const implemented = insights.filter((i) => i.status === 'implemented').length

    // Group by type
    const byType: Record<string, number> = {}
    for (const insight of insights) {
      byType[insight.type] = (byType[insight.type] || 0) + 1
    }

    return {
      total,
      pending,
      approved,
      rejected,
      implemented,
      byType,
      approvalRate: total > 0 ? ((approved + implemented) / total) * 100 : 0,
      implementationRate: approved > 0 ? (implemented / approved) * 100 : 0,
    }
  }

  /**
   * Get AI usage metrics
   */
  async getAIUsageMetrics(dateRange: DateRange, ctx: TenantContext): Promise<AIUsageMetrics> {
    const logs = await prisma.marketingHubAiUsageLog.findMany({
      where: {
        tenantId: ctx.tenantId,
        ...(ctx.branchId ? { branchId: ctx.branchId } : {}),
        timestamp: {
          gte: new Date(dateRange.start),
          lte: new Date(dateRange.end),
        },
      },
      select: {
        id: true,
        component: true,
        model: true,
        inputTokens: true,
        outputTokens: true,
        estimatedCost: true,
        latencyMs: true,
        success: true,
      },
    })

    const totalRequests = logs.length
    let totalTokens = 0
    let totalCostUsd = 0
    let totalLatency = 0
    let successCount = 0

    const byComponent: Record<
      string,
      { requests: number; tokens: number; cost: number; avgLatencyMs: number; totalLatency: number }
    > = {}
    const byModel: Record<string, { requests: number; tokens: number; cost: number }> = {}

    for (const log of logs) {
      const tokens = (log.inputTokens || 0) + (log.outputTokens || 0)
      const cost =
        log.estimatedCost instanceof Prisma.Decimal ? log.estimatedCost.toNumber() : Number(log.estimatedCost || 0)

      totalTokens += tokens
      totalCostUsd += cost
      totalLatency += log.latencyMs || 0
      if (log.success) successCount++

      // By component
      if (!byComponent[log.component]) {
        byComponent[log.component] = { requests: 0, tokens: 0, cost: 0, avgLatencyMs: 0, totalLatency: 0 }
      }
      byComponent[log.component].requests++
      byComponent[log.component].tokens += tokens
      byComponent[log.component].cost += cost
      byComponent[log.component].totalLatency += log.latencyMs || 0

      // By model
      if (!byModel[log.model]) {
        byModel[log.model] = { requests: 0, tokens: 0, cost: 0 }
      }
      byModel[log.model].requests++
      byModel[log.model].tokens += tokens
      byModel[log.model].cost += cost
    }

    // Calculate averages
    const avgLatencyMs = totalRequests > 0 ? totalLatency / totalRequests : 0

    for (const comp of Object.keys(byComponent)) {
      byComponent[comp].avgLatencyMs =
        byComponent[comp].requests > 0 ? byComponent[comp].totalLatency / byComponent[comp].requests : 0
      delete (byComponent[comp] as any).totalLatency
    }

    return {
      totalRequests,
      totalTokens,
      totalCostUsd,
      avgLatencyMs,
      successRate: totalRequests > 0 ? (successCount / totalRequests) * 100 : 0,
      byComponent,
      byModel,
    }
  }

  /**
   * Get insights grouped by type
   */
  async getByType(dateRange: DateRange, ctx: TenantContext): Promise<InsightByType[]> {
    const results = await prisma.marketingHubInsight.groupBy({
      by: ['type'],
      where: {
        tenantId: ctx.tenantId,
        ...(ctx.branchId ? { branchId: ctx.branchId } : {}),
        createdAt: {
          gte: new Date(dateRange.start),
          lte: new Date(dateRange.end),
        },
      },
      _count: { _all: true },
    })

    const typeMetrics = await Promise.all(
      results.map(async (result) => {
        const [approved, implemented] = await Promise.all([
          prisma.marketingHubInsight.count({
            where: {
              tenantId: ctx.tenantId,
              ...(ctx.branchId ? { branchId: ctx.branchId } : {}),
              type: result.type,
              createdAt: {
                gte: new Date(dateRange.start),
                lte: new Date(dateRange.end),
              },
              status: { in: ['approved', 'implemented'] },
            },
          }),
          prisma.marketingHubInsight.count({
            where: {
              tenantId: ctx.tenantId,
              ...(ctx.branchId ? { branchId: ctx.branchId } : {}),
              type: result.type,
              createdAt: {
                gte: new Date(dateRange.start),
                lte: new Date(dateRange.end),
              },
              status: 'implemented',
            },
          }),
        ])

        const count = result._count._all || 0

        return {
          type: result.type,
          count,
          approved,
          implemented,
          approvalRate: count > 0 ? (approved / count) * 100 : 0,
        }
      })
    )

    return typeMetrics.sort((a, b) => b.count - a.count)
  }

  /**
   * Get AI usage time series
   */
  async getAIUsageTimeSeries(
    dateRange: DateRange,
    ctx: TenantContext,
    granularity: Granularity
  ): Promise<Array<{ period: string; requests: number; tokens: number; cost: number }>> {
    const buckets = generateTimeBuckets(dateRange, granularity)

    const logs = await prisma.marketingHubAiUsageLog.findMany({
      where: {
        tenantId: ctx.tenantId,
        ...(ctx.branchId ? { branchId: ctx.branchId } : {}),
        timestamp: {
          gte: new Date(dateRange.start),
          lte: new Date(dateRange.end),
        },
      },
      select: {
        timestamp: true,
        inputTokens: true,
        outputTokens: true,
        estimatedCost: true,
      },
    })

    // Group by time bucket
    const dataMap = new Map<string, { requests: number; tokens: number; cost: number }>()

    for (const log of logs) {
      const bucketKey = truncateToGranularity(log.timestamp, granularity).toISOString()
      const existing = dataMap.get(bucketKey) || { requests: 0, tokens: 0, cost: 0 }
      existing.requests++
      existing.tokens += (log.inputTokens || 0) + (log.outputTokens || 0)
      const cost =
        log.estimatedCost instanceof Prisma.Decimal ? log.estimatedCost.toNumber() : Number(log.estimatedCost || 0)
      existing.cost += cost
      dataMap.set(bucketKey, existing)
    }

    return buckets.map((bucket) => {
      const key = bucket.toISOString()
      const data = dataMap.get(key) || { requests: 0, tokens: 0, cost: 0 }
      return {
        period: key,
        requests: data.requests,
        tokens: data.tokens,
        cost: data.cost,
      }
    })
  }
}

// Export singleton
export const insightAggregator = new InsightAggregator()
