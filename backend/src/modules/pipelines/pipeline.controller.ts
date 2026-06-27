import type { FastifyRequest, FastifyReply } from 'fastify'
import type { PipelineService } from './pipeline.service.js'
import {
  createPipelineSchema,
  updatePipelineSchema,
  addStageSchema,
  updateStageSchema,
  reorderStagesSchema,
} from './pipeline.schema.js'

export class PipelineController {
  constructor(private pipelineService: PipelineService) {}

  /**
   * GET /pipelines - List all pipelines
   */
  async listPipelines(request: FastifyRequest, reply: FastifyReply) {
    const pipelines = await this.pipelineService.list(request)
    return reply.send({ success: true, data: pipelines })
  }

  /**
   * GET /pipelines/:id - Get pipeline with stages and stats
   */
  async getPipeline(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const { id } = request.params
    const result = await this.pipelineService.getById(request, id)
    return reply.send({ success: true, data: result })
  }

  /**
   * POST /pipelines - Create a new pipeline
   */
  async createPipeline(request: FastifyRequest, reply: FastifyReply) {
    const data = createPipelineSchema.parse(request.body)
    const pipeline = await this.pipelineService.create(request, data)
    return reply.status(201).send({ success: true, data: pipeline })
  }

  /**
   * PATCH /pipelines/:id - Update a pipeline
   */
  async updatePipeline(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const { id } = request.params
    const data = updatePipelineSchema.parse(request.body)
    const pipeline = await this.pipelineService.update(request, id, data)
    return reply.send({ success: true, data: pipeline })
  }

  /**
   * DELETE /pipelines/:id - Delete a pipeline
   */
  async deletePipeline(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const { id } = request.params
    await this.pipelineService.delete(request, id)
    return reply.status(204).send()
  }

  /**
   * POST /pipelines/:pipelineId/stages - Add a stage to pipeline
   */
  async addStage(request: FastifyRequest<{ Params: { pipelineId: string } }>, reply: FastifyReply) {
    const { pipelineId } = request.params
    const data = addStageSchema.parse(request.body)
    const stage = await this.pipelineService.addStage(request, pipelineId, data)
    return reply.status(201).send({ success: true, data: stage })
  }

  /**
   * PATCH /pipelines/:pipelineId/stages/:stageId - Update a stage
   */
  async updateStage(request: FastifyRequest<{ Params: { pipelineId: string; stageId: string } }>, reply: FastifyReply) {
    const { pipelineId, stageId } = request.params
    const data = updateStageSchema.parse(request.body)
    const stage = await this.pipelineService.updateStage(request, pipelineId, stageId, data)
    return reply.send({ success: true, data: stage })
  }

  /**
   * DELETE /pipelines/:pipelineId/stages/:stageId - Delete a stage
   */
  async deleteStage(request: FastifyRequest<{ Params: { pipelineId: string; stageId: string } }>, reply: FastifyReply) {
    const { pipelineId, stageId } = request.params
    await this.pipelineService.deleteStage(request, pipelineId, stageId)
    return reply.status(204).send()
  }

  /**
   * PUT /pipelines/:pipelineId/stages/reorder - Reorder all stages
   */
  async reorderStages(request: FastifyRequest<{ Params: { pipelineId: string } }>, reply: FastifyReply) {
    const { pipelineId } = request.params
    const { stageIds } = reorderStagesSchema.parse(request.body)
    const stages = await this.pipelineService.reorderStages(request, pipelineId, stageIds)
    return reply.send({ success: true, data: stages })
  }
}
