import type { FastifyRequest, FastifyReply } from 'fastify'
import type { ActivityService } from './activity.service.js'
import {
  createActivitySchema,
  updateActivitySchema,
  listActivitiesQuerySchema,
  type CreateActivityInput,
  type UpdateActivityInput,
} from './activity.schema.js'
import { z } from 'zod'
import { success, created, badRequest, paginated } from '../../utils/response.js'

const uploadUrlSchema = z.object({
  filename: z.string().min(1),
  contentType: z.string().min(1),
})

const confirmAttachmentSchema = z.object({
  key: z.string().min(1),
  filename: z.string().min(1),
  contentType: z.string().min(1),
  size: z.number().int().min(0),
})

export class ActivityController {
  constructor(private activityService: ActivityService) {}

  /**
   * GET /activities
   * List activities with pagination, filtering, and sorting
   */
  async listActivities(request: FastifyRequest<{ Querystring: Record<string, string> }>, reply: FastifyReply) {
    const parseResult = listActivitiesQuerySchema.safeParse(request.query)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const result = await this.activityService.list(request, parseResult.data)
    return paginated(reply, result.activities, result.pagination)
  }

  /**
   * GET /activities/:id
   * Get a single activity
   */
  async getActivity(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const result = await this.activityService.getById(request, request.params.id)
    return success(reply, result)
  }

  /**
   * POST /activities
   * Create a new activity
   */
  async createActivity(request: FastifyRequest<{ Body: CreateActivityInput }>, reply: FastifyReply) {
    const parseResult = createActivitySchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const activity = await this.activityService.create(request, parseResult.data)
    return created(reply, { activity })
  }

  /**
   * PATCH /activities/:id
   * Update an activity
   */
  async updateActivity(
    request: FastifyRequest<{ Params: { id: string }; Body: UpdateActivityInput }>,
    reply: FastifyReply
  ) {
    const parseResult = updateActivitySchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const activity = await this.activityService.update(request, request.params.id, parseResult.data)
    return success(reply, { activity })
  }

  /**
   * DELETE /activities/:id
   * Soft delete an activity
   */
  async deleteActivity(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    await this.activityService.delete(request, request.params.id)
    return success(reply, { message: 'Activity deleted' })
  }

  /**
   * POST /activities/:id/complete
   * Mark a task as completed
   */
  async completeTask(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const activity = await this.activityService.completeTask(request, request.params.id)
    return success(reply, { activity })
  }

  /**
   * POST /activities/:id/uncomplete
   * Mark a task as not completed
   */
  async uncompleteTask(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const activity = await this.activityService.uncompleteTask(request, request.params.id)
    return success(reply, { activity })
  }

  /**
   * POST /activities/:id/stop-recurrence
   * Stop recurrence for a recurring task
   */
  async stopRecurrence(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const activity = await this.activityService.stopRecurrence(request, request.params.id)
    return success(reply, { activity })
  }

  /**
   * POST /activities/:id/attachments/upload-url
   * Get a signed upload URL for an activity attachment
   */
  async getAttachmentUploadUrl(
    request: FastifyRequest<{ Params: { id: string }; Body: { filename: string; contentType: string } }>,
    reply: FastifyReply
  ) {
    const parseResult = uploadUrlSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const result = await this.activityService.getUploadUrl(request, request.params.id, parseResult.data)
    return success(reply, result)
  }

  /**
   * POST /activities/:id/attachments/confirm
   * Confirm an attachment upload (auto-completes if criteria met)
   */
  async confirmAttachment(
    request: FastifyRequest<{
      Params: { id: string }
      Body: { key: string; filename: string; contentType: string; size: number }
    }>,
    reply: FastifyReply
  ) {
    const parseResult = confirmAttachmentSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const activity = await this.activityService.confirmAttachment(request, request.params.id, parseResult.data)
    return success(reply, { activity })
  }

  /**
   * DELETE /activities/:id/attachments/:key
   * Remove an attachment from an activity
   */
  async removeAttachment(request: FastifyRequest<{ Params: { id: string; key: string } }>, reply: FastifyReply) {
    const activity = await this.activityService.removeAttachment(
      request,
      request.params.id,
      decodeURIComponent(request.params.key)
    )
    return success(reply, { activity })
  }
}
