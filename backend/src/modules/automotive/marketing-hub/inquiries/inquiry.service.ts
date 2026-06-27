/**
 * Inquiry Service
 * Main service for inquiry CRUD and orchestration
 */

import { prisma } from '../../../../config/database.js'
import { BaseService, type TenantContext } from '../services/base.service.js'
import { auditService } from '../services/audit.service.js'
import { marketingHubQueueService } from '../queues/queue.service.js'
import { metricsService } from '../observability/metrics.service.js'
import { aiClassifier } from './classification/ai-classifier.js'
import { inquiryRouter } from './routing/router.js'
import { autoResponder } from './response/auto-responder.js'
import { dealConverter } from './conversion/deal-converter.js'
import type {
  CreateInquiryInput,
  UpdateInquiryInput,
  AssignInquiryInput,
  RespondInquiryInput,
  ConvertToDealInput,
  InquiryFilter,
  ClassificationResult,
  InquiryStatus,
} from './inquiry.schema.js'

export interface InquiryWithRelations {
  id: string
  tenantId: string
  branchId: string | null
  source: string
  channel: string
  sourceId: string | null
  status: string
  contactId: string | null
  contactEmail: string | null
  contactPhone: string | null
  contactName: string | null
  vehicleId: string | null
  subject: string | null
  message: string
  intent: string | null
  intentConfidence: number | null
  sentiment: string | null
  urgency: string | null
  classificationModel: string | null
  classificationReasoning: string | null
  assignedTo: string | null
  dealId: string | null
  rawData: unknown
  createdAt: Date
  assignedAt: Date | null
  resolvedAt: Date | null
  convertedAt: Date | null
  updatedAt: Date
  contact?: { id: string; firstName: string; lastName: string; email: string | null } | null
  vehicle?: { id: string; make: string | null; model: string | null; year: number | null } | null
  assignee?: { id: string; firstName: string; lastName: string } | null
  deal?: { id: string; name: string } | null
  branch?: { id: string; name: string } | null
}

/**
 * Main inquiry service
 */
export class InquiryService extends BaseService {
  constructor() {
    super('InquiryService')
  }

  /**
   * Create a new inquiry
   */
  async create(input: CreateInquiryInput, ctx: TenantContext): Promise<InquiryWithRelations> {
    this.logStart('createInquiry', ctx, { source: input.source })

    const inquiry = await this.prisma.marketingHubInquiry.create({
      data: {
        tenantId: ctx.tenantId,
        branchId: ctx.branchId ?? null,
        source: input.source,
        channel: input.channel,
        sourceId: input.externalId ?? null,
        status: 'new',
        contactEmail: input.contactInfo?.email ?? null,
        contactPhone: input.contactInfo?.phone ?? null,
        contactName:
          input.contactInfo?.firstName && input.contactInfo?.lastName
            ? `${input.contactInfo.firstName} ${input.contactInfo.lastName}`.trim()
            : input.contactInfo?.firstName || input.contactInfo?.lastName || null,
        vehicleId: input.vehicleId ?? null,
        subject: input.subject ?? null,
        message: input.message,
        rawData: (input.rawPayload ?? null) as any,
      },
      include: this.defaultIncludes(),
    })

    await auditService.log(ctx, {
      entityType: 'inquiry',
      entityId: inquiry.id,
      action: 'create',
      metadata: { source: input.source, channel: input.channel },
    })

    // Metric tracking - using logger for now
    // metricsService would need a custom method for inquiry creation

    this.logSuccess('createInquiry', ctx, { inquiryId: inquiry.id })

    return inquiry as InquiryWithRelations
  }

  /**
   * Get inquiry by ID
   */
  async getById(id: string, ctx: TenantContext): Promise<InquiryWithRelations | null> {
    const inquiry = await this.prisma.marketingHubInquiry.findFirst({
      where: {
        id,
        ...this.tenantFilter(ctx),
      },
      include: this.defaultIncludes(),
    })

    return inquiry as InquiryWithRelations | null
  }

  /**
   * List inquiries with filters
   */
  async list(filter: InquiryFilter, ctx: TenantContext): Promise<{ inquiries: InquiryWithRelations[]; total: number }> {
    const where = this.buildWhereClause(filter, ctx)

    const [inquiries, total] = await Promise.all([
      this.prisma.marketingHubInquiry.findMany({
        where,
        include: this.defaultIncludes(),
        orderBy: { createdAt: 'desc' },
        take: filter.limit,
        skip: filter.offset,
      }),
      this.prisma.marketingHubInquiry.count({ where }),
    ])

    return {
      inquiries: inquiries as InquiryWithRelations[],
      total,
    }
  }

  /**
   * Update inquiry
   */
  async update(id: string, input: UpdateInquiryInput, ctx: TenantContext): Promise<InquiryWithRelations | null> {
    this.logStart('updateInquiry', ctx, { inquiryId: id })

    const inquiry = await this.prisma.marketingHubInquiry.update({
      where: { id },
      data: {
        ...(input.status && { status: input.status }),
        ...(input.assignedToId && {
          assignedTo: input.assignedToId,
          assignedAt: new Date(),
        }),
        ...(input.classification && {
          intent: input.classification.intent,
          intentConfidence: input.classification.confidence,
          sentiment: input.classification.sentiment,
          urgency: input.classification.urgency,
        }),
        ...(input.notes && { resolutionNotes: input.notes }),
        ...(input.priority && { urgency: input.priority }),
      },
      include: this.defaultIncludes(),
    })

    await auditService.log(ctx, {
      entityType: 'inquiry',
      entityId: id,
      action: 'update',
      metadata: input,
    })

    this.logSuccess('updateInquiry', ctx, { inquiryId: id })

    return inquiry as InquiryWithRelations
  }

  /**
   * Process inquiry (classify, route, respond)
   */
  async processInquiry(
    id: string,
    ctx: TenantContext,
    options: { skipAutoResponse?: boolean } = {}
  ): Promise<{
    classification: ClassificationResult
    routed: boolean
    assignedToId?: string
    autoResponseSent: boolean
  }> {
    this.logStart('processInquiry', ctx, { inquiryId: id })

    // Get inquiry
    const inquiry = await this.getById(id, ctx)
    if (!inquiry) {
      throw new Error('Inquiry not found')
    }

    // Update status to classifying
    await this.prisma.marketingHubInquiry.update({
      where: { id },
      data: { status: 'classifying' },
    })

    // Classify the inquiry
    const classification = await aiClassifier.classify(
      {
        subject: inquiry.subject ?? undefined,
        message: inquiry.message,
        source: inquiry.source,
        channel: inquiry.channel,
        contactName: inquiry.contactName ?? undefined,
        vehicleInfo: inquiry.vehicle
          ? {
              make: inquiry.vehicle.make ?? undefined,
              model: inquiry.vehicle.model ?? undefined,
              year: inquiry.vehicle.year ?? undefined,
            }
          : undefined,
      },
      ctx
    )

    // Update with classification
    await this.prisma.marketingHubInquiry.update({
      where: { id },
      data: {
        status: 'classified',
        intent: classification.intent,
        intentConfidence: classification.confidence,
        sentiment: classification.sentiment,
        urgency: classification.urgency,
      },
    })

    // Route the inquiry
    const routingResult = await inquiryRouter.route(
      {
        inquiryId: id,
        classification,
        vehicleInfo: inquiry.vehicle
          ? {
              make: inquiry.vehicle.make ?? undefined,
              model: inquiry.vehicle.model ?? undefined,
            }
          : undefined,
        receivedAt: inquiry.createdAt,
      },
      ctx
    )

    // Generate auto-response if enabled
    let autoResponseSent = false
    if (!options.skipAutoResponse) {
      const contactEmail = inquiry.contactEmail
      if (contactEmail) {
        const responseResult = await autoResponder.generateResponse(
          {
            inquiryId: id,
            classification,
            contactEmail,
            contactName: inquiry.contactName ?? undefined,
            vehicleInfo: inquiry.vehicle
              ? {
                  id: inquiry.vehicle.id,
                  make: inquiry.vehicle.make ?? undefined,
                  model: inquiry.vehicle.model ?? undefined,
                  year: inquiry.vehicle.year ?? undefined,
                }
              : undefined,
            message: inquiry.message,
          },
          ctx
        )
        autoResponseSent = responseResult.sent
      }
    }

    this.logSuccess('processInquiry', ctx, {
      inquiryId: id,
      intent: classification.intent,
      urgency: classification.urgency,
      routed: routingResult.success,
    })

    return {
      classification,
      routed: routingResult.success,
      assignedToId: routingResult.assignedToId,
      autoResponseSent,
    }
  }

  /**
   * Manually assign inquiry
   */
  async assign(id: string, input: AssignInquiryInput, ctx: TenantContext): Promise<InquiryWithRelations | null> {
    this.logStart('assignInquiry', ctx, { inquiryId: id, assignedToId: input.assignedToId })

    const inquiry = await this.prisma.marketingHubInquiry.update({
      where: { id },
      data: {
        assignedTo: input.assignedToId,
        assignedAt: new Date(),
        status: 'assigned',
        resolutionNotes: input.notes,
      },
      include: this.defaultIncludes(),
    })

    await auditService.log(ctx, {
      entityType: 'inquiry',
      entityId: id,
      action: 'assign',
      metadata: input,
    })

    // TODO: Send notification to assignee if input.notifyAssignee

    this.logSuccess('assignInquiry', ctx, { inquiryId: id })

    return inquiry as InquiryWithRelations
  }

  /**
   * Record response to inquiry
   */
  async recordResponse(
    id: string,
    input: RespondInquiryInput,
    ctx: TenantContext
  ): Promise<{ success: boolean; responseId?: string }> {
    this.logStart('recordResponse', ctx, { inquiryId: id })

    // Update inquiry status and notes
    await this.prisma.marketingHubInquiry.update({
      where: { id },
      data: {
        status: 'responded',
        resolutionNotes: input.content,
      },
    })

    await auditService.log(ctx, {
      entityType: 'inquiry',
      entityId: id,
      action: 'respond',
      metadata: {
        responseType: input.responseType,
        isAutoGenerated: input.isAutoGenerated,
        requiresApproval: input.requiresApproval,
      },
    })

    this.logSuccess('recordResponse', ctx, { inquiryId: id })

    return { success: true }
  }

  /**
   * Convert inquiry to deal
   */
  async convertToDeal(
    id: string,
    input: ConvertToDealInput,
    ctx: TenantContext
  ): Promise<{ success: boolean; dealId?: string; error?: string }> {
    this.logStart('convertToDeal', ctx, { inquiryId: id })

    const result = await dealConverter.convert(
      {
        inquiryId: id,
        pipelineId: input.pipelineId,
        stageId: input.stageId,
        dealName: input.dealName,
        estimatedValue: input.estimatedValue,
        notes: input.notes,
      },
      ctx
    )

    if (result.success) {
      await auditService.log(ctx, {
        entityType: 'inquiry',
        entityId: id,
        action: 'convert_to_deal',
        metadata: { dealId: result.dealId },
      })
    }

    this.logSuccess('convertToDeal', ctx, { inquiryId: id, dealId: result.dealId })

    return result
  }

  /**
   * Close inquiry
   */
  async close(id: string, reason: string, ctx: TenantContext): Promise<InquiryWithRelations | null> {
    this.logStart('closeInquiry', ctx, { inquiryId: id })

    const inquiry = await this.prisma.marketingHubInquiry.update({
      where: { id },
      data: {
        status: 'closed',
        resolvedAt: new Date(),
        resolutionNotes: reason,
      },
      include: this.defaultIncludes(),
    })

    await auditService.log(ctx, {
      entityType: 'inquiry',
      entityId: id,
      action: 'close',
      metadata: { reason },
    })

    this.logSuccess('closeInquiry', ctx, { inquiryId: id })

    return inquiry as InquiryWithRelations
  }

  /**
   * Get inquiry statistics
   */
  async getStats(
    ctx: TenantContext,
    startDate?: Date,
    endDate?: Date
  ): Promise<{
    total: number
    byStatus: Record<string, number>
    bySource: Record<string, number>
    byUrgency: Record<string, number>
    responseMetrics: {
      averageResponseMinutes: number
      respondedWithin1Hour: number
      respondedWithin24Hours: number
    }
    conversionRate: number
  }> {
    const dateFilter =
      startDate && endDate
        ? {
            createdAt: { gte: startDate, lte: endDate },
          }
        : {}

    const where = {
      ...this.tenantFilter(ctx),
      ...dateFilter,
    }

    const [total, byStatus, bySource, byUrgency, responseData] = await Promise.all([
      this.prisma.marketingHubInquiry.count({ where }),
      this.prisma.marketingHubInquiry.groupBy({
        by: ['status'],
        where,
        _count: { id: true },
      }),
      this.prisma.marketingHubInquiry.groupBy({
        by: ['source'],
        where,
        _count: { id: true },
      }),
      this.prisma.marketingHubInquiry.groupBy({
        by: ['urgency'],
        where,
        _count: { id: true },
      }),
      this.prisma.$queryRaw<
        Array<{
          avg_response: number
          within_1h: number
          within_24h: number
          converted: number
          total: number
        }>
      >`
        SELECT
          AVG(EXTRACT(EPOCH FROM (responded_at - created_at)) / 60) as avg_response,
          COUNT(CASE WHEN responded_at - created_at < interval '1 hour' THEN 1 END) as within_1h,
          COUNT(CASE WHEN responded_at - created_at < interval '24 hours' THEN 1 END) as within_24h,
          COUNT(CASE WHEN status = 'converted' THEN 1 END) as converted,
          COUNT(*) as total
        FROM "MarketingHubInquiry"
        WHERE tenant_id = ${ctx.tenantId}
          ${ctx.branchId ? this.prisma.$queryRaw`AND branch_id = ${ctx.branchId}` : this.prisma.$queryRaw``}
          AND status = 'responded'
      `,
    ])

    return {
      total,
      byStatus: Object.fromEntries(byStatus.map((s) => [s.status, s._count.id])),
      bySource: Object.fromEntries(bySource.map((s) => [s.source, s._count.id])),
      byUrgency: Object.fromEntries(byUrgency.filter((u) => u.urgency).map((u) => [u.urgency!, u._count.id])),
      responseMetrics: {
        averageResponseMinutes: responseData[0]?.avg_response || 0,
        respondedWithin1Hour: Number(responseData[0]?.within_1h) || 0,
        respondedWithin24Hours: Number(responseData[0]?.within_24h) || 0,
      },
      conversionRate: responseData[0]?.total
        ? (Number(responseData[0].converted) / Number(responseData[0].total)) * 100
        : 0,
    }
  }

  /**
   * Build where clause from filter
   */
  private buildWhereClause(filter: InquiryFilter, ctx: TenantContext) {
    return {
      ...this.tenantFilter(ctx),
      ...(filter.source && { source: filter.source }),
      ...(filter.channel && { channel: filter.channel }),
      ...(filter.status && { status: filter.status }),
      ...(filter.intent && {
        classification: { path: ['intent'], equals: filter.intent },
      }),
      ...(filter.urgency && { urgency: filter.urgency }),
      ...(filter.assignedToId && { assignedTo: filter.assignedToId }),
      ...(filter.unassigned && { assignedTo: null }),
      ...(filter.vehicleId && { vehicleId: filter.vehicleId }),
      ...(filter.contactId && { contactId: filter.contactId }),
      ...(filter.createdAfter && {
        createdAt: { gte: new Date(filter.createdAfter) },
      }),
      ...(filter.createdBefore && {
        createdAt: { lte: new Date(filter.createdBefore) },
      }),
      ...(filter.search && {
        OR: [
          { message: { contains: filter.search, mode: 'insensitive' as const } },
          { subject: { contains: filter.search, mode: 'insensitive' as const } },
        ],
      }),
    }
  }

  /**
   * Default includes for inquiry queries
   */
  private defaultIncludes() {
    return {
      contact: {
        select: { id: true, firstName: true, lastName: true, email: true },
      },
      vehicle: {
        select: { id: true, make: true, model: true, year: true },
      },
      assignedTo: {
        select: { id: true, firstName: true, lastName: true },
      },
      deal: {
        select: { id: true, name: true },
      },
      branch: {
        select: { id: true, name: true },
      },
    }
  }
}

// Export singleton
export const inquiryService = new InquiryService()
