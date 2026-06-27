import type { FastifyRequest, FastifyReply } from 'fastify'
import { pipelineFieldService } from './pipeline-field.service.js'
import { BadRequestError } from '../../utils/errors.js'
import {
  createPipelineFieldSchema,
  updatePipelineFieldSchema,
  reorderPipelineFieldsSchema,
  listPipelineFieldsQuerySchema,
} from './pipeline-field.schema.js'

class PipelineFieldController {
  /**
   * List all field definitions for a pipeline
   * GET /pipelines/:pipelineId/fields
   */
  async list(request: FastifyRequest, reply: FastifyReply) {
    const { pipelineId } = request.params as { pipelineId: string }
    const queryResult = listPipelineFieldsQuerySchema.safeParse(request.query)

    if (!queryResult.success) {
      throw new BadRequestError(queryResult.error.errors[0]?.message || 'Invalid query parameters')
    }

    const fields = await pipelineFieldService.list(request, pipelineId, queryResult.data.includeInactive)

    return reply.send({ success: true, data: fields })
  }

  /**
   * Get a single field definition
   * GET /pipelines/:pipelineId/fields/:fieldId
   */
  async getById(request: FastifyRequest, reply: FastifyReply) {
    const { pipelineId, fieldId } = request.params as { pipelineId: string; fieldId: string }

    const field = await pipelineFieldService.getById(request, pipelineId, fieldId)

    return reply.send({ success: true, data: field })
  }

  /**
   * Create a new field definition
   * POST /pipelines/:pipelineId/fields
   */
  async create(request: FastifyRequest, reply: FastifyReply) {
    const { pipelineId } = request.params as { pipelineId: string }
    const result = createPipelineFieldSchema.safeParse(request.body)

    if (!result.success) {
      throw new BadRequestError(result.error.errors[0]?.message || 'Invalid input')
    }

    const field = await pipelineFieldService.create(request, pipelineId, result.data)

    return reply.status(201).send({ success: true, data: field })
  }

  /**
   * Update a field definition
   * PATCH /pipelines/:pipelineId/fields/:fieldId
   */
  async update(request: FastifyRequest, reply: FastifyReply) {
    const { pipelineId, fieldId } = request.params as { pipelineId: string; fieldId: string }
    const result = updatePipelineFieldSchema.safeParse(request.body)

    if (!result.success) {
      throw new BadRequestError(result.error.errors[0]?.message || 'Invalid input')
    }

    const field = await pipelineFieldService.update(request, pipelineId, fieldId, result.data)

    return reply.send({ success: true, data: field })
  }

  /**
   * Delete a field definition
   * DELETE /pipelines/:pipelineId/fields/:fieldId
   */
  async delete(request: FastifyRequest, reply: FastifyReply) {
    const { pipelineId, fieldId } = request.params as { pipelineId: string; fieldId: string }

    await pipelineFieldService.delete(request, pipelineId, fieldId)

    return reply.status(204).send()
  }

  /**
   * Reorder fields within a pipeline
   * PUT /pipelines/:pipelineId/fields/reorder
   */
  async reorder(request: FastifyRequest, reply: FastifyReply) {
    const { pipelineId } = request.params as { pipelineId: string }
    const result = reorderPipelineFieldsSchema.safeParse(request.body)

    if (!result.success) {
      throw new BadRequestError(result.error.errors[0]?.message || 'Invalid input')
    }

    const fields = await pipelineFieldService.reorder(request, pipelineId, result.data.fieldIds)

    return reply.send({ success: true, data: fields })
  }
}

export const pipelineFieldController = new PipelineFieldController()
