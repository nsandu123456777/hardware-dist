import type { FastifyRequest, FastifyReply } from 'fastify'
import { invoiceService } from './invoice.service.js'
import {
  createInvoiceSchema,
  updateInvoiceSchema,
  listInvoicesQuerySchema,
  recordPaymentSchema,
  sendInvoiceSchema,
} from './invoice.schema.js'
import { paginated } from '../../utils/response.js'

class InvoiceController {
  /**
   * GET /invoices - List invoices
   */
  async listInvoices(request: FastifyRequest, reply: FastifyReply) {
    const query = listInvoicesQuerySchema.parse(request.query)
    const result = await invoiceService.list(request, query)

    return paginated(reply, result.invoices, result.pagination)
  }

  /**
   * GET /invoices/:id - Get single invoice
   */
  async getInvoice(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const invoice = await invoiceService.getById(request, request.params.id)

    return reply.send({
      success: true,
      data: { invoice },
    })
  }

  /**
   * POST /invoices - Create invoice
   */
  async createInvoice(request: FastifyRequest, reply: FastifyReply) {
    const input = createInvoiceSchema.parse(request.body)
    const invoice = await invoiceService.create(request, input)

    return reply.status(201).send({
      success: true,
      data: { invoice },
      message: 'Invoice created successfully',
    })
  }

  /**
   * PATCH /invoices/:id - Update invoice
   */
  async updateInvoice(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const input = updateInvoiceSchema.parse(request.body)
    const invoice = await invoiceService.update(request, request.params.id, input)

    return reply.send({
      success: true,
      data: { invoice },
      message: 'Invoice updated successfully',
    })
  }

  /**
   * DELETE /invoices/:id - Delete invoice
   */
  async deleteInvoice(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    await invoiceService.delete(request, request.params.id)

    return reply.send({
      success: true,
      message: 'Invoice deleted successfully',
    })
  }

  /**
   * POST /invoices/:id/finalize - Finalize invoice
   */
  async finalizeInvoice(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const invoice = await invoiceService.finalize(request, request.params.id)

    return reply.send({
      success: true,
      data: { invoice },
      message: 'Invoice finalized successfully',
    })
  }

  /**
   * POST /invoices/:id/cancel - Cancel invoice
   */
  async cancelInvoice(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const invoice = await invoiceService.cancel(request, request.params.id)

    return reply.send({
      success: true,
      data: { invoice },
      message: 'Invoice cancelled successfully',
    })
  }

  /**
   * POST /invoices/:id/mark-paid - Mark paid and create the operational Job (R.12)
   */
  async markPaid(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const job = await invoiceService.markPaid(request, request.params.id)

    return reply.send({
      success: true,
      data: { job },
      message: `Invoice paid. Job "${job.jobName}" created on the operations board.`,
    })
  }

  /**
   * POST /invoices/:id/payments - Record payment
   */
  async recordPayment(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const input = recordPaymentSchema.parse(request.body)
    const payment = await invoiceService.recordPayment(request, request.params.id, input)

    return reply.status(201).send({
      success: true,
      data: { payment },
      message: 'Payment recorded successfully',
    })
  }

  /**
   * GET /invoices/:id/payments - Get payments for invoice
   */
  async getPayments(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const payments = await invoiceService.getPayments(request, request.params.id)

    return reply.send({
      success: true,
      data: { payments },
    })
  }

  /**
   * DELETE /invoices/:id/payments/:paymentId - Delete payment
   */
  async deletePayment(request: FastifyRequest<{ Params: { id: string; paymentId: string } }>, reply: FastifyReply) {
    await invoiceService.deletePayment(request, request.params.id, request.params.paymentId)

    return reply.send({
      success: true,
      message: 'Payment deleted successfully',
    })
  }

  /**
   * POST /invoices/:id/share - Generate public sharing link
   */
  async generateShareLink(
    request: FastifyRequest<{ Params: { id: string }; Body: { expiresInDays?: number } }>,
    reply: FastifyReply
  ) {
    const expiresInDays = (request.body as { expiresInDays?: number })?.expiresInDays ?? 30
    const token = await invoiceService.generatePublicToken(request, request.params.id, expiresInDays)

    return reply.send({
      success: true,
      data: { token },
      message: 'Share link generated successfully',
    })
  }

  /**
   * DELETE /invoices/:id/share - Revoke public sharing link
   */
  async revokeShareLink(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    await invoiceService.revokePublicToken(request, request.params.id)

    return reply.send({
      success: true,
      message: 'Share link revoked successfully',
    })
  }

  /**
   * GET /invoices/:id/pdf - Download invoice PDF
   */
  async downloadPDF(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const pdfResult = await invoiceService.generatePDF(request, request.params.id)

    return reply
      .header('Content-Type', 'application/pdf')
      .header('Content-Disposition', `attachment; filename="${pdfResult.filename}"`)
      .send(pdfResult.buffer)
  }

  /**
   * POST /invoices/:id/send - Send invoice via email
   */
  async sendInvoice(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const input = sendInvoiceSchema.parse(request.body)
    const result = await invoiceService.sendInvoice(request, request.params.id, input)

    return reply.send({
      success: true,
      data: {
        invoice: result.invoice,
        emailSent: result.emailSent,
        publicUrl: result.publicUrl,
        emailLogId: result.emailLogId,
      },
      message: 'Invoice sent successfully',
    })
  }
}

export const invoiceController = new InvoiceController()
