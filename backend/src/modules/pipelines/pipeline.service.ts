import type { FastifyRequest } from 'fastify'

import { prisma } from '../../config/index.js'
import { NotFoundError, ConflictError, ForbiddenError, BadRequestError } from '../../utils/errors.js'
import type {
  CreatePipelineInput,
  UpdatePipelineInput,
  AddStageInput,
  UpdateStageInput,
  PipelineResponse,
  StageResponse,
  PipelineWithStatsResponse,
  PipelineDetailResponse,
  StageWithStatsResponse,
} from './pipeline.schema.js'

function toStageResponse(stage: {
  id: string
  name: string
  order: number
  probability: number
  color: string
  isWon: boolean
  isLost: boolean
  createdAt: Date
  updatedAt: Date
}): StageResponse {
  return {
    id: stage.id,
    name: stage.name,
    order: stage.order,
    probability: stage.probability,
    color: stage.color,
    isWon: stage.isWon,
    isLost: stage.isLost,
    createdAt: stage.createdAt,
    updatedAt: stage.updatedAt,
  }
}

function toPipelineResponse(pipeline: {
  id: string
  name: string
  description: string | null
  isDefault: boolean
  isActive: boolean
  createdAt: Date
  updatedAt: Date
  stages?: Array<{
    id: string
    name: string
    order: number
    probability: number
    color: string
    isWon: boolean
    isLost: boolean
    createdAt: Date
    updatedAt: Date
  }>
}): PipelineResponse {
  return {
    id: pipeline.id,
    name: pipeline.name,
    description: pipeline.description,
    isDefault: pipeline.isDefault,
    isActive: pipeline.isActive,
    createdAt: pipeline.createdAt,
    updatedAt: pipeline.updatedAt,
    stages: pipeline.stages?.map(toStageResponse),
  }
}

export class PipelineService {
  /**
   * List all pipelines for tenant
   */
  async list(request: FastifyRequest): Promise<PipelineWithStatsResponse[]> {
    const tenantId = request.tenant!.id

    const pipelines = await prisma.pipeline.findMany({
      where: { tenantId, deletedAt: null },
      include: {
        stages: { orderBy: { order: 'asc' } },
        deals: {
          where: { deletedAt: null },
          select: { value: true },
        },
      },
      orderBy: [{ isDefault: 'desc' }, { name: 'asc' }],
    })

    return pipelines.map((p) => ({
      ...toPipelineResponse(p),
      dealsCount: p.deals.length,
      totalValue: p.deals.reduce((sum, d) => sum + Number(d.value), 0),
    }))
  }

  /**
   * Get pipeline with stages and stats
   */
  async getById(request: FastifyRequest, id: string): Promise<PipelineDetailResponse> {
    const tenantId = request.tenant!.id

    const pipeline = await prisma.pipeline.findFirst({
      where: { id, tenantId, deletedAt: null },
      include: {
        stages: { orderBy: { order: 'asc' } },
      },
    })

    if (!pipeline) {
      throw new NotFoundError('Pipeline', id)
    }

    // Get deal stats per stage
    const dealStats = await prisma.deal.groupBy({
      by: ['stageId'],
      where: { pipelineId: id, tenantId, deletedAt: null },
      _count: true,
      _sum: { value: true },
    })

    const statsMap = new Map(dealStats.map((s) => [s.stageId, { count: s._count, value: Number(s._sum.value) || 0 }]))

    const stagesWithStats: StageWithStatsResponse[] = pipeline.stages.map((stage) => {
      const stats = statsMap.get(stage.id) || { count: 0, value: 0 }
      return {
        ...toStageResponse(stage),
        dealsCount: stats.count,
        totalValue: stats.value,
      }
    })

    // Calculate summary
    const totalDeals = stagesWithStats.reduce((sum, s) => sum + s.dealsCount, 0)
    const totalValue = stagesWithStats.reduce((sum, s) => sum + s.totalValue, 0)
    const weightedValue = stagesWithStats.reduce((sum, s) => sum + (s.totalValue * s.probability) / 100, 0)

    return {
      pipeline: toPipelineResponse(pipeline),
      stages: stagesWithStats,
      summary: { totalDeals, totalValue, weightedValue },
    }
  }

  /**
   * Create a new pipeline with stages
   */
  async create(request: FastifyRequest, data: CreatePipelineInput): Promise<PipelineResponse> {
    const tenantId = request.tenant!.id
    const userId = request.user!.userId

    // Check for duplicate name
    const existing = await prisma.pipeline.findFirst({
      where: { tenantId, name: data.name, deletedAt: null },
    })
    if (existing) {
      throw new ConflictError(`Pipeline "${data.name}" already exists`)
    }

    // If this will be default, unset default on other pipelines
    if (data.isDefault) {
      await prisma.pipeline.updateMany({
        where: { tenantId, isDefault: true },
        data: { isDefault: false },
      })
    }

    // Assign order to stages if not provided
    const stagesWithOrder = data.stages.map((stage, index) => ({
      ...stage,
      order: stage.order ?? index,
    }))

    const pipeline = await prisma.pipeline.create({
      data: {
        tenantId,
        name: data.name,
        description: data.description,
        isDefault: data.isDefault ?? false,
        createdBy: userId,
        stages: {
          create: stagesWithOrder,
        },
      },
      include: {
        stages: { orderBy: { order: 'asc' } },
      },
    })

    return toPipelineResponse(pipeline)
  }

  /**
   * Update a pipeline
   */
  async update(request: FastifyRequest, id: string, data: UpdatePipelineInput): Promise<PipelineResponse> {
    const tenantId = request.tenant!.id

    const pipeline = await prisma.pipeline.findFirst({
      where: { id, tenantId, deletedAt: null },
    })

    if (!pipeline) {
      throw new NotFoundError('Pipeline', id)
    }

    // Check name uniqueness if changing
    if (data.name && data.name !== pipeline.name) {
      const existing = await prisma.pipeline.findFirst({
        where: { tenantId, name: data.name, deletedAt: null, id: { not: id } },
      })
      if (existing) {
        throw new ConflictError(`Pipeline "${data.name}" already exists`)
      }
    }

    // If setting as default, unset others
    if (data.isDefault === true) {
      await prisma.pipeline.updateMany({
        where: { tenantId, isDefault: true, id: { not: id } },
        data: { isDefault: false },
      })
    }

    const updated = await prisma.pipeline.update({
      where: { id },
      data,
      include: {
        stages: { orderBy: { order: 'asc' } },
      },
    })

    return toPipelineResponse(updated)
  }

  /**
   * Delete a pipeline
   */
  async delete(request: FastifyRequest, id: string): Promise<void> {
    const tenantId = request.tenant!.id

    const pipeline = await prisma.pipeline.findFirst({
      where: { id, tenantId, deletedAt: null },
    })

    if (!pipeline) {
      throw new NotFoundError('Pipeline', id)
    }

    // Check if there are deals in this pipeline
    const dealsCount = await prisma.deal.count({
      where: { pipelineId: id, deletedAt: null },
    })

    if (dealsCount > 0) {
      throw new BadRequestError(
        `Cannot delete pipeline with ${dealsCount} deal(s). Move deals to another pipeline first.`
      )
    }

    // Check if this is the only pipeline
    const pipelinesCount = await prisma.pipeline.count({
      where: { tenantId, deletedAt: null },
    })

    if (pipelinesCount <= 1) {
      throw new BadRequestError('Cannot delete the only pipeline')
    }

    await prisma.pipeline.update({
      where: { id },
      data: { deletedAt: new Date() },
    })
  }

  /**
   * Add a stage to pipeline
   */
  async addStage(request: FastifyRequest, pipelineId: string, data: AddStageInput): Promise<StageResponse> {
    const tenantId = request.tenant!.id

    const pipeline = await prisma.pipeline.findFirst({
      where: { id: pipelineId, tenantId, deletedAt: null },
      include: { stages: true },
    })

    if (!pipeline) {
      throw new NotFoundError('Pipeline', pipelineId)
    }

    // Check for duplicate name
    const existingStage = pipeline.stages.find((s) => s.name === data.name)
    if (existingStage) {
      throw new ConflictError(`Stage "${data.name}" already exists in this pipeline`)
    }

    // Calculate order
    let order: number
    if (data.order === undefined) {
      // Append to end
      order = pipeline.stages.length > 0 ? Math.max(...pipeline.stages.map((s) => s.order)) + 1 : 0
    } else {
      order = data.order
      // Shift existing stages if needed
      const stagesToShift = pipeline.stages.filter((s) => s.order >= order)
      for (const stage of stagesToShift) {
        await prisma.pipelineStage.update({
          where: { id: stage.id },
          data: { order: stage.order + 1 },
        })
      }
    }

    const stage = await prisma.pipelineStage.create({
      data: {
        pipelineId,
        name: data.name,
        order,
        probability: data.probability ?? 0,
        color: data.color ?? '#6b7280',
        isWon: data.isWon ?? false,
        isLost: data.isLost ?? false,
      },
    })

    return toStageResponse(stage)
  }

  /**
   * Update a stage
   */
  async updateStage(
    request: FastifyRequest,
    pipelineId: string,
    stageId: string,
    data: UpdateStageInput
  ): Promise<StageResponse> {
    const tenantId = request.tenant!.id

    const pipeline = await prisma.pipeline.findFirst({
      where: { id: pipelineId, tenantId, deletedAt: null },
      include: { stages: true },
    })

    if (!pipeline) {
      throw new NotFoundError('Pipeline', pipelineId)
    }

    const stage = pipeline.stages.find((s) => s.id === stageId)
    if (!stage) {
      throw new NotFoundError('Stage', stageId)
    }

    // Check name uniqueness if changing
    if (data.name && data.name !== stage.name) {
      const existingStage = pipeline.stages.find((s) => s.name === data.name && s.id !== stageId)
      if (existingStage) {
        throw new ConflictError(`Stage "${data.name}" already exists in this pipeline`)
      }
    }

    // Handle order change
    if (data.order !== undefined && data.order !== stage.order) {
      const oldOrder = stage.order
      const newOrder = data.order

      if (newOrder > oldOrder) {
        // Moving down: shift stages between old and new position up
        await prisma.pipelineStage.updateMany({
          where: {
            pipelineId,
            order: { gt: oldOrder, lte: newOrder },
          },
          data: { order: { decrement: 1 } },
        })
      } else {
        // Moving up: shift stages between new and old position down
        await prisma.pipelineStage.updateMany({
          where: {
            pipelineId,
            order: { gte: newOrder, lt: oldOrder },
          },
          data: { order: { increment: 1 } },
        })
      }
    }

    const updated = await prisma.pipelineStage.update({
      where: { id: stageId },
      data,
    })

    return toStageResponse(updated)
  }

  /**
   * Delete a stage
   */
  async deleteStage(request: FastifyRequest, pipelineId: string, stageId: string): Promise<void> {
    const tenantId = request.tenant!.id

    const pipeline = await prisma.pipeline.findFirst({
      where: { id: pipelineId, tenantId, deletedAt: null },
      include: { stages: true },
    })

    if (!pipeline) {
      throw new NotFoundError('Pipeline', pipelineId)
    }

    const stage = pipeline.stages.find((s) => s.id === stageId)
    if (!stage) {
      throw new NotFoundError('Stage', stageId)
    }

    // Check if there are deals in this stage
    const dealsCount = await prisma.deal.count({
      where: { stageId, deletedAt: null },
    })

    if (dealsCount > 0) {
      throw new BadRequestError(`Cannot delete stage with ${dealsCount} deal(s). Move deals to another stage first.`)
    }

    // Check if this is the only won/lost stage
    if (stage.isWon) {
      const wonStages = pipeline.stages.filter((s) => s.isWon && s.id !== stageId)
      if (wonStages.length === 0) {
        throw new BadRequestError('Cannot delete the only "Won" stage')
      }
    }

    if (stage.isLost) {
      const lostStages = pipeline.stages.filter((s) => s.isLost && s.id !== stageId)
      if (lostStages.length === 0) {
        throw new BadRequestError('Cannot delete the only "Lost" stage')
      }
    }

    // Delete the stage
    await prisma.pipelineStage.delete({
      where: { id: stageId },
    })

    // Reorder remaining stages
    const remainingStages = pipeline.stages.filter((s) => s.id !== stageId).sort((a, b) => a.order - b.order)

    for (let i = 0; i < remainingStages.length; i++) {
      if (remainingStages[i].order !== i) {
        await prisma.pipelineStage.update({
          where: { id: remainingStages[i].id },
          data: { order: i },
        })
      }
    }
  }

  /**
   * Reorder all stages at once
   */
  async reorderStages(request: FastifyRequest, pipelineId: string, stageIds: string[]): Promise<StageResponse[]> {
    const tenantId = request.tenant!.id

    const pipeline = await prisma.pipeline.findFirst({
      where: { id: pipelineId, tenantId, deletedAt: null },
      include: { stages: true },
    })

    if (!pipeline) {
      throw new NotFoundError('Pipeline', pipelineId)
    }

    // Validate all stage IDs belong to this pipeline
    const pipelineStageIds = new Set(pipeline.stages.map((s) => s.id))
    for (const id of stageIds) {
      if (!pipelineStageIds.has(id)) {
        throw new BadRequestError(`Stage ${id} does not belong to this pipeline`)
      }
    }

    if (stageIds.length !== pipeline.stages.length) {
      throw new BadRequestError('Must include all stages in reorder')
    }

    // Update orders
    const updates = stageIds.map((id, index) =>
      prisma.pipelineStage.update({
        where: { id },
        data: { order: index },
      })
    )

    await prisma.$transaction(updates)

    // Return updated stages
    const stages = await prisma.pipelineStage.findMany({
      where: { pipelineId },
      orderBy: { order: 'asc' },
    })

    return stages.map(toStageResponse)
  }
}
