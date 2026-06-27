import type { FastifyRequest, FastifyReply } from 'fastify'
import type { SecurityAssignmentsService } from './security-assignments.service.js'
import {
  createAssignmentSchema,
  updateAssignmentSchema,
  availabilityQuerySchema,
  calendarQuerySchema,
  calendarSummaryQuerySchema,
} from './security-assignments.schema.js'
import { success, created, badRequest } from '../../utils/response.js'

export class SecurityAssignmentsController {
  constructor(private service: SecurityAssignmentsService) {}

  async listForDeal(request: FastifyRequest, reply: FastifyReply) {
    const { dealId } = request.params as { dealId: string }
    const assignments = await this.service.listByDeal(request, dealId)
    return success(reply, { assignments })
  }

  async createForDeal(request: FastifyRequest, reply: FastifyReply) {
    const { dealId } = request.params as { dealId: string }
    const parsed = createAssignmentSchema.safeParse(request.body)
    if (!parsed.success) return badRequest(reply, 'Validation failed', parsed.error.format())
    const result = await this.service.createForDeal(request, dealId, parsed.data)
    return created(reply, result)
  }

  async staffing(request: FastifyRequest, reply: FastifyReply) {
    const { dealId } = request.params as { dealId: string }
    const result = await this.service.getStaffingStatus(request, dealId)
    return success(reply, result)
  }

  async update(request: FastifyRequest, reply: FastifyReply) {
    const { id } = request.params as { id: string }
    const parsed = updateAssignmentSchema.safeParse(request.body)
    if (!parsed.success) return badRequest(reply, 'Validation failed', parsed.error.format())
    const result = await this.service.update(request, id, parsed.data)
    return success(reply, result)
  }

  async delete(request: FastifyRequest, reply: FastifyReply) {
    const { id } = request.params as { id: string }
    await this.service.delete(request, id)
    return success(reply, { deleted: true })
  }

  async availability(request: FastifyRequest, reply: FastifyReply) {
    const { id } = request.params as { id: string }
    const parsed = availabilityQuerySchema.safeParse(request.query)
    if (!parsed.success) return badRequest(reply, 'Validation failed', parsed.error.format())
    const result = await this.service.getContractorAvailability(request, id, parsed.data)
    return success(reply, result)
  }

  async calendar(request: FastifyRequest, reply: FastifyReply) {
    const parsed = calendarQuerySchema.safeParse(request.query)
    if (!parsed.success) return badRequest(reply, 'Validation failed', parsed.error.format())
    const result = await this.service.getCalendar(request, parsed.data)
    return success(reply, result)
  }

  async calendarSummary(request: FastifyRequest, reply: FastifyReply) {
    const parsed = calendarSummaryQuerySchema.safeParse(request.query)
    if (!parsed.success) return badRequest(reply, 'Validation failed', parsed.error.format())
    const result = await this.service.getCalendarSummary(request, parsed.data)
    return success(reply, result)
  }
}
