import type { FastifyRequest } from 'fastify'
import { randomBytes } from 'crypto'

import type { LineItemType, InvoiceType, FulfillmentStatus } from '../../generated/prisma/client.js';
import { Prisma } from '../../generated/prisma/client.js'
import { prisma } from '../../config/index.js'
import { buildPaginationMeta } from '../../utils/pagination.js'
import { NotFoundError, BadRequestError, ForbiddenError } from '../../utils/errors.js'
import { buildAccessFilter } from '../../utils/dataAccess.js'
import { logger } from '../../utils/logger.js'
import { notificationDispatcher } from '../notifications/notification-dispatcher.service.js'
import { contactFinancialService } from '../contacts/contact-financial.service.js'
import { tenantBillingService } from '../tenant-billing/tenant-billing.service.js'
import { rateCalculatorService } from '../products/rate-calculator.service.js'
import { deriveStaffingRequirements } from '../deal-stage/staffing-derivation.js'
import type { VariableValue, CalculatePriceResponse } from '../products/product.schema.js'
import type {
  CreateInvoiceInput,
  UpdateInvoiceInput,
  ListInvoicesQuery,
  InvoiceResponse,
  ListInvoicesResponse,
  InvoiceLineItemResponse,
  InvoiceLineItemInput,
  RecordPaymentInput,
  PaymentTransactionResponse,
  SendInvoiceInput,
  PublicInvoiceResponse,
} from './invoice.schema.js'
import {
  generateInvoicePDF,
  type GeneratePDFResult,
  type PDFInvoiceData,
  type PDFTenantData,
  type PDFTemplateData,
} from '../../services/pdf.service.js'
import { uploadFile, isStorageConfigured } from '../../services/storage.service.js'
import { emailService } from '../email/email.service.js'
import { paymentGatewayService } from '../payments/payment-gateway.service.js'

// ============================================
// Helper Functions
// ============================================

/**
 * Format currency for emails and PDFs
 */
function formatCurrency(amount: number, currency: string = 'ZAR'): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount)
}

/**
 * Format a date for display
 */
function formatDate(date: Date | null | undefined): string {
  if (!date) return '-'
  return new Date(date).toLocaleDateString('en-ZA', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

/**
 * Escape HTML for email templates
 */
function escapeHtml(text: string): string {
  const map: Record<string, string> = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;',
  }
  return text.replace(/[&<>"']/g, (m) => map[m])
}

function toLineItemResponse(item: {
  id: string
  productId: string | null
  description: string
  quantity: Prisma.Decimal | number
  unitPrice: Prisma.Decimal
  discount: Prisma.Decimal
  taxRate: Prisma.Decimal
  total: Prisma.Decimal
  sortOrder: number
  itemType?: LineItemType
  originalQuantity?: Prisma.Decimal | null
  primaryUnit?: string | null
  variableValues: unknown
  calculationBreakdown: unknown
  product?: { id: string; name: string; sku: string | null } | null
  // Automotive extensions
  partId?: string | null
  sourceBranchId?: string | null
  fulfillmentStatus?: FulfillmentStatus | null
  laborHours?: Prisma.Decimal | null
  laborRate?: Prisma.Decimal | null
  sourceBranch?: { id: string; name: string; code: string } | null
}): InvoiceLineItemResponse {
  return {
    id: item.id,
    productId: item.productId,
    description: item.description,
    quantity: typeof item.quantity === 'number' ? item.quantity : item.quantity.toNumber(),
    unitPrice: item.unitPrice.toNumber(),
    discount: item.discount.toNumber(),
    taxRate: item.taxRate.toNumber(),
    total: item.total.toNumber(),
    sortOrder: item.sortOrder,
    itemType: item.itemType ?? 'addon',
    originalQuantity: item.originalQuantity?.toNumber() ?? null,
    primaryUnit: item.primaryUnit ?? null,
    variableValues: item.variableValues as Record<string, unknown> | null,
    calculationBreakdown: item.calculationBreakdown,
    product: item.product,
    // Automotive extensions
    partId: item.partId ?? null,
    sourceBranchId: item.sourceBranchId ?? null,
    fulfillmentStatus: item.fulfillmentStatus ?? null,
    laborHours: item.laborHours?.toNumber() ?? null,
    laborRate: item.laborRate?.toNumber() ?? null,
    sourceBranch: item.sourceBranch ?? null,
  }
}

function toInvoiceResponse(invoice: {
  id: string
  tenantId: string
  invoiceNumber: string
  quoteId: string | null
  bookingId: string | null
  dealId: string | null
  companyId: string | null
  contactId: string | null
  // Automotive extensions
  type?: InvoiceType | null
  vehicleId?: string | null
  branchId?: string | null
  repairOrderId?: string | null
  mileageIn?: number | null
  mileageOut?: number | null
  technicianId?: string | null
  billingName: string
  billingEmail: string
  billingAddress: string | null
  status: string
  issueDate: Date
  dueDate: Date
  paidAt: Date | null
  subtotal: Prisma.Decimal
  taxAmount: Prisma.Decimal
  discount: Prisma.Decimal
  total: Prisma.Decimal
  currency: string
  amountPaid: Prisma.Decimal
  amountDue: Prisma.Decimal
  promotionId: string | null
  promotionCode: string | null
  promotionDiscount: Prisma.Decimal | null
  notes: string | null
  internalNotes: string | null
  terms: string | null
  paymentInstructions: string | null
  publicToken: string | null
  publicTokenExpiresAt: Date | null
  pdfKey: string | null
  pdfGeneratedAt: Date | null
  sentAt: Date | null
  viewedAt: Date | null
  lastReminderSentAt: Date | null
  reminderCount: number
  finalizedAt: Date | null
  finalizedBy: string | null
  ownerId: string
  createdBy: string
  createdAt: Date
  updatedAt: Date
  lineItems?: Array<{
    id: string
    productId: string | null
    description: string
    quantity: Prisma.Decimal
    unitPrice: Prisma.Decimal
    discount: Prisma.Decimal
    taxRate: Prisma.Decimal
    total: Prisma.Decimal
    sortOrder: number
    itemType?: LineItemType
    originalQuantity: Prisma.Decimal | null
    primaryUnit: string | null
    variableValues: unknown
    calculationBreakdown: unknown
    product?: { id: string; name: string; sku: string | null } | null
    // Automotive extensions
    partId?: string | null
    sourceBranchId?: string | null
    fulfillmentStatus?: FulfillmentStatus | null
    laborHours?: Prisma.Decimal | null
    laborRate?: Prisma.Decimal | null
    sourceBranch?: { id: string; name: string; code: string } | null
  }>
  deal?: { id: string; name: string } | null
  company?: { id: string; name: string } | null
  contact?: { id: string; firstName: string; lastName: string; email: string | null } | null
  sourceQuote?: { id: string; quoteNumber: string } | null
  createdJob?: { id: string; name: string; stageName: string } | null
  // Automotive relations
  vehicle?: {
    id: string
    stockNumber: string
    make: string
    model: string
    year: number
    variant: string | null
  } | null
  branch?: { id: string; name: string; code: string } | null
}): InvoiceResponse {
  return {
    id: invoice.id,
    tenantId: invoice.tenantId,
    invoiceNumber: invoice.invoiceNumber,
    quoteId: invoice.quoteId,
    bookingId: invoice.bookingId,
    dealId: invoice.dealId,
    companyId: invoice.companyId,
    contactId: invoice.contactId,
    // Automotive extensions
    type: invoice.type ?? null,
    vehicleId: invoice.vehicleId ?? null,
    branchId: invoice.branchId ?? null,
    repairOrderId: invoice.repairOrderId ?? null,
    mileageIn: invoice.mileageIn ?? null,
    mileageOut: invoice.mileageOut ?? null,
    technicianId: invoice.technicianId ?? null,
    billingName: invoice.billingName,
    billingEmail: invoice.billingEmail,
    billingAddress: invoice.billingAddress,
    status: invoice.status as InvoiceResponse['status'],
    issueDate: invoice.issueDate,
    dueDate: invoice.dueDate,
    paidAt: invoice.paidAt,
    subtotal: invoice.subtotal.toNumber(),
    taxAmount: invoice.taxAmount.toNumber(),
    discount: invoice.discount.toNumber(),
    total: invoice.total.toNumber(),
    currency: invoice.currency,
    amountPaid: invoice.amountPaid.toNumber(),
    amountDue: invoice.amountDue.toNumber(),
    promotionId: invoice.promotionId,
    promotionCode: invoice.promotionCode,
    promotionDiscount: invoice.promotionDiscount?.toNumber() ?? null,
    notes: invoice.notes,
    internalNotes: invoice.internalNotes,
    terms: invoice.terms,
    paymentInstructions: invoice.paymentInstructions,
    publicToken: invoice.publicToken,
    publicTokenExpiresAt: invoice.publicTokenExpiresAt,
    pdfKey: invoice.pdfKey,
    pdfGeneratedAt: invoice.pdfGeneratedAt,
    sentAt: invoice.sentAt,
    viewedAt: invoice.viewedAt,
    lastReminderSentAt: invoice.lastReminderSentAt,
    reminderCount: invoice.reminderCount,
    finalizedAt: invoice.finalizedAt,
    finalizedBy: invoice.finalizedBy,
    ownerId: invoice.ownerId,
    createdBy: invoice.createdBy,
    createdAt: invoice.createdAt,
    updatedAt: invoice.updatedAt,
    lineItems: invoice.lineItems?.map(toLineItemResponse) ?? [],
    deal: invoice.deal,
    company: invoice.company,
    contact: invoice.contact,
    sourceQuote: invoice.sourceQuote,
    createdJob: invoice.createdJob ?? null,
    // Automotive relations
    vehicle: invoice.vehicle ?? null,
    branch: invoice.branch ?? null,
  }
}

/**
 * Calculate line item total
 */
function calculateLineItemTotal(item: InvoiceLineItemInput): number {
  const baseAmount = item.quantity * item.unitPrice
  const discountAmount = baseAmount * (item.discount / 100)
  const afterDiscount = baseAmount - discountAmount
  const taxAmount = afterDiscount * (item.taxRate / 100)
  return afterDiscount + taxAmount
}

/**
 * Calculate invoice totals from line items
 */
function calculateInvoiceTotals(lineItems: InvoiceLineItemInput[]): {
  subtotal: number
  taxAmount: number
  discount: number
  total: number
} {
  let subtotal = 0
  let taxAmount = 0
  let discount = 0

  for (const item of lineItems) {
    const baseAmount = item.quantity * item.unitPrice
    const itemDiscount = baseAmount * (item.discount / 100)
    const afterDiscount = baseAmount - itemDiscount
    const itemTax = afterDiscount * (item.taxRate / 100)

    subtotal += baseAmount
    discount += itemDiscount
    taxAmount += itemTax
  }

  const total = subtotal - discount + taxAmount

  return { subtotal, taxAmount, discount, total }
}

// Staffing derivation (R.12 commercial chain — NSA fork) now lives in a shared
// module so the quote→invoice conversion flow can reuse it. See:
//   modules/deal-stage/staffing-derivation.ts

// ============================================
// Invoice Service
// ============================================

class InvoiceService {
  private readonly defaultInclude = {
    lineItems: {
      include: {
        product: { select: { id: true, name: true, sku: true } },
        sourceBranch: { select: { id: true, name: true, code: true } },
      },
      orderBy: { sortOrder: 'asc' as const },
    },
    deal: { select: { id: true, name: true } },

    contact: { select: { id: true, firstName: true, lastName: true, email: true } },
    sourceQuote: { select: { id: true, quoteNumber: true } },
    // Automotive relations
    vehicle: { select: { id: true, stockNumber: true, make: true, model: true, year: true, variant: true } },
    branch: { select: { id: true, name: true, code: true } },
  }

  /**
   * Create a new invoice
   */
  async create(request: FastifyRequest, input: CreateInvoiceInput): Promise<InvoiceResponse> {
    const tenantId = request.tenant!.id
    const userId = request.user!.userId

    // Ensure billing settings exist
    await tenantBillingService.ensureSettingsExist(tenantId)

    // Validate contact/company exists
    let billingName = input.billingName
    let billingEmail = input.billingEmail

    if (input.contactId) {
      const contact = await prisma.contact.findFirst({
        where: { id: input.contactId, tenantId },
        select: { firstName: true, lastName: true, email: true },
      })
      if (!contact) throw new NotFoundError('Contact', input.contactId)

      billingName = billingName || `${contact.firstName} ${contact.lastName}`
      billingEmail = billingEmail || contact.email || undefined
    }

    if (!billingName) {
      throw new BadRequestError('Billing name is required (provide billingName or contactId)')
    }
    if (!billingEmail) {
      throw new BadRequestError('Billing email is required (provide billingEmail or a contact with email)')
    }

    // Get billing settings for defaults
    const billingSettings = await tenantBillingService.getSettings(request)

    // Calculate dates
    const issueDate = input.issueDate ? new Date(input.issueDate) : new Date()
    const dueDate = input.dueDate
      ? new Date(input.dueDate)
      : new Date(issueDate.getTime() + billingSettings.defaultPaymentTermsDays * 24 * 60 * 60 * 1000)

    // Process line items (validate products if provided)
    const processedLineItems = await this.processLineItems(tenantId, input.lineItems)

    // Calculate totals
    const totals = calculateInvoiceTotals(processedLineItems)

    // Generate invoice number
    const invoiceNumber = await tenantBillingService.generateInvoiceNumber(tenantId)

    // Create invoice with line items
    const invoice = await prisma.invoice.create({
      data: {
        tenantId,
        invoiceNumber,
        contactId: input.contactId,
        companyId: input.companyId,
        dealId: input.dealId,
        // Automotive extensions
        type: input.type,
        vehicleId: input.vehicleId,
        branchId: input.branchId,
        repairOrderId: input.repairOrderId,
        mileageIn: input.mileageIn,
        mileageOut: input.mileageOut,
        technicianId: input.technicianId,
        billingName,
        billingEmail,
        billingAddress: input.billingAddress,
        issueDate,
        dueDate,
        currency: input.currency,
        subtotal: totals.subtotal,
        taxAmount: totals.taxAmount,
        discount: totals.discount,
        total: totals.total,
        amountDue: totals.total,
        notes: input.notes,
        internalNotes: input.internalNotes,
        terms: input.terms ?? billingSettings.defaultInvoiceNotes,
        paymentInstructions: input.paymentInstructions ?? billingSettings.defaultPaymentInstructions,
        templateId: input.templateId,
        ownerId: userId,
        createdBy: userId,
        lineItems: {
          create: processedLineItems.map((item, index) => ({
            productId: item.productId,
            description: item.description,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            discount: item.discount,
            taxRate: item.taxRate,
            total: calculateLineItemTotal(item),
            sortOrder: item.sortOrder ?? index,
            itemType: (item as { itemType?: LineItemType }).itemType ?? 'addon',
            originalQuantity: (item as { originalQuantity?: number }).originalQuantity,
            primaryUnit: (item as { primaryUnit?: string }).primaryUnit,
            variableValues: item.variableValues
              ? (item.variableValues as unknown as Prisma.InputJsonValue)
              : Prisma.JsonNull,
            calculationBreakdown: item.calculationBreakdown
              ? (item.calculationBreakdown as unknown as Prisma.InputJsonValue)
              : Prisma.JsonNull,
            // Automotive line item extensions
            partId: (item as { partId?: string | null }).partId,
            sourceBranchId: (item as { sourceBranchId?: string | null }).sourceBranchId,
            fulfillmentStatus: (item as { fulfillmentStatus?: FulfillmentStatus | null }).fulfillmentStatus,
            laborHours: (item as { laborHours?: number | null }).laborHours,
            laborRate: (item as { laborRate?: number | null }).laborRate,
          })),
        },
      },
      include: this.defaultInclude,
    })

    // Create activity
    await prisma.activity.create({
      data: {
        tenantId,
        type: 'invoice_event',
        invoiceEventType: 'created',
        invoiceId: invoice.id,
        subject: `Invoice ${invoiceNumber} created`,
        ownerId: userId,
        createdBy: userId,
        contactId: input.contactId,
        companyId: input.companyId,
        dealId: input.dealId,
      },
    })

    logger.info({ invoiceId: invoice.id, invoiceNumber, tenantId }, 'Invoice created')

    // Queue contact financial metrics update (if not draft)
    if (input.contactId && invoice.status !== 'draft') {
      contactFinancialService.queueUpdate(input.contactId, tenantId)
    }

    return toInvoiceResponse(invoice)
  }

  /**
   * Process line items - validate products and calculate prices for dynamic products
   */
  private async processLineItems(
    tenantId: string,
    lineItems: InvoiceLineItemInput[]
  ): Promise<(InvoiceLineItemInput & { originalQuantity?: number; primaryUnit?: string })[]> {
    const processed: (InvoiceLineItemInput & { originalQuantity?: number; primaryUnit?: string })[] = []

    for (const item of lineItems) {
      if (item.productId) {
        // Validate product exists
        const product = await prisma.product.findFirst({
          where: { id: item.productId, tenantId, isActive: true, deletedAt: null },
          include: { variables: true },
        })

        if (!product) {
          throw new BadRequestError(`Product not found: ${item.productId}`)
        }

        // If product has variables and variable values provided, calculate dynamic price
        if (product.variables.length > 0 && item.variableValues) {
          // Convert variableValues from Record<string, unknown> to VariableValue[] format
          const variableValuesArray: VariableValue[] = []
          if (item.variableValues && typeof item.variableValues === 'object') {
            for (const [variableName, value] of Object.entries(item.variableValues)) {
              const valueType = typeof value
              if (valueType === 'number' || valueType === 'string' || valueType === 'boolean') {
                variableValuesArray.push({ variableName, value: value as number | string | boolean })
              }
            }
          }

          const calculation = rateCalculatorService.calculate(product, item.quantity, variableValuesArray)

          // Configured Package Pattern: qty=1, unitPrice=total calculated price
          processed.push({
            ...item,
            quantity: 1,
            unitPrice: calculation.total,
            originalQuantity: item.quantity,
            primaryUnit: calculation.primaryUnit,
            calculationBreakdown: calculation,
          })
        } else {
          processed.push(item)
        }
      } else {
        // Manual line item
        processed.push(item)
      }
    }

    return processed
  }

  /**
   * List invoices with pagination and filtering
   */
  async list(request: FastifyRequest, query: ListInvoicesQuery): Promise<ListInvoicesResponse> {
    const tenantId = request.tenant!.id
    const accessFilter = buildAccessFilter(request)

    const where: Prisma.InvoiceWhereInput = {
      tenantId,
      ...accessFilter,
    }

    // Apply filters
    if (query.status) {
      where.status = query.status
    }
    if (query.contactId) {
      where.contactId = query.contactId
    }
    if (query.companyId) {
      where.companyId = query.companyId
    }
    if (query.dealId) {
      where.dealId = query.dealId
    }
    if (query.fromDate) {
      where.createdAt = { gte: new Date(query.fromDate) }
    }
    if (query.toDate) {
      where.createdAt = { ...((where.createdAt as object) || {}), lte: new Date(query.toDate) }
    }
    if (query.overdue) {
      where.status = { in: ['sent', 'viewed', 'partially_paid'] }
      where.dueDate = { lt: new Date() }
    }
    if (query.search) {
      where.OR = [
        { invoiceNumber: { contains: query.search, mode: 'insensitive' } },
        { billingName: { contains: query.search, mode: 'insensitive' } },
        { billingEmail: { contains: query.search, mode: 'insensitive' } },
      ]
    }
    // Automotive filters
    if (query.type) {
      where.type = query.type
    }
    if (query.branchId) {
      where.branchId = query.branchId
    }
    if (query.vehicleId) {
      where.vehicleId = query.vehicleId
    }

    const [invoices, total] = await Promise.all([
      prisma.invoice.findMany({
        where,
        include: this.defaultInclude,
        orderBy: { [query.sortBy]: query.sortOrder },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      prisma.invoice.count({ where }),
    ])

    return {
      invoices: invoices.map(toInvoiceResponse),
      pagination: buildPaginationMeta(total, { page: query.page, limit: query.limit, sortOrder: query.sortOrder }),
    }
  }

  /**
   * Get single invoice by ID
   */
  async getById(request: FastifyRequest, id: string): Promise<InvoiceResponse> {
    const tenantId = request.tenant!.id
    const accessFilter = buildAccessFilter(request)

    const invoice = await prisma.invoice.findFirst({
      where: { id, tenantId, ...accessFilter },
      include: this.defaultInclude,
    })

    if (!invoice) {
      throw new NotFoundError('Invoice', id)
    }

    // R.12 commercial chain (NSA fork): the Job created when this invoice was paid.
    // Linked via Deal.sourceInvoiceId (scalar, no relation), so queried separately.
    const createdJob = await prisma.deal.findFirst({
      where: { sourceInvoiceId: id, tenantId, deletedAt: null },
      select: { id: true, name: true, stage: { select: { name: true } } },
    })

    return toInvoiceResponse({
      ...invoice,
      createdJob: createdJob ? { id: createdJob.id, name: createdJob.name, stageName: createdJob.stage.name } : null,
    })
  }

  /**
   * Update invoice (draft only)
   */
  async update(request: FastifyRequest, id: string, input: UpdateInvoiceInput): Promise<InvoiceResponse> {
    const tenantId = request.tenant!.id
    const accessFilter = buildAccessFilter(request)

    const existing = await prisma.invoice.findFirst({
      where: { id, tenantId, ...accessFilter },
      select: { id: true, status: true, finalizedAt: true },
    })

    if (!existing) {
      throw new NotFoundError('Invoice', id)
    }

    if (existing.finalizedAt) {
      throw new ForbiddenError('Cannot modify a finalized invoice')
    }

    if (existing.status !== 'draft') {
      throw new ForbiddenError('Can only update draft invoices')
    }

    // Build update data
    const updateData: Prisma.InvoiceUpdateInput = {}

    if (input.contactId !== undefined)
      updateData.contact = input.contactId ? { connect: { id: input.contactId } } : { disconnect: true }
    if (input.dealId !== undefined)
      updateData.deal = input.dealId ? { connect: { id: input.dealId } } : { disconnect: true }
    if (input.billingName !== undefined) updateData.billingName = input.billingName
    if (input.billingEmail !== undefined) updateData.billingEmail = input.billingEmail
    if (input.billingAddress !== undefined) updateData.billingAddress = input.billingAddress
    if (input.dueDate !== undefined) updateData.dueDate = new Date(input.dueDate)
    if (input.notes !== undefined) updateData.notes = input.notes
    if (input.internalNotes !== undefined) updateData.internalNotes = input.internalNotes
    if (input.terms !== undefined) updateData.terms = input.terms
    if (input.paymentInstructions !== undefined) updateData.paymentInstructions = input.paymentInstructions
    // Automotive extensions
    if (input.type !== undefined) updateData.type = input.type
    if (input.vehicleId !== undefined)
      updateData.vehicle = input.vehicleId ? { connect: { id: input.vehicleId } } : { disconnect: true }
    if (input.branchId !== undefined)
      updateData.branch = input.branchId ? { connect: { id: input.branchId } } : { disconnect: true }
    if (input.repairOrderId !== undefined) updateData.repairOrderId = input.repairOrderId
    if (input.mileageIn !== undefined) updateData.mileageIn = input.mileageIn
    if (input.mileageOut !== undefined) updateData.mileageOut = input.mileageOut
    if (input.technicianId !== undefined) updateData.technicianId = input.technicianId

    // If line items provided, replace them
    if (input.lineItems) {
      const processedLineItems = await this.processLineItems(tenantId, input.lineItems)
      const totals = calculateInvoiceTotals(processedLineItems)

      // Delete existing and create new
      await prisma.invoiceLineItem.deleteMany({ where: { invoiceId: id } })

      updateData.subtotal = totals.subtotal
      updateData.taxAmount = totals.taxAmount
      updateData.discount = totals.discount
      updateData.total = totals.total
      updateData.amountDue = totals.total // Reset amountDue on line item change

      updateData.lineItems = {
        create: processedLineItems.map((item, index) => ({
          productId: item.productId,
          description: item.description,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          discount: item.discount,
          taxRate: item.taxRate,
          total: calculateLineItemTotal(item),
          sortOrder: item.sortOrder ?? index,
          itemType: (item as { itemType?: LineItemType }).itemType ?? 'addon',
          originalQuantity: (item as { originalQuantity?: number }).originalQuantity,
          primaryUnit: (item as { primaryUnit?: string }).primaryUnit,
          variableValues: item.variableValues
            ? (item.variableValues as unknown as Prisma.InputJsonValue)
            : Prisma.JsonNull,
          calculationBreakdown: item.calculationBreakdown
            ? (item.calculationBreakdown as unknown as Prisma.InputJsonValue)
            : Prisma.JsonNull,
          // Automotive line item extensions
          partId: (item as { partId?: string | null }).partId,
          sourceBranchId: (item as { sourceBranchId?: string | null }).sourceBranchId,
          fulfillmentStatus: (item as { fulfillmentStatus?: FulfillmentStatus | null }).fulfillmentStatus,
          laborHours: (item as { laborHours?: number | null }).laborHours,
          laborRate: (item as { laborRate?: number | null }).laborRate,
        })),
      }
    }

    const invoice = await prisma.invoice.update({
      where: { id },
      data: updateData,
      include: this.defaultInclude,
    })

    logger.info({ invoiceId: id, tenantId }, 'Invoice updated')

    return toInvoiceResponse(invoice)
  }

  /**
   * Delete invoice (draft only)
   */
  async delete(request: FastifyRequest, id: string): Promise<void> {
    const tenantId = request.tenant!.id
    const accessFilter = buildAccessFilter(request)

    const existing = await prisma.invoice.findFirst({
      where: { id, tenantId, ...accessFilter },
      select: { id: true, status: true, finalizedAt: true },
    })

    if (!existing) {
      throw new NotFoundError('Invoice', id)
    }

    if (existing.finalizedAt || existing.status !== 'draft') {
      throw new ForbiddenError('Can only delete draft invoices')
    }

    await prisma.invoice.delete({ where: { id } })

    logger.info({ invoiceId: id, tenantId }, 'Invoice deleted')
  }

  /**
   * Finalize invoice - locks it for editing and generates invoice number if not set
   */
  async finalize(request: FastifyRequest, id: string): Promise<InvoiceResponse> {
    const tenantId = request.tenant!.id
    const userId = request.user!.userId
    const accessFilter = buildAccessFilter(request)

    const existing = await prisma.invoice.findFirst({
      where: { id, tenantId, ...accessFilter },
      select: { id: true, status: true, finalizedAt: true },
    })

    if (!existing) {
      throw new NotFoundError('Invoice', id)
    }

    if (existing.finalizedAt) {
      throw new BadRequestError('Invoice is already finalized')
    }

    const invoice = await prisma.invoice.update({
      where: { id },
      data: {
        status: 'pending',
        finalizedAt: new Date(),
        finalizedBy: userId,
      },
      include: this.defaultInclude,
    })

    logger.info({ invoiceId: id, tenantId }, 'Invoice finalized')

    return toInvoiceResponse(invoice)
  }

  /**
   * Cancel invoice
   */
  async cancel(request: FastifyRequest, id: string): Promise<InvoiceResponse> {
    const tenantId = request.tenant!.id
    const userId = request.user!.userId
    const accessFilter = buildAccessFilter(request)

    const existing = await prisma.invoice.findFirst({
      where: { id, tenantId, ...accessFilter },
      select: { id: true, status: true, amountPaid: true },
    })

    if (!existing) {
      throw new NotFoundError('Invoice', id)
    }

    if (existing.amountPaid.toNumber() > 0) {
      throw new BadRequestError('Cannot cancel an invoice with payments. Create a credit note instead.')
    }

    if (existing.status === 'cancelled') {
      throw new BadRequestError('Invoice is already cancelled')
    }

    const invoice = await prisma.invoice.update({
      where: { id },
      data: { status: 'cancelled' },
      include: this.defaultInclude,
    })

    // Create activity
    await prisma.activity.create({
      data: {
        tenantId,
        type: 'invoice_event',
        invoiceEventType: 'cancelled',
        invoiceId: invoice.id,
        subject: `Invoice ${invoice.invoiceNumber} cancelled`,
        ownerId: userId,
        createdBy: userId,
        contactId: invoice.contactId,
        companyId: invoice.companyId,
        dealId: invoice.dealId,
      },
    })

    logger.info({ invoiceId: id, tenantId }, 'Invoice cancelled')

    // Queue contact financial metrics update
    if (invoice.contactId) {
      contactFinancialService.queueUpdate(invoice.contactId, tenantId)
    }

    return toInvoiceResponse(invoice)
  }

  /**
   * Mark an invoice paid in one click and create the operational Job (Deal).
   *
   * R.12 commercial chain (NSA fork): sets paidAt + status=paid, then creates a
   * Deal at the "Confirmed" stage of the Security Operations pipeline, linked back
   * via Deal.sourceInvoiceId, and derives DealStaffingRequirement rows from the
   * invoice line items. Returns the new Job so the caller can navigate to it.
   */
  async markPaid(
    request: FastifyRequest,
    invoiceId: string
  ): Promise<{ jobId: string; jobName: string; stageId: string }> {
    const tenantId = request.tenant!.id
    const userId = request.user!.userId
    const accessFilter = buildAccessFilter(request)

    const invoice = await prisma.invoice.findFirst({
      where: { id: invoiceId, tenantId, ...accessFilter },
      include: {
        lineItems: { orderBy: { sortOrder: 'asc' } },
        contact: { select: { id: true, firstName: true, lastName: true } },
      },
    })

    if (!invoice) {
      throw new NotFoundError('Invoice', invoiceId)
    }
    if (invoice.status === 'paid') {
      throw new BadRequestError('Invoice is already paid')
    }
    if (invoice.status === 'cancelled' || invoice.status === 'written_off') {
      throw new BadRequestError('Cannot mark a cancelled or written-off invoice as paid')
    }

    // Resolve Security Operations pipeline + Confirmed stage
    const pipeline = await prisma.pipeline.findFirst({
      where: { tenantId, name: 'Security Operations', deletedAt: null },
      include: { stages: true },
    })
    if (!pipeline) {
      throw new BadRequestError('Cannot create job: Security Operations pipeline not found')
    }
    const confirmedStage = pipeline.stages.find((s) => s.name === 'Confirmed')
    if (!confirmedStage) {
      throw new BadRequestError('Cannot create job: "Confirmed" stage not found in Security Operations pipeline')
    }

    const clientName = invoice.contact
      ? `${invoice.contact.firstName} ${invoice.contact.lastName}`.trim()
      : invoice.billingName

    // Unified pipeline (NSA): when the invoice was created from a quote, the Job
    // already exists and was advanced to Confirmed at conversion time. In that
    // case we just record the payment — we must NOT mint a second Job. Only the
    // legacy path (a standalone invoice with no linked deal) creates a Job here.
    const existingDealId = invoice.dealId

    if (existingDealId) {
      const result = await prisma.$transaction(async (tx) => {
        await tx.invoice.update({
          where: { id: invoice.id },
          data: {
            status: 'paid',
            paidAt: new Date(),
            amountPaid: invoice.total,
            amountDue: new Prisma.Decimal(0),
          },
        })
        await tx.activity.create({
          data: {
            tenantId,
            type: 'invoice_event',
            invoiceEventType: 'paid',
            invoiceId: invoice.id,
            dealId: existingDealId,
            subject: `Invoice ${invoice.invoiceNumber} marked paid`,
            ownerId: userId,
            createdBy: userId,
            contactId: invoice.contactId,
            companyId: invoice.companyId,
          },
        })
        const deal = await tx.deal.findUnique({ where: { id: existingDealId }, select: { name: true } })
        return { jobId: existingDealId, jobName: deal?.name ?? `${invoice.invoiceNumber} — ${clientName}` }
      })

      logger.info(
        { invoiceId: invoice.id, jobId: result.jobId, tenantId },
        'Invoice marked paid (Job already linked)'
      )
      if (invoice.contactId) {
        contactFinancialService.queueUpdate(invoice.contactId, tenantId)
      }
      return { jobId: result.jobId, jobName: result.jobName, stageId: confirmedStage.id }
    }

    const jobName = `${invoice.invoiceNumber} — ${clientName}`

    // Derive staffing requirements from line items; fall back to one armed guard
    const staffing = deriveStaffingRequirements(invoice.lineItems)

    const result = await prisma.$transaction(async (tx) => {
      // 1. Mark invoice paid
      await tx.invoice.update({
        where: { id: invoice.id },
        data: {
          status: 'paid',
          paidAt: new Date(),
          amountPaid: invoice.total,
          amountDue: new Prisma.Decimal(0),
        },
      })

      // 2. Create the Job (Deal) at Confirmed stage, linked to the invoice
      const deal = await tx.deal.create({
        data: {
          tenantId,
          name: jobName,
          contactId: invoice.contactId,
          pipelineId: pipeline.id,
          stageId: confirmedStage.id,
          ownerId: userId,
          createdBy: userId,
          value: invoice.total,
          currency: invoice.currency,
          branchId: invoice.branchId,
          sourceInvoiceId: invoice.id,
        },
        select: { id: true },
      })

      // 3. Primary client linkage
      if (invoice.contactId) {
        await tx.dealContact.create({
          data: { dealId: deal.id, contactId: invoice.contactId, role: 'primary', isPrimary: true },
        })
      }

      // 4. Staffing requirements
      await Promise.all(
        staffing.map((s) =>
          tx.dealStaffingRequirement.create({
            data: {
              tenantId,
              dealId: deal.id,
              role: s.role,
              requiredCount: s.requiredCount,
              createdBy: userId,
            },
          })
        )
      )

      // 5. Audit activity
      await tx.activity.create({
        data: {
          tenantId,
          type: 'invoice_event',
          invoiceEventType: 'paid',
          invoiceId: invoice.id,
          dealId: deal.id,
          subject: `Invoice ${invoice.invoiceNumber} marked paid — Job created`,
          ownerId: userId,
          createdBy: userId,
          contactId: invoice.contactId,
          companyId: invoice.companyId,
        },
      })

      return { jobId: deal.id }
    })

    logger.info(
      { invoiceId: invoice.id, jobId: result.jobId, tenantId, staffingRoles: staffing.length },
      'Invoice marked paid and Job created'
    )

    if (invoice.contactId) {
      contactFinancialService.queueUpdate(invoice.contactId, tenantId)
    }

    return { jobId: result.jobId, jobName, stageId: confirmedStage.id }
  }

  /**
   * Record a manual payment
   */
  async recordPayment(
    request: FastifyRequest,
    invoiceId: string,
    input: RecordPaymentInput
  ): Promise<PaymentTransactionResponse> {
    const tenantId = request.tenant!.id
    const userId = request.user!.userId
    const accessFilter = buildAccessFilter(request)

    const invoice = await prisma.invoice.findFirst({
      where: { id: invoiceId, tenantId, ...accessFilter },
      select: {
        id: true,
        status: true,
        total: true,
        amountPaid: true,
        amountDue: true,
        invoiceNumber: true,
        contactId: true,
        companyId: true,
        dealId: true,
        ownerId: true,
        createdBy: true,
      },
    })

    if (!invoice) {
      throw new NotFoundError('Invoice', invoiceId)
    }

    if (invoice.status === 'cancelled' || invoice.status === 'written_off') {
      throw new BadRequestError('Cannot record payment on cancelled or written-off invoice')
    }

    const paidAt = input.paidAt ? new Date(input.paidAt) : new Date()

    // Create payment transaction
    const payment = await prisma.paymentTransaction.create({
      data: {
        tenantId,
        invoiceId,
        amount: input.amount,
        currency: 'ZAR',
        paymentMethod: input.paymentMethod,
        reference: input.reference,
        paidAt,
        notes: input.notes,
        recordedBy: userId,
      },
    })

    // Update invoice amounts and status
    const newAmountPaid = invoice.amountPaid.toNumber() + input.amount
    const newAmountDue = invoice.total.toNumber() - newAmountPaid
    const isPaidInFull = newAmountDue <= 0

    await prisma.invoice.update({
      where: { id: invoiceId },
      data: {
        amountPaid: newAmountPaid,
        amountDue: Math.max(0, newAmountDue),
        status: isPaidInFull ? 'paid' : 'partially_paid',
        paidAt: isPaidInFull ? new Date() : undefined,
      },
    })

    // Create activity
    await prisma.activity.create({
      data: {
        tenantId,
        type: 'invoice_event',
        invoiceEventType: isPaidInFull ? 'paid' : 'payment_recorded',
        invoiceId,
        subject: isPaidInFull
          ? `Invoice ${invoice.invoiceNumber} paid in full`
          : `Payment of R${input.amount.toFixed(2)} recorded for Invoice ${invoice.invoiceNumber}`,
        ownerId: userId,
        createdBy: userId,
        contactId: invoice.contactId,
        companyId: invoice.companyId,
        dealId: invoice.dealId,
      },
    })

    logger.info({ invoiceId, paymentId: payment.id, amount: input.amount, tenantId }, 'Payment recorded')

    // Queue contact financial metrics update
    if (invoice.contactId) {
      contactFinancialService.queueUpdate(invoice.contactId, tenantId)
    }

    // Notify invoice owner if paid in full
    if (isPaidInFull) {
      // Determine recipient (invoice owner or creator)
      const recipientId = invoice.ownerId || invoice.createdBy

      if (recipientId) {
        notificationDispatcher
          .dispatch({
            type: 'invoice_paid',
            tenantId,
            userId: recipientId,
            title: 'Invoice Paid',
            message: `Invoice ${invoice.invoiceNumber} has been paid in full`,
            link: `/invoices/${invoice.id}`,
            metadata: {
              invoiceId: invoice.id,
              invoiceNumber: invoice.invoiceNumber,
              amount: input.amount,
              total: invoice.total.toNumber(),
            },
          })
          .catch((err) => {
            logger.error({ invoiceId: invoice.id, error: err }, 'Failed to dispatch invoice paid notification')
          })
      }
    }

    return {
      id: payment.id,
      invoiceId: payment.invoiceId,
      bookingId: payment.bookingId,
      amount: payment.amount.toNumber(),
      currency: payment.currency,
      paymentMethod: payment.paymentMethod,
      reference: payment.reference,
      status: payment.status,
      paidAt: payment.paidAt,
      notes: payment.notes,
      recordedBy: payment.recordedBy,
      createdAt: payment.createdAt,
    }
  }

  /**
   * Get payments for an invoice
   */
  async getPayments(request: FastifyRequest, invoiceId: string): Promise<PaymentTransactionResponse[]> {
    const tenantId = request.tenant!.id
    const accessFilter = buildAccessFilter(request)

    const invoice = await prisma.invoice.findFirst({
      where: { id: invoiceId, tenantId, ...accessFilter },
      select: { id: true },
    })

    if (!invoice) {
      throw new NotFoundError('Invoice', invoiceId)
    }

    const payments = await prisma.paymentTransaction.findMany({
      where: { invoiceId, tenantId },
      orderBy: { paidAt: 'desc' },
    })

    return payments.map((p) => ({
      id: p.id,
      invoiceId: p.invoiceId,
      bookingId: p.bookingId,
      amount: p.amount.toNumber(),
      currency: p.currency,
      paymentMethod: p.paymentMethod,
      reference: p.reference,
      status: p.status,
      paidAt: p.paidAt,
      notes: p.notes,
      recordedBy: p.recordedBy,
      createdAt: p.createdAt,
    }))
  }

  /**
   * Delete a payment (only for manual payments, not gateway payments)
   */
  async deletePayment(request: FastifyRequest, invoiceId: string, paymentId: string): Promise<void> {
    const tenantId = request.tenant!.id
    const accessFilter = buildAccessFilter(request)

    // First verify user has access to the invoice
    const invoice = await prisma.invoice.findFirst({
      where: { id: invoiceId, tenantId, ...accessFilter },
      select: { id: true },
    })

    if (!invoice) {
      throw new NotFoundError('Invoice', invoiceId)
    }

    const payment = await prisma.paymentTransaction.findFirst({
      where: { id: paymentId, invoiceId, tenantId },
      include: { invoice: { select: { id: true, total: true, amountPaid: true, status: true, contactId: true } } },
    })

    if (!payment) {
      throw new NotFoundError('Payment', paymentId)
    }

    if (payment.externalId) {
      throw new ForbiddenError('Cannot delete payments from payment gateway')
    }

    // Update invoice amounts
    const newAmountPaid = payment.invoice!.amountPaid.toNumber() - payment.amount.toNumber()
    const newAmountDue = payment.invoice!.total.toNumber() - newAmountPaid

    await prisma.$transaction([
      prisma.paymentTransaction.delete({ where: { id: paymentId } }),
      prisma.invoice.update({
        where: { id: invoiceId },
        data: {
          amountPaid: Math.max(0, newAmountPaid),
          amountDue: newAmountDue,
          status: newAmountPaid > 0 ? 'partially_paid' : 'sent',
          paidAt: null,
        },
      }),
    ])

    logger.info({ invoiceId, paymentId, tenantId }, 'Payment deleted')

    // Queue contact financial metrics update
    if (payment.invoice?.contactId) {
      contactFinancialService.queueUpdate(payment.invoice.contactId, tenantId)
    }
  }

  /**
   * Generate public token for invoice sharing
   */
  async generatePublicToken(request: FastifyRequest, id: string, expiresInDays: number = 30): Promise<string> {
    const tenantId = request.tenant!.id
    const accessFilter = buildAccessFilter(request)

    const existing = await prisma.invoice.findFirst({
      where: { id, tenantId, ...accessFilter },
      select: { id: true },
    })

    if (!existing) {
      throw new NotFoundError('Invoice', id)
    }

    const token = randomBytes(32).toString('hex')
    const expiresAt = new Date(Date.now() + expiresInDays * 24 * 60 * 60 * 1000)

    await prisma.invoice.update({
      where: { id },
      data: {
        publicToken: token,
        publicTokenExpiresAt: expiresAt,
      },
    })

    return token
  }

  /**
   * Revoke public token
   */
  async revokePublicToken(request: FastifyRequest, id: string): Promise<void> {
    const tenantId = request.tenant!.id
    const accessFilter = buildAccessFilter(request)

    const existing = await prisma.invoice.findFirst({
      where: { id, tenantId, ...accessFilter },
      select: { id: true },
    })

    if (!existing) {
      throw new NotFoundError('Invoice', id)
    }

    await prisma.invoice.update({
      where: { id },
      data: {
        publicToken: null,
        publicTokenExpiresAt: null,
      },
    })
  }

  /**
   * Get invoice by public token (for public viewing)
   */
  async getByPublicToken(token: string): Promise<PublicInvoiceResponse | null> {
    // First try invoice recipient token
    const recipient = await prisma.invoiceRecipient.findUnique({
      where: { token },
      include: {
        invoice: {
          include: {
            lineItems: {
              include: { product: { select: { id: true, name: true, sku: true } } },
              orderBy: { sortOrder: 'asc' },
            },

            tenant: { select: { companyName: true, name: true, phone: true, supportEmail: true, billingEmail: true } },
          },
          // tenantId is part of the Invoice model by default
        },
      },
    })

    if (recipient) {
      // Check expiry
      if (recipient.tokenExpiresAt && recipient.tokenExpiresAt < new Date()) {
        return null
      }

      // Update view tracking
      await prisma.invoiceRecipient.update({
        where: { id: recipient.id },
        data: {
          viewedAt: recipient.viewedAt ?? new Date(),
          viewCount: { increment: 1 },
          lastViewedAt: new Date(),
        },
      })

      // Update invoice viewedAt if first view and recipient is 'to'
      if (!recipient.invoice.viewedAt && recipient.type === 'to') {
        await prisma.invoice.update({
          where: { id: recipient.invoice.id },
          data: {
            viewedAt: new Date(),
            status: recipient.invoice.status === 'sent' ? 'viewed' : recipient.invoice.status,
          },
        })
      }

      return await this.toPublicResponse(recipient.invoice)
    }

    // Try legacy public token
    const invoice = await prisma.invoice.findFirst({
      where: { publicToken: token },
      include: {
        lineItems: {
          include: { product: { select: { id: true, name: true, sku: true } } },
          orderBy: { sortOrder: 'asc' },
        },

        branch: { select: { id: true, name: true, phone: true, email: true, supportEmail: true, billingEmail: true } },
        tenant: { select: { companyName: true, name: true, phone: true, supportEmail: true, billingEmail: true } },
      },
    })

    if (!invoice) {
      return null
    }

    // Check expiry
    if (invoice.publicTokenExpiresAt && invoice.publicTokenExpiresAt < new Date()) {
      return null
    }

    // Update viewedAt if first view
    if (!invoice.viewedAt) {
      await prisma.invoice.update({
        where: { id: invoice.id },
        data: {
          viewedAt: new Date(),
          status: invoice.status === 'sent' ? 'viewed' : invoice.status,
        },
      })
    }

    return await this.toPublicResponse(invoice)
  }

  private async toPublicResponse(invoice: {
    id: string
    tenantId: string
    invoiceNumber: string
    status: string
    issueDate: Date
    dueDate: Date
    subtotal: Prisma.Decimal
    taxAmount: Prisma.Decimal
    discount: Prisma.Decimal
    total: Prisma.Decimal
    currency: string
    amountPaid: Prisma.Decimal
    amountDue: Prisma.Decimal
    notes: string | null
    terms: string | null
    paymentInstructions: string | null
    lineItems: Array<{
      id: string
      productId: string | null
      description: string
      quantity: Prisma.Decimal
      unitPrice: Prisma.Decimal
      discount: Prisma.Decimal
      taxRate: Prisma.Decimal
      total: Prisma.Decimal
      sortOrder: number
      originalQuantity: Prisma.Decimal | null
      primaryUnit: string | null
      variableValues: unknown
      calculationBreakdown: unknown
      product?: { id: string; name: string; sku: string | null } | null
    }>
    company?: { name: string } | null
    branch?: {
      id: string
      name: string
      phone: string | null
      email: string | null
      supportEmail: string | null
      billingEmail: string | null
    } | null
    tenant: {
      companyName: string | null
      name: string
      phone: string | null
      supportEmail: string | null
      billingEmail: string | null
    }
  }): Promise<PublicInvoiceResponse> {
    // Check if payment is available
    let paymentAvailable = false
    let paymentProvider: 'payfast' | 'native' | undefined

    // Invoice must be payable (not paid/cancelled and has amount due)
    const isPayable = invoice.amountDue.toNumber() > 0 && !['paid', 'cancelled', 'written_off'].includes(invoice.status)

    if (isPayable) {
      const hasGateway = await paymentGatewayService.hasPaymentGateway(invoice.tenantId)
      if (hasGateway) {
        const provider = await paymentGatewayService.getProvider(invoice.tenantId)
        if (provider) {
          paymentAvailable = true
          paymentProvider = provider.name === 'PayFast' ? 'payfast' : 'native'
        }
      }
    }

    return {
      id: invoice.id,
      invoiceNumber: invoice.invoiceNumber,
      status: invoice.status as PublicInvoiceResponse['status'],
      issueDate: invoice.issueDate,
      dueDate: invoice.dueDate,
      subtotal: invoice.subtotal.toNumber(),
      taxAmount: invoice.taxAmount.toNumber(),
      discount: invoice.discount.toNumber(),
      total: invoice.total.toNumber(),
      currency: invoice.currency,
      amountPaid: invoice.amountPaid.toNumber(),
      amountDue: invoice.amountDue.toNumber(),
      notes: invoice.notes,
      terms: invoice.terms,
      paymentInstructions: invoice.paymentInstructions,
      lineItems: invoice.lineItems.map(toLineItemResponse),
      company: invoice.company,
      branch: invoice.branch,
      tenant: invoice.tenant,
      paymentAvailable,
      paymentProvider,
    }
  }

  /**
   * Generate PDF for invoice (preview/download)
   */
  async generatePDF(request: FastifyRequest, id: string): Promise<GeneratePDFResult> {
    const tenantId = request.tenant!.id
    const accessFilter = buildAccessFilter(request)

    // Fetch invoice with all required data
    const invoice = await prisma.invoice.findFirst({
      where: { id, tenantId, ...accessFilter },
      include: {
        contact: { select: { id: true, firstName: true, lastName: true, email: true } },
        lineItems: {
          include: {
            product: { select: { id: true, name: true, sku: true } },
          },
          orderBy: { sortOrder: 'asc' },
        },
      },
    })

    if (!invoice) {
      throw new NotFoundError('Invoice', id)
    }

    // Fetch tenant data for branding
    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: {
        companyName: true,
        name: true,
        physicalAddress: true,
        website: true,
        branding: true,
      },
    })

    if (!tenant) {
      throw new NotFoundError('Tenant', tenantId)
    }

    // Convert invoice to PDF data format
    const pdfInvoiceData: PDFInvoiceData = {
      id: invoice.id,
      invoiceNumber: invoice.invoiceNumber,
      status: invoice.status,
      issueDate: invoice.issueDate,
      dueDate: invoice.dueDate,
      subtotal: invoice.subtotal.toNumber(),
      taxAmount: invoice.taxAmount.toNumber(),
      discount: invoice.discount.toNumber(),
      total: invoice.total.toNumber(),
      amountPaid: invoice.amountPaid.toNumber(),
      amountDue: invoice.amountDue.toNumber(),
      currency: invoice.currency,
      terms: invoice.terms,
      notes: invoice.notes,
      paymentInstructions: invoice.paymentInstructions,
      createdAt: invoice.createdAt,
      contact: invoice.contact,
      lineItems: invoice.lineItems.map((item) => ({
        description: item.description,
        quantity: typeof item.quantity === 'number' ? item.quantity : item.quantity.toNumber(),
        unitPrice: item.unitPrice.toNumber(),
        discount: item.discount.toNumber(),
        taxRate: item.taxRate.toNumber(),
        total: item.total.toNumber(),
        product: item.product,
      })),
    }

    // Parse branding JSON safely
    const branding = tenant.branding as { logo?: string; primaryColor?: string } | null

    const pdfTenantData: PDFTenantData = {
      companyName: tenant.companyName,
      name: tenant.name,
      physicalAddress: tenant.physicalAddress,
      website: tenant.website,
      branding: branding || undefined,
    }

    // Note: Invoice templates not yet implemented - future enhancement
    // For now, use default layout
    const pdfTemplateData: PDFTemplateData | undefined = undefined

    return generateInvoicePDF({
      invoice: pdfInvoiceData,
      tenant: pdfTenantData,
      template: pdfTemplateData,
    })
  }

  /**
   * Generate and store PDF in Supabase Storage
   */
  async generateAndStorePDF(request: FastifyRequest, id: string): Promise<{ pdfKey: string; pdfUrl: string }> {
    if (!isStorageConfigured()) {
      throw new BadRequestError('Cloud storage is not configured')
    }

    const tenantId = request.tenant!.id

    // Generate the PDF
    const pdfResult = await this.generatePDF(request, id)

    // Upload to Supabase Storage with tenant-scoped path
    const folder = `invoices/${tenantId}/${id}`
    const uploadResult = await uploadFile(pdfResult.buffer, pdfResult.filename, pdfResult.contentType, folder)

    // Update invoice with PDF reference
    await prisma.invoice.update({
      where: { id },
      data: {
        pdfKey: uploadResult.key,
        pdfGeneratedAt: new Date(),
      },
    })

    logger.info({ invoiceId: id, pdfKey: uploadResult.key }, 'Invoice PDF generated and stored')

    return {
      pdfKey: uploadResult.key,
      pdfUrl: uploadResult.url,
    }
  }

  /**
   * Send invoice via email with PDF attachment
   */
  async sendInvoice(
    request: FastifyRequest,
    id: string,
    options?: SendInvoiceInput
  ): Promise<{
    invoice: InvoiceResponse
    emailSent: boolean
    publicUrl?: string
    emailLogId?: string
  }> {
    const tenantId = request.tenant!.id
    const userId = request.user!.userId
    const accessFilter = buildAccessFilter(request)

    // Fetch invoice with all required data
    const invoice = await prisma.invoice.findFirst({
      where: { id, tenantId, ...accessFilter },
      include: {
        contact: { select: { id: true, firstName: true, lastName: true, email: true } },
        lineItems: {
          include: {
            product: { select: { id: true, name: true, sku: true } },
          },
          orderBy: { sortOrder: 'asc' },
        },
        tenant: {
          select: {
            companyName: true,
            name: true,
          },
        },
      },
    })

    if (!invoice) {
      throw new NotFoundError('Invoice', id)
    }

    // Auto-finalize if still in draft status
    if (invoice.status === 'draft') {
      await prisma.invoice.update({
        where: { id },
        data: {
          status: 'pending',
          finalizedAt: new Date(),
          finalizedBy: userId,
        },
      })
    }

    // Determine TO recipients - use provided list or fall back to contact email
    let toRecipients: string[] = options?.to || []
    if (toRecipients.length === 0 && invoice.contact?.email) {
      toRecipients = [invoice.contact.email]
    }

    if (toRecipients.length === 0) {
      throw new BadRequestError('No recipient email address specified and contact has no email')
    }

    const ccRecipients: string[] = options?.cc || []
    const bccRecipients: string[] = options?.bcc || []

    // Generate and store PDF (this makes it an immutable record)
    let pdfResult: GeneratePDFResult | null = null
    try {
      pdfResult = await this.generatePDF(request, id)

      // Store PDF if cloud storage is configured
      if (isStorageConfigured()) {
        await this.generateAndStorePDF(request, id)
      }
    } catch (error) {
      logger.error({ invoiceId: id, error }, 'Failed to generate PDF for invoice')
      throw new BadRequestError('Failed to generate invoice PDF')
    }

    // Calculate token expiry
    const expiresInDays = options?.linkExpiresInDays || 30
    const tokenExpiresAt = new Date(Date.now() + expiresInDays * 24 * 60 * 60 * 1000)

    // Create recipient tokens for tracking
    const includePublicLink = options?.includePublicLink !== false
    const baseUrl = process.env.FRONTEND_URL || 'http://localhost:3000'
    let primaryRecipientUrl: string | undefined

    if (includePublicLink) {
      // Delete any existing recipient tokens for this invoice
      await prisma.invoiceRecipient.deleteMany({
        where: { invoiceId: id },
      })

      // Create tokens for all recipients
      const allRecipients = [
        ...toRecipients.map((email) => ({ email, type: 'to' as const })),
        ...ccRecipients.map((email) => ({ email, type: 'cc' as const })),
        ...bccRecipients.map((email) => ({ email, type: 'bcc' as const })),
      ]

      for (const recipient of allRecipients) {
        const token = randomBytes(32).toString('hex')
        await prisma.invoiceRecipient.create({
          data: {
            invoiceId: id,
            email: recipient.email,
            type: recipient.type,
            token,
            tokenExpiresAt,
          },
        })

        // Store the URL for the first TO recipient (shown in response)
        if (recipient.type === 'to' && !primaryRecipientUrl) {
          primaryRecipientUrl = `${baseUrl}/i/${token}`
        }
      }

      logger.info(
        {
          invoiceId: id,
          toCount: toRecipients.length,
          ccCount: ccRecipients.length,
          bccCount: bccRecipients.length,
        },
        'Invoice recipient tokens created'
      )
    }

    // Build email content
    const companyName = invoice.tenant.companyName || invoice.tenant.name
    const contactName = invoice.contact
      ? `${invoice.contact.firstName} ${invoice.contact.lastName}`.trim()
      : 'Valued Customer'
    const contactFirstName = invoice.contact?.firstName || 'Valued'
    const contactLastName = invoice.contact?.lastName || 'Customer'

    // Fetch sender (user) info for dynamic field replacement
    const sender = await prisma.user.findFirst({
      where: { id: userId },
      select: { firstName: true, lastName: true, email: true },
    })
    const senderName = sender ? `${sender.firstName} ${sender.lastName}`.trim() : companyName
    const senderEmail = sender?.email || ''

    // Dynamic field replacement function
    const replaceDynamicFields = (text: string): string => {
      return text
        .replace(/\{Contact Name\}/gi, contactName)
        .replace(/\{Contact First Name\}/gi, contactFirstName)
        .replace(/\{Contact Last Name\}/gi, contactLastName)
        .replace(/\{Company Name\}/gi, companyName)
        .replace(/\{Invoice Number\}/gi, invoice.invoiceNumber)
        .replace(/\{Invoice Total\}/gi, formatCurrency(invoice.total.toNumber(), invoice.currency))
        .replace(/\{Amount Due\}/gi, formatCurrency(invoice.amountDue.toNumber(), invoice.currency))
        .replace(/\{Due Date\}/gi, formatDate(invoice.dueDate))
        .replace(/\{Sender Name\}/gi, senderName)
        .replace(/\{Sender Email\}/gi, senderEmail)
    }

    const defaultSubject = `Invoice ${invoice.invoiceNumber} from ${companyName}`
    const subject = options?.subject ? replaceDynamicFields(options.subject) : defaultSubject

    // Email content parts
    const greeting = options?.greeting ? replaceDynamicFields(options.greeting) : `Dear ${contactName},`

    const messageBody = options?.message
      ? replaceDynamicFields(options.message)
      : `Please find attached your invoice from ${companyName}.`

    const signoff = options?.signoff
      ? replaceDynamicFields(options.signoff)
      : `Best regards,\n${senderName}\n${companyName}`

    // Invoice summary section
    const invoiceSummaryHtml = `
      <div style="background: #f5f5f5; padding: 20px; border-radius: 8px; margin: 20px 0;">
        <table style="width: 100%; border-collapse: collapse;">
          <tr>
            <td style="padding: 8px 0;"><strong>Invoice Number:</strong></td>
            <td style="padding: 8px 0; text-align: right;">${invoice.invoiceNumber}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0;"><strong>Issue Date:</strong></td>
            <td style="padding: 8px 0; text-align: right;">${formatDate(invoice.issueDate)}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0;"><strong>Due Date:</strong></td>
            <td style="padding: 8px 0; text-align: right;">${formatDate(invoice.dueDate)}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0;"><strong>Amount Due:</strong></td>
            <td style="padding: 8px 0; text-align: right; font-size: 18px; font-weight: bold; color: ${invoice.amountDue.toNumber() > 0 ? '#ef4444' : '#10b981'};">
              ${formatCurrency(invoice.amountDue.toNumber(), invoice.currency)}
            </td>
          </tr>
        </table>
      </div>
    `

    // Build email for recipient
    const buildEmailForRecipient = (recipientEmail: string, includeLink: boolean): { html: string; text: string } => {
      const recipientUrl = includeLink && includePublicLink ? primaryRecipientUrl : undefined

      const publicLinkSection = recipientUrl
        ? `
          <p style="margin-top: 20px;">
            <strong>View Invoice Online:</strong><br>
            <a href="${recipientUrl}" style="color: #0066cc;">${recipientUrl}</a>
          </p>
        `
        : ''

      // Format signoff for HTML (convert newlines to <br>)
      const signoffHtml = escapeHtml(signoff).replace(/\n/g, '<br>')

      const html = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #333;">Invoice ${invoice.invoiceNumber}</h2>

          <p>${escapeHtml(greeting)}</p>

          <p style="margin-bottom: 20px; white-space: pre-wrap;">${escapeHtml(messageBody)}</p>

          ${invoiceSummaryHtml}

          ${publicLinkSection}

          <p style="margin-top: 30px;">
            ${signoffHtml}
          </p>
        </div>
      `

      const text = `
Invoice ${invoice.invoiceNumber}

${greeting}

${messageBody}

Invoice Number: ${invoice.invoiceNumber}
Issue Date: ${formatDate(invoice.issueDate)}
Due Date: ${formatDate(invoice.dueDate)}
Amount Due: ${formatCurrency(invoice.amountDue.toNumber(), invoice.currency)}

${recipientUrl ? `View Invoice Online: ${recipientUrl}` : ''}

${signoff}
      `.trim()

      return { html, text }
    }

    // Build emails - TO recipients get the link, CC/BCC do not
    const toEmail = buildEmailForRecipient(toRecipients[0], true)
    const ccBccEmail = buildEmailForRecipient('', false)

    // Prepare attachment
    const attachments = pdfResult
      ? [
          {
            filename: pdfResult.filename,
            contentType: pdfResult.contentType,
            size: pdfResult.size,
            content: pdfResult.buffer,
          },
        ]
      : undefined

    // Send emails
    let emailLogId: string | undefined
    let emailSent = false

    try {
      // Primary email to TO recipients (with public link)
      const primaryResult = await emailService.sendEmail({
        tenantId,
        userId,
        to: toRecipients,
        subject,
        htmlBody: toEmail.html,
        textBody: toEmail.text,
        attachments,
        contactId: invoice.contact?.id || invoice.contactId || undefined,
      })

      emailLogId = primaryResult.emailLogId

      // Send to CC/BCC recipients without the public link (if any)
      if (ccRecipients.length > 0 || bccRecipients.length > 0) {
        await emailService.sendEmail({
          tenantId,
          userId,
          to: ccRecipients.length > 0 ? ccRecipients : bccRecipients,
          bcc: ccRecipients.length > 0 ? bccRecipients : undefined,
          subject,
          htmlBody: ccBccEmail.html,
          textBody: ccBccEmail.text,
          attachments,
        })
      }

      emailSent = true

      logger.info(
        {
          invoiceId: id,
          invoiceNumber: invoice.invoiceNumber,
          toRecipients,
          ccRecipients,
          bccRecipients,
          emailLogId: primaryResult.emailLogId,
        },
        'Invoice email sent successfully'
      )
    } catch (error) {
      logger.error({ invoiceId: id, error, toRecipients, ccRecipients, bccRecipients }, 'Failed to send invoice email')
      // Don't throw - we still update the invoice status
    }

    // Update invoice status to sent
    const updated = await prisma.invoice.update({
      where: { id },
      data: {
        status: 'sent',
        sentAt: new Date(),
      },
      include: this.defaultInclude,
    })

    // Create invoice sent activity
    await prisma.activity
      .create({
        data: {
          tenantId,
          type: 'invoice_event',
          invoiceEventType: 'sent',
          invoiceId: id,
          subject: `Invoice ${invoice.invoiceNumber} sent`,
          ownerId: userId,
          createdBy: userId,
          contactId: invoice.contactId,
          companyId: invoice.companyId,
          dealId: invoice.dealId,
        },
      })
      .catch((err) => {
        logger.error({ invoiceId: id, error: err }, 'Failed to create invoice sent activity')
      })

    // Queue contact financial metrics update
    if (updated.contactId) {
      contactFinancialService.queueUpdate(updated.contactId, tenantId)
    }

    return {
      invoice: toInvoiceResponse(updated),
      emailSent,
      publicUrl: primaryRecipientUrl,
      emailLogId,
    }
  }

  /**
   * Generate PDF for public download (by token)
   */
  async generatePDFByPublicToken(token: string): Promise<GeneratePDFResult | null> {
    // First try invoice recipient token
    const recipient = await prisma.invoiceRecipient.findUnique({
      where: { token },
      include: {
        invoice: {
          include: {
            contact: { select: { id: true, firstName: true, lastName: true, email: true } },
            lineItems: {
              include: {
                product: { select: { id: true, name: true, sku: true } },
              },
              orderBy: { sortOrder: 'asc' },
            },
            tenant: {
              select: {
                companyName: true,
                name: true,
                physicalAddress: true,
                website: true,
                branding: true,
              },
            },
          },
        },
      },
    })

    if (recipient) {
      // Check expiry
      if (recipient.tokenExpiresAt && recipient.tokenExpiresAt < new Date()) {
        return null
      }

      const invoice = recipient.invoice
      const tenant = invoice.tenant

      // Convert to PDF format
      const pdfInvoiceData: PDFInvoiceData = {
        id: invoice.id,
        invoiceNumber: invoice.invoiceNumber,
        status: invoice.status,
        issueDate: invoice.issueDate,
        dueDate: invoice.dueDate,
        subtotal: invoice.subtotal.toNumber(),
        taxAmount: invoice.taxAmount.toNumber(),
        discount: invoice.discount.toNumber(),
        total: invoice.total.toNumber(),
        amountPaid: invoice.amountPaid.toNumber(),
        amountDue: invoice.amountDue.toNumber(),
        currency: invoice.currency,
        terms: invoice.terms,
        notes: invoice.notes,
        paymentInstructions: invoice.paymentInstructions,
        createdAt: invoice.createdAt,
        contact: invoice.contact,
        lineItems: invoice.lineItems.map((item) => ({
          description: item.description,
          quantity: typeof item.quantity === 'number' ? item.quantity : item.quantity.toNumber(),
          unitPrice: item.unitPrice.toNumber(),
          discount: item.discount.toNumber(),
          taxRate: item.taxRate.toNumber(),
          total: item.total.toNumber(),
          product: item.product,
        })),
      }

      const branding = tenant.branding as { logo?: string; primaryColor?: string } | null

      const pdfTenantData: PDFTenantData = {
        companyName: tenant.companyName,
        name: tenant.name,
        physicalAddress: tenant.physicalAddress,
        website: tenant.website,
        branding: branding || undefined,
      }

      return generateInvoicePDF({
        invoice: pdfInvoiceData,
        tenant: pdfTenantData,
      })
    }

    // Try legacy public token
    const invoice = await prisma.invoice.findFirst({
      where: { publicToken: token },
      include: {
        contact: { select: { id: true, firstName: true, lastName: true, email: true } },
        lineItems: {
          include: {
            product: { select: { id: true, name: true, sku: true } },
          },
          orderBy: { sortOrder: 'asc' },
        },
        tenant: {
          select: {
            companyName: true,
            name: true,
            physicalAddress: true,
            website: true,
            branding: true,
          },
        },
      },
    })

    if (!invoice) {
      return null
    }

    // Check expiry
    if (invoice.publicTokenExpiresAt && invoice.publicTokenExpiresAt < new Date()) {
      return null
    }

    const tenant = invoice.tenant

    // Convert to PDF format
    const pdfInvoiceData: PDFInvoiceData = {
      id: invoice.id,
      invoiceNumber: invoice.invoiceNumber,
      status: invoice.status,
      issueDate: invoice.issueDate,
      dueDate: invoice.dueDate,
      subtotal: invoice.subtotal.toNumber(),
      taxAmount: invoice.taxAmount.toNumber(),
      discount: invoice.discount.toNumber(),
      total: invoice.total.toNumber(),
      amountPaid: invoice.amountPaid.toNumber(),
      amountDue: invoice.amountDue.toNumber(),
      currency: invoice.currency,
      terms: invoice.terms,
      notes: invoice.notes,
      paymentInstructions: invoice.paymentInstructions,
      createdAt: invoice.createdAt,
      contact: invoice.contact,
      lineItems: invoice.lineItems.map((item) => ({
        description: item.description,
        quantity: typeof item.quantity === 'number' ? item.quantity : item.quantity.toNumber(),
        unitPrice: item.unitPrice.toNumber(),
        discount: item.discount.toNumber(),
        taxRate: item.taxRate.toNumber(),
        total: item.total.toNumber(),
        product: item.product,
      })),
    }

    const branding = tenant.branding as { logo?: string; primaryColor?: string } | null

    const pdfTenantData: PDFTenantData = {
      companyName: tenant.companyName,
      name: tenant.name,
      physicalAddress: tenant.physicalAddress,
      website: tenant.website,
      branding: branding || undefined,
    }

    return generateInvoicePDF({
      invoice: pdfInvoiceData,
      tenant: pdfTenantData,
    })
  }

  /**
   * Get payment URL for an invoice
   *
   * Returns payment gateway URL if configured, otherwise null.
   * Caller can show "Pay Now" button if URL is available.
   */
  async getPaymentUrl(id: string, tenantId: string): Promise<{ url: string; provider: string } | null> {
    // Check if tenant has payment gateway
    const hasGateway = await paymentGatewayService.hasPaymentGateway(tenantId)
    if (!hasGateway) {
      return null
    }

    // Get payment URL
    const result = await paymentGatewayService.getPaymentUrl(tenantId, id)
    if (!result) {
      return null
    }

    // Get provider name
    const provider = await paymentGatewayService.getProvider(tenantId)
    if (!provider) {
      return null
    }

    return {
      url: result.url,
      provider: provider.name,
    }
  }

  /**
   * Initiate payment for invoice by public token
   *
   * Used by public invoice page to redirect to payment gateway.
   * Validates token, checks invoice is payable, returns redirect URL.
   */
  async initiatePaymentByToken(token: string): Promise<{ url: string; provider: string } | null> {
    // Find invoice by token (recipient token or legacy public token)
    let invoice: { id: string; tenantId: string; status: string; amountDue: Prisma.Decimal } | null = null

    // Try recipient token first
    const recipient = await prisma.invoiceRecipient.findUnique({
      where: { token },
      include: {
        invoice: {
          select: {
            id: true,
            tenantId: true,
            status: true,
            amountDue: true,
          },
        },
      },
    })

    if (recipient) {
      // Check token expiry
      if (recipient.tokenExpiresAt && recipient.tokenExpiresAt < new Date()) {
        return null
      }
      invoice = recipient.invoice
    } else {
      // Try legacy public token
      const legacyInvoice = await prisma.invoice.findFirst({
        where: { publicToken: token },
        select: {
          id: true,
          tenantId: true,
          status: true,
          amountDue: true,
          publicTokenExpiresAt: true,
        },
      })

      if (legacyInvoice) {
        // Check token expiry
        if (legacyInvoice.publicTokenExpiresAt && legacyInvoice.publicTokenExpiresAt < new Date()) {
          return null
        }
        invoice = legacyInvoice
      }
    }

    if (!invoice) {
      return null
    }

    // Validate invoice is payable
    if (invoice.status === 'paid') {
      throw new BadRequestError('Invoice is already paid')
    }

    if (invoice.status === 'cancelled' || invoice.status === 'written_off') {
      throw new BadRequestError('Invoice is cancelled')
    }

    if (invoice.amountDue.toNumber() <= 0) {
      throw new BadRequestError('Invoice has no balance due')
    }

    // Get payment URL from gateway service
    return await this.getPaymentUrl(invoice.id, invoice.tenantId)
  }
}

export const invoiceService = new InvoiceService()
