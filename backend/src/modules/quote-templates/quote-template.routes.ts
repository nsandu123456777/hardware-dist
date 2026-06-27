import type { FastifyInstance } from 'fastify'
import { quoteTemplateController } from './quote-template.controller.js'
import { authenticate } from '../../middleware/authenticate.js'
import { requireTenant } from '../../middleware/requireTenant.js'
import { requirePermission } from '../../middleware/requirePermission.js'

export default async function quoteTemplateRoutes(app: FastifyInstance) {
  // All routes require authentication and tenant context
  // Templates use the 'quotes' permission resource since they're closely related

  // List templates
  app.get('/', {
    preHandler: [authenticate, requireTenant, requirePermission('quotes', 'read')],
    handler: quoteTemplateController.listTemplates.bind(quoteTemplateController),
  })

  // Get default template
  app.get('/default', {
    preHandler: [authenticate, requireTenant, requirePermission('quotes', 'read')],
    handler: quoteTemplateController.getDefaultTemplate.bind(quoteTemplateController),
  })

  // Generate preview PDF from template settings (must be before /:id routes)
  app.post('/preview-pdf', {
    preHandler: [authenticate, requireTenant, requirePermission('quotes', 'read')],
    handler: quoteTemplateController.previewPDF.bind(quoteTemplateController),
  })

  // Get single template
  app.get('/:id', {
    preHandler: [authenticate, requireTenant, requirePermission('quotes', 'read')],
    handler: quoteTemplateController.getTemplate.bind(quoteTemplateController),
  })

  // Create template
  app.post('/', {
    preHandler: [authenticate, requireTenant, requirePermission('quotes', 'create')],
    handler: quoteTemplateController.createTemplate.bind(quoteTemplateController),
  })

  // Update template
  app.patch('/:id', {
    preHandler: [authenticate, requireTenant, requirePermission('quotes', 'update')],
    handler: quoteTemplateController.updateTemplate.bind(quoteTemplateController),
  })

  // Delete template
  app.delete('/:id', {
    preHandler: [authenticate, requireTenant, requirePermission('quotes', 'delete')],
    handler: quoteTemplateController.deleteTemplate.bind(quoteTemplateController),
  })

  // Duplicate template
  app.post('/:id/duplicate', {
    preHandler: [authenticate, requireTenant, requirePermission('quotes', 'create')],
    handler: quoteTemplateController.duplicateTemplate.bind(quoteTemplateController),
  })

  // Set as default (legacy - sets isDefault flag on template)
  app.post('/:id/set-default', {
    preHandler: [authenticate, requireTenant, requirePermission('quotes', 'update')],
    handler: quoteTemplateController.setAsDefault.bind(quoteTemplateController),
  })

  // Get tenant default templates (for quotes and invoices separately)
  app.get('/defaults/tenant', {
    preHandler: [authenticate, requireTenant, requirePermission('quotes', 'read')],
    handler: quoteTemplateController.getTenantDefaults.bind(quoteTemplateController),
  })

  // Set tenant default template for quotes
  app.put('/defaults/quote', {
    preHandler: [authenticate, requireTenant, requirePermission('quotes', 'update')],
    handler: quoteTemplateController.setQuoteDefault.bind(quoteTemplateController),
  })

  // Set tenant default template for invoices
  app.put('/defaults/invoice', {
    preHandler: [authenticate, requireTenant, requirePermission('quotes', 'update')],
    handler: quoteTemplateController.setInvoiceDefault.bind(quoteTemplateController),
  })
}
