import type { FastifyRequest, FastifyReply } from 'fastify'
import type { VehicleService } from './vehicle.service.js'
import { success, created, badRequest, noContent, paginated } from '../../../utils/response.js'
import {
  createVehicleSchema,
  updateVehicleSchema,
  updateVehicleStatusSchema,
  listVehicleQuerySchema,
} from './vehicle.schema.js'

export class VehicleController {
  constructor(private vehicleService: VehicleService) {}

  async list(request: FastifyRequest, reply: FastifyReply) {
    const parseResult = listVehicleQuerySchema.safeParse(request.query)
    if (!parseResult.success) {
      return badRequest(reply, 'Invalid query parameters', parseResult.error.format())
    }

    const result = await this.vehicleService.list(request, parseResult.data)
    return paginated(reply, result.items, result.pagination)
  }

  async getById(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const vehicle = await this.vehicleService.getById(request, request.params.id)
    return success(reply, { vehicle })
  }

  async create(request: FastifyRequest, reply: FastifyReply) {
    const parseResult = createVehicleSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const vehicle = await this.vehicleService.create(request, parseResult.data)
    return created(reply, { vehicle })
  }

  async update(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const parseResult = updateVehicleSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const vehicle = await this.vehicleService.update(request, request.params.id, parseResult.data)
    return success(reply, { vehicle })
  }

  async updateStatus(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const parseResult = updateVehicleStatusSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const vehicle = await this.vehicleService.updateStatus(request, request.params.id, parseResult.data)
    return success(reply, { vehicle })
  }

  async delete(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    await this.vehicleService.delete(request, request.params.id)
    return noContent(reply)
  }

  async getMakes(request: FastifyRequest, reply: FastifyReply) {
    const makes = await this.vehicleService.getMakes(request)
    return success(reply, { makes })
  }

  async getModels(request: FastifyRequest<{ Params: { make: string } }>, reply: FastifyReply) {
    const models = await this.vehicleService.getModels(request, request.params.make)
    return success(reply, { models })
  }
}
