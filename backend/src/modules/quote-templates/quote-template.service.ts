import type { FastifyRequest } from 'fastify'

import { prisma } from '../../config/index.js'
import type { Prisma } from '../../generated/prisma/client.js'
import { buildPaginationMeta } from '../../utils/pagination.js'
import { NotFoundError, BadRequestError } from '../../utils/errors.js'
import { logger } from '../../utils/logger.js'
import type {
  CreateQuoteTemplateInput,
  UpdateQuoteTemplateInput,
  ListQuoteTemplatesQuery,
  QuoteTemplateResponse,
  ListQuoteTemplatesResponse,
  TemplateBranding,
  LineItemTemplate,
  DuplicateTemplateInput,
  PreviewPDFInput,
  ApplicableTo,
  TenantDefaultsResponse,
} from './quote-template.schema.js'
import {
  generateQuotePDF,
  type GeneratePDFResult,
  type PDFQuoteData,
  type PDFTenantData,
  type PDFTemplateData,
  type PDFLineItem,
} from '../../services/pdf.service.js'

/**
 * Convert database record to API response format
 */
function toTemplateResponse(template: {
  id: string
  name: string
  description: string | null
  applicableTo: string
  isDefault: boolean
  isActive: boolean
  pdfLayout: string
  branding: unknown
  defaultTerms: string | null
  defaultNotes: string | null
  defaultValidityDays: number
  defaultCurrency: string
  defaultTaxRate: Prisma.Decimal
  defaultDiscount: Prisma.Decimal
  defaultLineItems: unknown
  paymentInstructions: string | null
  usageCount: number
  createdBy: string
  createdAt: Date
  updatedAt: Date
  creator?: {
    id: string
    firstName: string
    lastName: string
    email: string
  }
}): QuoteTemplateResponse {
  return {
    id: template.id,
    name: template.name,
    description: template.description,
    applicableTo: template.applicableTo as ApplicableTo,
    isDefault: template.isDefault,
    isActive: template.isActive,
    pdfLayout: template.pdfLayout as 'standard' | 'modern' | 'minimal',
    branding: (template.branding || {}) as TemplateBranding,
    defaultTerms: template.defaultTerms,
    defaultNotes: template.defaultNotes,
    defaultValidityDays: template.defaultValidityDays,
    defaultCurrency: template.defaultCurrency,
    defaultTaxRate: template.defaultTaxRate.toNumber(),
    defaultDiscount: template.defaultDiscount.toNumber(),
    defaultLineItems: (template.defaultLineItems || []) as LineItemTemplate[],
    paymentInstructions: template.paymentInstructions,
    usageCount: template.usageCount,
    createdBy: template.createdBy,
    createdAt: template.createdAt,
    updatedAt: template.updatedAt,
    creator: template.creator,
  }
}

class QuoteTemplateService {
  /**
   * Create a new quote template
   */
  async create(request: FastifyRequest, input: CreateQuoteTemplateInput): Promise<QuoteTemplateResponse> {
    const tenantId = request.tenant!.id
    const userId = request.user!.userId

    // If setting as default, unset any existing default
    if (input.isDefault) {
      await prisma.quoteTemplate.updateMany({
        where: { tenantId, isDefault: true },
        data: { isDefault: false },
      })
    }

    const template = await prisma.quoteTemplate.create({
      data: {
        tenantId,
        createdBy: userId,
        name: input.name,
        description: input.description,
        applicableTo: input.applicableTo || 'BOTH',
        isDefault: input.isDefault || false,
        pdfLayout: input.pdfLayout || 'standard',
        branding: input.branding || {},
        defaultTerms: input.defaultTerms,
        defaultNotes: input.defaultNotes,
        defaultValidityDays: input.defaultValidityDays || 30,
        defaultCurrency: input.defaultCurrency || 'ZAR',
        defaultTaxRate: input.defaultTaxRate || 15,
        defaultDiscount: input.defaultDiscount || 0,
        defaultLineItems: input.defaultLineItems || [],
        paymentInstructions: input.paymentInstructions,
      },
      include: {
        creator: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
      },
    })

    logger.info({ templateId: template.id, templateName: template.name, tenantId }, 'Quote template created')

    return toTemplateResponse(template)
  }

  /**
   * List quote templates with pagination and filtering
   */
  async list(request: FastifyRequest, query: ListQuoteTemplatesQuery): Promise<ListQuoteTemplatesResponse> {
    const tenantId = request.tenant!.id
    const { page = 1, limit = 20, search, isActive, applicableTo, sortBy = 'createdAt', sortOrder = 'desc' } = query

    const where: Record<string, unknown> = { tenantId }

    // Filter by active status if provided
    if (isActive !== undefined) {
      where.isActive = isActive
    }

    // Filter by applicableTo - when filtering for QUOTE or INVOICE, also include BOTH
    if (applicableTo) {
      if (applicableTo === 'QUOTE') {
        where.applicableTo = { in: ['QUOTE', 'BOTH'] }
      } else if (applicableTo === 'INVOICE') {
        where.applicableTo = { in: ['INVOICE', 'BOTH'] }
      } else {
        // BOTH - only return templates that are explicitly BOTH
        where.applicableTo = 'BOTH'
      }
    }

    // Search by name or description
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
      ]
    }

    const [templates, total] = await Promise.all([
      prisma.quoteTemplate.findMany({
        where,
        include: {
          creator: {
            select: { id: true, firstName: true, lastName: true, email: true },
          },
        },
        orderBy: { [sortBy]: sortOrder },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.quoteTemplate.count({ where }),
    ])

    return {
      templates: templates.map(toTemplateResponse),
      pagination: buildPaginationMeta(total, { page, limit, sortOrder }),
    }
  }

  /**
   * Get a single quote template by ID
   */
  async getById(request: FastifyRequest, id: string): Promise<QuoteTemplateResponse> {
    const tenantId = request.tenant!.id

    const template = await prisma.quoteTemplate.findFirst({
      where: { id, tenantId },
      include: {
        creator: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
      },
    })

    if (!template) {
      throw new NotFoundError('QuoteTemplate', id)
    }

    return toTemplateResponse(template)
  }

  /**
   * Get the default template for the tenant (if any)
   */
  async getDefault(request: FastifyRequest): Promise<QuoteTemplateResponse | null> {
    const tenantId = request.tenant!.id

    const template = await prisma.quoteTemplate.findFirst({
      where: { tenantId, isDefault: true, isActive: true },
      include: {
        creator: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
      },
    })

    if (!template) {
      return null
    }

    return toTemplateResponse(template)
  }

  /**
   * Update a quote template
   */
  async update(request: FastifyRequest, id: string, input: UpdateQuoteTemplateInput): Promise<QuoteTemplateResponse> {
    const tenantId = request.tenant!.id

    // Verify template exists
    const existing = await prisma.quoteTemplate.findFirst({
      where: { id, tenantId },
    })

    if (!existing) {
      throw new NotFoundError('QuoteTemplate', id)
    }

    // If updating name, check for uniqueness
    if (input.name && input.name !== existing.name) {
      const nameExists = await prisma.quoteTemplate.findFirst({
        where: { tenantId, name: input.name, id: { not: id } },
      })
      if (nameExists) {
        throw new BadRequestError(`Template with name "${input.name}" already exists`)
      }
    }

    // If setting as default, unset any existing default
    if (input.isDefault === true) {
      await prisma.quoteTemplate.updateMany({
        where: { tenantId, isDefault: true, id: { not: id } },
        data: { isDefault: false },
      })
    }

    const template = await prisma.quoteTemplate.update({
      where: { id },
      data: {
        ...(input.name !== undefined && { name: input.name }),
        ...(input.description !== undefined && { description: input.description }),
        ...(input.applicableTo !== undefined && { applicableTo: input.applicableTo }),
        ...(input.isDefault !== undefined && { isDefault: input.isDefault }),
        ...(input.isActive !== undefined && { isActive: input.isActive }),
        ...(input.pdfLayout !== undefined && { pdfLayout: input.pdfLayout }),
        ...(input.branding !== undefined && { branding: input.branding }),
        ...(input.defaultTerms !== undefined && { defaultTerms: input.defaultTerms }),
        ...(input.defaultNotes !== undefined && { defaultNotes: input.defaultNotes }),
        ...(input.defaultValidityDays !== undefined && { defaultValidityDays: input.defaultValidityDays }),
        ...(input.defaultCurrency !== undefined && { defaultCurrency: input.defaultCurrency }),
        ...(input.defaultTaxRate !== undefined && { defaultTaxRate: input.defaultTaxRate }),
        ...(input.defaultDiscount !== undefined && { defaultDiscount: input.defaultDiscount }),
        ...(input.defaultLineItems !== undefined && { defaultLineItems: input.defaultLineItems }),
        ...(input.paymentInstructions !== undefined && { paymentInstructions: input.paymentInstructions }),
      },
      include: {
        creator: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
      },
    })

    logger.info({ templateId: id, tenantId }, 'Quote template updated')

    return toTemplateResponse(template)
  }

  /**
   * Delete a quote template
   */
  async delete(request: FastifyRequest, id: string): Promise<void> {
    const tenantId = request.tenant!.id

    const template = await prisma.quoteTemplate.findFirst({
      where: { id, tenantId },
      include: { _count: { select: { quotes: true } } },
    })

    if (!template) {
      throw new NotFoundError('QuoteTemplate', id)
    }

    // Log warning if template is in use
    if (template._count.quotes > 0) {
      logger.warn({ templateId: id, quoteCount: template._count.quotes }, 'Deleting template that is used by quotes')
    }

    await prisma.quoteTemplate.delete({ where: { id } })

    logger.info({ templateId: id, tenantId }, 'Quote template deleted')
  }

  /**
   * Duplicate a quote template
   */
  async duplicate(request: FastifyRequest, id: string, input: DuplicateTemplateInput): Promise<QuoteTemplateResponse> {
    const tenantId = request.tenant!.id
    const userId = request.user!.userId

    const original = await prisma.quoteTemplate.findFirst({
      where: { id, tenantId },
    })

    if (!original) {
      throw new NotFoundError('QuoteTemplate', id)
    }

    // Check name uniqueness
    const nameExists = await prisma.quoteTemplate.findFirst({
      where: { tenantId, name: input.name },
    })
    if (nameExists) {
      throw new BadRequestError(`Template with name "${input.name}" already exists`)
    }

    const template = await prisma.quoteTemplate.create({
      data: {
        tenantId,
        createdBy: userId,
        name: input.name,
        description: original.description,
        applicableTo: original.applicableTo,
        isDefault: false, // Duplicates are never default
        isActive: original.isActive,
        pdfLayout: original.pdfLayout,
        branding: original.branding || {},
        defaultTerms: original.defaultTerms,
        defaultNotes: original.defaultNotes,
        defaultValidityDays: original.defaultValidityDays,
        defaultCurrency: original.defaultCurrency,
        defaultTaxRate: original.defaultTaxRate,
        defaultDiscount: original.defaultDiscount,
        defaultLineItems: original.defaultLineItems || [],
        paymentInstructions: original.paymentInstructions,
      },
      include: {
        creator: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
      },
    })

    logger.info({ originalId: id, newId: template.id, tenantId }, 'Quote template duplicated')

    return toTemplateResponse(template)
  }

  /**
   * Set a template as the default
   */
  async setAsDefault(request: FastifyRequest, id: string): Promise<QuoteTemplateResponse> {
    const tenantId = request.tenant!.id

    const template = await prisma.quoteTemplate.findFirst({
      where: { id, tenantId },
    })

    if (!template) {
      throw new NotFoundError('QuoteTemplate', id)
    }

    // Unset any existing default and set the new one
    await prisma.$transaction([
      prisma.quoteTemplate.updateMany({
        where: { tenantId, isDefault: true },
        data: { isDefault: false },
      }),
      prisma.quoteTemplate.update({
        where: { id },
        data: { isDefault: true },
      }),
    ])

    const updated = await prisma.quoteTemplate.findUnique({
      where: { id },
      include: {
        creator: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
      },
    })

    logger.info({ templateId: id, tenantId }, 'Quote template set as default')

    return toTemplateResponse(updated!)
  }

  /**
   * Increment usage count when a quote is created from template
   */
  async incrementUsage(id: string): Promise<void> {
    await prisma.quoteTemplate.update({
      where: { id },
      data: { usageCount: { increment: 1 } },
    })
  }

  /**
   * Generate a preview PDF using template settings and sample data.
   * This allows users to see exactly what their PDF will look like
   * without creating an actual quote.
   */
  async generatePreviewPDF(request: FastifyRequest, input: PreviewPDFInput): Promise<GeneratePDFResult> {
    const tenantId = request.tenant!.id

    // Fetch tenant data for the PDF header
    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: {
        id: true,
        name: true,
        companyName: true,
        physicalAddress: true,
        website: true,
        branding: true,
      },
    })

    if (!tenant) {
      throw new NotFoundError('Tenant', tenantId)
    }

    // Build sample line items - use provided items or defaults
    const lineItems: PDFLineItem[] =
      input.defaultLineItems && input.defaultLineItems.length > 0
        ? input.defaultLineItems.map((item) => {
            const itemTotal = item.quantity * item.unitPrice
            const discountAmount = itemTotal * (item.discount / 100)
            const afterDiscount = itemTotal - discountAmount
            const taxAmount = afterDiscount * (item.taxRate / 100)
            return {
              description: item.description,
              quantity: item.quantity,
              unitPrice: item.unitPrice,
              discount: item.discount,
              taxRate: item.taxRate,
              total: afterDiscount + taxAmount,
            }
          })
        : [
            {
              description: 'Sample Vehicle - 2024 Model',
              quantity: 1,
              unitPrice: 450000,
              discount: 0,
              taxRate: input.defaultTaxRate || 15,
              total: 450000 * (1 + (input.defaultTaxRate || 15) / 100),
            },
            {
              description: 'Registration & Licensing',
              quantity: 1,
              unitPrice: 2500,
              discount: 0,
              taxRate: input.defaultTaxRate || 15,
              total: 2500 * (1 + (input.defaultTaxRate || 15) / 100),
            },
          ]

    // Calculate totals
    const subtotal = lineItems.reduce((sum, item) => {
      const itemBase = item.quantity * item.unitPrice
      const discount = itemBase * (item.discount / 100)
      return sum + (itemBase - discount)
    }, 0)

    const taxAmount = lineItems.reduce((sum, item) => {
      const itemBase = item.quantity * item.unitPrice
      const discount = itemBase * (item.discount / 100)
      const afterDiscount = itemBase - discount
      return sum + afterDiscount * (item.taxRate / 100)
    }, 0)

    const discountAmount = subtotal * ((input.defaultDiscount || 0) / 100)
    const total = subtotal - discountAmount + taxAmount

    // Build sample quote data
    const sampleQuote: PDFQuoteData = {
      id: 'preview',
      quoteNumber: 'Q-PREVIEW-001',
      status: 'draft',
      validUntil: new Date(Date.now() + (input.defaultValidityDays || 30) * 24 * 60 * 60 * 1000),
      subtotal,
      taxAmount,
      discount: discountAmount,
      total,
      currency: input.defaultCurrency || 'ZAR',
      terms: input.defaultTerms || null,
      notes: input.defaultNotes || null,
      createdAt: new Date(),
      contact: {
        id: 'sample',
        firstName: 'John',
        lastName: 'Smith',
        email: 'john.smith@example.com',
      },
      company: {
        id: 'sample',
        name: 'Sample Company Ltd',
      },
      lineItems,
    }

    // Build tenant data for PDF
    const tenantBranding = tenant.branding as { logo?: string; primaryColor?: string } | null
    const pdfTenant: PDFTenantData = {
      companyName: tenant.companyName,
      name: tenant.name,
      physicalAddress: tenant.physicalAddress,
      website: tenant.website,
      branding: {
        logo: tenantBranding?.logo,
        primaryColor: tenantBranding?.primaryColor,
      },
    }

    // Build template data
    const templateData: PDFTemplateData = {
      pdfLayout: input.pdfLayout || 'standard',
      branding: input.branding || {},
      paymentInstructions: input.paymentInstructions,
    }

    logger.info({ tenantId, layout: templateData.pdfLayout }, 'Generating template preview PDF')

    return generateQuotePDF({
      quote: sampleQuote,
      tenant: pdfTenant,
      template: templateData,
    })
  }

  /**
   * Get tenant's default templates for quotes and invoices
   */
  async getTenantDefaults(request: FastifyRequest): Promise<TenantDefaultsResponse> {
    const tenantId = request.tenant!.id

    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      include: {
        defaultQuoteTemplate: {
          include: {
            creator: {
              select: { id: true, firstName: true, lastName: true, email: true },
            },
          },
        },
        defaultInvoiceTemplate: {
          include: {
            creator: {
              select: { id: true, firstName: true, lastName: true, email: true },
            },
          },
        },
      },
    })

    return {
      quoteDefault: tenant?.defaultQuoteTemplate ? toTemplateResponse(tenant.defaultQuoteTemplate) : null,
      invoiceDefault: tenant?.defaultInvoiceTemplate ? toTemplateResponse(tenant.defaultInvoiceTemplate) : null,
    }
  }

  /**
   * Set tenant's default template for quotes
   */
  async setTenantQuoteDefault(
    request: FastifyRequest,
    templateId: string | null
  ): Promise<{ quoteDefault: QuoteTemplateResponse | null }> {
    const tenantId = request.tenant!.id

    // If templateId is provided, validate it exists and is applicable to quotes
    if (templateId) {
      const template = await prisma.quoteTemplate.findFirst({
        where: { id: templateId, tenantId },
      })

      if (!template) {
        throw new NotFoundError('QuoteTemplate', templateId)
      }

      if (template.applicableTo === 'INVOICE') {
        throw new BadRequestError('This template is only applicable to invoices and cannot be set as quote default')
      }
    }

    await prisma.tenant.update({
      where: { id: tenantId },
      data: { defaultQuoteTemplateId: templateId },
    })

    logger.info({ tenantId, templateId }, 'Tenant quote default template updated')

    // Fetch and return the updated default
    const updatedTenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      include: {
        defaultQuoteTemplate: {
          include: {
            creator: {
              select: { id: true, firstName: true, lastName: true, email: true },
            },
          },
        },
      },
    })

    return {
      quoteDefault: updatedTenant?.defaultQuoteTemplate ? toTemplateResponse(updatedTenant.defaultQuoteTemplate) : null,
    }
  }

  /**
   * Set tenant's default template for invoices
   */
  async setTenantInvoiceDefault(
    request: FastifyRequest,
    templateId: string | null
  ): Promise<{ invoiceDefault: QuoteTemplateResponse | null }> {
    const tenantId = request.tenant!.id

    // If templateId is provided, validate it exists and is applicable to invoices
    if (templateId) {
      const template = await prisma.quoteTemplate.findFirst({
        where: { id: templateId, tenantId },
      })

      if (!template) {
        throw new NotFoundError('QuoteTemplate', templateId)
      }

      if (template.applicableTo === 'QUOTE') {
        throw new BadRequestError('This template is only applicable to quotes and cannot be set as invoice default')
      }
    }

    await prisma.tenant.update({
      where: { id: tenantId },
      data: { defaultInvoiceTemplateId: templateId },
    })

    logger.info({ tenantId, templateId }, 'Tenant invoice default template updated')

    // Fetch and return the updated default
    const updatedTenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      include: {
        defaultInvoiceTemplate: {
          include: {
            creator: {
              select: { id: true, firstName: true, lastName: true, email: true },
            },
          },
        },
      },
    })

    return {
      invoiceDefault: updatedTenant?.defaultInvoiceTemplate
        ? toTemplateResponse(updatedTenant.defaultInvoiceTemplate)
        : null,
    }
  }
}

export const quoteTemplateService = new QuoteTemplateService()
