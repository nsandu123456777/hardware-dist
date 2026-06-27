import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify'
import { invoiceController } from './invoice.controller.js'
import { invoiceService } from './invoice.service.js'
import { authenticate } from '../../middleware/authenticate.js'
import { requireTenant } from '../../middleware/requireTenant.js'
import { requirePermission } from '../../middleware/requirePermission.js'

export default async function invoiceRoutes(app: FastifyInstance) {
  // ============================================
  // Authenticated Routes
  // ============================================

  // List invoices
  app.get('/', {
    preHandler: [authenticate, requireTenant, requirePermission('invoices', 'read')],
    handler: invoiceController.listInvoices.bind(invoiceController),
  })

  // Get single invoice
  app.get('/:id', {
    preHandler: [authenticate, requireTenant, requirePermission('invoices', 'read')],
    handler: invoiceController.getInvoice.bind(invoiceController),
  })

  // Create invoice
  app.post('/', {
    preHandler: [authenticate, requireTenant, requirePermission('invoices', 'create')],
    handler: invoiceController.createInvoice.bind(invoiceController),
  })

  // Update invoice
  app.patch('/:id', {
    preHandler: [authenticate, requireTenant, requirePermission('invoices', 'update')],
    handler: invoiceController.updateInvoice.bind(invoiceController),
  })

  // Delete invoice
  app.delete('/:id', {
    preHandler: [authenticate, requireTenant, requirePermission('invoices', 'delete')],
    handler: invoiceController.deleteInvoice.bind(invoiceController),
  })

  // ============================================
  // Invoice Lifecycle
  // ============================================

  // Finalize invoice
  app.post('/:id/finalize', {
    preHandler: [authenticate, requireTenant, requirePermission('invoices', 'update')],
    handler: invoiceController.finalizeInvoice.bind(invoiceController),
  })

  // Cancel invoice
  app.post('/:id/cancel', {
    preHandler: [authenticate, requireTenant, requirePermission('invoices', 'update')],
    handler: invoiceController.cancelInvoice.bind(invoiceController),
  })

  // Mark paid + create Job (R.12 commercial chain — NSA fork)
  app.post('/:id/mark-paid', {
    preHandler: [authenticate, requireTenant, requirePermission('invoices', 'update')],
    handler: invoiceController.markPaid.bind(invoiceController),
  })

  // ============================================
  // Payments
  // ============================================

  // Record payment
  app.post('/:id/payments', {
    preHandler: [authenticate, requireTenant, requirePermission('invoices', 'update')],
    handler: invoiceController.recordPayment.bind(invoiceController),
  })

  // Get payments
  app.get('/:id/payments', {
    preHandler: [authenticate, requireTenant, requirePermission('invoices', 'read')],
    handler: invoiceController.getPayments.bind(invoiceController),
  })

  // Delete payment
  app.delete('/:id/payments/:paymentId', {
    preHandler: [authenticate, requireTenant, requirePermission('invoices', 'update')],
    handler: invoiceController.deletePayment.bind(invoiceController),
  })

  // ============================================
  // Sharing
  // ============================================

  // Generate share link
  app.post('/:id/share', {
    preHandler: [authenticate, requireTenant, requirePermission('invoices', 'update')],
    handler: invoiceController.generateShareLink.bind(invoiceController),
  })

  // Revoke share link
  app.delete('/:id/share', {
    preHandler: [authenticate, requireTenant, requirePermission('invoices', 'update')],
    handler: invoiceController.revokeShareLink.bind(invoiceController),
  })

  // ============================================
  // PDF & Email
  // ============================================

  // Download PDF
  app.get('/:id/pdf', {
    preHandler: [authenticate, requireTenant, requirePermission('invoices', 'read')],
    handler: invoiceController.downloadPDF.bind(invoiceController),
  })

  // Send invoice via email
  app.post('/:id/send', {
    preHandler: [authenticate, requireTenant, requirePermission('invoices', 'update')],
    handler: invoiceController.sendInvoice.bind(invoiceController),
  })
}

// ============================================
// Public Routes (No Authentication)
// ============================================

export async function publicInvoiceRoutes(app: FastifyInstance) {
  // Get invoice by public token
  app.get('/i/:token', async (request: FastifyRequest<{ Params: { token: string } }>, reply: FastifyReply) => {
    const invoice = await invoiceService.getByPublicToken(request.params.token)

    if (!invoice) {
      return reply.status(404).send({
        success: false,
        error: 'Invoice not found or link has expired',
      })
    }

    return reply.send({
      success: true,
      data: { invoice },
    })
  })

  // Download PDF by public token
  app.get('/i/:token/pdf', async (request: FastifyRequest<{ Params: { token: string } }>, reply: FastifyReply) => {
    const pdfResult = await invoiceService.generatePDFByPublicToken(request.params.token)

    if (!pdfResult) {
      return reply.status(404).send({
        success: false,
        error: 'Invoice not found or link has expired',
      })
    }

    return reply
      .header('Content-Type', 'application/pdf')
      .header('Content-Disposition', `attachment; filename="${pdfResult.filename}"`)
      .send(pdfResult.buffer)
  })

  // Initiate payment for invoice by public token
  app.post('/i/:token/pay', async (request: FastifyRequest<{ Params: { token: string } }>, reply: FastifyReply) => {
    try {
      const result = await invoiceService.initiatePaymentByToken(request.params.token)

      if (!result) {
        return reply.status(404).send({
          success: false,
          error: 'Invoice not found or link has expired',
        })
      }

      return reply.send({
        success: true,
        data: result,
      })
    } catch (error) {
      if (error instanceof Error) {
        return reply.status(400).send({
          success: false,
          error: error.message,
        })
      }
      throw error
    }
  })
}
