import type { FastifyRequest } from 'fastify'
import { randomBytes } from 'crypto'

import { Prisma, InvoiceType } from '../../generated/prisma/client.js'
import { prisma } from '../../config/index.js'
import { buildPaginationMeta } from '../../utils/pagination.js'
import { NotFoundError, ForbiddenError, BadRequestError } from '../../utils/errors.js'
import { buildAccessFilter, getDataAccessLevel } from '../../utils/dataAccess.js'
import { generateQuotePDF, type GeneratePDFResult, type PDFTemplateData } from '../../services/pdf.service.js'
import { uploadFile, getFileUrl, isStorageConfigured } from '../../services/storage.service.js'
import { logger } from '../../utils/logger.js'
import { contactFinancialService } from '../contacts/contact-financial.service.js'
import { contactScoringService } from '../contacts/contact-scoring.service.js'
import { emailService } from '../email/email.service.js'
import { notificationsService } from '../notifications/notifications.service.js'
import { notificationDispatcher } from '../notifications/notification-dispatcher.service.js'
import { rateCalculatorService } from '../products/rate-calculator.service.js'
import type { VariableValue, CalculatePriceResponse } from '../products/product.schema.js'
import type {
  CreateQuoteInput,
  UpdateQuoteInput,
  ListQuotesQuery,
  QuoteResponse,
  ListQuotesResponse,
  QuoteLineItemResponse,
  QuoteLineItemInput,
  SendQuoteInput,
  PublicAcceptQuoteInput,
  PublicRejectQuoteInput,
  PublicCommentInput,
  QuoteCommentResponse,
  QuoteResponseExtended,
  RejectionCategory,
  QuoteTemplateBranding,
} from './quote.schema.js'
import type { QuoteEventType, LineItemType, FulfillmentStatus } from '../../generated/prisma/client.js'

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
  originalQuantity?: Prisma.Decimal | null
  primaryUnit?: string | null
  variableValues: unknown
  calculationBreakdown: unknown
  product?: { id: string; name: string; sku: string | null } | null
  // Automotive extensions
  itemType?: string | null
  partId?: string | null
  sourceBranchId?: string | null
  fulfillmentStatus?: string | null
  laborHours?: Prisma.Decimal | number | null
  laborRate?: Prisma.Decimal | number | null
  sourceBranch?: { id: string; name: string; code: string } | null
}): QuoteLineItemResponse {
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
    originalQuantity: item.originalQuantity?.toNumber() ?? null,
    primaryUnit: item.primaryUnit ?? null,
    variableValues: item.variableValues as Record<string, unknown> | null,
    calculationBreakdown: item.calculationBreakdown,
    product: item.product,
    // Automotive extensions
    itemType: (item.itemType as QuoteLineItemResponse['itemType']) ?? 'addon',
    partId: item.partId ?? null,
    sourceBranchId: item.sourceBranchId ?? null,
    fulfillmentStatus: (item.fulfillmentStatus as QuoteLineItemResponse['fulfillmentStatus']) ?? null,
    laborHours:
      item.laborHours !== null && item.laborHours !== undefined
        ? typeof item.laborHours === 'number'
          ? item.laborHours
          : item.laborHours.toNumber()
        : null,
    laborRate:
      item.laborRate !== null && item.laborRate !== undefined
        ? typeof item.laborRate === 'number'
          ? item.laborRate
          : item.laborRate.toNumber()
        : null,
    sourceBranch: item.sourceBranch ?? null,
  }
}

function toQuoteResponse(quote: {
  id: string
  quoteNumber: string
  status: string
  validUntil: Date | null
  subtotal: Prisma.Decimal
  taxAmount: Prisma.Decimal
  discount: Prisma.Decimal
  total: Prisma.Decimal
  currency: string
  terms: string | null
  notes: string | null
  sentAt: Date | null
  viewedAt: Date | null
  respondedAt: Date | null
  ownerId: string
  createdAt: Date
  updatedAt: Date
  priceLocked?: boolean
  priceLockedAt?: Date | null
  priceLockedBy?: string | null
  lastPriceChange?: Date | null // P2.4
  invoiceId?: string | null // R.12 — set when converted to an invoice
  deal?: { id: string; name: string } | null
  company?: { id: string; name: string } | null
  contact?: { id: string; firstName: string; lastName: string; email: string | null } | null
  // Automotive extensions
  type?: string | null
  vehicleId?: string | null
  branchId?: string | null
  vehicle?: {
    id: string
    stockNumber: string
    make: string
    model: string
    year: number
    variant: string | null
  } | null
  branch?: {
    id: string
    name: string
    code: string
    phone?: string | null
    email?: string | null
    supportEmail?: string | null
    billingEmail?: string | null
  } | null
  // Tenant for public responses
  tenant?: {
    companyName: string | null
    name: string
    phone?: string | null
    supportEmail?: string | null
    billingEmail?: string | null
  } | null
  lineItems?: Array<{
    id: string
    productId: string | null
    description: string
    quantity: Prisma.Decimal | number
    unitPrice: Prisma.Decimal
    discount: Prisma.Decimal
    taxRate: Prisma.Decimal
    total: Prisma.Decimal
    sortOrder: number
    originalQuantity?: Prisma.Decimal | null
    primaryUnit?: string | null
    variableValues: unknown
    calculationBreakdown: unknown
    product?: { id: string; name: string; sku: string | null } | null
    // Automotive line item extensions
    itemType?: string | null
    partId?: string | null
    sourceBranchId?: string | null
    fulfillmentStatus?: string | null
    laborHours?: Prisma.Decimal | number | null
    laborRate?: Prisma.Decimal | number | null
    sourceBranch?: { id: string; name: string; code: string } | null
  }>
}): QuoteResponse {
  return {
    id: quote.id,
    quoteNumber: quote.quoteNumber,
    status: quote.status as QuoteResponse['status'],
    validUntil: quote.validUntil,
    subtotal: quote.subtotal.toNumber(),
    taxAmount: quote.taxAmount.toNumber(),
    discount: quote.discount.toNumber(),
    total: quote.total.toNumber(),
    currency: quote.currency,
    terms: quote.terms,
    notes: quote.notes,
    sentAt: quote.sentAt,
    viewedAt: quote.viewedAt,
    respondedAt: quote.respondedAt,
    ownerId: quote.ownerId,
    createdAt: quote.createdAt,
    updatedAt: quote.updatedAt,
    priceLocked: quote.priceLocked ?? false,
    priceLockedAt: quote.priceLockedAt ?? null,
    priceLockedBy: quote.priceLockedBy ?? null,
    lastPriceChange: quote.lastPriceChange ?? null, // P2.4
    invoiceId: quote.invoiceId ?? null, // R.12 — forward link to converted invoice
    deal: quote.deal,
    company: quote.company,
    contact: quote.contact,
    // Automotive extensions
    type: (quote.type as QuoteResponse['type']) ?? null,
    vehicleId: quote.vehicleId ?? null,
    branchId: quote.branchId ?? null,
    vehicle: quote.vehicle ?? null,
    branch: quote.branch ?? null,
    // Tenant for public responses (contact info)
    tenant: quote.tenant ?? null,
    lineItems: quote.lineItems?.map(toLineItemResponse) || [],
  }
}

function toCommentResponse(comment: {
  id: string
  quoteId: string
  authorEmail: string
  authorName: string | null
  content: string
  isInternal: boolean
  createdAt: Date
}): QuoteCommentResponse {
  return {
    id: comment.id,
    quoteId: comment.quoteId,
    authorEmail: comment.authorEmail,
    authorName: comment.authorName,
    content: comment.content,
    isInternal: comment.isInternal,
    createdAt: comment.createdAt,
  }
}

function toQuoteResponseExtended(
  quote: Parameters<typeof toQuoteResponse>[0] & {
    rejectionReason?: string | null
    rejectionCategory?: string | null
    respondedByEmail?: string | null
    respondedByName?: string | null
    conversationId?: string | null
    templateId?: string | null
    template?: {
      id: string
      name: string
      pdfLayout: string
      branding: unknown
      defaultCurrency: string
      defaultTaxRate: Prisma.Decimal
    } | null
    comments?: Array<{
      id: string
      quoteId: string
      authorEmail: string
      authorName: string | null
      content: string
      isInternal: boolean
      createdAt: Date
    }>
  }
): QuoteResponseExtended {
  const baseResponse = toQuoteResponse(quote)

  // Build template embed if template exists
  const templateEmbed = quote.template
    ? {
        id: quote.template.id,
        name: quote.template.name,
        pdfLayout: quote.template.pdfLayout as 'standard' | 'modern' | 'minimal',
        branding: (quote.template.branding || {}) as QuoteTemplateBranding,
        defaultCurrency: quote.template.defaultCurrency,
        defaultTaxRate: quote.template.defaultTaxRate.toNumber(),
      }
    : null

  return {
    ...baseResponse,
    rejectionReason: quote.rejectionReason ?? null,
    rejectionCategory: (quote.rejectionCategory as RejectionCategory) ?? null,
    respondedByEmail: quote.respondedByEmail ?? null,
    respondedByName: quote.respondedByName ?? null,
    conversationId: quote.conversationId ?? null,
    templateId: quote.templateId ?? null,
    template: templateEmbed,
    comments: quote.comments?.filter((c) => !c.isInternal).map(toCommentResponse),
  }
}

/**
 * Core line item fields needed for calculations
 */
interface LineItemCalculationInput {
  quantity: number
  unitPrice: number
  discount?: number
  taxRate?: number
}

function calculateLineItemTotal(item: LineItemCalculationInput): number {
  const subtotal = item.quantity * item.unitPrice
  const discountAmount = subtotal * ((item.discount || 0) / 100)
  const afterDiscount = subtotal - discountAmount
  const taxAmount = afterDiscount * ((item.taxRate || 15) / 100)
  return afterDiscount + taxAmount
}

function calculateQuoteTotals(lineItems: LineItemCalculationInput[]): {
  subtotal: number
  taxAmount: number
  discount: number
  total: number
} {
  let subtotal = 0
  let totalDiscount = 0
  let totalTax = 0

  for (const item of lineItems) {
    const itemSubtotal = item.quantity * item.unitPrice
    const itemDiscount = itemSubtotal * ((item.discount || 0) / 100)
    const afterDiscount = itemSubtotal - itemDiscount
    const itemTax = afterDiscount * ((item.taxRate || 15) / 100)

    subtotal += itemSubtotal
    totalDiscount += itemDiscount
    totalTax += itemTax
  }

  return {
    subtotal,
    discount: totalDiscount,
    taxAmount: totalTax,
    total: subtotal - totalDiscount + totalTax,
  }
}

async function generateQuoteNumber(tenantId: string): Promise<string> {
  const count = await prisma.quote.count({ where: { tenantId } })
  const year = new Date().getFullYear()
  return `Q-${year}-${String(count + 1).padStart(4, '0')}`
}

/**
 * Product with variables for calculation
 */
const productIncludes = {
  variables: {
    orderBy: { displayOrder: 'asc' as const },
  },
}

/**
 * Information about a filtered variable value
 */
interface FilteredVariableValue {
  variableName: string
  providedValue: unknown
  providedType: string
  reason: string
}

/**
 * Result from product validation and calculation
 */
interface ProductCalculationResult {
  calculation: CalculatePriceResponse
  taxRate: number
  filteredValues: FilteredVariableValue[]
}

/**
 * Processed line item ready for database storage
 * Used by both create and update operations
 */
interface ProcessedLineItem {
  productId: string | null | undefined
  description: string
  quantity: number
  unitPrice: number
  discount: number
  taxRate: number
  sortOrder: number
  // Dedicated schema fields for dynamic product metadata (moved from variableValues)
  originalQuantity: number | null
  primaryUnit: string | null
  variableValues: Record<string, unknown> | null
  calculationBreakdown: CalculatePriceResponse | null
  // Automotive extensions
  itemType?: LineItemType
  partId?: string | null
  sourceBranchId?: string | null
  fulfillmentStatus?: FulfillmentStatus | null
  laborHours?: number | null
  laborRate?: number | null
}

/**
 * Validates a product exists, is active, and belongs to the tenant.
 * Then calculates the price using the rate calculator.
 *
 * @param tenantId - The tenant ID for authorization
 * @param productId - The product ID to validate
 * @param quantity - The quantity for calculation
 * @param variableValues - The variable values as a Record (from quote line item)
 * @returns The calculated price response with full breakdown, tax rate, and any filtered values
 * @throws NotFoundError if product doesn't exist or is deleted
 * @throws BadRequestError if product is inactive or validation fails
 */
async function validateAndCalculateProduct(
  tenantId: string,
  productId: string,
  quantity: number,
  variableValues: Record<string, unknown> | null | undefined
): Promise<ProductCalculationResult> {
  // Fetch product with variables
  const product = await prisma.product.findFirst({
    where: {
      id: productId,
      tenantId,
      deletedAt: null,
    },
    include: productIncludes,
  })

  if (!product) {
    throw new NotFoundError('Product', productId)
  }

  if (!product.isActive) {
    throw new BadRequestError(`Product "${product.name}" is inactive and cannot be added to quotes`)
  }

  // Convert variableValues from Record<string, unknown> to VariableValue[] format
  // Track filtered values for logging and response warnings
  const variableValuesArray: VariableValue[] = []
  const filteredValues: FilteredVariableValue[] = []

  if (variableValues && typeof variableValues === 'object') {
    for (const [variableName, value] of Object.entries(variableValues)) {
      const valueType = typeof value

      // Only include valid variable value types (number, string, boolean)
      if (valueType === 'number' || valueType === 'string' || valueType === 'boolean') {
        variableValuesArray.push({ variableName, value: value as number | string | boolean })
      } else if (value === null) {
        // Null values are intentionally skipped (treated as "not provided")
        filteredValues.push({
          variableName,
          providedValue: value,
          providedType: 'null',
          reason: 'Null values are treated as not provided; default will be used',
        })
      } else if (value === undefined) {
        // Undefined values are intentionally skipped (treated as "not provided")
        filteredValues.push({
          variableName,
          providedValue: value,
          providedType: 'undefined',
          reason: 'Undefined values are treated as not provided; default will be used',
        })
      } else {
        // Objects, arrays, functions, etc. are invalid
        filteredValues.push({
          variableName,
          providedValue: value,
          providedType: valueType === 'object' ? (Array.isArray(value) ? 'array' : 'object') : valueType,
          reason: `Invalid type: expected number, string, or boolean, got ${valueType}`,
        })
      }
    }
  }

  // Log filtered values as warnings for debugging
  if (filteredValues.length > 0) {
    logger.warn(
      {
        productId,
        productName: product.name,
        filteredValues,
      },
      'Some variable values were filtered out during quote calculation'
    )
  }

  // Use the rate calculator to validate and calculate
  // This validates:
  // - Quantity constraints (min/max)
  // - Required variables
  // - Variable value types and ranges
  // - Conditional validation
  const calculation = rateCalculatorService.calculate(product, quantity, variableValuesArray)

  logger.debug(
    {
      productId,
      productName: product.name,
      quantity,
      variableValuesCount: variableValuesArray.length,
      filteredValuesCount: filteredValues.length,
      calculatedTotal: calculation.total,
    },
    'Product price calculated for quote'
  )

  return {
    calculation,
    taxRate: Number(product.taxRate),
    filteredValues,
  }
}

/**
 * Process line items for quote creation or update.
 *
 * For dynamic products (products with variableValues):
 * - Validates and calculates price server-side using rate calculator
 * - Applies the Configured Package Pattern: qty=1 with full calculated price as unitPrice
 * - This prevents double-counting since calculation.total already includes quantity
 * - Stores originalQuantity and primaryUnit in dedicated schema fields
 *
 * For simple products or manual items:
 * - Uses client-provided values as-is
 *
 * @param tenantId - The tenant ID for product authorization
 * @param inputLineItems - The line items from the request
 * @returns Array of processed line items ready for database storage
 */
async function processLineItems(tenantId: string, inputLineItems: QuoteLineItemInput[]): Promise<ProcessedLineItem[]> {
  const processedLineItems: ProcessedLineItem[] = []

  for (let index = 0; index < inputLineItems.length; index++) {
    const item = inputLineItems[index]

    // Check if this is a dynamic product with variable values (needs server-side calculation)
    if (item.productId && item.variableValues && Object.keys(item.variableValues).length > 0) {
      // Extract original quantity for calculation - handles configured package pattern
      // where frontend may send quantity=1 with original quantity in variableValues
      const calculationQuantity =
        typeof item.variableValues._originalQuantity === 'number'
          ? item.variableValues._originalQuantity
          : item.quantity

      // Dynamic product: validate and calculate price server-side
      const { calculation, taxRate: productTaxRate } = await validateAndCalculateProduct(
        tenantId,
        item.productId,
        calculationQuantity,
        item.variableValues
      )

      // Use configured package pattern: qty=1 with full calculated price as unitPrice
      // This prevents double-counting since calculation.total already includes quantity
      processedLineItems.push({
        productId: item.productId,
        description: item.description,
        quantity: 1, // Always 1 for dynamic products - price is the configured package
        unitPrice: calculation.total, // Server-calculated full price (before tax)
        discount: item.discount || 0,
        taxRate: item.taxRate ?? productTaxRate ?? 15,
        sortOrder: item.sortOrder ?? index,
        // Dedicated schema fields for audit trail (moved from variableValues)
        originalQuantity: calculationQuantity, // Use the actual quantity used for calculation
        primaryUnit: calculation.primaryUnit || null,
        // variableValues no longer contains metadata fields
        variableValues: calculation.variableValues,
        calculationBreakdown: calculation, // Full calculation for audit trail
        // Automotive extensions
        itemType: item.itemType as LineItemType | undefined,
        partId: item.partId,
        sourceBranchId: item.sourceBranchId,
        fulfillmentStatus: item.fulfillmentStatus as FulfillmentStatus | null | undefined,
        laborHours: item.laborHours,
        laborRate: item.laborRate,
      })
    } else {
      // Simple product or manual item: use client-provided values
      processedLineItems.push({
        productId: item.productId,
        description: item.description,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        discount: item.discount || 0,
        taxRate: item.taxRate || 15,
        sortOrder: item.sortOrder ?? index,
        originalQuantity: null,
        primaryUnit: null,
        variableValues: null,
        calculationBreakdown: null,
        // Automotive extensions
        itemType: item.itemType as LineItemType | undefined,
        partId: item.partId,
        sourceBranchId: item.sourceBranchId,
        fulfillmentStatus: item.fulfillmentStatus as FulfillmentStatus | null | undefined,
        laborHours: item.laborHours,
        laborRate: item.laborRate,
      })
    }
  }

  return processedLineItems
}

/**
 * Escape HTML special characters to prevent XSS
 */
function escapeHtml(text: string): string {
  const escapeMap: Record<string, string> = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }
  return text.replace(/[&<>"']/g, (char) => escapeMap[char] || char)
}

/**
 * Format currency with proper locale and symbol
 */
function formatCurrency(amount: number, currency: string): string {
  const currencySymbols: Record<string, string> = {
    ZAR: 'R',
    USD: '$',
    EUR: '€',
    GBP: '£',
  }
  const symbol = currencySymbols[currency] || currency
  return `${symbol}${amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

/**
 * Format date in a human-readable format
 */
function formatDate(date: Date): string {
  return date.toLocaleDateString('en-ZA', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
}

export class QuoteService {
  /**
   * Create a quote event activity for timeline tracking
   */
  private async createQuoteEventActivity(params: {
    tenantId: string
    userId: string
    quoteId: string
    dealId: string | null
    contactId: string | null
    companyId: string | null
    eventType: QuoteEventType
    quoteNumber: string
    recipientEmail?: string | null
  }): Promise<void> {
    const { tenantId, userId, quoteId, dealId, contactId, companyId, eventType, quoteNumber, recipientEmail } = params

    // Create activity for quote events - these show up in:
    // 1. Deal timeline (if dealId is set)
    // 2. Contact activities (if contactId is set)
    // 3. Inbox conversations (queried by contactId)
    // Note: At least one of dealId or contactId should be set for the activity to be useful

    const subjectMap: Record<QuoteEventType, string> = {
      sent: `Quote ${quoteNumber} sent${recipientEmail ? ` to ${recipientEmail}` : ''}`,
      viewed: `Quote ${quoteNumber} viewed${recipientEmail ? ` by ${recipientEmail}` : ''}`,
      accepted: `Quote ${quoteNumber} accepted${recipientEmail ? ` by ${recipientEmail}` : ''}`,
      rejected: `Quote ${quoteNumber} declined${recipientEmail ? ` by ${recipientEmail}` : ''}`,
      comment: `Comment added on quote ${quoteNumber}${recipientEmail ? ` by ${recipientEmail}` : ''}`,
    }

    try {
      await prisma.activity.create({
        data: {
          tenantId,
          type: 'quote_event',
          subject: subjectMap[eventType],
          description: `Quote lifecycle event: ${eventType}`,
          dealId, // Optional - links to deal timeline
          contactId, // Optional - links to contact activities & inbox
          companyId, // Optional - links to company activities
          quoteId,
          quoteEventType: eventType,
          ownerId: userId,
          createdBy: userId,
        },
      })
      logger.info({ quoteId, dealId, eventType }, 'Quote event activity created')
    } catch (error) {
      logger.error({ quoteId, dealId, eventType, error }, 'Failed to create quote event activity')
      // Don't throw - activity creation should not block quote operations
    }
  }

  /**
   * List quotes with pagination, filtering, and sorting
   */
  async list(request: FastifyRequest, query: ListQuotesQuery): Promise<ListQuotesResponse> {
    const {
      page = 1,
      limit = 20,
      search,
      status,
      dealId,
      companyId,
      contactId,
      // Automotive filters
      type,
      branchId,
      vehicleId,
      sortBy = 'createdAt',
      sortOrder = 'desc',
    } = query

    const accessFilter = buildAccessFilter(request)

    const where: Record<string, unknown> = {
      ...accessFilter,
      deletedAt: null,
    }

    if (search) {
      where.OR = [
        { quoteNumber: { contains: search, mode: 'insensitive' } },
        { company: { name: { contains: search, mode: 'insensitive' } } },
        { contact: { firstName: { contains: search, mode: 'insensitive' } } },
        { contact: { lastName: { contains: search, mode: 'insensitive' } } },
      ]
    }

    if (status) where.status = status
    if (dealId) where.dealId = dealId
    if (companyId) where.companyId = companyId
    if (contactId) where.contactId = contactId
    // Automotive filters
    if (type) where.type = type
    if (branchId) where.branchId = branchId
    if (vehicleId) where.vehicleId = vehicleId

    const total = await prisma.quote.count({ where })

    const allowedSortFields = ['quoteNumber', 'status', 'total', 'createdAt', 'updatedAt', 'validUntil']
    const actualSortBy = allowedSortFields.includes(sortBy) ? sortBy : 'createdAt'

    const quotes = await prisma.quote.findMany({
      where,
      include: {
        deal: { select: { id: true, name: true } },

        contact: { select: { id: true, firstName: true, lastName: true, email: true } },
        // Automotive relations
        vehicle: { select: { id: true, stockNumber: true, make: true, model: true, year: true, variant: true } },
        branch: { select: { id: true, name: true, code: true } },
        lineItems: {
          include: {
            product: { select: { id: true, name: true, sku: true } },
            sourceBranch: { select: { id: true, name: true, code: true } },
          },
          orderBy: { sortOrder: 'asc' },
        },
      },
      orderBy: { [actualSortBy]: sortOrder },
      skip: (page - 1) * limit,
      take: limit,
    })

    return {
      quotes: quotes.map(toQuoteResponse),
      pagination: buildPaginationMeta(total, { page, limit, sortOrder }),
    }
  }

  /**
   * Get a single quote by ID
   */
  async getById(request: FastifyRequest, id: string): Promise<QuoteResponseExtended> {
    const tenantId = request.tenant!.id

    const quote = await prisma.quote.findFirst({
      where: { id, tenantId, deletedAt: null },
      include: {
        deal: { select: { id: true, name: true } },

        contact: { select: { id: true, firstName: true, lastName: true, email: true } },
        // Automotive relations
        vehicle: { select: { id: true, stockNumber: true, make: true, model: true, year: true, variant: true } },
        branch: { select: { id: true, name: true, code: true } },
        // Template for preview
        template: {
          select: {
            id: true,
            name: true,
            pdfLayout: true,
            branding: true,
            defaultCurrency: true,
            defaultTaxRate: true,
          },
        },
        lineItems: {
          include: {
            product: { select: { id: true, name: true, sku: true } },
            sourceBranch: { select: { id: true, name: true, code: true } },
          },
          orderBy: { sortOrder: 'asc' },
        },
        comments: {
          orderBy: { createdAt: 'asc' },
        },
      },
    })

    if (!quote) {
      throw new NotFoundError('Quote', id)
    }

    if (!this.canAccessQuote(request, quote)) {
      throw new ForbiddenError('You do not have access to this quote')
    }

    // Return extended response with all comments (internal included for authenticated users)
    const response = toQuoteResponseExtended(quote)
    // For authenticated users, include all comments including internal ones
    response.comments = quote.comments.map(toCommentResponse)
    return response
  }

  /**
   * Create a new quote
   */
  async create(request: FastifyRequest, data: CreateQuoteInput): Promise<QuoteResponse> {
    const tenantId = request.tenant!.id
    const userId = request.user!.userId

    // Verify relationships
    if (data.dealId) {
      const deal = await prisma.deal.findFirst({
        where: { id: data.dealId, tenantId, deletedAt: null },
      })
      if (!deal) throw new NotFoundError('Deal', data.dealId)
    }

    if (data.contactId) {
      const contact = await prisma.contact.findFirst({
        where: { id: data.contactId, tenantId, deletedAt: null },
      })
      if (!contact) throw new NotFoundError('Contact', data.contactId)
    }

    // Verify template if provided
    if (data.templateId) {
      const template = await prisma.quoteTemplate.findFirst({
        where: { id: data.templateId, tenantId, isActive: true },
      })
      if (!template) throw new NotFoundError('QuoteTemplate', data.templateId)

      // Increment template usage count
      await prisma.quoteTemplate.update({
        where: { id: data.templateId },
        data: { usageCount: { increment: 1 } },
      })
    }

    const quoteNumber = await generateQuoteNumber(tenantId)

    // Process line items: validate products and calculate prices server-side
    const processedLineItems = await processLineItems(tenantId, data.lineItems || [])

    // Calculate totals from processed line items
    const totals = calculateQuoteTotals(
      processedLineItems.map((item) => ({
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        discount: item.discount,
        taxRate: item.taxRate,
      }))
    )

    const quote = await prisma.quote.create({
      data: {
        tenantId,
        quoteNumber,
        dealId: data.dealId,
        companyId: data.companyId,
        contactId: data.contactId,
        templateId: data.templateId,
        validUntil: data.validUntil ? new Date(data.validUntil) : null,
        currency: data.currency || 'ZAR',
        terms: data.terms,
        notes: data.notes,
        subtotal: totals.subtotal,
        taxAmount: totals.taxAmount,
        discount: totals.discount,
        total: totals.total,
        ownerId: userId,
        createdBy: userId,
        // Automotive extensions
        type: data.type,
        vehicleId: data.vehicleId,
        branchId: data.branchId,
        lineItems: {
          create: processedLineItems.map((item) => ({
            productId: item.productId,
            description: item.description,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            discount: item.discount,
            taxRate: item.taxRate,
            total: calculateLineItemTotal({
              quantity: item.quantity,
              unitPrice: item.unitPrice,
              discount: item.discount,
              taxRate: item.taxRate,
            }),
            sortOrder: item.sortOrder,
            // Dedicated schema fields for dynamic product metadata
            originalQuantity: item.originalQuantity,
            primaryUnit: item.primaryUnit,
            variableValues: item.variableValues ? (item.variableValues as Prisma.InputJsonValue) : Prisma.JsonNull,
            calculationBreakdown: item.calculationBreakdown
              ? (item.calculationBreakdown as unknown as Prisma.InputJsonValue)
              : Prisma.JsonNull,
            // Automotive line item extensions
            itemType: item.itemType,
            partId: item.partId,
            sourceBranchId: item.sourceBranchId,
            fulfillmentStatus: item.fulfillmentStatus,
            laborHours: item.laborHours,
            laborRate: item.laborRate,
          })),
        },
      },
      include: {
        deal: { select: { id: true, name: true } },

        contact: { select: { id: true, firstName: true, lastName: true, email: true } },
        // Automotive relations
        vehicle: { select: { id: true, stockNumber: true, make: true, model: true, year: true, variant: true } },
        branch: { select: { id: true, name: true, code: true } },
        lineItems: {
          include: {
            product: { select: { id: true, name: true, sku: true } },
            sourceBranch: { select: { id: true, name: true, code: true } },
          },
          orderBy: { sortOrder: 'asc' },
        },
      },
    })

    return toQuoteResponse(quote)
  }

  /**
   * Update a quote
   */
  async update(request: FastifyRequest, id: string, data: UpdateQuoteInput): Promise<QuoteResponse> {
    const tenantId = request.tenant!.id

    const quote = await prisma.quote.findFirst({
      where: { id, tenantId, deletedAt: null },
    })

    if (!quote) {
      throw new NotFoundError('Quote', id)
    }

    if (!this.canAccessQuote(request, quote)) {
      throw new ForbiddenError('You do not have access to update this quote')
    }

    // Check if quote is price-locked (accepted quotes)
    // Allow metadata updates (status, notes, terms) but reject price-affecting changes
    const isPriceAffectingChange = data.lineItems !== undefined || data.currency !== undefined

    if ((quote as { priceLocked?: boolean }).priceLocked && isPriceAffectingChange) {
      throw new BadRequestError(
        'Cannot modify prices on an accepted quote. The quote was locked on acceptance to preserve the agreed terms.'
      )
    }

    // Verify relationships
    if (data.dealId) {
      const deal = await prisma.deal.findFirst({
        where: { id: data.dealId, tenantId, deletedAt: null },
      })
      if (!deal) throw new NotFoundError('Deal', data.dealId)
    }

    if (data.contactId) {
      const contact = await prisma.contact.findFirst({
        where: { id: data.contactId, tenantId, deletedAt: null },
      })
      if (!contact) throw new NotFoundError('Contact', data.contactId)
    }

    // Verify template if provided
    if (data.templateId) {
      const template = await prisma.quoteTemplate.findFirst({
        where: { id: data.templateId, tenantId, isActive: true },
      })
      if (!template) throw new NotFoundError('QuoteTemplate', data.templateId)
    }

    // Process line items if provided: validate products and calculate prices server-side
    const processedLineItems = data.lineItems ? await processLineItems(tenantId, data.lineItems) : undefined

    // Calculate totals from processed line items
    let totals: { subtotal: number; taxAmount: number; discount: number; total: number } | undefined
    if (processedLineItems) {
      totals = calculateQuoteTotals(
        processedLineItems.map((item) => ({
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          discount: item.discount,
          taxRate: item.taxRate,
        }))
      )
    }

    const updated = await prisma.$transaction(async (tx) => {
      // Delete existing line items if new ones provided
      if (processedLineItems) {
        await tx.quoteLineItem.deleteMany({ where: { quoteId: id } })
      }

      return tx.quote.update({
        where: { id },
        data: {
          dealId: data.dealId,
          companyId: data.companyId,
          contactId: data.contactId,
          templateId: data.templateId,
          status: data.status,
          validUntil: data.validUntil ? new Date(data.validUntil) : undefined,
          currency: data.currency,
          terms: data.terms,
          notes: data.notes,
          // Automotive extensions
          type: data.type,
          vehicleId: data.vehicleId,
          branchId: data.branchId,
          // P2.4: Track price changes
          ...(isPriceAffectingChange && { lastPriceChange: new Date() }),
          ...(totals && {
            subtotal: totals.subtotal,
            taxAmount: totals.taxAmount,
            discount: totals.discount,
            total: totals.total,
          }),
          ...(processedLineItems && {
            lineItems: {
              create: processedLineItems.map((item) => ({
                productId: item.productId,
                description: item.description,
                quantity: item.quantity,
                unitPrice: item.unitPrice,
                discount: item.discount,
                taxRate: item.taxRate,
                total: calculateLineItemTotal({
                  quantity: item.quantity,
                  unitPrice: item.unitPrice,
                  discount: item.discount,
                  taxRate: item.taxRate,
                }),
                sortOrder: item.sortOrder,
                originalQuantity: item.originalQuantity,
                primaryUnit: item.primaryUnit,
                variableValues: item.variableValues
                  ? (item.variableValues as unknown as Prisma.InputJsonValue)
                  : Prisma.JsonNull,
                calculationBreakdown: item.calculationBreakdown
                  ? (item.calculationBreakdown as unknown as Prisma.InputJsonValue)
                  : Prisma.JsonNull,
                // Automotive line item extensions
                itemType: item.itemType,
                partId: item.partId,
                sourceBranchId: item.sourceBranchId,
                fulfillmentStatus: item.fulfillmentStatus,
                laborHours: item.laborHours,
                laborRate: item.laborRate,
              })),
            },
          }),
        },
        include: {
          deal: { select: { id: true, name: true } },

          contact: { select: { id: true, firstName: true, lastName: true, email: true } },
          // Automotive relations
          vehicle: { select: { id: true, stockNumber: true, make: true, model: true, year: true, variant: true } },
          branch: { select: { id: true, name: true, code: true } },
          lineItems: {
            include: {
              product: { select: { id: true, name: true, sku: true } },
              sourceBranch: { select: { id: true, name: true, code: true } },
            },
            orderBy: { sortOrder: 'asc' },
          },
        },
      })
    })

    return toQuoteResponse(updated)
  }

  /**
   * Soft delete a quote
   */
  async delete(request: FastifyRequest, id: string): Promise<void> {
    const tenantId = request.tenant!.id

    const quote = await prisma.quote.findFirst({
      where: { id, tenantId, deletedAt: null },
    })

    if (!quote) {
      throw new NotFoundError('Quote', id)
    }

    if (!this.canAccessQuote(request, quote)) {
      throw new ForbiddenError('You do not have access to delete this quote')
    }

    await prisma.quote.update({
      where: { id },
      data: { deletedAt: new Date() },
    })

    // Queue contact financial metrics and lead score update (quote deleted)
    if (quote.contactId) {
      contactFinancialService.queueUpdate(quote.contactId, tenantId)
      contactScoringService.queueUpdate(quote.contactId, tenantId)
    }
  }

  /**
   * Send a quote (mark as sent and email to recipients)
   * - Generates and stores the PDF (becomes immutable record)
   * - Creates recipient-specific tokens for tracking
   * - Only TO recipients get the public link (triggers "viewed" status)
   * - CC/BCC recipients only get the PDF attachment
   * - Sends separate emails to TO recipients (with link) and CC/BCC (without link)
   */
  async sendQuote(
    request: FastifyRequest,
    id: string,
    options?: SendQuoteInput
  ): Promise<{
    quote: QuoteResponse
    emailSent: boolean
    publicUrl?: string
    emailLogId?: string
  }> {
    const tenantId = request.tenant!.id
    const userId = request.user!.userId

    // Fetch quote with all required data
    const quote = await prisma.quote.findFirst({
      where: { id, tenantId, deletedAt: null },
      include: {
        deal: { select: { id: true, name: true } },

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

    if (!quote) {
      throw new NotFoundError('Quote', id)
    }

    if (!this.canAccessQuote(request, quote)) {
      throw new ForbiddenError('You do not have access to this quote')
    }

    // Determine TO recipients - use provided list or fall back to contact email
    let toRecipients: string[] = options?.to || []
    if (toRecipients.length === 0 && quote.contact?.email) {
      toRecipients = [quote.contact.email]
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
      logger.error({ quoteId: id, error }, 'Failed to generate PDF for quote')
      throw new BadRequestError('Failed to generate quote PDF')
    }

    // Calculate token expiry
    const expiresInDays = options?.linkExpiresInDays || 30
    const tokenExpiresAt = new Date(Date.now() + expiresInDays * 24 * 60 * 60 * 1000)

    // Create recipient tokens for tracking
    // Only create tokens if public links are enabled
    const includePublicLink = options?.includePublicLink !== false
    const baseUrl = process.env.FRONTEND_URL || 'http://localhost:3000'
    let primaryRecipientUrl: string | undefined

    if (includePublicLink) {
      // Delete any existing recipient tokens for this quote
      await prisma.quoteRecipient.deleteMany({
        where: { quoteId: id },
      })

      // Create tokens for all recipients
      const allRecipients = [
        ...toRecipients.map((email) => ({ email, type: 'to' as const })),
        ...ccRecipients.map((email) => ({ email, type: 'cc' as const })),
        ...bccRecipients.map((email) => ({ email, type: 'bcc' as const })),
      ]

      for (const recipient of allRecipients) {
        const token = randomBytes(32).toString('hex')
        await prisma.quoteRecipient.create({
          data: {
            quoteId: id,
            email: recipient.email,
            type: recipient.type,
            token,
            tokenExpiresAt,
          },
        })

        // Store the URL for the first TO recipient (shown in response)
        if (recipient.type === 'to' && !primaryRecipientUrl) {
          primaryRecipientUrl = `${baseUrl}/q/${token}`
        }
      }

      logger.info(
        {
          quoteId: id,
          toCount: toRecipients.length,
          ccCount: ccRecipients.length,
          bccCount: bccRecipients.length,
        },
        'Quote recipient tokens created'
      )
    }

    // Build email content
    const companyName = quote.tenant.companyName || quote.tenant.name
    const contactName = quote.contact
      ? `${quote.contact.firstName} ${quote.contact.lastName}`.trim()
      : 'Valued Customer'
    const contactFirstName = quote.contact?.firstName || 'Valued'
    const contactLastName = quote.contact?.lastName || 'Customer'

    // Fetch sender (user) info for dynamic field replacement
    const sender = await prisma.user.findFirst({
      where: { id: userId },
      select: { firstName: true, lastName: true, email: true },
    })
    const senderName = sender ? `${sender.firstName} ${sender.lastName}`.trim() : companyName
    const senderEmail = sender?.email || ''

    // Dynamic field replacement function
    // Supported fields: {Contact Name}, {Contact First Name}, {Contact Last Name},
    // {Company Name}, {Quote Number}, {Quote Total}, {Sender Name}, {Sender Email}
    const replaceDynamicFields = (text: string): string => {
      return text
        .replace(/\{Contact Name\}/gi, contactName)
        .replace(/\{Contact First Name\}/gi, contactFirstName)
        .replace(/\{Contact Last Name\}/gi, contactLastName)
        .replace(/\{Company Name\}/gi, companyName)
        .replace(/\{Quote Number\}/gi, quote.quoteNumber)
        .replace(/\{Quote Total\}/gi, formatCurrency(quote.total.toNumber(), quote.currency))
        .replace(/\{Sender Name\}/gi, senderName)
        .replace(/\{Sender Email\}/gi, senderEmail)
    }

    const defaultSubject = `Quote ${quote.quoteNumber} from ${companyName}`
    const subject = options?.subject ? replaceDynamicFields(options.subject) : defaultSubject

    // Email content parts - use provided values or defaults
    // All support dynamic field replacement
    const greeting = options?.greeting ? replaceDynamicFields(options.greeting) : `Dear ${contactName},`

    const messageBody = options?.message
      ? replaceDynamicFields(options.message)
      : `Please find attached your quote from ${companyName}.`

    const signoff = options?.signoff
      ? replaceDynamicFields(options.signoff)
      : `Best regards,\n${senderName}\n${companyName}`

    // Quote summary section (used in both versions)
    const quoteSummaryHtml = `
      <div style="background: #f5f5f5; padding: 20px; border-radius: 8px; margin: 20px 0;">
        <table style="width: 100%; border-collapse: collapse;">
          <tr>
            <td style="padding: 8px 0;"><strong>Quote Number:</strong></td>
            <td style="padding: 8px 0; text-align: right;">${quote.quoteNumber}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0;"><strong>Total Amount:</strong></td>
            <td style="padding: 8px 0; text-align: right; font-size: 18px; font-weight: bold;">
              ${formatCurrency(quote.total.toNumber(), quote.currency)}
            </td>
          </tr>
          ${
            quote.validUntil
              ? `
          <tr>
            <td style="padding: 8px 0;"><strong>Valid Until:</strong></td>
            <td style="padding: 8px 0; text-align: right;">${formatDate(quote.validUntil)}</td>
          </tr>
          `
              : ''
          }
        </table>
      </div>
    `

    // Build email for TO recipients (includes public link)
    const buildEmailForRecipient = (recipientEmail: string, includeLink: boolean): { html: string; text: string } => {
      // Get this recipient's specific token URL if links are enabled
      let recipientUrl: string | undefined
      if (includeLink && includePublicLink) {
        // We'll look up the token for this specific recipient
        // For now, use the primary URL - the actual per-recipient URL will be fetched
        recipientUrl = primaryRecipientUrl
      }

      const publicLinkSection = recipientUrl
        ? `
          <p style="margin-top: 20px;">
            <strong>View Quote Online:</strong><br>
            <a href="${recipientUrl}" style="color: #0066cc;">${recipientUrl}</a>
          </p>
        `
        : ''

      // Format signoff for HTML (convert newlines to <br>)
      const signoffHtml = escapeHtml(signoff).replace(/\n/g, '<br>')

      const html = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #333;">Quote ${quote.quoteNumber}</h2>

          <p>${escapeHtml(greeting)}</p>

          <p style="margin-bottom: 20px; white-space: pre-wrap;">${escapeHtml(messageBody)}</p>

          ${quoteSummaryHtml}

          ${publicLinkSection}

          <p style="margin-top: 30px;">
            ${signoffHtml}
          </p>
        </div>
      `

      const text = `
Quote ${quote.quoteNumber}

${greeting}

${messageBody}

Quote Number: ${quote.quoteNumber}
Total Amount: ${formatCurrency(quote.total.toNumber(), quote.currency)}
${quote.validUntil ? `Valid Until: ${formatDate(quote.validUntil)}` : ''}

${recipientUrl ? `View Quote Online: ${recipientUrl}` : ''}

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
      // If we have CC/BCC recipients, we need to send separately to control content
      // Primary email to TO recipients (with public link)
      const primaryResult = await emailService.sendEmail({
        tenantId,
        userId,
        to: toRecipients,
        subject,
        htmlBody: toEmail.html,
        textBody: toEmail.text,
        attachments,
        contactId: quote.contact?.id || quote.contactId || undefined,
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
          // Don't link to contact for CC/BCC
        })
      }

      emailSent = true

      logger.info(
        {
          quoteId: id,
          quoteNumber: quote.quoteNumber,
          toRecipients,
          ccRecipients,
          bccRecipients,
          emailLogId: primaryResult.emailLogId,
        },
        'Quote email sent successfully'
      )
    } catch (error) {
      logger.error({ quoteId: id, error, toRecipients, ccRecipients, bccRecipients }, 'Failed to send quote email')
      // Don't throw - we still update the quote status
      // The quote is marked as sent even if email fails
      // Users can resend later if needed
    }

    // Update quote status to sent
    const updated = await prisma.quote.update({
      where: { id },
      data: {
        status: 'sent',
        sentAt: new Date(),
      },
      include: {
        deal: { select: { id: true, name: true } },

        contact: { select: { id: true, firstName: true, lastName: true, email: true } },
        lineItems: {
          include: {
            product: { select: { id: true, name: true, sku: true } },
          },
          orderBy: { sortOrder: 'asc' },
        },
      },
    })

    // Create quote sent activity for timeline
    this.createQuoteEventActivity({
      tenantId,
      userId,
      quoteId: id,
      dealId: quote.dealId,
      contactId: quote.contactId,
      companyId: quote.companyId,
      eventType: 'sent',
      quoteNumber: quote.quoteNumber,
      recipientEmail: toRecipients[0],
    }).catch((err) => {
      logger.error({ quoteId: id, error: err }, 'Failed to create quote sent activity')
    })

    // Queue contact financial metrics and lead score update (quote sent is intent signal)
    if (updated.contactId) {
      contactFinancialService.queueUpdate(updated.contactId, tenantId)
      contactScoringService.queueUpdate(updated.contactId, tenantId)
    }

    return {
      quote: toQuoteResponse(updated),
      emailSent,
      publicUrl: primaryRecipientUrl,
      emailLogId,
    }
  }

  /**
   * Accept a quote
   */
  async acceptQuote(request: FastifyRequest, id: string): Promise<QuoteResponse> {
    const tenantId = request.tenant!.id

    const quote = await prisma.quote.findFirst({
      where: { id, tenantId, deletedAt: null },
    })

    if (!quote) {
      throw new NotFoundError('Quote', id)
    }

    const userId = request.user?.userId || quote.ownerId
    const now = new Date()

    const updated = await prisma.quote.update({
      where: { id },
      data: {
        status: 'accepted',
        respondedAt: now,
        // Lock prices on acceptance to prevent changes
        priceLocked: true,
        priceLockedAt: now,
        priceLockedBy: userId,
      },
      include: {
        deal: { select: { id: true, name: true } },

        contact: { select: { id: true, firstName: true, lastName: true, email: true } },
        lineItems: {
          include: {
            product: { select: { id: true, name: true, sku: true } },
          },
          orderBy: { sortOrder: 'asc' },
        },
      },
    })

    logger.info({ quoteId: id, quoteNumber: quote.quoteNumber, lockedBy: userId }, 'Quote accepted and prices locked')

    // Notify quote owner that quote was accepted
    if (updated.ownerId) {
      const contactName = updated.contact ? `${updated.contact.firstName} ${updated.contact.lastName}` : null
      notificationDispatcher
        .dispatch({
          type: 'quote_accepted',
          tenantId,
          userId: updated.ownerId,
          title: 'Quote Accepted',
          message: contactName
            ? `Your quote ${updated.quoteNumber} was accepted by ${contactName}`
            : `Your quote ${updated.quoteNumber} was accepted`,
          link: `/quotes/${updated.id}`,
          metadata: { quoteId: updated.id, quoteNumber: updated.quoteNumber, contactName },
        })
        .catch((err) => {
          logger.error({ quoteId: id, error: err }, 'Failed to dispatch quote accepted notification')
        })
    }

    // Create quote accepted activity for timeline
    this.createQuoteEventActivity({
      tenantId,
      userId: quote.ownerId,
      quoteId: id,
      dealId: quote.dealId,
      contactId: quote.contactId,
      companyId: quote.companyId,
      eventType: 'accepted',
      quoteNumber: quote.quoteNumber,
    }).catch((err) => {
      logger.error({ quoteId: id, error: err }, 'Failed to create quote accepted activity')
    })

    // Queue contact financial metrics and lead score update (quote accepted is high intent)
    if (updated.contactId) {
      contactFinancialService.queueUpdate(updated.contactId, tenantId)
      contactScoringService.queueUpdate(updated.contactId, tenantId)
    }

    return toQuoteResponse(updated)
  }

  /**
   * Reject a quote
   */
  async rejectQuote(request: FastifyRequest, id: string): Promise<QuoteResponse> {
    const tenantId = request.tenant!.id

    const quote = await prisma.quote.findFirst({
      where: { id, tenantId, deletedAt: null },
    })

    if (!quote) {
      throw new NotFoundError('Quote', id)
    }

    const updated = await prisma.quote.update({
      where: { id },
      data: {
        status: 'rejected',
        respondedAt: new Date(),
      },
      include: {
        deal: { select: { id: true, name: true } },

        contact: { select: { id: true, firstName: true, lastName: true, email: true } },
        lineItems: {
          include: {
            product: { select: { id: true, name: true, sku: true } },
          },
          orderBy: { sortOrder: 'asc' },
        },
      },
    })

    // Notify quote owner that quote was rejected
    if (updated.ownerId) {
      const contactName = updated.contact ? `${updated.contact.firstName} ${updated.contact.lastName}` : null
      notificationDispatcher
        .dispatch({
          type: 'quote_rejected',
          tenantId,
          userId: updated.ownerId,
          title: 'Quote Rejected',
          message: contactName
            ? `Your quote ${updated.quoteNumber} was rejected by ${contactName}`
            : `Your quote ${updated.quoteNumber} was rejected`,
          link: `/quotes/${updated.id}`,
          metadata: { quoteId: updated.id, quoteNumber: updated.quoteNumber, contactName },
        })
        .catch((err) => {
          logger.error({ quoteId: id, error: err }, 'Failed to dispatch quote rejected notification')
        })
    }

    // Create quote rejected activity for timeline
    this.createQuoteEventActivity({
      tenantId,
      userId: quote.ownerId,
      quoteId: id,
      dealId: quote.dealId,
      contactId: quote.contactId,
      companyId: quote.companyId,
      eventType: 'rejected',
      quoteNumber: quote.quoteNumber,
    }).catch((err) => {
      logger.error({ quoteId: id, error: err }, 'Failed to create quote rejected activity')
    })

    // Queue contact financial metrics and lead score update (quote rejected)
    if (updated.contactId) {
      contactFinancialService.queueUpdate(updated.contactId, tenantId)
      contactScoringService.queueUpdate(updated.contactId, tenantId)
    }

    return toQuoteResponse(updated)
  }

  // ============================================
  // PDF Generation Methods
  // ============================================

  /**
   * Generate PDF for a quote (on-demand, not stored)
   * Used for: Preview downloads, draft quotes
   */
  async generatePDF(request: FastifyRequest, id: string): Promise<GeneratePDFResult> {
    const tenantId = request.tenant!.id

    // Fetch quote with all required data including template
    const quote = await prisma.quote.findFirst({
      where: { id, tenantId, deletedAt: null },
      include: {
        deal: { select: { id: true, name: true } },

        contact: { select: { id: true, firstName: true, lastName: true, email: true } },
        lineItems: {
          include: {
            product: { select: { id: true, name: true, sku: true } },
          },
          orderBy: { sortOrder: 'asc' },
        },
        template: {
          select: {
            pdfLayout: true,
            branding: true,
            paymentInstructions: true,
          },
        },
      },
    })

    if (!quote) {
      throw new NotFoundError('Quote', id)
    }

    if (!this.canAccessQuote(request, quote)) {
      throw new ForbiddenError('You do not have access to this quote')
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

    // Convert quote to PDF data format
    const pdfQuoteData = {
      id: quote.id,
      quoteNumber: quote.quoteNumber,
      status: quote.status,
      validUntil: quote.validUntil,
      subtotal: quote.subtotal.toNumber(),
      taxAmount: quote.taxAmount.toNumber(),
      discount: quote.discount.toNumber(),
      total: quote.total.toNumber(),
      currency: quote.currency,
      terms: quote.terms,
      notes: quote.notes,
      createdAt: quote.createdAt,
      deal: quote.deal,
      contact: quote.contact,
      lineItems: quote.lineItems.map((item) => ({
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

    const pdfTenantData = {
      companyName: tenant.companyName,
      name: tenant.name,
      physicalAddress: tenant.physicalAddress,
      website: tenant.website,
      branding: branding || undefined,
    }

    // Build template data if quote has a template
    let pdfTemplateData: PDFTemplateData | undefined
    if (quote.template) {
      const templateBranding = quote.template.branding as {
        logo?: string | null
        primaryColor?: string | null
        accentColor?: string | null
        companyNameOverride?: string | null
        headerText?: string | null
        footerText?: string | null
        showPageNumbers?: boolean
        showCompanyAddress?: boolean
        showWebsite?: boolean
      } | null

      pdfTemplateData = {
        pdfLayout: quote.template.pdfLayout,
        branding: templateBranding || {},
        paymentInstructions: quote.template.paymentInstructions,
      }
    }

    return generateQuotePDF({
      quote: pdfQuoteData,
      tenant: pdfTenantData,
      template: pdfTemplateData,
    })
  }

  /**
   * Generate and store PDF in GCS
   * Used for: When quote is sent (becomes immutable record)
   * Returns: { pdfKey, pdfUrl }
   */
  async generateAndStorePDF(request: FastifyRequest, id: string): Promise<{ pdfKey: string; pdfUrl: string }> {
    if (!isStorageConfigured()) {
      throw new BadRequestError('Cloud storage is not configured')
    }

    const tenantId = request.tenant!.id

    // Generate the PDF
    const pdfResult = await this.generatePDF(request, id)

    // Upload to GCS with tenant-scoped path
    const folder = `quotes/${tenantId}/${id}`
    const uploadResult = await uploadFile(pdfResult.buffer, pdfResult.filename, pdfResult.contentType, folder)

    // Update quote with PDF reference
    await prisma.quote.update({
      where: { id },
      data: {
        pdfKey: uploadResult.key,
        pdfGeneratedAt: new Date(),
        pdfVersion: { increment: 1 },
      },
    })

    logger.info({ quoteId: id, pdfKey: uploadResult.key }, 'Quote PDF generated and stored')

    return {
      pdfKey: uploadResult.key,
      pdfUrl: uploadResult.url,
    }
  }

  /**
   * Get download URL for stored PDF
   * If PDF exists, returns signed URL
   * If PDF doesn't exist (draft), generates on-demand
   */
  async getPDFDownloadUrl(request: FastifyRequest, id: string): Promise<{ url: string; isGenerated: boolean }> {
    const tenantId = request.tenant!.id

    const quote = await prisma.quote.findFirst({
      where: { id, tenantId, deletedAt: null },
      select: { pdfKey: true, ownerId: true },
    })

    if (!quote) {
      throw new NotFoundError('Quote', id)
    }

    if (!this.canAccessQuote(request, quote)) {
      throw new ForbiddenError('You do not have access to this quote')
    }

    // If PDF is stored, return signed URL
    if (quote.pdfKey && isStorageConfigured()) {
      const url = await getFileUrl(quote.pdfKey)
      return { url, isGenerated: false }
    }

    // For drafts or when storage not configured, generate on-demand
    // The route handler will stream the buffer directly
    return { url: '', isGenerated: true }
  }

  // ============================================
  // Public Sharing Methods
  // ============================================

  /**
   * Generate a public sharing token for a quote
   */
  async generatePublicToken(
    request: FastifyRequest,
    id: string,
    expiresInDays?: number
  ): Promise<{ token: string; url: string; expiresAt: Date | null }> {
    const tenantId = request.tenant!.id

    const quote = await prisma.quote.findFirst({
      where: { id, tenantId, deletedAt: null },
      select: { ownerId: true, quoteNumber: true },
    })

    if (!quote) {
      throw new NotFoundError('Quote', id)
    }

    if (!this.canAccessQuote(request, quote)) {
      throw new ForbiddenError('You do not have access to this quote')
    }

    // Generate secure random token
    const token = randomBytes(32).toString('hex')
    const expiresAt = expiresInDays ? new Date(Date.now() + expiresInDays * 24 * 60 * 60 * 1000) : null

    await prisma.quote.update({
      where: { id },
      data: {
        publicToken: token,
        publicTokenExpiresAt: expiresAt,
      },
    })

    // Build public URL (frontend route)
    const baseUrl = process.env.FRONTEND_URL || 'http://localhost:3000'
    const url = `${baseUrl}/q/${token}`

    logger.info({ quoteId: id, quoteNumber: quote.quoteNumber, expiresAt }, 'Public quote token generated')

    return { token, url, expiresAt }
  }

  /**
   * Revoke public sharing token
   */
  async revokePublicToken(request: FastifyRequest, id: string): Promise<void> {
    const tenantId = request.tenant!.id

    const quote = await prisma.quote.findFirst({
      where: { id, tenantId, deletedAt: null },
      select: { ownerId: true },
    })

    if (!quote) {
      throw new NotFoundError('Quote', id)
    }

    if (!this.canAccessQuote(request, quote)) {
      throw new ForbiddenError('You do not have access to this quote')
    }

    await prisma.quote.update({
      where: { id },
      data: {
        publicToken: null,
        publicTokenExpiresAt: null,
      },
    })

    logger.info({ quoteId: id }, 'Public quote token revoked')
  }

  /**
   * Get quote by public token (no auth required)
   * Also marks as viewed if first access by a primary (TO) recipient
   *
   * Token lookup priority:
   * 1. QuoteRecipient tokens (recipient-specific, from sendQuote)
   * 2. Quote.publicToken (legacy/manually generated via generatePublicToken)
   */
  async getByPublicToken(token: string): Promise<QuoteResponse | null> {
    // First, try to find the token in QuoteRecipient table (recipient-specific tokens)
    const recipient = await prisma.quoteRecipient.findUnique({
      where: { token },
      include: {
        quote: {
          include: {
            deal: { select: { id: true, name: true } },

            contact: { select: { id: true, firstName: true, lastName: true, email: true } },
            lineItems: {
              include: {
                product: { select: { id: true, name: true, sku: true } },
              },
              orderBy: { sortOrder: 'asc' },
            },
          },
        },
      },
    })

    if (recipient) {
      const quote = recipient.quote

      if (quote.deletedAt) {
        return null
      }

      // Check recipient token expiry
      if (recipient.tokenExpiresAt && new Date() > recipient.tokenExpiresAt) {
        logger.info({ quoteId: quote.id, recipientEmail: recipient.email }, 'Recipient quote token expired')
        return null
      }

      // Update recipient view tracking
      await prisma.quoteRecipient.update({
        where: { id: recipient.id },
        data: {
          viewedAt: recipient.viewedAt ?? new Date(), // First view timestamp
          viewCount: { increment: 1 },
          lastViewedAt: new Date(),
        },
      })

      // Only mark quote as viewed if this is a primary (TO) recipient
      // CC and BCC recipients should not trigger the quote's "viewed" status
      if (recipient.type === 'to' && !quote.viewedAt && quote.status === 'sent') {
        await prisma.quote.update({
          where: { id: quote.id },
          data: { viewedAt: new Date(), status: 'viewed' },
        })

        // Notify quote owner that quote was viewed
        if (quote.ownerId) {
          notificationDispatcher
            .dispatch({
              type: 'quote_viewed',
              tenantId: quote.tenantId,
              userId: quote.ownerId,
              title: 'Quote Viewed',
              message: recipient?.email
                ? `Your quote ${quote.quoteNumber} was viewed by ${recipient.email}`
                : `Your quote ${quote.quoteNumber} was viewed`,
              link: `/quotes/${quote.id}`,
              metadata: { quoteId: quote.id, quoteNumber: quote.quoteNumber, viewerEmail: recipient?.email },
            })
            .catch((err) => {
              logger.error({ quoteId: quote.id, error: err }, 'Failed to dispatch quote viewed notification')
            })

          // Create quote viewed activity for timeline
          this.createQuoteEventActivity({
            tenantId: quote.tenantId,
            userId: quote.ownerId,
            quoteId: quote.id,
            dealId: quote.dealId,
            contactId: quote.contactId,
            companyId: quote.companyId,
            eventType: 'viewed',
            quoteNumber: quote.quoteNumber,
            recipientEmail: recipient.email,
          }).catch((err) => {
            logger.error({ quoteId: quote.id, error: err }, 'Failed to create quote viewed activity')
          })
        }

        logger.info(
          { quoteId: quote.id, recipientEmail: recipient.email },
          'Quote marked as viewed by primary recipient'
        )
      } else if (recipient.type !== 'to') {
        logger.debug(
          { quoteId: quote.id, recipientEmail: recipient.email, recipientType: recipient.type },
          'Quote view tracked for CC/BCC recipient (status not changed)'
        )
      }

      return toQuoteResponse(quote)
    }

    // Fall back to Quote.publicToken (legacy tokens from generatePublicToken)
    const quote = await prisma.quote.findUnique({
      where: { publicToken: token },
      include: {
        deal: { select: { id: true, name: true } },

        contact: { select: { id: true, firstName: true, lastName: true, email: true } },
        lineItems: {
          include: {
            product: { select: { id: true, name: true, sku: true } },
          },
          orderBy: { sortOrder: 'asc' },
        },
      },
    })

    if (!quote || quote.deletedAt) {
      return null
    }

    // Check token expiry
    if (quote.publicTokenExpiresAt && new Date() > quote.publicTokenExpiresAt) {
      logger.info({ quoteId: quote.id }, 'Public quote token expired')
      return null
    }

    // For legacy tokens (manually generated), mark as viewed
    // These are typically created by the quote owner for sharing, so views are significant
    if (!quote.viewedAt && quote.status === 'sent') {
      await prisma.quote.update({
        where: { id: quote.id },
        data: { viewedAt: new Date(), status: 'viewed' },
      })

      // Notify quote owner that quote was viewed
      if (quote.ownerId) {
        notificationDispatcher
          .dispatch({
            type: 'quote_viewed',
            tenantId: quote.tenantId,
            userId: quote.ownerId,
            title: 'Quote Viewed',
            message: `Your quote ${quote.quoteNumber} was viewed`,
            link: `/quotes/${quote.id}`,
            metadata: { quoteId: quote.id, quoteNumber: quote.quoteNumber },
          })
          .catch((err) => {
            logger.error({ quoteId: quote.id, error: err }, 'Failed to dispatch quote viewed notification')
          })

        // Create quote viewed activity for timeline (legacy public link)
        this.createQuoteEventActivity({
          tenantId: quote.tenantId,
          userId: quote.ownerId,
          quoteId: quote.id,
          dealId: quote.dealId,
          contactId: quote.contactId,
          companyId: quote.companyId,
          eventType: 'viewed',
          quoteNumber: quote.quoteNumber,
        }).catch((err) => {
          logger.error({ quoteId: quote.id, error: err }, 'Failed to create quote viewed activity')
        })
      }

      logger.info({ quoteId: quote.id }, 'Quote marked as viewed via legacy public link')
    }

    return toQuoteResponse(quote)
  }

  /**
   * Generate PDF for public token access (no auth required)
   *
   * Token lookup priority:
   * 1. QuoteRecipient tokens (recipient-specific, from sendQuote)
   * 2. Quote.publicToken (legacy/manually generated via generatePublicToken)
   */
  async generatePDFByPublicToken(token: string): Promise<GeneratePDFResult | null> {
    // First, try to find the token in QuoteRecipient table
    const recipient = await prisma.quoteRecipient.findUnique({
      where: { token },
      include: {
        quote: {
          include: {
            deal: { select: { id: true, name: true } },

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
            template: {
              select: {
                pdfLayout: true,
                branding: true,
                paymentInstructions: true,
              },
            },
          },
        },
      },
    })

    if (recipient) {
      const quote = recipient.quote

      if (quote.deletedAt) {
        return null
      }

      // Check recipient token expiry
      if (recipient.tokenExpiresAt && new Date() > recipient.tokenExpiresAt) {
        return null
      }

      return this.generatePDFFromQuoteData(quote)
    }

    // Fall back to Quote.publicToken (legacy tokens)
    const quote = await prisma.quote.findUnique({
      where: { publicToken: token },
      include: {
        deal: { select: { id: true, name: true } },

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
        template: {
          select: {
            pdfLayout: true,
            branding: true,
            paymentInstructions: true,
          },
        },
      },
    })

    if (!quote || quote.deletedAt) {
      return null
    }

    // Check token expiry
    if (quote.publicTokenExpiresAt && new Date() > quote.publicTokenExpiresAt) {
      return null
    }

    return this.generatePDFFromQuoteData(quote)
  }

  /**
   * Helper to generate PDF from quote data with tenant and template
   * Shared by both recipient-token and legacy-token paths
   */
  private generatePDFFromQuoteData(quote: {
    id: string
    quoteNumber: string
    status: string
    validUntil: Date | null
    subtotal: Prisma.Decimal
    taxAmount: Prisma.Decimal
    discount: Prisma.Decimal
    total: Prisma.Decimal
    currency: string
    terms: string | null
    notes: string | null
    createdAt: Date
    deal: { id: string; name: string } | null
    contact: { id: string; firstName: string; lastName: string; email: string | null } | null
    lineItems: Array<{
      description: string
      quantity: Prisma.Decimal | number
      unitPrice: Prisma.Decimal
      discount: Prisma.Decimal
      taxRate: Prisma.Decimal
      total: Prisma.Decimal
      product: { id: string; name: string; sku: string | null } | null
    }>
    tenant: {
      companyName: string | null
      name: string
      physicalAddress: string | null
      website: string | null
      branding: unknown
    }
    template: {
      pdfLayout: 'standard' | 'modern' | 'minimal'
      branding: unknown
      paymentInstructions: string | null
    } | null
  }): Promise<GeneratePDFResult> {
    const pdfQuoteData = {
      id: quote.id,
      quoteNumber: quote.quoteNumber,
      status: quote.status,
      validUntil: quote.validUntil,
      subtotal: quote.subtotal.toNumber(),
      taxAmount: quote.taxAmount.toNumber(),
      discount: quote.discount.toNumber(),
      total: quote.total.toNumber(),
      currency: quote.currency,
      terms: quote.terms,
      notes: quote.notes,
      createdAt: quote.createdAt,
      deal: quote.deal,
      contact: quote.contact,
      lineItems: quote.lineItems.map((item) => ({
        description: item.description,
        quantity: typeof item.quantity === 'number' ? item.quantity : item.quantity.toNumber(),
        unitPrice: item.unitPrice.toNumber(),
        discount: item.discount.toNumber(),
        taxRate: item.taxRate.toNumber(),
        total: item.total.toNumber(),
        product: item.product,
      })),
    }

    const branding = quote.tenant.branding as { logo?: string; primaryColor?: string } | null

    const pdfTenantData = {
      companyName: quote.tenant.companyName,
      name: quote.tenant.name,
      physicalAddress: quote.tenant.physicalAddress,
      website: quote.tenant.website,
      branding: branding || undefined,
    }

    // Build template data if quote has a template
    let pdfTemplateData: PDFTemplateData | undefined
    if (quote.template) {
      const templateBranding = quote.template.branding as {
        logo?: string | null
        primaryColor?: string | null
        accentColor?: string | null
        companyNameOverride?: string | null
        headerText?: string | null
        footerText?: string | null
        showPageNumbers?: boolean
        showCompanyAddress?: boolean
        showWebsite?: boolean
      } | null

      pdfTemplateData = {
        pdfLayout: quote.template.pdfLayout,
        branding: templateBranding || {},
        paymentInstructions: quote.template.paymentInstructions,
      }
    }

    return generateQuotePDF({
      quote: pdfQuoteData,
      tenant: pdfTenantData,
      template: pdfTemplateData,
    })
  }

  // ============================================
  // Public Quote Response Methods (No Auth Required)
  // ============================================

  /**
   * Get quote by public token with extended response fields
   * Includes response tracking and external comments
   */
  async getByPublicTokenExtended(token: string): Promise<QuoteResponseExtended | null> {
    // First, try to find the token in QuoteRecipient table
    const recipient = await prisma.quoteRecipient.findUnique({
      where: { token },
      include: {
        quote: {
          include: {
            deal: { select: { id: true, name: true } },

            contact: { select: { id: true, firstName: true, lastName: true, email: true } },
            tenant: { select: { companyName: true, name: true, phone: true, supportEmail: true, billingEmail: true } },
            branch: {
              select: {
                id: true,
                name: true,
                code: true,
                phone: true,
                email: true,
                supportEmail: true,
                billingEmail: true,
              },
            },
            lineItems: {
              include: {
                product: { select: { id: true, name: true, sku: true } },
              },
              orderBy: { sortOrder: 'asc' },
            },
            comments: {
              where: { isInternal: false }, // Only external comments for public view
              orderBy: { createdAt: 'asc' },
            },
          },
        },
      },
    })

    if (recipient) {
      const quote = recipient.quote

      if (quote.deletedAt) {
        return null
      }

      // Check recipient token expiry
      if (recipient.tokenExpiresAt && new Date() > recipient.tokenExpiresAt) {
        logger.info({ quoteId: quote.id, recipientEmail: recipient.email }, 'Recipient quote token expired')
        return null
      }

      // Update recipient view tracking
      await prisma.quoteRecipient.update({
        where: { id: recipient.id },
        data: {
          viewedAt: recipient.viewedAt ?? new Date(),
          viewCount: { increment: 1 },
          lastViewedAt: new Date(),
        },
      })

      // Only mark quote as viewed if this is a primary (TO) recipient
      if (recipient.type === 'to' && !quote.viewedAt && quote.status === 'sent') {
        await prisma.quote.update({
          where: { id: quote.id },
          data: { viewedAt: new Date(), status: 'viewed' },
        })

        // Notify and create activity for viewed
        if (quote.ownerId) {
          notificationDispatcher
            .dispatch({
              type: 'quote_viewed',
              tenantId: quote.tenantId,
              userId: quote.ownerId,
              title: 'Quote Viewed',
              message: recipient?.email
                ? `Your quote ${quote.quoteNumber} was viewed by ${recipient.email}`
                : `Your quote ${quote.quoteNumber} was viewed`,
              link: `/quotes/${quote.id}`,
              metadata: { quoteId: quote.id, quoteNumber: quote.quoteNumber, viewerEmail: recipient?.email },
            })
            .catch((err) => {
              logger.error({ quoteId: quote.id, error: err }, 'Failed to dispatch quote viewed notification')
            })

          this.createQuoteEventActivity({
            tenantId: quote.tenantId,
            userId: quote.ownerId,
            quoteId: quote.id,
            dealId: quote.dealId,
            contactId: quote.contactId,
            companyId: quote.companyId,
            eventType: 'viewed',
            quoteNumber: quote.quoteNumber,
            recipientEmail: recipient.email,
          }).catch((err) => {
            logger.error({ quoteId: quote.id, error: err }, 'Failed to create quote viewed activity')
          })
        }
      }

      return toQuoteResponseExtended(quote)
    }

    // Fall back to Quote.publicToken (legacy tokens)
    const quote = await prisma.quote.findUnique({
      where: { publicToken: token },
      include: {
        deal: { select: { id: true, name: true } },

        contact: { select: { id: true, firstName: true, lastName: true, email: true } },
        tenant: { select: { companyName: true, name: true, phone: true, supportEmail: true, billingEmail: true } },
        branch: {
          select: {
            id: true,
            name: true,
            code: true,
            phone: true,
            email: true,
            supportEmail: true,
            billingEmail: true,
          },
        },
        lineItems: {
          include: {
            product: { select: { id: true, name: true, sku: true } },
          },
          orderBy: { sortOrder: 'asc' },
        },
        comments: {
          where: { isInternal: false },
          orderBy: { createdAt: 'asc' },
        },
      },
    })

    if (!quote || quote.deletedAt) {
      return null
    }

    // Check token expiry
    if (quote.publicTokenExpiresAt && new Date() > quote.publicTokenExpiresAt) {
      logger.info({ quoteId: quote.id }, 'Public quote token expired')
      return null
    }

    // Mark as viewed for legacy tokens
    if (!quote.viewedAt && quote.status === 'sent') {
      await prisma.quote.update({
        where: { id: quote.id },
        data: { viewedAt: new Date(), status: 'viewed' },
      })

      if (quote.ownerId) {
        notificationDispatcher
          .dispatch({
            type: 'quote_viewed',
            tenantId: quote.tenantId,
            userId: quote.ownerId,
            title: 'Quote Viewed',
            message: `Your quote ${quote.quoteNumber} was viewed`,
            link: `/quotes/${quote.id}`,
            metadata: { quoteId: quote.id, quoteNumber: quote.quoteNumber },
          })
          .catch((err) => {
            logger.error({ quoteId: quote.id, error: err }, 'Failed to dispatch quote viewed notification')
          })

        this.createQuoteEventActivity({
          tenantId: quote.tenantId,
          userId: quote.ownerId,
          quoteId: quote.id,
          dealId: quote.dealId,
          contactId: quote.contactId,
          companyId: quote.companyId,
          eventType: 'viewed',
          quoteNumber: quote.quoteNumber,
        }).catch((err) => {
          logger.error({ quoteId: quote.id, error: err }, 'Failed to create quote viewed activity')
        })
      }
    }

    return toQuoteResponseExtended(quote)
  }

  /**
   * Accept a quote from public link
   * Only allowed when quote status is 'sent' or 'viewed'
   */
  async acceptQuotePublic(
    token: string,
    data: PublicAcceptQuoteInput
  ): Promise<{ quote: QuoteResponseExtended; success: boolean }> {
    // Find quote and recipient by token
    const { quote, recipient } = await this.findQuoteByTokenForResponse(token)

    // Validate quote can be accepted
    if (!['sent', 'viewed'].includes(quote.status)) {
      throw new BadRequestError(
        quote.status === 'accepted'
          ? 'This quote has already been accepted'
          : quote.status === 'rejected'
            ? 'This quote has already been declined'
            : quote.status === 'expired'
              ? 'This quote has expired'
              : 'This quote cannot be accepted'
      )
    }

    const respondentEmail = recipient?.email || 'unknown'
    const respondentName = data.respondentName || recipient?.email?.split('@')[0] || 'Unknown'
    const now = new Date()

    // Update quote to accepted
    const updated = await prisma.quote.update({
      where: { id: quote.id },
      data: {
        status: 'accepted',
        respondedAt: now,
        respondedByEmail: respondentEmail,
        respondedByName: respondentName,
        // Lock prices on acceptance
        priceLocked: true,
        priceLockedAt: now,
        priceLockedBy: respondentEmail,
      },
      include: {
        deal: { select: { id: true, name: true } },

        contact: { select: { id: true, firstName: true, lastName: true, email: true } },
        lineItems: {
          include: {
            product: { select: { id: true, name: true, sku: true } },
          },
          orderBy: { sortOrder: 'asc' },
        },
        comments: {
          where: { isInternal: false },
          orderBy: { createdAt: 'asc' },
        },
      },
    })

    // Add acceptance message as a comment if provided
    if (data.message) {
      await prisma.quoteComment.create({
        data: {
          quoteId: quote.id,
          authorEmail: respondentEmail,
          authorName: respondentName,
          content: data.message,
          isInternal: false,
        },
      })
    }

    logger.info(
      {
        quoteId: quote.id,
        quoteNumber: quote.quoteNumber,
        respondentEmail,
        respondentName,
      },
      'Quote accepted via public link'
    )

    // Notify quote owner
    if (quote.ownerId) {
      notificationDispatcher
        .dispatch({
          type: 'quote_accepted',
          tenantId: quote.tenantId,
          userId: quote.ownerId,
          title: 'Quote Accepted',
          message: `Your quote ${quote.quoteNumber} was accepted`,
          link: `/quotes/${quote.id}`,
          metadata: { quoteId: quote.id, quoteNumber: quote.quoteNumber },
        })
        .catch((err) => {
          logger.error({ quoteId: quote.id, error: err }, 'Failed to dispatch quote accepted notification')
        })

      // Create activity
      this.createQuoteEventActivity({
        tenantId: quote.tenantId,
        userId: quote.ownerId,
        quoteId: quote.id,
        dealId: quote.dealId,
        contactId: quote.contactId,
        companyId: quote.companyId,
        eventType: 'accepted',
        quoteNumber: quote.quoteNumber,
        recipientEmail: respondentEmail,
      }).catch((err) => {
        logger.error({ quoteId: quote.id, error: err }, 'Failed to create quote accepted activity')
      })
    }

    return {
      quote: toQuoteResponseExtended(updated),
      success: true,
    }
  }

  /**
   * Reject a quote from public link
   * Only allowed when quote status is 'sent' or 'viewed'
   */
  async rejectQuotePublic(
    token: string,
    data: PublicRejectQuoteInput
  ): Promise<{ quote: QuoteResponseExtended; success: boolean }> {
    // Find quote and recipient by token
    const { quote, recipient } = await this.findQuoteByTokenForResponse(token)

    // Validate quote can be rejected
    if (!['sent', 'viewed'].includes(quote.status)) {
      throw new BadRequestError(
        quote.status === 'accepted'
          ? 'This quote has already been accepted'
          : quote.status === 'rejected'
            ? 'This quote has already been declined'
            : quote.status === 'expired'
              ? 'This quote has expired'
              : 'This quote cannot be declined'
      )
    }

    const respondentEmail = recipient?.email || 'unknown'
    const respondentName = data.respondentName || recipient?.email?.split('@')[0] || 'Unknown'

    // Update quote to rejected
    const updated = await prisma.quote.update({
      where: { id: quote.id },
      data: {
        status: 'rejected',
        respondedAt: new Date(),
        respondedByEmail: respondentEmail,
        respondedByName: respondentName,
        rejectionCategory: data.category,
        rejectionReason: data.reason || null,
      },
      include: {
        deal: { select: { id: true, name: true } },

        contact: { select: { id: true, firstName: true, lastName: true, email: true } },
        lineItems: {
          include: {
            product: { select: { id: true, name: true, sku: true } },
          },
          orderBy: { sortOrder: 'asc' },
        },
        comments: {
          where: { isInternal: false },
          orderBy: { createdAt: 'asc' },
        },
      },
    })

    logger.info(
      {
        quoteId: quote.id,
        quoteNumber: quote.quoteNumber,
        respondentEmail,
        respondentName,
        rejectionCategory: data.category,
      },
      'Quote rejected via public link'
    )

    // Notify quote owner
    if (quote.ownerId) {
      notificationDispatcher
        .dispatch({
          type: 'quote_rejected',
          tenantId: quote.tenantId,
          userId: quote.ownerId,
          title: 'Quote Rejected',
          message: `Your quote ${quote.quoteNumber} was rejected`,
          link: `/quotes/${quote.id}`,
          metadata: { quoteId: quote.id, quoteNumber: quote.quoteNumber },
        })
        .catch((err) => {
          logger.error({ quoteId: quote.id, error: err }, 'Failed to dispatch quote rejected notification')
        })

      // Create activity
      this.createQuoteEventActivity({
        tenantId: quote.tenantId,
        userId: quote.ownerId,
        quoteId: quote.id,
        dealId: quote.dealId,
        contactId: quote.contactId,
        companyId: quote.companyId,
        eventType: 'rejected',
        quoteNumber: quote.quoteNumber,
        recipientEmail: respondentEmail,
      }).catch((err) => {
        logger.error({ quoteId: quote.id, error: err }, 'Failed to create quote rejected activity')
      })
    }

    return {
      quote: toQuoteResponseExtended(updated),
      success: true,
    }
  }

  /**
   * Add a comment to a quote from public link
   */
  async addCommentPublic(
    token: string,
    data: PublicCommentInput
  ): Promise<{ comment: QuoteCommentResponse; success: boolean }> {
    // Find quote and recipient by token
    const { quote, recipient } = await this.findQuoteByTokenForResponse(token)

    // Comments can be added to any non-expired quote
    if (quote.status === 'expired') {
      throw new BadRequestError('This quote has expired')
    }

    const authorEmail = recipient?.email || 'unknown'
    const authorName = data.authorName || recipient?.email?.split('@')[0] || 'Guest'

    // Create the comment
    const comment = await prisma.quoteComment.create({
      data: {
        quoteId: quote.id,
        authorEmail,
        authorName,
        content: data.content,
        isInternal: false,
      },
    })

    logger.info(
      {
        quoteId: quote.id,
        quoteNumber: quote.quoteNumber,
        commentId: comment.id,
        authorEmail,
      },
      'Comment added to quote via public link'
    )

    // Create activity for comment (using 'comment' event type)
    if (quote.ownerId) {
      this.createQuoteEventActivity({
        tenantId: quote.tenantId,
        userId: quote.ownerId,
        quoteId: quote.id,
        dealId: quote.dealId,
        contactId: quote.contactId,
        companyId: quote.companyId,
        eventType: 'comment' as QuoteEventType,
        quoteNumber: quote.quoteNumber,
        recipientEmail: authorEmail,
      }).catch((err) => {
        logger.error({ quoteId: quote.id, error: err }, 'Failed to create quote comment activity')
      })
    }

    return {
      comment: toCommentResponse(comment),
      success: true,
    }
  }

  /**
   * Get comments for a quote from public link
   * Only returns external (non-internal) comments
   */
  async getCommentsPublic(token: string): Promise<QuoteCommentResponse[]> {
    // Find quote by token
    const { quote } = await this.findQuoteByTokenForResponse(token)

    // Fetch comments
    const comments = await prisma.quoteComment.findMany({
      where: {
        quoteId: quote.id,
        isInternal: false,
      },
      orderBy: { createdAt: 'asc' },
    })

    return comments.map(toCommentResponse)
  }

  /**
   * Convert an accepted quote to an invoice
   */
  async convertToInvoice(
    request: FastifyRequest,
    quoteId: string
  ): Promise<{
    invoiceId: string
    invoiceNumber: string
  }> {
    const tenantId = request.tenant!.id
    const userId = request.user!.userId

    // Get quote with all details
    const quote = await prisma.quote.findFirst({
      where: { id: quoteId, tenantId, deletedAt: null },
      include: {
        lineItems: {
          include: { product: { select: { id: true, name: true, sku: true } } },
          orderBy: { sortOrder: 'asc' },
        },
        contact: { select: { id: true, firstName: true, lastName: true, email: true } },
      },
    })

    if (!quote) {
      throw new NotFoundError('Quote', quoteId)
    }

    // NSA fork (R.12 commercial chain): the "Convert to Invoice" button is always
    // visible, so conversion is allowed from any status. Idempotent — if an invoice
    // already exists for this quote we return it rather than erroring, so a second
    // click simply navigates to the existing invoice.
    if (quote.invoiceId) {
      const existing = await prisma.invoice.findUnique({
        where: { id: quote.invoiceId },
        select: { id: true, invoiceNumber: true },
      })
      if (existing) {
        return { invoiceId: existing.id, invoiceNumber: existing.invoiceNumber }
      }
    }

    // Check for existing invoice linking to this quote
    const existingInvoice = await prisma.invoice.findFirst({
      where: { quoteId, tenantId },
      select: { id: true, invoiceNumber: true },
    })

    if (existingInvoice) {
      return { invoiceId: existingInvoice.id, invoiceNumber: existingInvoice.invoiceNumber }
    }

    // Import tenant billing service lazily to avoid circular dependency
    const { tenantBillingService } = await import('../tenant-billing/tenant-billing.service.js')

    // Ensure billing settings exist
    await tenantBillingService.ensureSettingsExist(tenantId)

    // Get billing settings
    const billingSettings = await tenantBillingService.getSettings(request)

    // Determine billing details
    let billingName = ''
    let billingEmail = ''
    let billingAddress: string | undefined

    if (quote.contact) {
      billingName = `${quote.contact.firstName} ${quote.contact.lastName}`
      billingEmail = quote.contact.email || ''
    }

    if (!billingEmail) {
      throw new BadRequestError('Contact must have an email address to create invoice')
    }

    // Generate invoice number
    const invoiceNumber = await tenantBillingService.generateInvoiceNumber(tenantId)

    // Calculate due date
    const issueDate = new Date()
    const dueDate = new Date(issueDate.getTime() + billingSettings.defaultPaymentTermsDays * 24 * 60 * 60 * 1000)

    // Create invoice
    const invoice = await prisma.invoice.create({
      data: {
        tenantId,
        invoiceNumber,
        quoteId,
        // Issued (not draft) so the "Mark Paid" action is available immediately.
        status: 'sent',
        contactId: quote.contactId,
        companyId: quote.companyId,
        dealId: quote.dealId,
        billingName,
        billingEmail,
        billingAddress,
        issueDate,
        dueDate,
        currency: quote.currency,
        subtotal: quote.subtotal,
        taxAmount: quote.taxAmount,
        discount: quote.discount,
        total: quote.total,
        amountDue: quote.total,
        notes: quote.notes,
        terms: quote.terms ?? billingSettings.defaultInvoiceNotes,
        paymentInstructions: billingSettings.defaultPaymentInstructions,
        ownerId: userId,
        createdBy: userId,
        lineItems: {
          create: quote.lineItems.map((item) => ({
            productId: item.productId,
            description: item.description,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            discount: item.discount,
            taxRate: item.taxRate,
            total: item.total,
            sortOrder: item.sortOrder,
            originalQuantity: item.originalQuantity,
            primaryUnit: item.primaryUnit,
            variableValues: item.variableValues ?? undefined,
            calculationBreakdown: item.calculationBreakdown ?? undefined,
          })),
        },
      },
    })

    // Update quote with invoice reference (bidirectional link) and mark converted
    await prisma.quote.update({
      where: { id: quoteId },
      data: { invoiceId: invoice.id, status: 'converted' },
    })

    // Create activity
    await prisma.activity.create({
      data: {
        tenantId,
        type: 'invoice_event',
        invoiceEventType: 'created',
        invoiceId: invoice.id,
        quoteId,
        subject: `Invoice ${invoiceNumber} created from Quote ${quote.quoteNumber}`,
        ownerId: userId,
        createdBy: userId,
        contactId: quote.contactId,
        companyId: quote.companyId,
        dealId: quote.dealId,
      },
    })

    // NSA unified pipeline: advance the existing Job (single card that flowed
    // Inquiry → Quoted) to Confirmed. Best-effort — a failure here must not block
    // the conversion, so we log and continue.
    if (quote.dealId) {
      try {
        const { dealStageService } = await import('../deal-stage/deal-stage.service.js')
        await dealStageService.confirmFromInvoice(
          tenantId,
          quote.dealId,
          invoice.id,
          userId,
          quote.lineItems.map((li) => ({ description: li.description, quantity: li.quantity }))
        )
      } catch (err) {
        logger.error(
          { err, dealId: quote.dealId, invoiceId: invoice.id },
          'Failed to advance Job to Confirmed on invoice conversion'
        )
      }
    }

    logger.info({ quoteId, invoiceId: invoice.id, invoiceNumber, tenantId }, 'Quote converted to invoice')

    // Queue contact financial metrics and lead score update (quote converted to invoice - revenue signal)
    if (quote.contactId) {
      contactFinancialService.queueUpdate(quote.contactId, tenantId)
      contactScoringService.queueUpdate(quote.contactId, tenantId)
    }

    return {
      invoiceId: invoice.id,
      invoiceNumber,
    }
  }

  /**
   * Helper to find quote by token and validate for response
   * Handles both recipient tokens and legacy public tokens
   */
  private async findQuoteByTokenForResponse(token: string): Promise<{
    quote: {
      id: string
      tenantId: string
      quoteNumber: string
      status: string
      ownerId: string
      dealId: string | null
      contactId: string | null
      companyId: string | null
    }
    recipient: { email: string } | null
  }> {
    // First, try QuoteRecipient table
    const recipient = await prisma.quoteRecipient.findUnique({
      where: { token },
      include: {
        quote: {
          select: {
            id: true,
            tenantId: true,
            quoteNumber: true,
            status: true,
            ownerId: true,
            dealId: true,
            contactId: true,
            companyId: true,
            deletedAt: true,
          },
        },
      },
    })

    if (recipient) {
      if (recipient.quote.deletedAt) {
        throw new NotFoundError('Quote', 'token')
      }

      // Check recipient token expiry
      if (recipient.tokenExpiresAt && new Date() > recipient.tokenExpiresAt) {
        throw new BadRequestError('This quote link has expired')
      }

      return {
        quote: recipient.quote,
        recipient: { email: recipient.email },
      }
    }

    // Fall back to Quote.publicToken
    const quote = await prisma.quote.findUnique({
      where: { publicToken: token },
      select: {
        id: true,
        tenantId: true,
        quoteNumber: true,
        status: true,
        ownerId: true,
        dealId: true,
        contactId: true,
        companyId: true,
        deletedAt: true,
        publicTokenExpiresAt: true,

        contact: { select: { email: true } },
      },
    })

    if (!quote || quote.deletedAt) {
      throw new NotFoundError('Quote', 'token')
    }

    // Check token expiry
    if (quote.publicTokenExpiresAt && new Date() > quote.publicTokenExpiresAt) {
      throw new BadRequestError('This quote link has expired')
    }

    return {
      quote,
      recipient: quote.contact?.email ? { email: quote.contact.email } : null,
    }
  }

  // ============================================
  // Private Helper Methods
  // ============================================

  private canAccessQuote(request: FastifyRequest, quote: { ownerId: string }): boolean {
    const accessLevel = getDataAccessLevel(request)

    if (accessLevel === 'all' || accessLevel === 'team') {
      return true
    }

    return quote.ownerId === request.user!.userId
  }
}
