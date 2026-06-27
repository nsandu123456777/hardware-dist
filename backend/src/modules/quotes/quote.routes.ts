import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify'
import { QuoteService } from './quote.service.js'
import { QuoteController } from './quote.controller.js'
import { authenticate } from '../../middleware/authenticate.js'
import { requireTenant } from '../../middleware/requireTenant.js'
import { requirePermission } from '../../middleware/requirePermission.js'
import {
  publicAcceptQuoteSchema,
  publicRejectQuoteSchema,
  publicCommentSchema,
  type PublicAcceptQuoteInput,
  type PublicRejectQuoteInput,
  type PublicCommentInput,
} from './quote.schema.js'

export default async function quoteRoutes(app: FastifyInstance) {
  const quoteService = new QuoteService()
  const quoteController = new QuoteController(quoteService)

  // ============================================
  // Authenticated Routes
  // ============================================

  // List quotes
  app.get('/', {
    preHandler: [authenticate, requireTenant, requirePermission('quotes', 'read')],
    handler: quoteController.listQuotes.bind(quoteController),
  })

  // Get single quote
  app.get('/:id', {
    preHandler: [authenticate, requireTenant, requirePermission('quotes', 'read')],
    handler: quoteController.getQuote.bind(quoteController),
  })

  // Create quote
  app.post('/', {
    preHandler: [authenticate, requireTenant, requirePermission('quotes', 'create')],
    handler: quoteController.createQuote.bind(quoteController),
  })

  // Update quote
  app.patch('/:id', {
    preHandler: [authenticate, requireTenant, requirePermission('quotes', 'update')],
    handler: quoteController.updateQuote.bind(quoteController),
  })

  // Delete quote
  app.delete('/:id', {
    preHandler: [authenticate, requireTenant, requirePermission('quotes', 'delete')],
    handler: quoteController.deleteQuote.bind(quoteController),
  })

  // ============================================
  // Quote Status Actions
  // ============================================

  app.post('/:id/send', {
    preHandler: [authenticate, requireTenant, requirePermission('quotes', 'update')],
    handler: quoteController.sendQuote.bind(quoteController),
  })

  app.post('/:id/accept', {
    preHandler: [authenticate, requireTenant, requirePermission('quotes', 'update')],
    handler: quoteController.acceptQuote.bind(quoteController),
  })

  app.post('/:id/reject', {
    preHandler: [authenticate, requireTenant, requirePermission('quotes', 'update')],
    handler: quoteController.rejectQuote.bind(quoteController),
  })

  // ============================================
  // PDF Generation Routes
  // ============================================

  // Download quote as PDF (generates on-demand)
  app.get('/:id/pdf', {
    preHandler: [authenticate, requireTenant, requirePermission('quotes', 'read')],
    handler: quoteController.downloadPDF.bind(quoteController),
  })

  // Generate and store PDF in cloud storage
  app.post('/:id/generate-pdf', {
    preHandler: [authenticate, requireTenant, requirePermission('quotes', 'update')],
    handler: quoteController.generateAndStorePDF.bind(quoteController),
  })

  // ============================================
  // Public Sharing Routes
  // ============================================

  // Generate a public sharing link
  app.post('/:id/share', {
    preHandler: [authenticate, requireTenant, requirePermission('quotes', 'update')],
    handler: quoteController.generateShareLink.bind(quoteController),
  })

  // Revoke public sharing link
  app.delete('/:id/share', {
    preHandler: [authenticate, requireTenant, requirePermission('quotes', 'update')],
    handler: quoteController.revokeShareLink.bind(quoteController),
  })

  // ============================================
  // Invoice Conversion
  // ============================================

  // Convert accepted quote to invoice
  app.post('/:id/convert-to-invoice', {
    preHandler: [authenticate, requireTenant, requirePermission('invoices', 'create')],
    handler: quoteController.convertToInvoice.bind(quoteController),
  })
}

// ============================================
// Public Routes (No Authentication)
// ============================================

/**
 * Register public quote routes
 * These are separate from authenticated routes and don't require auth
 *
 * Available endpoints:
 * - GET /q/:token - Get quote details
 * - GET /q/:token/pdf - Download quote PDF
 * - POST /q/:token/accept - Accept quote
 * - POST /q/:token/reject - Reject quote with reason
 * - POST /q/:token/comment - Add comment to quote
 * - GET /q/:token/comments - Get quote comments
 */
export async function publicQuoteRoutes(app: FastifyInstance) {
  const quoteService = new QuoteService()

  // Get quote by public token (with extended response fields)
  app.get('/q/:token', async (request: FastifyRequest<{ Params: { token: string } }>, reply: FastifyReply) => {
    const quote = await quoteService.getByPublicTokenExtended(request.params.token)

    if (!quote) {
      return reply.status(404).send({
        success: false,
        error: 'Quote not found or link has expired',
      })
    }

    return reply.send({
      success: true,
      data: { quote },
    })
  })

  // Download PDF by public token
  app.get('/q/:token/pdf', async (request: FastifyRequest<{ Params: { token: string } }>, reply: FastifyReply) => {
    const pdfResult = await quoteService.generatePDFByPublicToken(request.params.token)

    if (!pdfResult) {
      return reply.status(404).send({
        success: false,
        error: 'Quote not found or link has expired',
      })
    }

    reply
      .header('Content-Type', pdfResult.contentType)
      .header('Content-Disposition', `attachment; filename="${pdfResult.filename}"`)
      .header('Content-Length', pdfResult.size)

    return reply.send(pdfResult.buffer)
  })

  // Accept quote from public link
  app.post(
    '/q/:token/accept',
    async (
      request: FastifyRequest<{
        Params: { token: string }
        Body: PublicAcceptQuoteInput
      }>,
      reply: FastifyReply
    ) => {
      // Validate request body
      const parseResult = publicAcceptQuoteSchema.safeParse(request.body || {})
      if (!parseResult.success) {
        return reply.status(400).send({
          success: false,
          error: 'Invalid request data',
          details: parseResult.error.flatten().fieldErrors,
        })
      }

      const result = await quoteService.acceptQuotePublic(request.params.token, parseResult.data)

      return reply.send({
        success: true,
        data: result,
        message: 'Quote accepted successfully',
      })
    }
  )

  // Reject quote from public link
  app.post(
    '/q/:token/reject',
    async (
      request: FastifyRequest<{
        Params: { token: string }
        Body: PublicRejectQuoteInput
      }>,
      reply: FastifyReply
    ) => {
      // Validate request body
      const parseResult = publicRejectQuoteSchema.safeParse(request.body || {})
      if (!parseResult.success) {
        return reply.status(400).send({
          success: false,
          error: 'Invalid request data',
          details: parseResult.error.flatten().fieldErrors,
        })
      }

      const result = await quoteService.rejectQuotePublic(request.params.token, parseResult.data)

      return reply.send({
        success: true,
        data: result,
        message: 'Quote declined',
      })
    }
  )

  // Add comment to quote from public link
  app.post(
    '/q/:token/comment',
    async (
      request: FastifyRequest<{
        Params: { token: string }
        Body: PublicCommentInput
      }>,
      reply: FastifyReply
    ) => {
      // Validate request body
      const parseResult = publicCommentSchema.safeParse(request.body)
      if (!parseResult.success) {
        return reply.status(400).send({
          success: false,
          error: 'Invalid request data',
          details: parseResult.error.flatten().fieldErrors,
        })
      }

      const result = await quoteService.addCommentPublic(request.params.token, parseResult.data)

      return reply.status(201).send({
        success: true,
        data: result,
        message: 'Comment added successfully',
      })
    }
  )

  // Get comments for quote from public link
  app.get('/q/:token/comments', async (request: FastifyRequest<{ Params: { token: string } }>, reply: FastifyReply) => {
    const comments = await quoteService.getCommentsPublic(request.params.token)

    return reply.send({
      success: true,
      data: { comments },
    })
  })
}
