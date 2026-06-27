import type { FastifyRequest, FastifyReply } from 'fastify'
import { quoteTemplateService } from './quote-template.service.js'
import {
  createQuoteTemplateSchema,
  updateQuoteTemplateSchema,
  listQuoteTemplatesQuerySchema,
  duplicateTemplateSchema,
  previewPDFSchema,
  setDefaultTemplateSchema,
  type CreateQuoteTemplateInput,
  type UpdateQuoteTemplateInput,
  type DuplicateTemplateInput,
  type PreviewPDFInput,
  type SetDefaultTemplateInput,
} from './quote-template.schema.js'
import { success, created, badRequest, paginated } from '../../utils/response.js'

export class QuoteTemplateController {
  /**
   * GET /quote-templates
   * List quote templates with pagination, filtering, and sorting
   */
  async listTemplates(request: FastifyRequest<{ Querystring: Record<string, string> }>, reply: FastifyReply) {
    const parseResult = listQuoteTemplatesQuerySchema.safeParse(request.query)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const result = await quoteTemplateService.list(request, parseResult.data)
    return paginated(reply, result.templates, result.pagination)
  }

  /**
   * GET /quote-templates/default
   * Get the default template for the tenant
   */
  async getDefaultTemplate(request: FastifyRequest, reply: FastifyReply) {
    const template = await quoteTemplateService.getDefault(request)
    return success(reply, { template })
  }

  /**
   * GET /quote-templates/:id
   * Get a single quote template
   */
  async getTemplate(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const template = await quoteTemplateService.getById(request, request.params.id)
    return success(reply, { template })
  }

  /**
   * POST /quote-templates
   * Create a new quote template
   */
  async createTemplate(request: FastifyRequest<{ Body: CreateQuoteTemplateInput }>, reply: FastifyReply) {
    const parseResult = createQuoteTemplateSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const template = await quoteTemplateService.create(request, parseResult.data)
    return created(reply, { template })
  }

  /**
   * PATCH /quote-templates/:id
   * Update a quote template
   */
  async updateTemplate(
    request: FastifyRequest<{ Params: { id: string }; Body: UpdateQuoteTemplateInput }>,
    reply: FastifyReply
  ) {
    const parseResult = updateQuoteTemplateSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const template = await quoteTemplateService.update(request, request.params.id, parseResult.data)
    return success(reply, { template })
  }

  /**
   * DELETE /quote-templates/:id
   * Delete a quote template
   */
  async deleteTemplate(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    await quoteTemplateService.delete(request, request.params.id)
    return success(reply, { message: 'Template deleted' })
  }

  /**
   * POST /quote-templates/:id/duplicate
   * Duplicate a quote template
   */
  async duplicateTemplate(
    request: FastifyRequest<{ Params: { id: string }; Body: DuplicateTemplateInput }>,
    reply: FastifyReply
  ) {
    const parseResult = duplicateTemplateSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const template = await quoteTemplateService.duplicate(request, request.params.id, parseResult.data)
    return created(reply, { template })
  }

  /**
   * POST /quote-templates/:id/set-default
   * Set a template as the default for the tenant
   */
  async setAsDefault(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const template = await quoteTemplateService.setAsDefault(request, request.params.id)
    return success(reply, { template })
  }

  /**
   * POST /quote-templates/preview-pdf
   * Generate a preview PDF using template settings and sample data.
   * Allows users to see exactly what their PDF will look like.
   */
  async previewPDF(request: FastifyRequest<{ Body: PreviewPDFInput }>, reply: FastifyReply) {
    const parseResult = previewPDFSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const result = await quoteTemplateService.generatePreviewPDF(request, parseResult.data)

    reply
      .header('Content-Type', result.contentType)
      .header('Content-Disposition', `attachment; filename="${result.filename}"`)
      .header('Content-Length', result.size)

    return reply.send(result.buffer)
  }

  /**
   * GET /quote-templates/defaults/tenant
   * Get the tenant's default templates for quotes and invoices
   */
  async getTenantDefaults(request: FastifyRequest, reply: FastifyReply) {
    const defaults = await quoteTemplateService.getTenantDefaults(request)
    return success(reply, defaults)
  }

  /**
   * PUT /quote-templates/defaults/quote
   * Set the tenant's default template for quotes
   */
  async setQuoteDefault(request: FastifyRequest<{ Body: SetDefaultTemplateInput }>, reply: FastifyReply) {
    const parseResult = setDefaultTemplateSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const result = await quoteTemplateService.setTenantQuoteDefault(request, parseResult.data.templateId)
    return success(reply, result)
  }

  /**
   * PUT /quote-templates/defaults/invoice
   * Set the tenant's default template for invoices
   */
  async setInvoiceDefault(request: FastifyRequest<{ Body: SetDefaultTemplateInput }>, reply: FastifyReply) {
    const parseResult = setDefaultTemplateSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const result = await quoteTemplateService.setTenantInvoiceDefault(request, parseResult.data.templateId)
    return success(reply, result)
  }
}

export const quoteTemplateController = new QuoteTemplateController()
