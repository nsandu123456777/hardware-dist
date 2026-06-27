/**
 * Marketing Workflow Controller
 * Handles HTTP requests for workflow management
 */

import type { FastifyRequest, FastifyReply } from 'fastify'
import { workflowService } from './workflow.service.js'
import { success, badRequest, notFound } from '../../../../utils/response.js'
import {
  CreateWorkflowSchema,
  UpdateWorkflowSchema,
  ListWorkflowsSchema,
  ExecuteWorkflowSchema,
  ListExecutionsSchema,
} from './workflow.schema.js'
import type { TenantContext } from '../services/base.service.js'

export class WorkflowController {
  /**
   * GET /marketing-hub/workflows
   * List workflows with filtering and pagination
   */
  async list(
    request: FastifyRequest<{
      Querystring: Record<string, string>
    }>,
    reply: FastifyReply
  ) {
    const ctx = this.getContext(request)

    // Parse and validate query params
    const parseResult = ListWorkflowsSchema.safeParse(request.query)

    if (!parseResult.success) {
      return badRequest(reply, 'Invalid filters', parseResult.error.format())
    }

    const result = await workflowService.list(ctx, parseResult.data)

    return success(reply, {
      workflows: result.workflows,
      total: result.total,
      pages: result.pages,
      page: parseResult.data.page,
      limit: parseResult.data.limit,
    })
  }

  /**
   * GET /marketing-hub/workflows/:id
   * Get workflow by ID
   */
  async getById(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const ctx = this.getContext(request)
    const { id } = request.params

    const workflow = await workflowService.getById(ctx, id)

    if (!workflow) {
      return notFound(reply, 'Workflow not found')
    }

    return success(reply, { workflow })
  }

  /**
   * POST /marketing-hub/workflows
   * Create a new workflow
   */
  async create(request: FastifyRequest<{ Body: unknown }>, reply: FastifyReply) {
    const ctx = this.getContext(request)

    // Validate request body
    const parseResult = CreateWorkflowSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Invalid workflow data', parseResult.error.format())
    }

    try {
      const workflow = await workflowService.create(ctx, parseResult.data)
      return success(reply, { workflow }, 201)
    } catch (error) {
      return badRequest(reply, (error as Error).message)
    }
  }

  /**
   * PATCH /marketing-hub/workflows/:id
   * Update an existing workflow
   */
  async update(
    request: FastifyRequest<{
      Params: { id: string }
      Body: unknown
    }>,
    reply: FastifyReply
  ) {
    const ctx = this.getContext(request)
    const { id } = request.params

    // Validate request body
    const parseResult = UpdateWorkflowSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Invalid update data', parseResult.error.format())
    }

    try {
      const workflow = await workflowService.update(ctx, id, parseResult.data)
      return success(reply, { workflow })
    } catch (error) {
      return notFound(reply, (error as Error).message)
    }
  }

  /**
   * DELETE /marketing-hub/workflows/:id
   * Delete (archive) a workflow
   */
  async delete(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const ctx = this.getContext(request)
    const { id } = request.params

    try {
      await workflowService.delete(ctx, id)
      return success(reply, { message: 'Workflow deleted' })
    } catch (error) {
      return notFound(reply, (error as Error).message)
    }
  }

  /**
   * POST /marketing-hub/workflows/:id/activate
   * Activate a workflow
   */
  async activate(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const ctx = this.getContext(request)
    const { id } = request.params

    try {
      const workflow = await workflowService.activate(ctx, id)
      return success(reply, { workflow, message: 'Workflow activated' })
    } catch (error) {
      return badRequest(reply, (error as Error).message)
    }
  }

  /**
   * POST /marketing-hub/workflows/:id/pause
   * Pause an active workflow
   */
  async pause(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const ctx = this.getContext(request)
    const { id } = request.params

    try {
      const workflow = await workflowService.pause(ctx, id)
      return success(reply, { workflow, message: 'Workflow paused' })
    } catch (error) {
      return badRequest(reply, (error as Error).message)
    }
  }

  /**
   * POST /marketing-hub/workflows/:id/duplicate
   * Duplicate a workflow
   */
  async duplicate(
    request: FastifyRequest<{
      Params: { id: string }
      Body: { name?: string }
    }>,
    reply: FastifyReply
  ) {
    const ctx = this.getContext(request)
    const { id } = request.params
    const { name } = request.body || {}

    try {
      const workflow = await workflowService.duplicate(ctx, id, name)
      return success(reply, { workflow, message: 'Workflow duplicated' }, 201)
    } catch (error) {
      return badRequest(reply, (error as Error).message)
    }
  }

  /**
   * POST /marketing-hub/workflows/from-insight/:insightId
   * Create a workflow from an insight's suggested action
   */
  async createFromInsight(request: FastifyRequest<{ Params: { insightId: string } }>, reply: FastifyReply) {
    const ctx = this.getContext(request)
    const { insightId } = request.params

    try {
      const workflow = await workflowService.createFromInsight(ctx, insightId)
      return success(
        reply,
        {
          workflow,
          message: 'Workflow created from insight',
        },
        201
      )
    } catch (error) {
      return badRequest(reply, (error as Error).message)
    }
  }

  /**
   * POST /marketing-hub/workflows/:id/execute
   * Execute a workflow (manual trigger)
   */
  async execute(
    request: FastifyRequest<{
      Params: { id: string }
      Body: unknown
    }>,
    reply: FastifyReply
  ) {
    const ctx = this.getContext(request)
    const { id } = request.params

    // Validate request body
    const parseResult = ExecuteWorkflowSchema.safeParse(request.body || {})
    if (!parseResult.success) {
      return badRequest(reply, 'Invalid execution data', parseResult.error.format())
    }

    try {
      // TODO: Implement execution engine
      // For now, return placeholder response
      return success(reply, {
        message: 'Workflow execution started',
        executionId: 'placeholder_' + Date.now(),
        workflowId: id,
        dryRun: parseResult.data.dryRun,
      })
    } catch (error) {
      return badRequest(reply, (error as Error).message)
    }
  }

  /**
   * GET /marketing-hub/workflows/executions
   * List workflow executions
   */
  async listExecutions(
    request: FastifyRequest<{
      Querystring: Record<string, string>
    }>,
    reply: FastifyReply
  ) {
    const ctx = this.getContext(request)

    // Parse and validate query params
    const parseResult = ListExecutionsSchema.safeParse(request.query)

    if (!parseResult.success) {
      return badRequest(reply, 'Invalid filters', parseResult.error.format())
    }

    const result = await workflowService.listExecutions(ctx, parseResult.data)

    return success(reply, {
      executions: result.executions,
      total: result.total,
      pages: result.pages,
      page: parseResult.data.page,
      limit: parseResult.data.limit,
    })
  }

  /**
   * GET /marketing-hub/workflows/executions/:id
   * Get execution by ID
   */
  async getExecutionById(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const ctx = this.getContext(request)
    const { id } = request.params

    const execution = await workflowService.getExecutionById(ctx, id)

    if (!execution) {
      return notFound(reply, 'Execution not found')
    }

    return success(reply, { execution })
  }

  /**
   * Extract tenant context from request
   */
  private getContext(request: FastifyRequest): TenantContext {
    const tenant = (request as any).tenant
    const user = (request as any).user
    const branchId = (request as any).branchId

    return {
      tenantId: tenant?.id,
      branchId,
      userId: user?.id,
      isCorporate: (request as any).isCorporate,
    }
  }
}

// Export singleton instance
export const workflowController = new WorkflowController()
