/**
 * Research Controller
 * Handles HTTP requests for research agent management
 */

import type { FastifyRequest, FastifyReply } from 'fastify'
import { researchOrchestrator } from './research.orchestrator.js'
import { researchService } from './research.service.js'
import { marketService } from './market.service.js'
import { success, badRequest, notFound } from '../../../../utils/response.js'
import type { TenantContext } from '../services/base.service.js'

export class ResearchController {
  /**
   * GET /marketing-hub/research/agents
   * List all available research agents
   */
  async listAgents(request: FastifyRequest, reply: FastifyReply) {
    const agents = researchOrchestrator.getAvailableAgents()
    return success(reply, { agents })
  }

  /**
   * GET /marketing-hub/research/agents/:agentId
   * Get specific agent metadata
   */
  async getAgent(request: FastifyRequest<{ Params: { agentId: string } }>, reply: FastifyReply) {
    const { agentId } = request.params

    try {
      const agent = researchOrchestrator.getAgentMetadata(agentId)
      return success(reply, { agent })
    } catch (error) {
      return notFound(reply, (error as Error).message)
    }
  }

  /**
   * POST /marketing-hub/research/agents/:agentId/run
   * Trigger an agent run
   */
  async runAgent(
    request: FastifyRequest<{
      Params: { agentId: string }
      Body: { params?: Record<string, unknown> }
    }>,
    reply: FastifyReply
  ) {
    const ctx = this.getContext(request)
    const { agentId } = request.params
    const { params } = request.body || {}

    try {
      const runId = await researchOrchestrator.triggerAgentRun(ctx, agentId, params, false)
      return success(reply, {
        runId,
        message: 'Agent run queued',
        status: 'pending',
      })
    } catch (error) {
      return badRequest(reply, (error as Error).message)
    }
  }

  /**
   * POST /marketing-hub/research/run-all
   * Trigger all enabled agents
   */
  async runAllAgents(request: FastifyRequest, reply: FastifyReply) {
    const ctx = this.getContext(request)

    const runIds = await researchOrchestrator.runAllAgents(ctx)

    return success(reply, {
      runIds,
      count: runIds.length,
      message: `${runIds.length} agent runs queued`,
    })
  }

  /**
   * GET /marketing-hub/research/runs/:runId
   * Get run status and results
   */
  async getRun(request: FastifyRequest<{ Params: { runId: string } }>, reply: FastifyReply) {
    const ctx = this.getContext(request)
    const { runId } = request.params

    const run = await researchService.getRunByRunId(ctx, runId)

    if (!run) {
      return notFound(reply, 'Run not found')
    }

    return success(reply, { run })
  }

  /**
   * GET /marketing-hub/research/agents/:agentId/runs
   * Get run history for specific agent
   */
  async getAgentRuns(
    request: FastifyRequest<{
      Params: { agentId: string }
      Querystring: { limit?: string }
    }>,
    reply: FastifyReply
  ) {
    const ctx = this.getContext(request)
    const { agentId } = request.params
    const limit = request.query.limit ? parseInt(request.query.limit) : 50

    const runs = await researchService.getRunHistory(ctx, agentId, limit)

    return success(reply, {
      runs,
      count: runs.length,
    })
  }

  /**
   * GET /marketing-hub/research/runs
   * Get all runs (across all agents)
   */
  async getAllRuns(
    request: FastifyRequest<{
      Querystring: { limit?: string }
    }>,
    reply: FastifyReply
  ) {
    const ctx = this.getContext(request)
    const limit = request.query.limit ? parseInt(request.query.limit) : 50

    const runs = await researchService.getRunHistory(ctx, undefined, limit)

    return success(reply, {
      runs,
      count: runs.length,
    })
  }

  /**
   * GET /marketing-hub/research/stats
   * Get research statistics
   */
  async getStats(
    request: FastifyRequest<{
      Querystring: { agentId?: string }
    }>,
    reply: FastifyReply
  ) {
    const ctx = this.getContext(request)
    const { agentId } = request.query

    const stats = await researchService.getRunStats(ctx, agentId)

    return success(reply, { stats })
  }

  // ============================================
  // MARKET INTELLIGENCE ENDPOINTS
  // ============================================

  /**
   * GET /marketing-hub/research/market/vehicles/:vehicleId/comparison
   * Get latest market comparison for a vehicle
   */
  async getVehicleComparison(request: FastifyRequest<{ Params: { vehicleId: string } }>, reply: FastifyReply) {
    const ctx = this.getContext(request)
    const { vehicleId } = request.params

    const comparison = await marketService.getVehicleComparison(ctx, vehicleId)

    if (!comparison) {
      return success(reply, {
        comparison: null,
        message: 'No market comparison available. Run the Market Intelligence agent to generate one.',
      })
    }

    return success(reply, { comparison })
  }

  /**
   * GET /marketing-hub/research/market/vehicles/:vehicleId/comparison/history
   * Get market comparison history for a vehicle
   */
  async getVehicleComparisonHistory(
    request: FastifyRequest<{
      Params: { vehicleId: string }
      Querystring: { limit?: string }
    }>,
    reply: FastifyReply
  ) {
    const ctx = this.getContext(request)
    const { vehicleId } = request.params
    const limit = request.query.limit ? parseInt(request.query.limit) : 10

    const history = await marketService.getVehicleComparisonHistory(ctx, vehicleId, limit)

    return success(reply, {
      history,
      count: history.length,
    })
  }

  /**
   * POST /marketing-hub/research/market/vehicles/:vehicleId/scan
   * Trigger a market scan for a specific vehicle
   */
  async scanVehicle(request: FastifyRequest<{ Params: { vehicleId: string } }>, reply: FastifyReply) {
    const ctx = this.getContext(request)
    const { vehicleId } = request.params

    try {
      const comparison = await marketService.scanVehicle(ctx, vehicleId)

      if (!comparison) {
        return success(reply, {
          comparison: null,
          message: 'No comparable listings found in the market.',
        })
      }

      return success(reply, {
        comparison,
        message: 'Market scan completed successfully.',
      })
    } catch (error) {
      return badRequest(reply, (error as Error).message)
    }
  }

  /**
   * GET /marketing-hub/research/market/stats
   * Get market intelligence statistics
   */
  async getMarketStats(request: FastifyRequest, reply: FastifyReply) {
    const ctx = this.getContext(request)

    const stats = await marketService.getMarketStats(ctx)

    return success(reply, { stats })
  }

  /**
   * Extract tenant context from request
   */
  private getContext(request: FastifyRequest): TenantContext {
    const tenant = (request as any).tenant
    const user = (request as any).user
    const branchId = (request as any).branchId

    if (!tenant?.id) {
      throw new Error('Tenant context not available - authentication may have failed')
    }

    return {
      tenantId: tenant.id,
      branchId,
      userId: user?.id,
      isCorporate: (request as any).isCorporate,
    }
  }
}
