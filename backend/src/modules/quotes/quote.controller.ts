import type { FastifyRequest, FastifyReply } from 'fastify'
import type { QuoteService } from './quote.service.js'
import {
  createQuoteSchema,
  updateQuoteSchema,
  listQuotesQuerySchema,
  sendQuoteSchema,
  type CreateQuoteInput,
  type UpdateQuoteInput,
  type SendQuoteInput,
} from './quote.schema.js'
import { success, created, badRequest, paginated } from '../../utils/response.js'

export class QuoteController {
  constructor(private quoteService: QuoteService) {}

  /**
   * GET /quotes
   * List quotes with pagination, filtering, and sorting
   */
  async listQuotes(request: FastifyRequest<{ Querystring: Record<string, string> }>, reply: FastifyReply) {
    const parseResult = listQuotesQuerySchema.safeParse(request.query)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const result = await this.quoteService.list(request, parseResult.data)
    return paginated(reply, result.quotes, result.pagination)
  }

  /**
   * GET /quotes/:id
   * Get a single quote with full details
   */
  async getQuote(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const quote = await this.quoteService.getById(request, request.params.id)
    return success(reply, { quote })
  }

  /**
   * POST /quotes
   * Create a new quote
   */
  async createQuote(request: FastifyRequest<{ Body: CreateQuoteInput }>, reply: FastifyReply) {
    const parseResult = createQuoteSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const quote = await this.quoteService.create(request, parseResult.data)
    return created(reply, { quote })
  }

  /**
   * PATCH /quotes/:id
   * Update a quote
   */
  async updateQuote(request: FastifyRequest<{ Params: { id: string }; Body: UpdateQuoteInput }>, reply: FastifyReply) {
    const parseResult = updateQuoteSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const quote = await this.quoteService.update(request, request.params.id, parseResult.data)
    return success(reply, { quote })
  }

  /**
   * DELETE /quotes/:id
   * Soft delete a quote
   */
  async deleteQuote(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    await this.quoteService.delete(request, request.params.id)
    return success(reply, { message: 'Quote deleted' })
  }

  /**
   * POST /quotes/:id/send
   * Send quote via email with PDF attachment
   */
  async sendQuote(request: FastifyRequest<{ Params: { id: string }; Body: SendQuoteInput }>, reply: FastifyReply) {
    const parseResult = sendQuoteSchema.safeParse(request.body || {})
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const result = await this.quoteService.sendQuote(request, request.params.id, parseResult.data)

    return success(reply, result)
  }

  /**
   * POST /quotes/:id/accept
   * Mark quote as accepted
   */
  async acceptQuote(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const quote = await this.quoteService.acceptQuote(request, request.params.id)
    return success(reply, { quote })
  }

  /**
   * POST /quotes/:id/reject
   * Mark quote as rejected
   */
  async rejectQuote(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const quote = await this.quoteService.rejectQuote(request, request.params.id)
    return success(reply, { quote })
  }

  // ============================================
  // PDF Generation Methods
  // ============================================

  /**
   * GET /quotes/:id/pdf
   * Download quote as PDF
   */
  async downloadPDF(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const pdfResult = await this.quoteService.generatePDF(request, request.params.id)

    reply
      .header('Content-Type', pdfResult.contentType)
      .header('Content-Disposition', `attachment; filename="${pdfResult.filename}"`)
      .header('Content-Length', pdfResult.size)

    return reply.send(pdfResult.buffer)
  }

  /**
   * POST /quotes/:id/generate-pdf
   * Generate and store PDF in cloud storage
   */
  async generateAndStorePDF(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const result = await this.quoteService.generateAndStorePDF(request, request.params.id)
    return success(reply, result)
  }

  // ============================================
  // Public Sharing Methods
  // ============================================

  /**
   * POST /quotes/:id/share
   * Generate a public sharing link
   */
  async generateShareLink(
    request: FastifyRequest<{
      Params: { id: string }
      Body: { expiresInDays?: number }
    }>,
    reply: FastifyReply
  ) {
    const body = request.body || {}
    const result = await this.quoteService.generatePublicToken(request, request.params.id, body.expiresInDays)
    return success(reply, result)
  }

  /**
   * DELETE /quotes/:id/share
   * Revoke public sharing link
   */
  async revokeShareLink(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    await this.quoteService.revokePublicToken(request, request.params.id)
    return success(reply, { message: 'Public link revoked' })
  }

  // ============================================
  // Invoice Conversion
  // ============================================

  /**
   * POST /quotes/:id/convert-to-invoice
   * Convert an accepted quote to an invoice
   */
  async convertToInvoice(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const result = await this.quoteService.convertToInvoice(request, request.params.id)
    return created(reply, result)
  }
}
