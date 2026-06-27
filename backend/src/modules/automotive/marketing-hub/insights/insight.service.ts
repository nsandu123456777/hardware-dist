/**
 * Insight Service
 *
 * Manages marketing insights:
 * - CRUD operations
 * - Deduplication
 * - Priority scoring
 * - Expiration handling
 * - Action tracking
 */

import { Prisma } from '../../../../generated/prisma/client.js'
import type { TenantContext } from '../services/base.service.js';
import { BaseService } from '../services/base.service.js'
import { auditService } from '../services/audit.service.js'
import { findDuplicate, mergeInsights, type ExistingInsight } from './deduplication.js'
import { calculatePriorityScore, applyTimeDecay, shouldExpire } from './scoring.js'
import type { GeneratedInsight } from '../research/agents/base.agent.js'
import type { InsightFilter, UpdateInsightInput, InsightStatus, InsightPriority } from './insight.schema.js'

export interface Insight {
  id: string
  tenantId: string
  branchId: string | null
  type: string
  priority: string
  status: string
  targetType: string
  targetId: string | null
  title: string
  description: string
  reasoning: string | null
  confidence: number
  suggestedAction: any
  sourceAgentId: string
  sourceRunId: string | null
  dataPoints: any
  priorityScore?: number
  createdAt: Date
  reviewedAt: Date | null
  reviewedBy: string | null
  actionedAt: Date | null
  expiresAt: Date | null
}

/**
 * Service for managing marketing insights
 */
export class InsightService extends BaseService {
  constructor() {
    super('InsightService')
  }

  /**
   * Create insight from research agent result
   * Includes deduplication check
   */
  async createInsight(ctx: TenantContext, generatedInsight: GeneratedInsight): Promise<Insight | null> {
    this.logStart('createInsight', ctx, { type: generatedInsight.type })

    // Check for duplicates in last 24 hours
    const recentInsights = await this.getRecentInsights(
      ctx,
      generatedInsight.type,
      generatedInsight.targetType,
      generatedInsight.targetId || undefined
    )

    const duplicateId = findDuplicate(generatedInsight, recentInsights)

    if (duplicateId) {
      const merge = mergeInsights(generatedInsight, duplicateId)
      this.logger.info(
        {
          tenantId: ctx.tenantId,
          type: generatedInsight.type,
          action: merge.action,
          reason: merge.reason,
        },
        'Duplicate insight detected'
      )

      if (merge.action === 'skip') {
        return null // Skip creating duplicate
      }
    }

    // Calculate priority score
    const priorityScore = calculatePriorityScore(generatedInsight)

    // Calculate expiration (if applicable)
    const expiresAt = this.calculateExpiration(generatedInsight)

    // Create insight
    const insight = await this.prisma.marketingHubInsight.create({
      data: {
        tenantId: ctx.tenantId,
        branchId: ctx.branchId ?? null,
        type: generatedInsight.type,
        priority: generatedInsight.priority,
        status: 'new',
        targetType: generatedInsight.targetType,
        targetId: generatedInsight.targetId ?? null,
        title: generatedInsight.title,
        description: generatedInsight.description,
        reasoning: generatedInsight.reasoning ?? null,
        confidence: generatedInsight.confidence,
        suggestedAction: generatedInsight.suggestedAction
          ? (generatedInsight.suggestedAction as Prisma.InputJsonValue)
          : Prisma.JsonNull,
        sourceAgentId: generatedInsight.sourceAgentId || 'unknown',
        sourceRunId: generatedInsight.sourceRunId || null,
        dataPoints: generatedInsight.dataPoints as unknown as Prisma.InputJsonValue,
        expiresAt: expiresAt ?? null,
      },
    })

    await auditService.log(ctx, {
      entityType: 'insight',
      entityId: insight.id,
      action: 'create',
      metadata: {
        type: insight.type,
        priority: insight.priority,
        targetType: insight.targetType,
        targetId: insight.targetId,
        sourceAgentId: insight.sourceAgentId,
      },
    })

    this.logSuccess('createInsight', ctx, {
      insightId: insight.id,
      type: insight.type,
    })

    return this.mapInsight(insight, priorityScore)
  }

  /**
   * Get insight by ID
   */
  async getById(ctx: TenantContext, id: string): Promise<Insight | null> {
    const insight = await this.prisma.marketingHubInsight.findFirst({
      where: {
        id,
        tenantId: ctx.tenantId,
        deletedAt: null,
        ...this.branchAccessFilter(ctx),
      },
    })

    if (!insight) {
      return null
    }

    const priorityScore = calculatePriorityScore(insight as any)
    return this.mapInsight(insight, priorityScore)
  }

  /**
   * List insights with filtering
   */
  async list(ctx: TenantContext, filter: InsightFilter): Promise<{ insights: Insight[]; total: number }> {
    const where: any = {
      tenantId: ctx.tenantId,
      deletedAt: null,
      ...this.branchAccessFilter(ctx),
    }

    // Apply filters
    if (filter.type) {
      where.type = filter.type
    }

    if (filter.priority) {
      where.priority = filter.priority
    }

    if (filter.status) {
      where.status = filter.status
    }

    if (filter.targetType) {
      where.targetType = filter.targetType
    }

    if (filter.targetId) {
      where.targetId = filter.targetId
    }

    if (filter.sourceAgentId) {
      where.sourceAgentId = filter.sourceAgentId
    }

    if (filter.createdAfter) {
      where.createdAt = { ...where.createdAt, gte: new Date(filter.createdAfter) }
    }

    if (filter.createdBefore) {
      where.createdAt = { ...where.createdAt, lte: new Date(filter.createdBefore) }
    }

    // Get total count
    const total = await this.prisma.marketingHubInsight.count({ where })

    // Get insights
    const insights = await this.prisma.marketingHubInsight.findMany({
      where,
      orderBy: [{ priority: 'desc' }, { createdAt: 'desc' }],
      skip: filter.offset || 0,
      take: filter.limit || 50,
    })

    return {
      insights: insights.map((i) => {
        const score = calculatePriorityScore(i as any)
        return this.mapInsight(i, score)
      }),
      total,
    }
  }

  /**
   * Update insight
   */
  async update(ctx: TenantContext, id: string, updates: UpdateInsightInput): Promise<Insight> {
    this.logStart('updateInsight', ctx, { insightId: id })

    const existing = await this.prisma.marketingHubInsight.findFirst({
      where: {
        id,
        tenantId: ctx.tenantId,
        deletedAt: null,
      },
    })

    if (!existing) {
      throw new Error('Insight not found')
    }

    const insight = await this.prisma.marketingHubInsight.update({
      where: { id },
      data: {
        ...updates,
      },
    })

    await auditService.log(ctx, {
      entityType: 'insight',
      entityId: id,
      action: 'update',
      metadata: { updated: Object.keys(updates) },
    })

    this.logSuccess('updateInsight', ctx, { insightId: id })

    const score = calculatePriorityScore(insight as any)
    return this.mapInsight(insight, score)
  }

  /**
   * Mark insight as reviewed
   */
  async review(ctx: TenantContext, id: string): Promise<Insight> {
    return this.update(ctx, id, {
      status: 'reviewed',
      reviewedAt: new Date(),
      reviewedBy: ctx.userId,
    })
  }

  /**
   * Mark insight as actioned
   */
  async action(ctx: TenantContext, id: string): Promise<Insight> {
    return this.update(ctx, id, {
      status: 'actioned',
      actionedAt: new Date(),
    })
  }

  /**
   * Dismiss insight
   */
  async dismiss(ctx: TenantContext, id: string): Promise<Insight> {
    return this.update(ctx, id, {
      status: 'dismissed',
      reviewedAt: new Date(),
      reviewedBy: ctx.userId,
    })
  }

  /**
   * Delete insight (soft delete)
   */
  async delete(ctx: TenantContext, id: string): Promise<void> {
    this.logStart('deleteInsight', ctx, { insightId: id })

    await this.prisma.marketingHubInsight.update({
      where: { id },
      data: { deletedAt: new Date() },
    })

    await auditService.log(ctx, {
      entityType: 'insight',
      entityId: id,
      action: 'delete',
    })

    this.logSuccess('deleteInsight', ctx, { insightId: id })
  }

  /**
   * Get insight statistics
   */
  async getStats(ctx: TenantContext): Promise<{
    total: number
    byStatus: Record<InsightStatus, number>
    byPriority: Record<InsightPriority, number>
    byType: Record<string, number>
  }> {
    const where = {
      tenantId: ctx.tenantId,
      deletedAt: null,
      ...this.branchAccessFilter(ctx),
    }

    const insights = await this.prisma.marketingHubInsight.findMany({
      where,
      select: {
        status: true,
        priority: true,
        type: true,
      },
    })

    const byStatus: Record<string, number> = {}
    const byPriority: Record<string, number> = {}
    const byType: Record<string, number> = {}

    for (const insight of insights) {
      byStatus[insight.status] = (byStatus[insight.status] || 0) + 1
      byPriority[insight.priority] = (byPriority[insight.priority] || 0) + 1
      byType[insight.type] = (byType[insight.type] || 0) + 1
    }

    return {
      total: insights.length,
      byStatus: byStatus as any,
      byPriority: byPriority as any,
      byType,
    }
  }

  /**
   * Expire old insights (background job)
   */
  async expireOldInsights(ctx: TenantContext): Promise<number> {
    const insights = await this.prisma.marketingHubInsight.findMany({
      where: {
        tenantId: ctx.tenantId,
        deletedAt: null,
        status: { in: ['new', 'reviewed'] },
      },
      select: {
        id: true,
        type: true,
        createdAt: true,
        status: true,
      },
    })

    let expiredCount = 0

    for (const insight of insights) {
      if (shouldExpire(insight)) {
        await this.update(ctx, insight.id, { status: 'expired' })
        expiredCount++
      }
    }

    this.logger.info(
      {
        tenantId: ctx.tenantId,
        expiredCount,
      },
      'Expired old insights'
    )

    return expiredCount
  }

  /**
   * Get recent insights for deduplication
   */
  private async getRecentInsights(
    ctx: TenantContext,
    type: string,
    targetType: string,
    targetId?: string
  ): Promise<ExistingInsight[]> {
    const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000)

    const insights = await this.prisma.marketingHubInsight.findMany({
      where: {
        tenantId: ctx.tenantId,
        type,
        targetType,
        targetId: targetId ?? null,
        createdAt: { gte: twentyFourHoursAgo },
        deletedAt: null,
      },
      select: {
        id: true,
        type: true,
        targetType: true,
        targetId: true,
        title: true,
        description: true,
        createdAt: true,
      },
      take: 20,
    })

    return insights
  }

  /**
   * Calculate expiration date based on insight type
   */
  private calculateExpiration(insight: GeneratedInsight): Date | null {
    // For now, set expiration to 30 days from creation
    // In production, this would vary by type
    return new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
  }

  /**
   * Map database record to Insight
   */
  private mapInsight(insight: any, priorityScore?: number): Insight {
    return {
      id: insight.id,
      tenantId: insight.tenantId,
      branchId: insight.branchId,
      type: insight.type,
      priority: insight.priority,
      status: insight.status,
      targetType: insight.targetType,
      targetId: insight.targetId,
      title: insight.title,
      description: insight.description,
      reasoning: insight.reasoning,
      confidence: insight.confidence,
      suggestedAction: insight.suggestedAction,
      sourceAgentId: insight.sourceAgentId,
      sourceRunId: insight.sourceRunId,
      dataPoints: insight.dataPoints,
      priorityScore,
      createdAt: insight.createdAt,
      reviewedAt: insight.reviewedAt,
      reviewedBy: insight.reviewedBy,
      actionedAt: insight.actionedAt,
      expiresAt: insight.expiresAt,
    }
  }
}

// Export singleton instance
export const insightService = new InsightService()
