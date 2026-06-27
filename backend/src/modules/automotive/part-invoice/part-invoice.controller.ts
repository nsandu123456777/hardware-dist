import type { FastifyRequest, FastifyReply } from 'fastify'
import { partInvoiceService } from './part-invoice.service.js'
import { success, created, badRequest, paginated } from '../../../utils/response.js'
import {
  createPartInvoiceSchema,
  listPartInvoicesQuerySchema,
  recordPartInvoicePaymentSchema,
  partInvoiceSummaryQuerySchema,
} from './part-invoice.schema.js'

export class PartInvoiceController {
  async list(request: FastifyRequest, reply: FastifyReply) {
    const parseResult = listPartInvoicesQuerySchema.safeParse(request.query)
    if (!parseResult.success) {
      return badRequest(reply, 'Invalid query parameters', parseResult.error.format())
    }

    const result = await partInvoiceService.list(request, parseResult.data)
    return paginated(reply, result.data, result.meta)
  }

  async getSummary(request: FastifyRequest, reply: FastifyReply) {
    const parseResult = partInvoiceSummaryQuerySchema.safeParse(request.query)
    if (!parseResult.success) {
      return badRequest(reply, 'Invalid query parameters', parseResult.error.format())
    }

    const summary = await partInvoiceService.getSummary(request, parseResult.data)
    return success(reply, { summary })
  }

  async getById(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const invoice = await partInvoiceService.getById(request, request.params.id)
    return success(reply, { invoice })
  }

  async create(request: FastifyRequest, reply: FastifyReply) {
    const parseResult = createPartInvoiceSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const invoice = await partInvoiceService.create(request, parseResult.data)
    return created(reply, { invoice })
  }

  async recordPayment(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const parseResult = recordPartInvoicePaymentSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const invoice = await partInvoiceService.recordPayment(request, request.params.id, parseResult.data)
    return success(reply, { invoice })
  }

  async void(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const body = request.body as { reason?: string }
    if (!body.reason || typeof body.reason !== 'string' || body.reason.length === 0) {
      return badRequest(reply, 'Reason is required')
    }

    const invoice = await partInvoiceService.voidInvoice(request, request.params.id, body.reason)
    return success(reply, { invoice })
  }
}

export const partInvoiceController = new PartInvoiceController()
