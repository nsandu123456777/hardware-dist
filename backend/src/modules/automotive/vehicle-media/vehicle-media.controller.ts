import type { FastifyRequest, FastifyReply } from 'fastify'
import type { VehicleMediaService } from './vehicle-media.service.js'
import { success, created, noContent, badRequest } from '../../../utils/response.js'
import {
  uploadUrlSchema,
  confirmUploadSchema,
  reorderMediaSchema,
  setPrimarySchema,
  updateMediaSchema,
} from './vehicle-media.schema.js'

export class VehicleMediaController {
  constructor(private mediaService: VehicleMediaService) {}

  async list(request: FastifyRequest<{ Params: { vehicleId: string } }>, reply: FastifyReply) {
    const items = await this.mediaService.listByVehicle(request, request.params.vehicleId)
    return success(reply, { items })
  }

  /**
   * Get signed upload URL for direct upload to storage
   */
  async getUploadUrl(request: FastifyRequest<{ Params: { vehicleId: string } }>, reply: FastifyReply) {
    const parseResult = uploadUrlSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const result = await this.mediaService.getUploadUrl(request, request.params.vehicleId, parseResult.data)
    return success(reply, result)
  }

  /**
   * Confirm upload after file is uploaded to signed URL
   */
  async confirmUpload(request: FastifyRequest<{ Params: { vehicleId: string } }>, reply: FastifyReply) {
    const parseResult = confirmUploadSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const item = await this.mediaService.confirmUpload(request, request.params.vehicleId, parseResult.data)
    return created(reply, { item })
  }

  async delete(request: FastifyRequest<{ Params: { vehicleId: string; mediaId: string } }>, reply: FastifyReply) {
    await this.mediaService.delete(request, request.params.vehicleId, request.params.mediaId)
    return noContent(reply)
  }

  async reorder(request: FastifyRequest<{ Params: { vehicleId: string } }>, reply: FastifyReply) {
    const parseResult = reorderMediaSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const items = await this.mediaService.reorder(request, request.params.vehicleId, parseResult.data)
    return success(reply, { items })
  }

  async setPrimary(request: FastifyRequest<{ Params: { vehicleId: string } }>, reply: FastifyReply) {
    const parseResult = setPrimarySchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const item = await this.mediaService.setPrimary(request, request.params.vehicleId, parseResult.data.mediaId)
    return success(reply, { item })
  }

  async update(request: FastifyRequest<{ Params: { vehicleId: string; mediaId: string } }>, reply: FastifyReply) {
    const parseResult = updateMediaSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const item = await this.mediaService.update(
      request,
      request.params.vehicleId,
      request.params.mediaId,
      parseResult.data
    )
    return success(reply, { item })
  }
}
