import type { FastifyRequest, FastifyReply } from 'fastify'
import { sequencesService } from './sequences.service.js'
import {
  createSequenceSchema,
  updateSequenceSchema,
  listSequencesQuerySchema,
  createStepSchema,
  updateStepSchema,
  enrollContactsSchema,
  listEnrollmentsQuerySchema,
  sequenceParamsSchema,
  stepParamsSchema,
  enrollmentParamsSchema,
  type CreateSequenceInput,
  type UpdateSequenceInput,
  type CreateStepInput,
  type UpdateStepInput,
  type EnrollContactsInput,
} from './sequences.schema.js'
import { success, created, badRequest, notFound, paginated } from '../../utils/response.js'

export class SequencesController {
  /**
   * GET /sequences
   * List sequences with pagination and filtering
   */
  async listSequences(request: FastifyRequest<{ Querystring: Record<string, string> }>, reply: FastifyReply) {
    const parseResult = listSequencesQuerySchema.safeParse(request.query)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const tenantId = request.tenantId!
    const result = await sequencesService.listSequences(tenantId, parseResult.data)
    return paginated(reply, result.sequences, result.pagination)
  }

  /**
   * GET /sequences/:id
   * Get a single sequence with steps
   */
  async getSequence(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const paramsResult = sequenceParamsSchema.safeParse(request.params)
    if (!paramsResult.success) {
      return badRequest(reply, 'Invalid sequence ID')
    }

    const tenantId = request.tenantId!
    try {
      const sequence = await sequencesService.getSequence(tenantId, request.params.id)
      return success(reply, { sequence })
    } catch (error) {
      return notFound(reply, 'Sequence not found')
    }
  }

  /**
   * POST /sequences
   * Create a new sequence
   */
  async createSequence(request: FastifyRequest<{ Body: CreateSequenceInput }>, reply: FastifyReply) {
    const parseResult = createSequenceSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const tenantId = request.tenantId!
    const userId = request.userId!
    const sequence = await sequencesService.createSequence(tenantId, userId, parseResult.data)
    return created(reply, { sequence })
  }

  /**
   * PATCH /sequences/:id
   * Update a sequence
   */
  async updateSequence(
    request: FastifyRequest<{ Params: { id: string }; Body: UpdateSequenceInput }>,
    reply: FastifyReply
  ) {
    const paramsResult = sequenceParamsSchema.safeParse(request.params)
    if (!paramsResult.success) {
      return badRequest(reply, 'Invalid sequence ID')
    }

    const parseResult = updateSequenceSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const tenantId = request.tenantId!
    try {
      const sequence = await sequencesService.updateSequence(tenantId, request.params.id, parseResult.data)
      return success(reply, { sequence })
    } catch (error) {
      return notFound(reply, 'Sequence not found')
    }
  }

  /**
   * DELETE /sequences/:id
   * Delete a sequence
   */
  async deleteSequence(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const paramsResult = sequenceParamsSchema.safeParse(request.params)
    if (!paramsResult.success) {
      return badRequest(reply, 'Invalid sequence ID')
    }

    const tenantId = request.tenantId!
    try {
      await sequencesService.deleteSequence(tenantId, request.params.id)
      return success(reply, { message: 'Sequence deleted successfully' })
    } catch (error) {
      return notFound(reply, 'Sequence not found')
    }
  }

  /**
   * POST /sequences/:id/steps
   * Add a step to a sequence
   */
  async addStep(request: FastifyRequest<{ Params: { id: string }; Body: CreateStepInput }>, reply: FastifyReply) {
    const paramsResult = sequenceParamsSchema.safeParse(request.params)
    if (!paramsResult.success) {
      return badRequest(reply, 'Invalid sequence ID')
    }

    const parseResult = createStepSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const tenantId = request.tenantId!
    try {
      const step = await sequencesService.addStep(tenantId, request.params.id, parseResult.data)
      return created(reply, { step })
    } catch (error) {
      return notFound(reply, 'Sequence not found')
    }
  }

  /**
   * PATCH /sequences/:id/steps/:stepId
   * Update a step
   */
  async updateStep(
    request: FastifyRequest<{ Params: { id: string; stepId: string }; Body: UpdateStepInput }>,
    reply: FastifyReply
  ) {
    const paramsResult = stepParamsSchema.safeParse(request.params)
    if (!paramsResult.success) {
      return badRequest(reply, 'Invalid parameters')
    }

    const parseResult = updateStepSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const tenantId = request.tenantId!
    try {
      const step = await sequencesService.updateStep(
        tenantId,
        request.params.id,
        request.params.stepId,
        parseResult.data
      )
      return success(reply, { step })
    } catch (error) {
      return notFound(reply, 'Sequence or step not found')
    }
  }

  /**
   * DELETE /sequences/:id/steps/:stepId
   * Delete a step
   */
  async deleteStep(request: FastifyRequest<{ Params: { id: string; stepId: string } }>, reply: FastifyReply) {
    const paramsResult = stepParamsSchema.safeParse(request.params)
    if (!paramsResult.success) {
      return badRequest(reply, 'Invalid parameters')
    }

    const tenantId = request.tenantId!
    try {
      await sequencesService.deleteStep(tenantId, request.params.id, request.params.stepId)
      return success(reply, { message: 'Step deleted successfully' })
    } catch (error) {
      return notFound(reply, 'Sequence or step not found')
    }
  }

  /**
   * POST /sequences/:id/enroll
   * Enroll contacts in a sequence
   */
  async enrollContacts(
    request: FastifyRequest<{ Params: { id: string }; Body: EnrollContactsInput }>,
    reply: FastifyReply
  ) {
    const paramsResult = sequenceParamsSchema.safeParse(request.params)
    if (!paramsResult.success) {
      return badRequest(reply, 'Invalid sequence ID')
    }

    const parseResult = enrollContactsSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const tenantId = request.tenantId!
    try {
      const result = await sequencesService.enrollContacts(tenantId, request.params.id, parseResult.data)
      return created(reply, {
        enrollments: result.enrolled,
        skipped: result.skipped,
        summary: result.summary,
      })
    } catch (error: any) {
      if (error.message === 'Sequence not found') {
        return notFound(reply, error.message)
      }
      return badRequest(reply, error.message)
    }
  }

  /**
   * GET /sequences/:id/enrollments
   * List enrollments for a sequence
   */
  async listEnrollments(
    request: FastifyRequest<{ Params: { id: string }; Querystring: Record<string, string> }>,
    reply: FastifyReply
  ) {
    const paramsResult = sequenceParamsSchema.safeParse(request.params)
    if (!paramsResult.success) {
      return badRequest(reply, 'Invalid sequence ID')
    }

    const parseResult = listEnrollmentsQuerySchema.safeParse(request.query)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const tenantId = request.tenantId!
    try {
      const result = await sequencesService.listEnrollments(tenantId, request.params.id, parseResult.data)
      return paginated(reply, result.enrollments, result.pagination)
    } catch (error) {
      return notFound(reply, 'Sequence not found')
    }
  }

  /**
   * POST /sequences/:id/enrollments/:enrollmentId/cancel
   * Cancel an enrollment
   */
  async cancelEnrollment(
    request: FastifyRequest<{ Params: { id: string; enrollmentId: string } }>,
    reply: FastifyReply
  ) {
    const paramsResult = enrollmentParamsSchema.safeParse(request.params)
    if (!paramsResult.success) {
      return badRequest(reply, 'Invalid parameters')
    }

    const tenantId = request.tenantId!
    try {
      const enrollment = await sequencesService.cancelEnrollment(
        tenantId,
        request.params.id,
        request.params.enrollmentId
      )
      return success(reply, { enrollment })
    } catch (error) {
      return notFound(reply, 'Sequence or enrollment not found')
    }
  }

  /**
   * GET /sequences/:id/stats
   * Get sequence statistics
   */
  async getSequenceStats(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const paramsResult = sequenceParamsSchema.safeParse(request.params)
    if (!paramsResult.success) {
      return badRequest(reply, 'Invalid sequence ID')
    }

    const tenantId = request.tenantId!
    try {
      const stats = await sequencesService.getSequenceStats(tenantId, request.params.id)
      return success(reply, stats)
    } catch (error) {
      return notFound(reply, 'Sequence not found')
    }
  }
}

export const sequencesController = new SequencesController()
