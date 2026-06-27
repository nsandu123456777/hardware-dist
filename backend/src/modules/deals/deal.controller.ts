import type { FastifyRequest, FastifyReply } from 'fastify'
import type { DealService } from './deal.service.js'
import {
  createDealSchema,
  updateDealSchema,
  moveDealStageSchema,
  markDealOutcomeSchema,
  listDealsQuerySchema,
  kanbanQuerySchema,
  timelineQuerySchema,
} from './deal.schema.js'
import { paginated } from '../../utils/response.js'

export class DealController {
  constructor(private dealService: DealService) {}

  /**
   * GET /deals - List deals with filters
   */
  async listDeals(request: FastifyRequest, reply: FastifyReply) {
    const query = listDealsQuerySchema.parse(request.query)
    const result = await this.dealService.list(request, query)
    return paginated(reply, result.deals, result.pagination)
  }

  /**
   * GET /deals/kanban - Get kanban view
   */
  async getKanban(request: FastifyRequest, reply: FastifyReply) {
    const { pipelineId, search, branchId } = kanbanQuerySchema.parse(request.query)
    const result = await this.dealService.getKanban(request, pipelineId, search, branchId)
    return reply.send({ success: true, data: result })
  }

  /**
   * GET /deals/:id - Get deal by ID
   */
  async getDeal(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const { id } = request.params
    const deal = await this.dealService.getById(request, id)
    return reply.send({ success: true, data: deal })
  }

  /**
   * GET /deals/:id/history - Get deal stage history
   */
  async getDealHistory(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const { id } = request.params
    const history = await this.dealService.getStageHistory(request, id)
    return reply.send({ success: true, data: history })
  }

  /**
   * GET /deals/:id/timeline - Get unified deal timeline
   * Aggregates activities, stage history, and quote events
   */
  async getDealTimeline(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const { id } = request.params
    const { limit } = timelineQuerySchema.parse(request.query)
    const tenantId = request.tenant!.id
    const timeline = await this.dealService.getTimeline(tenantId, id, limit)
    return reply.send({ success: true, data: timeline })
  }

  /**
   * POST /deals - Create a new deal
   */
  async createDeal(request: FastifyRequest, reply: FastifyReply) {
    const data = createDealSchema.parse(request.body)
    const deal = await this.dealService.create(request, data)
    return reply.status(201).send({ success: true, data: deal })
  }

  /**
   * PATCH /deals/:id - Update a deal
   */
  async updateDeal(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const { id } = request.params
    const data = updateDealSchema.parse(request.body)
    const deal = await this.dealService.update(request, id, data)
    return reply.send({ success: true, data: deal })
  }

  /**
   * PATCH /deals/:id/stage - Move deal to a new stage (and optionally set position)
   */
  async moveDealStage(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const { id } = request.params
    const { stageId, order } = moveDealStageSchema.parse(request.body)
    const deal = await this.dealService.moveStage(request, id, stageId, order)
    return reply.send({ success: true, data: deal })
  }

  /**
   * PATCH /deals/:id/outcome - Mark deal as won or lost
   */
  async markDealOutcome(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const { id } = request.params
    const outcome = markDealOutcomeSchema.parse(request.body)
    const deal = await this.dealService.markOutcome(request, id, outcome)
    return reply.send({ success: true, data: deal })
  }

  /**
   * DELETE /deals/:id - Delete a deal
   */
  async deleteDeal(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const { id } = request.params
    await this.dealService.delete(request, id)
    return reply.status(204).send()
  }

  /**
   * POST /deals/:id/vehicle - Link vehicle to deal
   */
  async linkVehicle(
    request: FastifyRequest<{ Params: { id: string }; Body: { vehicleId: string } }>,
    reply: FastifyReply
  ) {
    const { id } = request.params
    const { vehicleId } = request.body
    const deal = await this.dealService.linkVehicle(request, id, vehicleId)
    return reply.send({ success: true, data: deal })
  }

  /**
   * DELETE /deals/:id/vehicle - Unlink vehicle from deal
   */
  async unlinkVehicle(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const { id } = request.params
    const deal = await this.dealService.unlinkVehicle(request, id)
    return reply.send({ success: true, data: deal })
  }

  /**
   * POST /deals/:id/trade-in - Link trade-in to deal
   */
  async linkTradeIn(
    request: FastifyRequest<{ Params: { id: string }; Body: { tradeInId: string; isPrimary?: boolean } }>,
    reply: FastifyReply
  ) {
    const { id } = request.params
    const { tradeInId, isPrimary } = request.body
    const deal = await this.dealService.linkTradeIn(request, id, tradeInId, isPrimary)
    return reply.send({ success: true, data: deal })
  }

  /**
   * DELETE /deals/:id/trade-in/:tradeInId - Unlink trade-in from deal
   */
  async unlinkTradeIn(request: FastifyRequest<{ Params: { id: string; tradeInId: string } }>, reply: FastifyReply) {
    const { id, tradeInId } = request.params
    const deal = await this.dealService.unlinkTradeIn(request, id, tradeInId)
    return reply.send({ success: true, data: deal })
  }
}
