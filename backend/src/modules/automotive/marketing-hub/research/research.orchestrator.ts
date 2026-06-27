/**
 * Research Orchestrator
 *
 * Manages research agent scheduling and execution:
 * - Schedules agent runs based on cron expressions
 * - Triggers agent runs (on-demand or scheduled)
 * - Coordinates agent execution via queue (or synchronous if no Redis)
 * - Tracks run status and history
 */

import type { TenantContext } from '../services/base.service.js';
import { BaseService } from '../services/base.service.js'
import { getAgent, getAllAgents } from './agents/index.js'
import { researchService } from './research.service.js'
import { insightService } from '../insights/insight.service.js'
import { v4 as uuidv4 } from 'uuid'

/**
 * Orchestrator for managing research agent runs
 */
export class ResearchOrchestrator extends BaseService {
  constructor() {
    super('ResearchOrchestrator')
  }

  /**
   * Trigger an agent run (runs synchronously - no queue dependency)
   * @param ctx - Tenant context
   * @param agentId - Agent to run
   * @param params - Optional parameters
   * @param scheduled - Whether this is a scheduled run
   * @returns Run ID for tracking
   */
  async triggerAgentRun(
    ctx: TenantContext,
    agentId: string,
    params?: Record<string, unknown>,
    scheduled: boolean = false
  ): Promise<string> {
    this.logStart('triggerAgentRun', ctx, { agentId, scheduled })

    // Validate agent exists
    const agent = getAgent(agentId)
    if (!agent) {
      throw new Error(`Agent not found: ${agentId}`)
    }

    // Generate run ID
    const runId = uuidv4()
    const agentMetadata = agent.getMetadata()

    try {
      // Create run record
      await researchService.createRun(ctx, agentId, agentMetadata.name, runId)

      // Update status to running
      await researchService.updateRunStatus(runId, 'running')

      // Execute agent directly (synchronous)
      const result = await agent.run(ctx, runId, params)

      // Record run result
      await researchService.recordRunResult(runId, result)

      // Create insights from results
      let insightsCreated = 0
      let insightsSkipped = 0
      for (const generatedInsight of result.insights) {
        try {
          const insight = await insightService.createInsight(ctx, generatedInsight)
          if (insight) {
            insightsCreated++
            this.logger.debug(
              {
                tenantId: ctx.tenantId,
                insightId: insight.id,
                insightType: insight.type,
                targetId: insight.targetId,
              },
              'Insight created successfully'
            )
          } else {
            insightsSkipped++
            this.logger.debug(
              {
                tenantId: ctx.tenantId,
                insightType: generatedInsight.type,
                targetId: generatedInsight.targetId,
              },
              'Insight skipped (duplicate)'
            )
          }
        } catch (error) {
          this.logger.error(
            {
              err: error,
              tenantId: ctx.tenantId,
              agentId,
              runId,
              insightType: generatedInsight.type,
            },
            'Failed to create insight from agent result'
          )
        }
      }

      this.logSuccess('triggerAgentRun', ctx, {
        agentId,
        runId,
        scheduled,
        insightsGenerated: result.insights.length,
        insightsCreated,
        insightsSkipped,
      })

      return runId
    } catch (error) {
      const err = error as Error

      // Update run status to failed
      await researchService.updateRunStatus(runId, 'failed', err.message)

      this.logError('triggerAgentRun', ctx, err, { agentId, runId })
      throw err
    }
  }

  /**
   * Run all enabled agents for a tenant
   * Used by scheduled jobs
   */
  async runAllAgents(ctx: TenantContext): Promise<string[]> {
    this.logStart('runAllAgents', ctx)

    const agents = getAllAgents()
    const runIds: string[] = []

    for (const agent of agents) {
      try {
        const runId = await this.triggerAgentRun(
          ctx,
          agent.getMetadata().id,
          undefined,
          true // Scheduled run
        )
        runIds.push(runId)
      } catch (error) {
        this.logError('runAllAgents', ctx, error as Error, {
          agentId: agent.getMetadata().id,
        })
        // Continue with other agents even if one fails
      }
    }

    this.logSuccess('runAllAgents', ctx, { agentsTriggered: runIds.length })

    return runIds
  }

  /**
   * Get all available agents
   */
  getAvailableAgents() {
    return getAllAgents().map((agent) => agent.getMetadata())
  }

  /**
   * Get specific agent metadata
   */
  getAgentMetadata(agentId: string) {
    const agent = getAgent(agentId)
    if (!agent) {
      throw new Error(`Agent not found: ${agentId}`)
    }
    return agent.getMetadata()
  }
}

// Export singleton instance
export const researchOrchestrator = new ResearchOrchestrator()
