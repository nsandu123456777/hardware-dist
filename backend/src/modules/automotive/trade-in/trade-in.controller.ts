import type { FastifyRequest, FastifyReply } from 'fastify'
import type { TradeInService } from './trade-in.service.js'
import { TradeInApprovalService } from './trade-in-approval.service.js'
import {
  createTradeInSchema,
  updateTradeInSchema,
  updateTradeInStatusSchema,
  listTradeInQuerySchema,
  approveTradeInSchema,
  rejectTradeInSchema,
  updateFinanceInfoSchema,
  updateSettlementInfoSchema,
  requestClearanceSchema,
  receiveClearanceSchema,
  overviewQuerySchema,
} from './trade-in.schema.js'
import { success, created, badRequest, noContent, paginated } from '../../../utils/response.js'
import { BadRequestError } from '../../../utils/errors.js'

export class TradeInController {
  private approvalService = new TradeInApprovalService()

  constructor(private tradeInService: TradeInService) {}

  async list(request: FastifyRequest, reply: FastifyReply) {
    const parseResult = listTradeInQuerySchema.safeParse(request.query)
    if (!parseResult.success) {
      return badRequest(reply, 'Invalid query parameters', parseResult.error.format())
    }

    const result = await this.tradeInService.list(request, parseResult.data)
    // Use paginated() for list endpoints (API_PATTERNS.md)
    return paginated(reply, result.items, result.pagination)
  }

  async getById(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const tradeIn = await this.tradeInService.getById(request, request.params.id)
    // Use success() for single items (API_PATTERNS.md)
    return success(reply, { tradeIn })
  }

  async create(request: FastifyRequest, reply: FastifyReply) {
    const parseResult = createTradeInSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const tradeIn = await this.tradeInService.create(request, parseResult.data)
    return created(reply, { tradeIn })
  }

  async update(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const parseResult = updateTradeInSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const tradeIn = await this.tradeInService.update(request, request.params.id, parseResult.data)
    return success(reply, { tradeIn })
  }

  async updateStatus(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const parseResult = updateTradeInStatusSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const tradeIn = await this.tradeInService.updateStatus(request, request.params.id, parseResult.data)
    return success(reply, { tradeIn })
  }

  async delete(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    await this.tradeInService.delete(request, request.params.id)
    return noContent(reply)
  }

  async requestApproval(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const result = await this.approvalService.requestApproval(request, request.params.id)

    if (result.autoApproved) {
      return success(reply, {
        message: 'Trade-in auto-approved (below threshold)',
        tradeIn: result.tradeIn,
      })
    }

    return success(reply, {
      message: 'Approval requested',
      approval: result.approval,
    })
  }

  async approve(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const parseResult = approveTradeInSchema.safeParse(request.body)
    if (!parseResult.success) {
      throw new BadRequestError(parseResult.error.errors[0].message)
    }

    const tradeIn = await this.approvalService.approve(request, request.params.id, parseResult.data.notes)
    return success(reply, { tradeIn })
  }

  async reject(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const parseResult = rejectTradeInSchema.safeParse(request.body)
    if (!parseResult.success) {
      throw new BadRequestError(parseResult.error.errors[0].message)
    }

    const tradeIn = await this.approvalService.reject(request, request.params.id, parseResult.data.reason)
    return success(reply, { tradeIn })
  }

  async convert(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const { id } = request.params

    const { tradeIn, vehicle } = await this.tradeInService.convertToVehicle(request, id)

    return reply.code(201).send({
      success: true,
      data: {
        message: 'Trade-in converted to vehicle successfully',
        tradeIn,
        vehicle,
      },
    })
  }

  async listAvailableForDeal(request: FastifyRequest, reply: FastifyReply) {
    const tenantId = request.tenant!.id
    const { search, contactId, excludeDealId } = request.query as {
      search?: string
      contactId?: string
      excludeDealId?: string
    }

    const tradeIns = await this.tradeInService.listAvailableForDeal(tenantId, { search, contactId, excludeDealId })

    return success(reply, { tradeIns })
  }

  // ============================================
  // Finance/Settlement Endpoints (Phase 1)
  // ============================================

  async updateFinanceInfo(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const parseResult = updateFinanceInfoSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const tradeIn = await this.tradeInService.updateFinanceInfo(request, request.params.id, parseResult.data)
    return success(reply, { tradeIn })
  }

  async updateSettlementInfo(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const parseResult = updateSettlementInfoSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const tradeIn = await this.tradeInService.updateSettlementInfo(request, request.params.id, parseResult.data)
    return success(reply, { tradeIn })
  }

  async requestClearance(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const parseResult = requestClearanceSchema.safeParse(request.body || {})
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const tradeIn = await this.tradeInService.requestClearance(request, request.params.id, parseResult.data)
    return success(reply, { tradeIn, message: 'Clearance requested' })
  }

  async receiveClearance(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const parseResult = receiveClearanceSchema.safeParse(request.body || {})
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const tradeIn = await this.tradeInService.receiveClearance(request, request.params.id, parseResult.data)
    return success(reply, { tradeIn, message: 'Clearance received' })
  }

  async completeClearance(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const tradeIn = await this.tradeInService.completeClearance(request, request.params.id)
    return success(reply, { tradeIn, message: 'Clearance completed' })
  }

  // ============================================
  // Activity Endpoints (Phase 2)
  // ============================================

  async addComment(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const { comment } = request.body as { comment?: string }
    if (!comment || comment.trim().length === 0) {
      return badRequest(reply, 'Comment is required')
    }

    const tradeIn = await this.tradeInService.addComment(request, request.params.id, comment.trim())
    return success(reply, { tradeIn })
  }

  async getActivities(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const { limit, offset } = request.query as { limit?: string; offset?: string }
    const result = await this.tradeInService.getActivities(
      request,
      request.params.id,
      limit ? parseInt(limit) : 50,
      offset ? parseInt(offset) : 0
    )
    return success(reply, result)
  }

  // ============================================
  // Overview Endpoint (Action-Based Dashboard)
  // ============================================

  async getOverview(request: FastifyRequest, reply: FastifyReply) {
    const parseResult = overviewQuerySchema.safeParse(request.query)
    if (!parseResult.success) {
      return badRequest(reply, 'Invalid query parameters', parseResult.error.format())
    }

    const result = await this.tradeInService.getOverview(request, parseResult.data)
    return success(reply, result)
  }
}
