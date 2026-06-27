/**
 * Promotion Service
 * CRUD and business logic for promotional offers
 */

import type { TenantContext } from '../services/base.service.js';
import { BaseService } from '../services/base.service.js'
import { auditService, AuditService } from '../services/audit.service.js'
import { NotFoundError, BadRequestError } from '../../../../utils/errors.js'
import { validatePromotion, requiresApproval as checkRequiresApproval } from './validation.js'
import { canTransitionTo, validateTransition, getAutomaticStatus, canActivate } from './approval-workflow.js'
import type {
  CreatePromotionInput,
  UpdatePromotionInput,
  SubmitForApprovalInput,
  ReviewPromotionInput,
  CreateFromInsightInput,
  ListPromotionsQuery,
  PromotionStatus,
} from './promotion.schema.js'
import type { MarketingHubPromotionalOffer } from '../../../../generated/prisma/client.js'

export type PromotionWithRelations = MarketingHubPromotionalOffer & {
  sourceInsight?: { id: string; type: string; title: string } | null
  creator?: { id: string; firstName: string; lastName: string; email: string } | null
  approver?: { id: string; firstName: string; lastName: string; email: string } | null
}

export class PromotionService extends BaseService {
  constructor() {
    super('PromotionService')
  }

  /**
   * List promotions with filtering and pagination
   */
  async list(
    ctx: TenantContext,
    query: ListPromotionsQuery
  ): Promise<{
    items: PromotionWithRelations[]
    pagination: { total: number; page: number; limit: number; pages: number }
  }> {
    this.logStart('list', ctx, query)

    const where: any = {
      tenantId: ctx.tenantId,
      deletedAt: null,
      ...this.branchAccessFilter(ctx),
    }

    // Apply filters
    if (query.branchId) {
      where.branchId = query.branchId
    }

    if (query.status) {
      where.status = query.status
    }

    if (query.offerType) {
      where.type = query.offerType
    }

    if (query.active === 'true') {
      const now = new Date()
      where.status = 'active'
      where.validFrom = { lte: now }
      where.validUntil = { gte: now }
    } else if (query.active === 'false') {
      where.OR = [{ status: { not: 'active' } }, { validUntil: { lt: new Date() } }]
    }

    // Count total
    const total = await this.prisma.marketingHubPromotionalOffer.count({ where })

    // Fetch items
    const items = await this.prisma.marketingHubPromotionalOffer.findMany({
      where,
      include: {
        sourceInsight: {
          select: { id: true, type: true, title: true },
        },
        creator: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
        approver: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
      },
      orderBy: { [query.sortBy]: query.sortOrder },
      skip: (query.page - 1) * query.limit,
      take: query.limit,
    })

    this.logSuccess('list', ctx, { count: items.length, total })

    return {
      items,
      pagination: {
        total,
        page: query.page,
        limit: query.limit,
        pages: Math.ceil(total / query.limit),
      },
    }
  }

  /**
   * Get promotion by ID
   */
  async getById(ctx: TenantContext, id: string): Promise<PromotionWithRelations> {
    this.logStart('getById', ctx, { id })

    const promotion = await this.prisma.marketingHubPromotionalOffer.findFirst({
      where: {
        id,
        tenantId: ctx.tenantId,
        deletedAt: null,
      },
      include: {
        sourceInsight: {
          select: { id: true, type: true, title: true },
        },
        creator: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
        approver: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
      },
    })

    if (!promotion) {
      throw new NotFoundError('Promotion not found')
    }

    // Check automatic status transitions
    const autoStatus = getAutomaticStatus(
      promotion.status as PromotionStatus,
      promotion.validFrom,
      promotion.validUntil
    )

    if (autoStatus && autoStatus !== promotion.status) {
      await this.updateStatus(ctx, id, autoStatus)
      promotion.status = autoStatus
    }

    this.logSuccess('getById', ctx, { id })
    return promotion
  }

  /**
   * Create a new promotion
   */
  async create(ctx: TenantContext, input: CreatePromotionInput): Promise<PromotionWithRelations> {
    this.logStart('create', ctx, { name: input.name })

    // Validate promotion
    const validation = validatePromotion(
      input.offerDetails,
      input.validFrom,
      input.validUntil,
      input.targeting,
      input.maxRedemptions
    )

    if (!validation.valid) {
      throw new BadRequestError(`Validation failed: ${validation.errors.join(', ')}`)
    }

    // Check if approval required
    const approvalCheck = checkRequiresApproval(input.offerDetails, input.maxRedemptions)
    const initialStatus: PromotionStatus = input.autoApprove && !approvalCheck.required ? 'approved' : 'draft'

    // Create promotion
    const promotion = await this.prisma.marketingHubPromotionalOffer.create({
      data: {
        tenantId: ctx.tenantId,
        branchId: input.branchId ?? null,
        name: input.name,
        type: input.offerDetails.type,
        targetAudience: input.targeting ?? {},
        validFrom: input.validFrom,
        validUntil: input.validUntil,
        redemptionLimit: input.maxRedemptions ?? null,
        redemptionCount: 0,
        status: initialStatus,
        requiresApproval: approvalCheck.required,
        createdBy: ctx.userId!,
      },
      include: {
        sourceInsight: {
          select: { id: true, type: true, title: true },
        },
        creator: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
        approver: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
      },
    })

    // Audit log
    await auditService.log(ctx, {
      entityType: 'promotional_offer',
      entityId: promotion.id,
      action: 'create',
      metadata: {
        name: promotion.name,
        status: promotion.status,
        validationWarnings: validation.warnings,
      },
    })

    this.logSuccess('create', ctx, { id: promotion.id, name: promotion.name })
    return promotion
  }

  /**
   * Update a promotion
   */
  async update(ctx: TenantContext, id: string, input: UpdatePromotionInput): Promise<PromotionWithRelations> {
    this.logStart('update', ctx, { id })

    const existing = await this.getById(ctx, id)

    // Only allow updates in draft status
    if (existing.status !== 'draft') {
      throw new BadRequestError('Can only update promotions in draft status')
    }

    // Validate if offer details or dates changed
    if (input.offerDetails || input.validFrom || input.validUntil) {
      const validation = validatePromotion(
        input.offerDetails ?? { type: existing.type as any, value: 0, description: '', terms: '' },
        input.validFrom ?? existing.validFrom,
        input.validUntil ?? existing.validUntil,
        input.targeting ?? (existing.targetAudience as any) ?? undefined,
        input.maxRedemptions ?? existing.redemptionLimit ?? undefined
      )

      if (!validation.valid) {
        throw new BadRequestError(`Validation failed: ${validation.errors.join(', ')}`)
      }
    }

    // Re-check approval requirement if offer changed
    let requiresApproval = existing.requiresApproval
    if (input.offerDetails || input.maxRedemptions !== undefined) {
      const approvalCheck = checkRequiresApproval(
        input.offerDetails ?? { type: existing.type as any, value: 0, description: '', terms: '' },
        input.maxRedemptions ?? existing.redemptionLimit ?? undefined
      )
      requiresApproval = approvalCheck.required
    }

    const updated = await this.prisma.marketingHubPromotionalOffer.update({
      where: { id },
      data: {
        ...(input.name && { name: input.name }),
        ...(input.branchId !== undefined && { branchId: input.branchId }),
        ...(input.offerDetails && { type: input.offerDetails.type }),
        ...(input.targeting !== undefined && { targetAudience: input.targeting ?? {} }),
        ...(input.validFrom && { validFrom: input.validFrom }),
        ...(input.validUntil && { validUntil: input.validUntil }),
        ...(input.maxRedemptions !== undefined && { redemptionLimit: input.maxRedemptions }),
        requiresApproval,
        updatedAt: new Date(),
      },
      include: {
        sourceInsight: {
          select: { id: true, type: true, title: true },
        },
        creator: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
        approver: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
      },
    })

    // Audit log
    await auditService.log(ctx, {
      entityType: 'promotional_offer',
      entityId: id,
      action: 'update',
      details: AuditService.calculateChanges(existing, updated),
    })

    this.logSuccess('update', ctx, { id })
    return updated
  }

  /**
   * Delete a promotion (soft delete)
   */
  async delete(ctx: TenantContext, id: string): Promise<void> {
    this.logStart('delete', ctx, { id })

    const existing = await this.getById(ctx, id)

    // Don't allow deleting active promotions
    if (existing.status === 'active') {
      throw new BadRequestError('Cannot delete active promotion. Pause it first.')
    }

    await this.prisma.marketingHubPromotionalOffer.update({
      where: { id },
      data: { deletedAt: new Date() },
    })

    // Audit log
    await auditService.log(ctx, {
      entityType: 'promotional_offer',
      entityId: id,
      action: 'delete',
      metadata: { name: existing.name },
    })

    this.logSuccess('delete', ctx, { id })
  }

  /**
   * Submit promotion for approval
   */
  async submitForApproval(
    ctx: TenantContext,
    id: string,
    input: SubmitForApprovalInput
  ): Promise<PromotionWithRelations> {
    this.logStart('submitForApproval', ctx, { id })

    const promotion = await this.getById(ctx, id)

    // Validate transition
    const transition = validateTransition(promotion.status as PromotionStatus, 'pending_approval')
    if (!transition.valid) {
      throw new BadRequestError(transition.error!)
    }

    const updated = await this.prisma.marketingHubPromotionalOffer.update({
      where: { id },
      data: {
        status: 'pending_approval',
        updatedAt: new Date(),
      },
      include: {
        sourceInsight: {
          select: { id: true, type: true, title: true },
        },
        creator: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
        approver: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
      },
    })

    // Audit log
    await auditService.log(ctx, {
      entityType: 'promotional_offer',
      entityId: id,
      action: 'submit',
      metadata: { message: input.message },
    })

    this.logSuccess('submitForApproval', ctx, { id })
    return updated
  }

  /**
   * Approve or reject a promotion
   */
  async review(ctx: TenantContext, id: string, input: ReviewPromotionInput): Promise<PromotionWithRelations> {
    this.logStart('review', ctx, { id, approved: input.approved })

    const promotion = await this.getById(ctx, id)

    if (promotion.status !== 'pending_approval') {
      throw new BadRequestError('Promotion must be in pending_approval status')
    }

    const newStatus: PromotionStatus = input.approved ? 'approved' : 'rejected'

    const updated = await this.prisma.marketingHubPromotionalOffer.update({
      where: { id },
      data: {
        status: newStatus,
        approvedBy: input.approved ? ctx.userId : null,
        approvedAt: input.approved ? new Date() : null,
        updatedAt: new Date(),
      },
      include: {
        sourceInsight: {
          select: { id: true, type: true, title: true },
        },
        creator: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
        approver: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
      },
    })

    // Audit log
    await auditService.log(ctx, {
      entityType: 'promotional_offer',
      entityId: id,
      action: input.approved ? 'approve' : 'reject',
      metadata: { reviewNotes: input.reviewNotes },
    })

    this.logSuccess('review', ctx, { id, approved: input.approved })
    return updated
  }

  /**
   * Activate a promotion
   */
  async activate(ctx: TenantContext, id: string): Promise<PromotionWithRelations> {
    this.logStart('activate', ctx, { id })

    const promotion = await this.getById(ctx, id)

    const canActivateCheck = canActivate(
      promotion.status as PromotionStatus,
      promotion.status === 'approved',
      promotion.validFrom,
      promotion.validUntil,
      promotion.requiresApproval
    )

    if (!canActivateCheck.canActivate) {
      throw new BadRequestError(`Cannot activate: ${canActivateCheck.reasons.join(', ')}`)
    }

    return this.updateStatus(ctx, id, 'active')
  }

  /**
   * Pause a promotion
   */
  async pause(ctx: TenantContext, id: string): Promise<PromotionWithRelations> {
    this.logStart('pause', ctx, { id })
    return this.updateStatus(ctx, id, 'paused')
  }

  /**
   * Resume a paused promotion
   */
  async resume(ctx: TenantContext, id: string): Promise<PromotionWithRelations> {
    this.logStart('resume', ctx, { id })
    return this.updateStatus(ctx, id, 'active')
  }

  /**
   * Create promotion from insight
   */
  async createFromInsight(ctx: TenantContext, input: CreateFromInsightInput): Promise<PromotionWithRelations> {
    this.logStart('createFromInsight', ctx, { insightId: input.insightId })

    // Verify insight exists and belongs to tenant
    const insight = await this.prisma.marketingHubInsight.findFirst({
      where: {
        id: input.insightId,
        tenantId: ctx.tenantId,
        deletedAt: null,
      },
    })

    if (!insight) {
      throw new NotFoundError('Insight not found')
    }

    // Create promotion
    const promotion = await this.create(ctx, {
      name: input.name,
      branchId: input.branchId,
      offerDetails: input.offerDetails,
      validFrom: input.validFrom,
      validUntil: input.validUntil,
      maxRedemptions: input.maxRedemptions,
      priority: input.priority,
      autoApprove: false,
    })

    // Link to insight
    await this.prisma.marketingHubPromotionalOffer.update({
      where: { id: promotion.id },
      data: { sourceInsightId: input.insightId },
    })

    this.logSuccess('createFromInsight', ctx, { id: promotion.id, insightId: input.insightId })
    return { ...promotion, sourceInsightId: input.insightId }
  }

  /**
   * Update promotion status (internal helper)
   */
  private async updateStatus(
    ctx: TenantContext,
    id: string,
    newStatus: PromotionStatus
  ): Promise<PromotionWithRelations> {
    const promotion = await this.getById(ctx, id)

    const transition = validateTransition(promotion.status as PromotionStatus, newStatus)
    if (!transition.valid) {
      throw new BadRequestError(transition.error!)
    }

    const updated = await this.prisma.marketingHubPromotionalOffer.update({
      where: { id },
      data: {
        status: newStatus,
        updatedAt: new Date(),
      },
      include: {
        sourceInsight: {
          select: { id: true, type: true, title: true },
        },
        creator: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
        approver: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
      },
    })

    // Audit log
    await auditService.log(ctx, {
      entityType: 'promotional_offer',
      entityId: id,
      action: newStatus === 'active' ? 'launch' : newStatus === 'paused' ? 'pause' : 'resume',
      metadata: {
        oldStatus: promotion.status,
        newStatus,
      },
    })

    return updated
  }
}

// Export singleton instance
export const promotionService = new PromotionService()
