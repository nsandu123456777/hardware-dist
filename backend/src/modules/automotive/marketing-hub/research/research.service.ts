/**
 * Research Service
 *
 * Manages research agent run history and status:
 * - Tracks agent runs
 * - Stores run results
 * - Provides run history and statistics
 */

import type { TenantContext } from '../services/base.service.js';
import { BaseService } from '../services/base.service.js'
import { auditService } from '../services/audit.service.js'
import type { ResearchAgentResult } from './agents/base.agent.js'

export interface AgentRun {
  id: string
  runId: string
  agentId: string
  agentName: string
  tenantId: string
  branchId: string | null
  userId: string | null
  status: 'pending' | 'running' | 'completed' | 'failed'
  insightsGenerated: number
  itemsAnalyzed: number
  duration: number | null
  error: string | null
  metadata: any
  createdAt: Date
  completedAt: Date | null
}

/**
 * Service for tracking research agent runs
 */
export class ResearchService extends BaseService {
  constructor() {
    super('ResearchService')
  }

  /**
   * Create a new agent run record
   */
  async createRun(ctx: TenantContext, agentId: string, agentName: string, runId: string): Promise<AgentRun> {
    this.logStart('createRun', ctx, { agentId, runId })

    const run = await this.prisma.marketingHubAgentRun.create({
      data: {
        runId,
        tenantId: ctx.tenantId,
        branchId: ctx.branchId ?? null,
        userId: ctx.userId ?? null,
        agentId,
        agentName,
        status: 'pending',
        insightsGenerated: 0,
        itemsAnalyzed: 0,
        metadata: {},
      },
    })

    await auditService.log(ctx, {
      entityType: 'agent_run',
      entityId: run.id,
      action: 'create',
      metadata: { agentId, runId },
    })

    this.logSuccess('createRun', ctx, { runId })

    return this.mapRun(run)
  }

  /**
   * Update run status
   */
  async updateRunStatus(runId: string, status: 'running' | 'completed' | 'failed', error?: string): Promise<void> {
    this.logger.debug({ runId, status }, 'Updating run status')

    await this.prisma.marketingHubAgentRun.updateMany({
      where: { runId },
      data: {
        status,
        ...(status === 'completed' || status === 'failed' ? { completedAt: new Date() } : {}),
        ...(error ? { error } : {}),
      },
    })
  }

  /**
   * Record agent run results
   */
  async recordRunResult(runId: string, result: ResearchAgentResult): Promise<void> {
    this.logger.info(
      {
        runId,
        agentId: result.agentId,
        insightsGenerated: result.insights.length,
      },
      'Recording agent run result'
    )

    await this.prisma.marketingHubAgentRun.updateMany({
      where: { runId },
      data: {
        status: result.metadata.errors ? 'failed' : 'completed',
        insightsGenerated: result.insights.length,
        itemsAnalyzed: result.metadata.itemsAnalyzed,
        duration: result.metadata.duration,
        completedAt: new Date(),
        error: result.metadata.errors?.[0] || null,
        metadata: result.metadata,
      },
    })
  }

  /**
   * Get agent run by run ID
   */
  async getRunByRunId(ctx: TenantContext, runId: string): Promise<AgentRun | null> {
    const run = await this.prisma.marketingHubAgentRun.findFirst({
      where: {
        runId,
        tenantId: ctx.tenantId,
      },
    })

    return run ? this.mapRun(run) : null
  }

  /**
   * Get agent run history
   */
  async getRunHistory(ctx: TenantContext, agentId?: string, limit: number = 50): Promise<AgentRun[]> {
    const where: any = {
      tenantId: ctx.tenantId,
    }

    if (agentId) {
      where.agentId = agentId
    }

    if (ctx.branchId) {
      where.OR = [{ branchId: ctx.branchId }, { branchId: null }]
    }

    const runs = await this.prisma.marketingHubAgentRun.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: limit,
    })

    return runs.map(this.mapRun)
  }

  /**
   * Get agent run statistics
   */
  async getRunStats(
    ctx: TenantContext,
    agentId?: string
  ): Promise<{
    totalRuns: number
    completedRuns: number
    failedRuns: number
    totalInsights: number
    avgDuration: number
    avgInsightsPerRun: number
  }> {
    const where: any = {
      tenantId: ctx.tenantId,
    }

    if (agentId) {
      where.agentId = agentId
    }

    if (ctx.branchId) {
      where.OR = [{ branchId: ctx.branchId }, { branchId: null }]
    }

    const runs = await this.prisma.marketingHubAgentRun.findMany({
      where,
    })

    const completedRuns = runs.filter((r) => r.status === 'completed')
    const failedRuns = runs.filter((r) => r.status === 'failed')

    const totalInsights = completedRuns.reduce((sum, r) => sum + r.insightsGenerated, 0)
    const totalDuration = completedRuns.reduce((sum, r) => sum + (r.duration || 0), 0)

    return {
      totalRuns: runs.length,
      completedRuns: completedRuns.length,
      failedRuns: failedRuns.length,
      totalInsights,
      avgDuration: completedRuns.length > 0 ? totalDuration / completedRuns.length : 0,
      avgInsightsPerRun: completedRuns.length > 0 ? totalInsights / completedRuns.length : 0,
    }
  }

  /**
   * Map database record to AgentRun
   */
  private mapRun(run: any): AgentRun {
    return {
      id: run.id,
      runId: run.runId,
      agentId: run.agentId,
      agentName: run.agentName,
      tenantId: run.tenantId,
      branchId: run.branchId,
      userId: run.userId,
      status: run.status,
      insightsGenerated: run.insightsGenerated,
      itemsAnalyzed: run.itemsAnalyzed,
      duration: run.duration,
      error: run.error,
      metadata: run.metadata,
      createdAt: run.createdAt,
      completedAt: run.completedAt,
    }
  }
}

// Export singleton instance
export const researchService = new ResearchService()
