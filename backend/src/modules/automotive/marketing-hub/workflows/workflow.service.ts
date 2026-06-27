/**
 * Marketing Workflow Service
 *
 * Core service for managing marketing workflows:
 * - CRUD operations for workflows
 * - Workflow execution orchestration
 * - Schedule management
 * - Template instantiation
 */

import type { Prisma } from '../../../../generated/prisma/client.js';
import { MarketingWorkflowStatus } from '../../../../generated/prisma/client.js'
import type { TenantContext } from '../services/base.service.js';
import { BaseService } from '../services/base.service.js'
import { auditService } from '../services/audit.service.js'
import type {
  CreateWorkflowInput,
  UpdateWorkflowInput,
  ListWorkflowsInput,
  ExecuteWorkflowInput,
} from './workflow.schema.js'
import type { WorkflowWithRelations, ExecutionWithWorkflow, WorkflowNode, WorkflowEdge } from './workflow.types.js'

// Default trigger node for new workflows
const DEFAULT_TRIGGER_NODE: WorkflowNode = {
  id: 'trigger_1',
  type: 'trigger',
  label: 'Start',
  config: { triggerType: 'manual' },
  position: { x: 400, y: 80 },
}

// Default end node for new workflows
const DEFAULT_END_NODE: WorkflowNode = {
  id: 'end_1',
  type: 'end',
  label: 'End',
  config: {},
  position: { x: 400, y: 260 },
}

// Default edge connecting trigger to end
const DEFAULT_EDGE: WorkflowEdge = {
  id: 'edge_trigger_end',
  source: 'trigger_1',
  target: 'end_1',
  sourceHandle: 'default',
}

/**
 * Service for managing marketing workflows
 */
export class WorkflowService extends BaseService {
  constructor() {
    super('WorkflowService')
  }

  // ==================== CRUD Operations ====================

  /**
   * List workflows with filtering and pagination
   */
  async list(
    ctx: TenantContext,
    params: ListWorkflowsInput
  ): Promise<{ workflows: WorkflowWithRelations[]; total: number; pages: number }> {
    this.logStart('list', ctx, params)

    const where: Prisma.MarketingWorkflowWhereInput = {
      tenantId: ctx.tenantId,
      ...this.branchAccessFilter(ctx),
      ...(params.status && { status: params.status }),
      ...(params.type && { workflowType: params.type }),
      ...(params.branchId && { branchId: params.branchId }),
      ...(params.search && {
        OR: [
          { name: { contains: params.search, mode: 'insensitive' } },
          { description: { contains: params.search, mode: 'insensitive' } },
        ],
      }),
    }

    const [workflows, total] = await Promise.all([
      this.prisma.marketingWorkflow.findMany({
        where,
        include: {
          sourceInsight: {
            select: { id: true, title: true, type: true },
          },
          sourcePromotion: {
            select: { id: true, name: true, type: true },
          },
          createdByUser: {
            select: { id: true, firstName: true, lastName: true },
          },
          _count: {
            select: { executions: true },
          },
        },
        orderBy: { updatedAt: 'desc' },
        skip: (params.page - 1) * params.limit,
        take: params.limit,
      }),
      this.prisma.marketingWorkflow.count({ where }),
    ])

    const pages = Math.ceil(total / params.limit)

    this.logSuccess('list', ctx, { count: workflows.length, total })
    return {
      workflows: workflows as unknown as WorkflowWithRelations[],
      total,
      pages,
    }
  }

  /**
   * Get a single workflow by ID
   */
  async getById(ctx: TenantContext, id: string): Promise<WorkflowWithRelations | null> {
    this.logStart('getById', ctx, { id })

    const workflow = await this.prisma.marketingWorkflow.findFirst({
      where: {
        id,
        tenantId: ctx.tenantId,
        ...this.branchAccessFilter(ctx),
      },
      include: {
        sourceInsight: true,
        sourcePromotion: true,
        createdByUser: {
          select: { id: true, firstName: true, lastName: true },
        },
        executions: {
          take: 10,
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            status: true,
            startedAt: true,
            completedAt: true,
            durationMs: true,
            recipientCount: true,
            successCount: true,
            failureCount: true,
            error: true,
          },
        },
        _count: {
          select: { executions: true },
        },
      },
    })

    if (workflow) {
      this.logSuccess('getById', ctx, { found: true })
    } else {
      this.logger.debug({ tenantId: ctx.tenantId, id }, 'Workflow not found')
    }

    return workflow as unknown as WorkflowWithRelations | null
  }

  /**
   * Create a new workflow
   */
  async create(ctx: TenantContext, input: CreateWorkflowInput): Promise<WorkflowWithRelations> {
    this.logStart('create', ctx, { name: input.name, type: input.workflowType })

    // Build initial nodes and edges
    const nodes = input.nodes?.length
      ? input.nodes
      : [
          {
            ...DEFAULT_TRIGGER_NODE,
            config: { triggerType: input.triggerType },
          },
          DEFAULT_END_NODE,
        ]

    const edges = input.edges?.length ? input.edges : [DEFAULT_EDGE]

    const workflow = await this.prisma.marketingWorkflow.create({
      data: {
        tenantId: ctx.tenantId,
        branchId: input.branchId || ctx.branchId || null,
        name: input.name,
        description: input.description,
        workflowType: input.workflowType || 'campaign',
        status: 'draft',
        version: 2,
        nodes: nodes as unknown as Prisma.JsonArray,
        edges: edges as unknown as Prisma.JsonArray,
        triggerType: input.triggerType,
        triggerConfig: input.triggerConfig as Prisma.JsonObject | undefined,
        sourceInsightId: input.sourceInsightId,
        sourcePromotionId: input.sourcePromotionId,
        audienceType: input.audienceType,
        audienceConfig: input.audienceConfig as Prisma.JsonObject | undefined,
        primaryEntity: input.primaryEntity,
        entityId: input.entityId,
        contextVariables: input.contextVariables as Prisma.JsonObject | undefined,
        createdBy: ctx.userId,
      },
      include: {
        sourceInsight: {
          select: { id: true, title: true, type: true },
        },
        sourcePromotion: {
          select: { id: true, name: true, type: true },
        },
        createdByUser: {
          select: { id: true, firstName: true, lastName: true },
        },
        _count: {
          select: { executions: true },
        },
      },
    })

    // Audit log
    await auditService.log(ctx, {
      action: 'create',
      entityType: 'marketing_workflow',
      entityId: workflow.id,
      details: {
        name: workflow.name,
        type: workflow.workflowType,
        triggerType: workflow.triggerType,
      },
    })

    this.logSuccess('create', ctx, { id: workflow.id })
    return workflow as unknown as WorkflowWithRelations
  }

  /**
   * Update an existing workflow
   */
  async update(ctx: TenantContext, id: string, input: UpdateWorkflowInput): Promise<WorkflowWithRelations> {
    this.logStart('update', ctx, { id, fields: Object.keys(input) })

    // Verify access
    const existing = await this.prisma.marketingWorkflow.findFirst({
      where: {
        id,
        tenantId: ctx.tenantId,
        ...this.branchAccessFilter(ctx),
      },
    })

    if (!existing) {
      throw new Error('Workflow not found or access denied')
    }

    // Build update data
    const updateData: Prisma.MarketingWorkflowUpdateInput = {}

    if (input.name !== undefined) updateData.name = input.name
    if (input.description !== undefined) updateData.description = input.description
    if (input.status !== undefined) updateData.status = input.status
    if (input.triggerType !== undefined) updateData.triggerType = input.triggerType
    if (input.triggerConfig !== undefined) updateData.triggerConfig = input.triggerConfig as Prisma.JsonObject
    if (input.cronExpression !== undefined) updateData.cronExpression = input.cronExpression
    if (input.timezone !== undefined) updateData.timezone = input.timezone
    if (input.audienceType !== undefined) updateData.audienceType = input.audienceType
    if (input.audienceConfig !== undefined) updateData.audienceConfig = input.audienceConfig as Prisma.JsonObject
    if (input.primaryGoal !== undefined) updateData.primaryGoal = input.primaryGoal
    if (input.targetValue !== undefined) updateData.targetValue = input.targetValue
    if (input.nodes !== undefined) updateData.nodes = input.nodes as unknown as Prisma.JsonArray
    if (input.edges !== undefined) updateData.edges = input.edges as unknown as Prisma.JsonArray

    // Calculate next run time if scheduling changed
    if (input.status === 'scheduled' && input.cronExpression) {
      updateData.nextRunAt = this.calculateNextRun(input.cronExpression, input.timezone)
    }

    const workflow = await this.prisma.marketingWorkflow.update({
      where: { id },
      data: updateData,
      include: {
        sourceInsight: {
          select: { id: true, title: true, type: true },
        },
        sourcePromotion: {
          select: { id: true, name: true, type: true },
        },
        createdByUser: {
          select: { id: true, firstName: true, lastName: true },
        },
        _count: {
          select: { executions: true },
        },
      },
    })

    // Audit log
    await auditService.log(ctx, {
      action: 'update',
      entityType: 'marketing_workflow',
      entityId: workflow.id,
      details: {
        fields: Object.keys(input),
        statusChange: input.status ? { from: existing.status, to: input.status } : undefined,
      },
    })

    this.logSuccess('update', ctx, { id: workflow.id })
    return workflow as unknown as WorkflowWithRelations
  }

  /**
   * Delete a workflow (soft delete - archive)
   */
  async delete(ctx: TenantContext, id: string): Promise<void> {
    this.logStart('delete', ctx, { id })

    // Verify access
    const existing = await this.prisma.marketingWorkflow.findFirst({
      where: {
        id,
        tenantId: ctx.tenantId,
        ...this.branchAccessFilter(ctx),
      },
    })

    if (!existing) {
      throw new Error('Workflow not found or access denied')
    }

    // Archive instead of hard delete
    await this.prisma.marketingWorkflow.update({
      where: { id },
      data: { status: 'archived' },
    })

    // Audit log
    await auditService.log(ctx, {
      action: 'delete',
      entityType: 'marketing_workflow',
      entityId: id,
      details: { name: existing.name },
    })

    this.logSuccess('delete', ctx, { id })
  }

  // ==================== Workflow Actions ====================

  /**
   * Activate a workflow
   */
  async activate(ctx: TenantContext, id: string): Promise<WorkflowWithRelations> {
    this.logStart('activate', ctx, { id })

    const workflow = await this.getById(ctx, id)
    if (!workflow) {
      throw new Error('Workflow not found or access denied')
    }

    // Validate workflow has required nodes
    const nodes = workflow.nodes as WorkflowNode[]
    if (!nodes || nodes.length < 2) {
      throw new Error('Workflow must have at least a trigger and one action node')
    }

    const hasTrigger = nodes.some((n) => n.type === 'trigger')
    if (!hasTrigger) {
      throw new Error('Workflow must have a trigger node')
    }

    // Calculate next run if scheduled
    let nextRunAt: Date | null = null
    if (workflow.triggerType === 'schedule' && workflow.cronExpression) {
      nextRunAt = this.calculateNextRun(workflow.cronExpression, workflow.timezone)
    }

    const updated = await this.prisma.marketingWorkflow.update({
      where: { id },
      data: {
        status: 'active',
        nextRunAt,
      },
      include: {
        sourceInsight: { select: { id: true, title: true, type: true } },
        sourcePromotion: { select: { id: true, name: true, type: true } },
        createdByUser: { select: { id: true, firstName: true, lastName: true } },
        _count: { select: { executions: true } },
      },
    })

    await auditService.log(ctx, {
      action: 'launch',
      entityType: 'marketing_workflow',
      entityId: id,
      details: { name: workflow.name },
    })

    this.logSuccess('activate', ctx, { id })
    return updated as unknown as WorkflowWithRelations
  }

  /**
   * Pause an active workflow
   */
  async pause(ctx: TenantContext, id: string): Promise<WorkflowWithRelations> {
    this.logStart('pause', ctx, { id })

    const workflow = await this.getById(ctx, id)
    if (!workflow) {
      throw new Error('Workflow not found or access denied')
    }

    const updated = await this.prisma.marketingWorkflow.update({
      where: { id },
      data: {
        status: 'paused',
        nextRunAt: null,
      },
      include: {
        sourceInsight: { select: { id: true, title: true, type: true } },
        sourcePromotion: { select: { id: true, name: true, type: true } },
        createdByUser: { select: { id: true, firstName: true, lastName: true } },
        _count: { select: { executions: true } },
      },
    })

    await auditService.log(ctx, {
      action: 'pause',
      entityType: 'marketing_workflow',
      entityId: id,
      details: { name: workflow.name },
    })

    this.logSuccess('pause', ctx, { id })
    return updated as unknown as WorkflowWithRelations
  }

  /**
   * Duplicate a workflow
   */
  async duplicate(ctx: TenantContext, id: string, name?: string): Promise<WorkflowWithRelations> {
    this.logStart('duplicate', ctx, { id })

    const source = await this.getById(ctx, id)
    if (!source) {
      throw new Error('Workflow not found or access denied')
    }

    const newName = name || `${source.name} (Copy)`

    const workflow = await this.prisma.marketingWorkflow.create({
      data: {
        tenantId: ctx.tenantId,
        branchId: source.branchId,
        name: newName,
        description: source.description,
        workflowType: source.workflowType,
        status: 'draft',
        version: 2,
        nodes: source.nodes as unknown as Prisma.JsonArray,
        edges: source.edges as unknown as Prisma.JsonArray,
        triggerType: source.triggerType,
        triggerConfig: source.triggerConfig as Prisma.JsonObject | undefined,
        audienceType: source.audienceType,
        audienceConfig: source.audienceConfig as Prisma.JsonObject | undefined,
        primaryEntity: source.primaryEntity,
        entityId: source.entityId,
        contextVariables: source.contextVariables as Prisma.JsonObject | undefined,
        primaryGoal: source.primaryGoal,
        createdBy: ctx.userId,
      },
      include: {
        sourceInsight: { select: { id: true, title: true, type: true } },
        sourcePromotion: { select: { id: true, name: true, type: true } },
        createdByUser: { select: { id: true, firstName: true, lastName: true } },
        _count: { select: { executions: true } },
      },
    })

    await auditService.log(ctx, {
      action: 'create',
      entityType: 'marketing_workflow',
      entityId: workflow.id,
      details: { sourceId: id, newName, isDuplicate: true },
    })

    this.logSuccess('duplicate', ctx, { sourceId: id, newId: workflow.id })
    return workflow as unknown as WorkflowWithRelations
  }

  // ==================== Insight Integration ====================

  /**
   * Create a workflow from an insight's suggested action
   */
  async createFromInsight(ctx: TenantContext, insightId: string): Promise<WorkflowWithRelations> {
    this.logStart('createFromInsight', ctx, { insightId })

    // Get the insight with its suggested action
    const insight = await this.prisma.marketingHubInsight.findFirst({
      where: {
        id: insightId,
        tenantId: ctx.tenantId,
      },
    })

    if (!insight) {
      throw new Error('Insight not found')
    }

    const suggestedAction = insight.suggestedAction as Record<string, unknown> | null
    if (!suggestedAction) {
      throw new Error('Insight has no suggested action')
    }

    // Build workflow based on suggested action type
    const nodes: WorkflowNode[] = []
    const edges: WorkflowEdge[] = []

    // Add trigger node
    const triggerNode: WorkflowNode = {
      id: 'trigger_1',
      type: 'trigger',
      label: 'Insight Trigger',
      config: {
        triggerType: 'insight',
        insightId,
        insightType: insight.type,
      },
      position: { x: 400, y: 80 },
    }
    nodes.push(triggerNode)

    // Build action nodes based on suggested action
    const actionType = suggestedAction.type as string
    let lastNodeId = 'trigger_1'
    let yPosition = 260

    if (actionType === 'email_campaign' || actionType === 'promotional_campaign') {
      // Add email node
      const emailNode: WorkflowNode = {
        id: 'email_1',
        type: 'email',
        label: (suggestedAction.label as string) || 'Send Campaign Email',
        config: {
          subject: ((suggestedAction.params as Record<string, unknown>)?.subject as string) || insight.title,
          body: ((suggestedAction.params as Record<string, unknown>)?.body as string) || insight.description,
          trackOpens: true,
          trackClicks: true,
        },
        position: { x: 400, y: yPosition },
      }
      nodes.push(emailNode)
      edges.push({
        id: `edge_${lastNodeId}_email_1`,
        source: lastNodeId,
        target: 'email_1',
        sourceHandle: 'default',
      })
      lastNodeId = 'email_1'
      yPosition += 180
    }

    if (actionType === 'price_adjustment') {
      // Add CRM action node for price update
      const crmNode: WorkflowNode = {
        id: 'crm_1',
        type: 'crm_action',
        label: 'Update Vehicle Price',
        config: {
          action: 'update_deal',
          entityType: 'deal',
          fields: (suggestedAction.params as Record<string, unknown>) || {},
        },
        position: { x: 400, y: yPosition },
      }
      nodes.push(crmNode)
      edges.push({
        id: `edge_${lastNodeId}_crm_1`,
        source: lastNodeId,
        target: 'crm_1',
        sourceHandle: 'default',
      })
      lastNodeId = 'crm_1'
      yPosition += 180
    }

    // Add end node
    const endNode: WorkflowNode = {
      id: 'end_1',
      type: 'end',
      label: 'End',
      config: {},
      position: { x: 400, y: yPosition },
    }
    nodes.push(endNode)
    edges.push({
      id: `edge_${lastNodeId}_end_1`,
      source: lastNodeId,
      target: 'end_1',
      sourceHandle: 'default',
    })

    // Create the workflow
    const workflow = await this.create(ctx, {
      name: `${insight.title} - Action`,
      description: insight.description,
      workflowType: 'insight_action',
      triggerType: 'manual',
      sourceInsightId: insightId,
      primaryEntity: insight.targetType,
      entityId: insight.targetId || undefined,
      nodes,
      edges,
    })

    // Update insight status to actioned
    await this.prisma.marketingHubInsight.update({
      where: { id: insightId },
      data: {
        status: 'actioned',
        actionedAt: new Date(),
      },
    })

    this.logSuccess('createFromInsight', ctx, { insightId, workflowId: workflow.id })
    return workflow
  }

  // ==================== Execution Management ====================

  /**
   * List executions with filtering
   */
  async listExecutions(
    ctx: TenantContext,
    params: { workflowId?: string; status?: string; page: number; limit: number }
  ): Promise<{ executions: ExecutionWithWorkflow[]; total: number; pages: number }> {
    this.logStart('listExecutions', ctx, params)

    const where: Prisma.MarketingWorkflowExecutionWhereInput = {
      tenantId: ctx.tenantId,
      ...(params.workflowId && { workflowId: params.workflowId }),
      ...(params.status && { status: params.status as any }),
    }

    const [executions, total] = await Promise.all([
      this.prisma.marketingWorkflowExecution.findMany({
        where,
        include: {
          workflow: {
            select: { id: true, name: true, workflowType: true },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip: (params.page - 1) * params.limit,
        take: params.limit,
      }),
      this.prisma.marketingWorkflowExecution.count({ where }),
    ])

    const pages = Math.ceil(total / params.limit)

    this.logSuccess('listExecutions', ctx, { count: executions.length, total })
    return {
      executions: executions as unknown as ExecutionWithWorkflow[],
      total,
      pages,
    }
  }

  /**
   * Get execution by ID
   */
  async getExecutionById(ctx: TenantContext, id: string): Promise<ExecutionWithWorkflow | null> {
    this.logStart('getExecutionById', ctx, { id })

    const execution = await this.prisma.marketingWorkflowExecution.findFirst({
      where: {
        id,
        tenantId: ctx.tenantId,
      },
      include: {
        workflow: {
          select: { id: true, name: true, workflowType: true },
        },
      },
    })

    return execution as unknown as ExecutionWithWorkflow | null
  }

  // ==================== Helpers ====================

  /**
   * Calculate next run time from cron expression
   * @todo Implement proper cron parsing
   */
  private calculateNextRun(cronExpression: string, timezone?: string | null): Date {
    // Placeholder - in production, use a library like cron-parser
    // For now, just return next hour
    const next = new Date()
    next.setMinutes(0, 0, 0)
    next.setHours(next.getHours() + 1)
    return next
  }
}

// Export singleton instance
export const workflowService = new WorkflowService()
