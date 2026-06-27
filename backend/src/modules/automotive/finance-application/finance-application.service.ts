import type { FastifyRequest } from 'fastify'
import { prisma } from '../../../config/index.js'
import { buildPaginationMeta } from '../../../utils/pagination.js'
import { NotFoundError, BadRequestError, ForbiddenError } from '../../../utils/errors.js'
import type {
  CreateFinanceApplicationInput,
  UpdateFinanceApplicationInput,
  UpdateFinanceApplicationStatusInput,
  ListFinanceApplicationQuery,
} from './finance-application.schema.js'
import type { FinanceApplicationResponse, FinanceApplicationSummary } from './finance-application.types.js'
import type { Prisma, FinanceApplicationStatus } from '../../../generated/prisma/client.js'

function toFinanceApplicationResponse(app: any): FinanceApplicationResponse {
  return {
    id: app.id,
    dealId: app.dealId,
    tenantId: app.tenantId,
    financeType: app.financeType,
    provider: app.provider,
    applicationRef: app.applicationRef,
    status: app.status,
    submittedAt: app.submittedAt?.toISOString() ?? null,
    respondedAt: app.respondedAt?.toISOString() ?? null,
    vehiclePrice: Number(app.vehiclePrice),
    depositAmount: app.depositAmount ? Number(app.depositAmount) : null,
    depositPercent: app.depositPercent ? Number(app.depositPercent) : null,
    loanTermMonths: app.loanTermMonths,
    interestRate: app.interestRate ? Number(app.interestRate) : null,
    balloonPercent: app.balloonPercent ? Number(app.balloonPercent) : null,
    balloonAmount: app.balloonAmount ? Number(app.balloonAmount) : null,
    monthlyPayment: app.monthlyPayment ? Number(app.monthlyPayment) : null,
    totalRepayment: app.totalRepayment ? Number(app.totalRepayment) : null,
    gfvMileageLimit: app.gfvMileageLimit,
    rtoIncludesInsurance: app.rtoIncludesInsurance,
    rtoIncludesTracker: app.rtoIncludesTracker,
    rtoBuyoutAmount: app.rtoBuyoutAmount ? Number(app.rtoBuyoutAmount) : null,
    notes: app.notes,
    declineReason: app.declineReason,
    deal: app.deal
      ? {
          id: app.deal.id,
          name: app.deal.name,
          value: app.deal.value ? Number(app.deal.value) : null,
        }
      : undefined,
    createdByUser: app.createdByUser
      ? {
          id: app.createdByUser.id,
          firstName: app.createdByUser.firstName,
          lastName: app.createdByUser.lastName,
        }
      : undefined,
    createdBy: app.createdBy,
    createdAt: app.createdAt.toISOString(),
    updatedAt: app.updatedAt.toISOString(),
  }
}

function toFinanceApplicationSummary(app: any): FinanceApplicationSummary {
  return {
    id: app.id,
    financeType: app.financeType,
    provider: app.provider,
    status: app.status,
    monthlyPayment: app.monthlyPayment ? Number(app.monthlyPayment) : null,
    interestRate: app.interestRate ? Number(app.interestRate) : null,
    loanTermMonths: app.loanTermMonths,
    submittedAt: app.submittedAt?.toISOString() ?? null,
    respondedAt: app.respondedAt?.toISOString() ?? null,
  }
}

export class FinanceApplicationService {
  /**
   * List finance applications (for tenant or specific deal)
   */
  async list(request: FastifyRequest, query: ListFinanceApplicationQuery) {
    const tenantId = (request as any).tenant!.id
    const { page, limit, dealId, status, financeType, provider, sortBy, sortOrder } = query

    const where: Prisma.FinanceApplicationWhereInput = {
      tenantId,
      deletedAt: null,
    }

    if (dealId) where.dealId = dealId
    if (status) {
      where.status = Array.isArray(status) ? { in: status } : status
    }
    if (financeType) where.financeType = financeType
    if (provider) where.provider = { contains: provider, mode: 'insensitive' }

    const [applications, total] = await Promise.all([
      prisma.financeApplication.findMany({
        where,
        include: {
          deal: { select: { id: true, name: true, value: true } },
          createdByUser: { select: { id: true, firstName: true, lastName: true } },
        },
        take: limit,
        skip: (page - 1) * limit,
        orderBy: { [sortBy]: sortOrder },
      }),
      prisma.financeApplication.count({ where }),
    ])

    return {
      items: applications.map(toFinanceApplicationResponse),
      pagination: buildPaginationMeta(total, { page, limit, sortOrder }),
    }
  }

  /**
   * Get all finance applications for a specific deal (for deal detail sidebar)
   */
  async getByDealId(request: FastifyRequest, dealId: string): Promise<FinanceApplicationSummary[]> {
    const tenantId = (request as any).tenant!.id

    // Verify deal exists and belongs to tenant
    const deal = await prisma.deal.findFirst({
      where: { id: dealId, tenantId },
    })

    if (!deal) {
      throw new NotFoundError('Deal', dealId)
    }

    const applications = await prisma.financeApplication.findMany({
      where: {
        dealId,
        tenantId,
        deletedAt: null,
      },
      orderBy: [
        { status: 'asc' }, // Show active/pending first
        { createdAt: 'desc' },
      ],
    })

    return applications.map(toFinanceApplicationSummary)
  }

  /**
   * Get a single finance application by ID
   */
  async getById(request: FastifyRequest, id: string): Promise<FinanceApplicationResponse> {
    const tenantId = (request as any).tenant!.id

    const application = await prisma.financeApplication.findFirst({
      where: { id, tenantId, deletedAt: null },
      include: {
        deal: { select: { id: true, name: true, value: true } },
        createdByUser: { select: { id: true, firstName: true, lastName: true } },
      },
    })

    if (!application) {
      throw new NotFoundError('Finance Application', id)
    }

    return toFinanceApplicationResponse(application)
  }

  /**
   * Create a new finance application
   */
  async create(request: FastifyRequest, data: CreateFinanceApplicationInput): Promise<FinanceApplicationResponse> {
    const tenantId = (request as any).tenant!.id
    const userId = (request as any).userId!

    // Verify deal exists and belongs to tenant
    const deal = await prisma.deal.findFirst({
      where: { id: data.dealId, tenantId },
    })

    if (!deal) {
      throw new NotFoundError('Deal', data.dealId)
    }

    // Calculate balloon amount if percent provided but amount not
    let balloonAmount = data.balloonAmount
    if (data.balloonPercent && !balloonAmount) {
      balloonAmount = data.vehiclePrice * (data.balloonPercent / 100)
    }

    // Calculate deposit amount if percent provided but amount not
    let depositAmount = data.depositAmount
    if (data.depositPercent && !depositAmount) {
      depositAmount = data.vehiclePrice * (data.depositPercent / 100)
    }

    const application = await prisma.financeApplication.create({
      data: {
        tenantId,
        dealId: data.dealId,
        financeType: data.financeType,
        provider: data.provider,
        applicationRef: data.applicationRef,
        vehiclePrice: data.vehiclePrice,
        depositAmount,
        depositPercent: data.depositPercent,
        loanTermMonths: data.loanTermMonths,
        interestRate: data.interestRate,
        balloonPercent: data.balloonPercent,
        balloonAmount,
        monthlyPayment: data.monthlyPayment,
        totalRepayment: data.totalRepayment,
        gfvMileageLimit: data.gfvMileageLimit,
        rtoIncludesInsurance: data.rtoIncludesInsurance,
        rtoIncludesTracker: data.rtoIncludesTracker,
        rtoBuyoutAmount: data.rtoBuyoutAmount,
        notes: data.notes,
        createdBy: userId,
      },
      include: {
        deal: { select: { id: true, name: true, value: true } },
        createdByUser: { select: { id: true, firstName: true, lastName: true } },
      },
    })

    return toFinanceApplicationResponse(application)
  }

  /**
   * Update a finance application
   */
  async update(
    request: FastifyRequest,
    id: string,
    data: UpdateFinanceApplicationInput
  ): Promise<FinanceApplicationResponse> {
    const tenantId = (request as any).tenant!.id

    const existing = await prisma.financeApplication.findFirst({
      where: { id, tenantId, deletedAt: null },
    })

    if (!existing) {
      throw new NotFoundError('Finance Application', id)
    }

    // Don't allow editing if already SELECTED or CANCELLED
    if (existing.status === 'SELECTED' || existing.status === 'CANCELLED') {
      throw new BadRequestError(`Cannot edit a ${existing.status.toLowerCase()} finance application`)
    }

    // Recalculate balloon/deposit amounts if percentages change
    const vehiclePrice = data.vehiclePrice ?? Number(existing.vehiclePrice)
    let balloonAmount = data.balloonAmount
    if (data.balloonPercent !== undefined && data.balloonAmount === undefined) {
      balloonAmount = data.balloonPercent ? vehiclePrice * (data.balloonPercent / 100) : null
    }

    let depositAmount = data.depositAmount
    if (data.depositPercent !== undefined && data.depositAmount === undefined) {
      depositAmount = data.depositPercent ? vehiclePrice * (data.depositPercent / 100) : null
    }

    const application = await prisma.financeApplication.update({
      where: { id },
      data: {
        ...data,
        balloonAmount,
        depositAmount,
      },
      include: {
        deal: { select: { id: true, name: true, value: true } },
        createdByUser: { select: { id: true, firstName: true, lastName: true } },
      },
    })

    return toFinanceApplicationResponse(application)
  }

  /**
   * Update finance application status (submit, approve, decline, select, cancel)
   */
  async updateStatus(
    request: FastifyRequest,
    id: string,
    data: UpdateFinanceApplicationStatusInput
  ): Promise<FinanceApplicationResponse> {
    const tenantId = (request as any).tenant!.id

    const existing = await prisma.financeApplication.findFirst({
      where: { id, tenantId, deletedAt: null },
    })

    if (!existing) {
      throw new NotFoundError('Finance Application', id)
    }

    // Validate status transitions
    const validTransitions: Record<string, string[]> = {
      DRAFT: ['SUBMITTED', 'CANCELLED'],
      SUBMITTED: ['APPROVED', 'DECLINED', 'CANCELLED'],
      APPROVED: ['SELECTED', 'CANCELLED'],
      DECLINED: ['DRAFT'], // Allow resubmission
      SELECTED: [], // Terminal state
      CANCELLED: ['DRAFT'], // Allow revival
    }

    if (!validTransitions[existing.status]?.includes(data.status)) {
      throw new BadRequestError(`Cannot transition from ${existing.status} to ${data.status}`)
    }

    const updateData: any = {
      status: data.status,
      applicationRef: data.applicationRef ?? existing.applicationRef,
      interestRate: data.interestRate ?? existing.interestRate,
      monthlyPayment: data.monthlyPayment ?? existing.monthlyPayment,
      totalRepayment: data.totalRepayment ?? existing.totalRepayment,
    }

    // Set timestamps based on status
    if (data.status === 'SUBMITTED') {
      updateData.submittedAt = new Date()
    }
    if (data.status === 'APPROVED' || data.status === 'DECLINED') {
      updateData.respondedAt = new Date()
    }
    if (data.status === 'DECLINED') {
      updateData.declineReason = data.declineReason
    }

    // If SELECTED, cancel all other applications for this deal
    if (data.status === 'SELECTED') {
      // Use raw SQL to append to notes since Prisma updateMany doesn't support computed values
      await prisma.$executeRaw`
        UPDATE finance_applications
        SET status = 'CANCELLED'::"FinanceApplicationStatus",
            notes = COALESCE(notes, '') || E'\n[Auto-cancelled: Another application was selected]',
            updated_at = NOW()
        WHERE deal_id = ${existing.dealId}
          AND tenant_id = ${tenantId}
          AND id != ${id}
          AND status NOT IN ('CANCELLED', 'DECLINED')
          AND deleted_at IS NULL
      `
    }

    // Append to notes if provided
    if (data.notes) {
      updateData.notes = existing.notes
        ? `${existing.notes}\n\n[${data.status}] ${data.notes}`
        : `[${data.status}] ${data.notes}`
    }

    const application = await prisma.financeApplication.update({
      where: { id },
      data: updateData,
      include: {
        deal: { select: { id: true, name: true, value: true } },
        createdByUser: { select: { id: true, firstName: true, lastName: true } },
      },
    })

    return toFinanceApplicationResponse(application)
  }

  /**
   * Soft delete a finance application
   */
  async delete(request: FastifyRequest, id: string): Promise<void> {
    const tenantId = (request as any).tenant!.id

    const application = await prisma.financeApplication.findFirst({
      where: { id, tenantId, deletedAt: null },
    })

    if (!application) {
      throw new NotFoundError('Finance Application', id)
    }

    // Don't allow deleting SELECTED applications
    if (application.status === 'SELECTED') {
      throw new BadRequestError('Cannot delete a selected finance application')
    }

    await prisma.financeApplication.update({
      where: { id },
      data: { deletedAt: new Date() },
    })
  }

  /**
   * Get providers list (static for now, could be configurable per tenant later)
   */
  getProviders(): string[] {
    return [
      'WesBank',
      'MFC',
      'Absa Vehicle Finance',
      'Standard Bank Vehicle Finance',
      'Nedbank Vehicle Finance',
      'FNB Vehicle Finance',
      'SA Taxi Finance',
      'Bidvest Bank',
      'Other',
    ]
  }
}
