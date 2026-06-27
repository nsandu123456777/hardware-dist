/**
 * Research Agent Processor
 *
 * Processes research agent run jobs:
 * - Executes agent analysis
 * - Generates insights
 * - Stores results
 * - Handles errors and retries
 */

import type { Job } from 'bullmq'
import { BaseProcessor } from './base.processor.js'
import { QUEUE_NAMES, JOB_TYPES } from '../queue.config.js'
import type { RunResearchAgentJob, JobResult } from '../queue.types.js'
import { getAgent } from '../../research/agents/index.js'
import { researchService } from '../../research/research.service.js'
import { insightService } from '../../insights/insight.service.js'
import { logger } from '../../../../../utils/logger.js'

/**
 * Processor for research agent run jobs
 */
export class ResearchAgentProcessor extends BaseProcessor<RunResearchAgentJob> {
  constructor() {
    super(
      QUEUE_NAMES.LOW_PRIORITY, // Research is background work
      JOB_TYPES.RUN_RESEARCH_AGENT,
      3 // Process 3 agents concurrently
    )
  }

  /**
   * Process a research agent run job
   */
  protected async process(data: RunResearchAgentJob, job: Job<RunResearchAgentJob>): Promise<JobResult> {
    const { tenantId, branchId, userId, agentId, runId, params } = data

    logger.info(
      {
        jobId: job.id,
        tenantId,
        agentId,
        runId,
      },
      'Processing research agent run'
    )

    // Get the agent
    const agent = getAgent(agentId)
    if (!agent) {
      throw new Error(`Agent not found: ${agentId}`)
    }

    const ctx = {
      tenantId,
      branchId,
      userId,
    }

    try {
      // Create run record
      const agentMetadata = agent.getMetadata()
      await researchService.createRun(ctx, agentId, agentMetadata.name, runId)

      // Update status to running
      await researchService.updateRunStatus(runId, 'running')

      // Execute agent
      const result = await agent.run(ctx, runId, params)

      // Record run result
      await researchService.recordRunResult(runId, result)

      // Create insights from results
      let insightsCreated = 0
      for (const generatedInsight of result.insights) {
        try {
          const insight = await insightService.createInsight(ctx, generatedInsight)
          if (insight) {
            insightsCreated++
          }
        } catch (error) {
          logger.error(
            {
              err: error,
              tenantId,
              agentId,
              runId,
              insightType: generatedInsight.type,
            },
            'Failed to create insight from agent result'
          )
          // Continue processing other insights
        }
      }

      logger.info(
        {
          jobId: job.id,
          tenantId,
          agentId,
          runId,
          insightsGenerated: result.insights.length,
          insightsCreated,
        },
        'Research agent run completed'
      )

      return {
        success: true,
        message: `Agent run completed: ${insightsCreated} insights created`,
        data: {
          runId,
          agentId,
          insightsGenerated: result.insights.length,
          insightsCreated,
          duration: result.metadata.duration,
        },
      }
    } catch (error) {
      const err = error as Error

      // Update run status to failed
      await researchService.updateRunStatus(runId, 'failed', err.message)

      logger.error(
        {
          err,
          jobId: job.id,
          tenantId,
          agentId,
          runId,
        },
        'Research agent run failed'
      )

      return {
        success: false,
        error: {
          code: 'AGENT_RUN_FAILED',
          message: err.message,
          details: { agentId, runId },
        },
      }
    }
  }
}

// Create and export processor instance
export const researchAgentProcessor = new ResearchAgentProcessor()
