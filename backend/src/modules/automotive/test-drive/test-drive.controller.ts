import type { FastifyRequest, FastifyReply } from 'fastify'
import type { TestDriveService } from './test-drive.service.js'
import {
  createTestDriveSchema,
  updateTestDriveSchema,
  listTestDriveQuerySchema,
  completeTestDriveSchema,
  cancelTestDriveSchema,
  rescheduleTestDriveSchema,
  getAvailableSlotsSchema,
} from './test-drive.schema.js'

export class TestDriveController {
  constructor(private testDriveService: TestDriveService) {}

  async list(request: FastifyRequest, reply: FastifyReply) {
    const query = listTestDriveQuerySchema.parse(request.query)
    const result = await this.testDriveService.list(request, query)

    return reply.send({
      success: true,
      data: result.items,
      meta: result.pagination,
    })
  }

  async getById(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const testDrive = await this.testDriveService.getById(request, request.params.id)

    return reply.send({
      success: true,
      data: { testDrive },
    })
  }

  async create(request: FastifyRequest, reply: FastifyReply) {
    const data = createTestDriveSchema.parse(request.body)
    const testDrive = await this.testDriveService.create(request, data)

    return reply.code(201).send({
      success: true,
      data: { testDrive },
    })
  }

  async update(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const data = updateTestDriveSchema.parse(request.body)
    const testDrive = await this.testDriveService.update(request, request.params.id, data)

    return reply.send({
      success: true,
      data: { testDrive },
    })
  }

  async complete(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const data = completeTestDriveSchema.parse(request.body || {})
    const result = await this.testDriveService.complete(request, request.params.id, data)

    return reply.send({
      success: true,
      data: result,
    })
  }

  async markNoShow(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const testDrive = await this.testDriveService.markNoShow(request, request.params.id)

    return reply.send({
      success: true,
      data: { testDrive },
    })
  }

  async cancel(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const data = cancelTestDriveSchema.parse(request.body)
    const testDrive = await this.testDriveService.cancel(request, request.params.id, data)

    return reply.send({
      success: true,
      data: { testDrive },
    })
  }

  async delete(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    await this.testDriveService.delete(request, request.params.id)

    return reply.code(204).send()
  }

  async getByVehicle(request: FastifyRequest<{ Params: { vehicleId: string } }>, reply: FastifyReply) {
    const testDrives = await this.testDriveService.getByVehicle(request, request.params.vehicleId)

    return reply.send({
      success: true,
      data: { testDrives },
    })
  }

  async getToday(request: FastifyRequest, reply: FastifyReply) {
    const { branchId } = request.query as { branchId?: string }
    const testDrives = await this.testDriveService.getToday(request, branchId)

    return reply.send({
      success: true,
      data: { testDrives },
    })
  }

  async getAvailableSlots(
    request: FastifyRequest<{ Params: { vehicleId: string }; Querystring: { date?: string; duration?: string } }>,
    reply: FastifyReply
  ) {
    const query = getAvailableSlotsSchema.parse({
      vehicleId: request.params.vehicleId,
      ...(request.query as object),
    })
    const slots = await this.testDriveService.getAvailableSlots(request.tenant!.id, query)

    return reply.send({
      success: true,
      data: { slots },
    })
  }
}
