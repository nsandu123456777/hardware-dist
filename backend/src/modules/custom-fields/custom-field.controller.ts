import type { FastifyRequest, FastifyReply } from 'fastify'
import { customFieldService } from './custom-field.service.js'
import {
  createCustomFieldSchema,
  updateCustomFieldSchema,
  reorderCustomFieldsSchema,
  listCustomFieldsQuerySchema,
  type CrmEntityType,
} from './custom-field.schema.js'
import { BadRequestError } from '../../utils/errors.js'

class CustomFieldController {
  /**
   * List all custom field definitions for an entity type
   * GET /custom-fields?entityType=contact
   */
  async listFields(request: FastifyRequest, reply: FastifyReply) {
    const queryResult = listCustomFieldsQuerySchema.safeParse(request.query)
    if (!queryResult.success) {
      throw new BadRequestError(queryResult.error.errors[0]?.message || 'Invalid query parameters')
    }

    const { entityType, includeInactive } = queryResult.data
    const fields = await customFieldService.list(request, entityType, includeInactive)

    return reply.send({
      success: true,
      data: fields,
    })
  }

  /**
   * Get a single custom field definition
   * GET /custom-fields/:id
   */
  async getField(request: FastifyRequest, reply: FastifyReply) {
    const { id } = request.params as { id: string }
    const field = await customFieldService.getById(request, id)

    return reply.send({
      success: true,
      data: field,
    })
  }

  /**
   * Create a new custom field definition
   * POST /custom-fields
   */
  async createField(request: FastifyRequest, reply: FastifyReply) {
    const bodyResult = createCustomFieldSchema.safeParse(request.body)
    if (!bodyResult.success) {
      throw new BadRequestError(bodyResult.error.errors[0]?.message || 'Invalid request body')
    }

    const field = await customFieldService.create(request, bodyResult.data)

    return reply.status(201).send({
      success: true,
      data: field,
    })
  }

  /**
   * Update a custom field definition
   * PATCH /custom-fields/:id
   */
  async updateField(request: FastifyRequest, reply: FastifyReply) {
    const { id } = request.params as { id: string }

    const bodyResult = updateCustomFieldSchema.safeParse(request.body)
    if (!bodyResult.success) {
      throw new BadRequestError(bodyResult.error.errors[0]?.message || 'Invalid request body')
    }

    const field = await customFieldService.update(request, id, bodyResult.data)

    return reply.send({
      success: true,
      data: field,
    })
  }

  /**
   * Delete a custom field definition
   * DELETE /custom-fields/:id
   */
  async deleteField(request: FastifyRequest, reply: FastifyReply) {
    const { id } = request.params as { id: string }
    await customFieldService.delete(request, id)

    return reply.send({
      success: true,
      message: 'Custom field deleted',
    })
  }

  /**
   * Reorder custom fields for an entity type
   * POST /custom-fields/reorder?entityType=contact
   */
  async reorderFields(request: FastifyRequest, reply: FastifyReply) {
    const queryResult = listCustomFieldsQuerySchema.safeParse(request.query)
    if (!queryResult.success) {
      throw new BadRequestError(queryResult.error.errors[0]?.message || 'Invalid query parameters')
    }

    const bodyResult = reorderCustomFieldsSchema.safeParse(request.body)
    if (!bodyResult.success) {
      throw new BadRequestError(bodyResult.error.errors[0]?.message || 'Invalid request body')
    }

    const { entityType } = queryResult.data
    const { fieldIds } = bodyResult.data

    const fields = await customFieldService.reorder(request, entityType, fieldIds)

    return reply.send({
      success: true,
      data: fields,
    })
  }

  /**
   * Validate custom field values
   * POST /custom-fields/validate?entityType=contact
   */
  async validateValues(request: FastifyRequest, reply: FastifyReply) {
    const queryResult = listCustomFieldsQuerySchema.safeParse(request.query)
    if (!queryResult.success) {
      throw new BadRequestError(queryResult.error.errors[0]?.message || 'Invalid query parameters')
    }

    const { entityType } = queryResult.data
    const values = request.body as Record<string, unknown>

    const result = await customFieldService.validateValues(request, entityType, values)

    return reply.send({
      success: true,
      data: result,
    })
  }
}

export const customFieldController = new CustomFieldController()
