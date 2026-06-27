import type { FastifyRequest } from 'fastify'
import type { Prisma } from '../../../generated/prisma/client.js'
import { prisma } from '../../../config/index.js'
import { buildPaginationMeta } from '../../../utils/pagination.js'
import { NotFoundError, BadRequestError, ForbiddenError } from '../../../utils/errors.js'
import { getBranchFilter, canAccessBranch } from '../../../utils/branchAccess.js'
import type {
  CreatePartInvoiceInput,
  ListPartInvoicesQuery,
  RecordPartInvoicePaymentInput,
  PartInvoiceSummaryQuery,
} from './part-invoice.schema.js'
import type { PartInvoiceResponse, PartInvoiceSummary } from './part-invoice.types.js'

const defaultInclude = {
  items: {
    include: {
      part: {
        select: {
          id: true,
          partNumber: true,
          partName: true,
        },
      },
    },
  },
  branch: {
    select: {
      id: true,
      name: true,
      code: true,
    },
  },
  customer: {
    select: {
      id: true,
      firstName: true,
      lastName: true,
      email: true,
      phone: true,
    },
  },
  createdByUser: {
    select: {
      id: true,
      firstName: true,
      lastName: true,
    },
  },
}

function toPartInvoiceResponse(invoice: any): PartInvoiceResponse {
  return {
    id: invoice.id,
    tenantId: invoice.tenantId,
    branchId: invoice.branchId,
    invoiceNumber: invoice.invoiceNumber,
    customerId: invoice.customerId,
    customerName: invoice.customerName,
    subtotal: Number(invoice.subtotal),
    taxAmount: Number(invoice.taxAmount),
    total: Number(invoice.total),
    paymentMethod: invoice.paymentMethod,
    paidAt: invoice.paidAt,
    notes: invoice.notes,
    createdBy: invoice.createdBy,
    createdAt: invoice.createdAt,
    updatedAt: invoice.updatedAt,
    items:
      invoice.items?.map((item: any) => ({
        id: item.id,
        partId: item.partId,
        partNumber: item.part?.partNumber || '',
        partName: item.part?.partName || '',
        quantity: item.quantity,
        unitPrice: Number(item.unitPrice),
        totalPrice: Number(item.totalPrice),
      })) || [],
    branch: invoice.branch,
    customer: invoice.customer,
    createdByUser: invoice.createdByUser,
  }
}

async function generateInvoiceNumber(tenantId: string): Promise<string> {
  const today = new Date()
  const prefix = `POS-${today.getFullYear()}${String(today.getMonth() + 1).padStart(2, '0')}`

  const lastInvoice = await prisma.partInvoice.findFirst({
    where: {
      tenantId,
      invoiceNumber: { startsWith: prefix },
    },
    orderBy: { invoiceNumber: 'desc' },
    select: { invoiceNumber: true },
  })

  let sequence = 1
  if (lastInvoice) {
    const lastSequence = parseInt(lastInvoice.invoiceNumber.split('-').pop() || '0', 10)
    sequence = lastSequence + 1
  }

  return `${prefix}-${String(sequence).padStart(4, '0')}`
}

class PartInvoiceService {
  async create(request: FastifyRequest, input: CreatePartInvoiceInput): Promise<PartInvoiceResponse> {
    const tenantId = request.tenant!.id
    const userId = request.user!.userId

    // Validate branch access
    if (!canAccessBranch(request, input.branchId)) {
      throw new ForbiddenError('You do not have access to this branch')
    }

    // Fetch all parts and validate stock
    const partIds = input.items.map((item) => item.partId)
    const parts = await prisma.part.findMany({
      where: {
        id: { in: partIds },
        tenantId,
        branchId: input.branchId,
        deletedAt: null,
      },
      select: {
        id: true,
        partName: true,
        partNumber: true,
        retailPrice: true,
        quantityOnHand: true,
        quantityReserved: true,
        status: true,
      },
    })

    // Check all parts exist
    const partMap = new Map(parts.map((p) => [p.id, p]))
    for (const item of input.items) {
      const part = partMap.get(item.partId)
      if (!part) {
        throw new NotFoundError('Part', item.partId)
      }
      if (part.status !== 'ACTIVE') {
        throw new BadRequestError(`Part ${part.partNumber} is not available for sale`)
      }
      const available = part.quantityOnHand - part.quantityReserved
      if (available < item.quantity) {
        throw new BadRequestError(
          `Insufficient stock for ${part.partName} (${part.partNumber}). Available: ${available}, Requested: ${item.quantity}`
        )
      }
    }

    // Calculate line items and totals
    const lineItems = input.items.map((item) => {
      const part = partMap.get(item.partId)!
      const unitPrice = item.unitPrice ?? Number(part.retailPrice)
      const totalPrice = unitPrice * item.quantity
      return {
        partId: item.partId,
        quantity: item.quantity,
        unitPrice,
        totalPrice,
      }
    })

    const subtotal = lineItems.reduce((sum, item) => sum + item.totalPrice, 0)
    const taxAmount = subtotal * (input.taxRate / 100)
    const total = subtotal + taxAmount

    // Generate invoice number
    const invoiceNumber = await generateInvoiceNumber(tenantId)

    // Create invoice and update stock in a transaction
    const invoice = await prisma.$transaction(async (tx) => {
      // Create the invoice
      const newInvoice = await tx.partInvoice.create({
        data: {
          tenantId,
          branchId: input.branchId,
          invoiceNumber,
          customerId: input.customerId,
          customerName: input.customerName,
          subtotal,
          taxAmount,
          total,
          paymentMethod: input.paymentMethod,
          paidAt: input.paymentMethod ? new Date() : null,
          notes: input.notes,
          createdBy: userId,
          items: {
            create: lineItems,
          },
        },
        include: defaultInclude,
      })

      // Deduct stock for each item
      for (const item of input.items) {
        const part = partMap.get(item.partId)!
        const newQuantity = part.quantityOnHand - item.quantity

        await tx.part.update({
          where: { id: item.partId },
          data: { quantityOnHand: newQuantity },
        })

        // Create stock transaction record
        await tx.partTransaction.create({
          data: {
            tenantId,
            partId: item.partId,
            branchId: input.branchId,
            transactionType: 'SALE',
            quantity: -item.quantity,
            unitCost: lineItems.find((li) => li.partId === item.partId)!.unitPrice,
            totalCost: lineItems.find((li) => li.partId === item.partId)!.totalPrice,
            referenceType: 'PART_INVOICE',
            referenceId: newInvoice.id,
            balanceAfter: newQuantity,
            notes: `Counter sale: ${invoiceNumber}`,
            createdBy: userId,
          },
        })
      }

      return newInvoice
    })

    return toPartInvoiceResponse(invoice)
  }

  async list(
    request: FastifyRequest,
    query: ListPartInvoicesQuery
  ): Promise<{ data: PartInvoiceResponse[]; meta: any }> {
    const tenantId = request.tenant!.id
    const branchFilter = getBranchFilter(request)

    const where: Prisma.PartInvoiceWhereInput = {
      tenantId,
      ...branchFilter,
    }

    // Apply filters
    if (query.branchId) {
      if (!canAccessBranch(request, query.branchId)) {
        throw new ForbiddenError('You do not have access to this branch')
      }
      where.branchId = query.branchId
    }

    if (query.customerId) {
      where.customerId = query.customerId
    }

    if (query.paymentMethod) {
      where.paymentMethod = query.paymentMethod
    }

    if (query.paid === 'true') {
      where.paidAt = { not: null }
    } else if (query.paid === 'false') {
      where.paidAt = null
    }

    if (query.fromDate) {
      where.createdAt = { gte: new Date(query.fromDate) }
    }

    if (query.toDate) {
      where.createdAt = {
        ...((where.createdAt as object) || {}),
        lte: new Date(query.toDate),
      }
    }

    if (query.search) {
      where.OR = [
        { invoiceNumber: { contains: query.search, mode: 'insensitive' } },
        { customerName: { contains: query.search, mode: 'insensitive' } },
      ]
    }

    const [invoices, total] = await Promise.all([
      prisma.partInvoice.findMany({
        where,
        include: defaultInclude,
        orderBy: { [query.sortBy]: query.sortOrder },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      prisma.partInvoice.count({ where }),
    ])

    return {
      data: invoices.map(toPartInvoiceResponse),
      meta: buildPaginationMeta(total, { page: query.page, limit: query.limit, sortOrder: query.sortOrder }),
    }
  }

  async getById(request: FastifyRequest, id: string): Promise<PartInvoiceResponse> {
    const tenantId = request.tenant!.id
    const branchFilter = getBranchFilter(request)

    const invoice = await prisma.partInvoice.findFirst({
      where: { id, tenantId, ...branchFilter },
      include: defaultInclude,
    })

    if (!invoice) {
      throw new NotFoundError('Part Invoice', id)
    }

    return toPartInvoiceResponse(invoice)
  }

  async recordPayment(
    request: FastifyRequest,
    id: string,
    input: RecordPartInvoicePaymentInput
  ): Promise<PartInvoiceResponse> {
    const tenantId = request.tenant!.id
    const branchFilter = getBranchFilter(request)

    const invoice = await prisma.partInvoice.findFirst({
      where: { id, tenantId, ...branchFilter },
      select: { id: true, paidAt: true },
    })

    if (!invoice) {
      throw new NotFoundError('Part Invoice', id)
    }

    if (invoice.paidAt) {
      throw new BadRequestError('Invoice is already paid')
    }

    const updated = await prisma.partInvoice.update({
      where: { id },
      data: {
        paymentMethod: input.paymentMethod,
        paidAt: new Date(),
      },
      include: defaultInclude,
    })

    return toPartInvoiceResponse(updated)
  }

  async getSummary(request: FastifyRequest, query: PartInvoiceSummaryQuery): Promise<PartInvoiceSummary> {
    const tenantId = request.tenant!.id
    const branchFilter = getBranchFilter(request)

    const where: Prisma.PartInvoiceWhereInput = {
      tenantId,
      paidAt: { not: null }, // Only count paid invoices
      ...branchFilter,
    }

    if (query.branchId) {
      if (!canAccessBranch(request, query.branchId)) {
        throw new ForbiddenError('You do not have access to this branch')
      }
      where.branchId = query.branchId
    }

    if (query.fromDate) {
      where.createdAt = { gte: new Date(query.fromDate) }
    }

    if (query.toDate) {
      where.createdAt = {
        ...((where.createdAt as object) || {}),
        lte: new Date(query.toDate),
      }
    }

    const [aggregates, methodBreakdown] = await Promise.all([
      prisma.partInvoice.aggregate({
        where,
        _sum: { total: true },
        _count: { id: true },
        _avg: { total: true },
      }),
      prisma.partInvoice.groupBy({
        by: ['paymentMethod'],
        where,
        _sum: { total: true },
      }),
    ])

    const methodTotals = methodBreakdown.reduce(
      (acc, item) => {
        if (item.paymentMethod) {
          acc[item.paymentMethod] = Number(item._sum.total || 0)
        }
        return acc
      },
      {} as Record<string, number>
    )

    return {
      totalSales: Number(aggregates._sum.total || 0),
      salesCount: aggregates._count.id,
      averageSale: Number(aggregates._avg.total || 0),
      cashSales: methodTotals['cash'] || 0,
      cardSales: methodTotals['card'] || 0,
      accountSales: methodTotals['account'] || 0,
    }
  }

  async voidInvoice(request: FastifyRequest, id: string, reason: string): Promise<PartInvoiceResponse> {
    const tenantId = request.tenant!.id
    const userId = request.user!.userId
    const branchFilter = getBranchFilter(request)

    const invoice = await prisma.partInvoice.findFirst({
      where: { id, tenantId, ...branchFilter },
      include: { items: true },
    })

    if (!invoice) {
      throw new NotFoundError('Part Invoice', id)
    }

    // Restore stock in a transaction
    await prisma.$transaction(async (tx) => {
      for (const item of invoice.items) {
        // Get current part
        const part = await tx.part.findUnique({
          where: { id: item.partId },
          select: { quantityOnHand: true },
        })

        if (part) {
          const newQuantity = part.quantityOnHand + item.quantity

          await tx.part.update({
            where: { id: item.partId },
            data: { quantityOnHand: newQuantity },
          })

          // Create reversal transaction
          await tx.partTransaction.create({
            data: {
              tenantId,
              partId: item.partId,
              branchId: invoice.branchId,
              transactionType: 'RETURN',
              quantity: item.quantity,
              unitCost: Number(item.unitPrice),
              totalCost: Number(item.totalPrice),
              referenceType: 'PART_INVOICE',
              referenceId: invoice.id,
              balanceAfter: newQuantity,
              notes: `Voided: ${invoice.invoiceNumber} - ${reason}`,
              createdBy: userId,
            },
          })
        }
      }

      // Mark invoice as voided (update notes to indicate void)
      await tx.partInvoice.update({
        where: { id },
        data: {
          notes: `[VOIDED: ${reason}] ${invoice.notes || ''}`,
          paymentMethod: null,
          paidAt: null,
        },
      })
    })

    // Fetch updated invoice
    const updated = await prisma.partInvoice.findFirst({
      where: { id },
      include: defaultInclude,
    })

    return toPartInvoiceResponse(updated)
  }
}

export const partInvoiceService = new PartInvoiceService()
