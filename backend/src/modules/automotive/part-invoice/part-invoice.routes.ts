import type { FastifyInstance } from 'fastify'
import { requirePermission } from '../../../middleware/requirePermission.js'
import { partInvoiceController } from './part-invoice.controller.js'

export default async function partInvoiceRoutes(app: FastifyInstance): Promise<void> {
  // List part invoices (counter sales)
  app.get('/', {
    preHandler: [requirePermission('parts', 'read')],
    handler: partInvoiceController.list.bind(partInvoiceController),
  })

  // Get summary statistics
  app.get('/summary', {
    preHandler: [requirePermission('parts', 'read')],
    handler: partInvoiceController.getSummary.bind(partInvoiceController),
  })

  // Get single part invoice
  app.get('/:id', {
    preHandler: [requirePermission('parts', 'read')],
    handler: partInvoiceController.getById.bind(partInvoiceController),
  })

  // Create part invoice (counter sale) - requires 'sell' permission, not 'create'
  app.post('/', {
    preHandler: [requirePermission('parts', 'sell')],
    handler: partInvoiceController.create.bind(partInvoiceController),
  })

  // Record payment for part invoice - selling flow, not inventory management
  app.post('/:id/payment', {
    preHandler: [requirePermission('parts', 'sell')],
    handler: partInvoiceController.recordPayment.bind(partInvoiceController),
  })

  // Void part invoice (return stock) - requires 'void' permission
  app.post('/:id/void', {
    preHandler: [requirePermission('parts', 'void')],
    handler: partInvoiceController.void.bind(partInvoiceController),
  })
}
