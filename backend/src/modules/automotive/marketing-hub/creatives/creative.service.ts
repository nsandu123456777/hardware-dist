/**
 * Creative Service
 * CRUD and business logic for marketing creatives
 */

import type { TenantContext } from '../services/base.service.js';
import { BaseService } from '../services/base.service.js'
import { auditService, AuditService } from '../services/audit.service.js'
import { marketingHubQueueService } from '../queues/queue.service.js'
import { NotFoundError, BadRequestError } from '../../../../utils/errors.js'
import { generateCreativeContent } from './generator/creative-generator.js'
import { checkBrandCompliance, DEFAULT_GUIDELINES } from './compliance/brand-checker.js'
import { generateVariants } from './variants/ab-variant-generator.js'
import type {
  CreateCreativeInput,
  UpdateCreativeInput,
  GenerateCreativeInput,
  CheckComplianceInput,
  ReviewCreativeInput,
  GenerateVariantsInput,
  ListCreativesQuery,
  CreativeStatus,
  CreativeContent,
  ComplianceResult,
} from './creative.schema.js'
import type { MarketingHubCreative } from '../../../../generated/prisma/client.js'

export type CreativeWithRelations = MarketingHubCreative & {
  promotionalOffer?: { id: string; name: string; type: string } | null
  creator?: { id: string; firstName: string; lastName: string; email: string } | null
  approver?: { id: string; firstName: string; lastName: string; email: string } | null
}

export class CreativeService extends BaseService {
  constructor() {
    super('CreativeService')
  }

  /**
   * List creatives with filtering and pagination
   */
  async list(
    ctx: TenantContext,
    query: ListCreativesQuery
  ): Promise<{
    items: CreativeWithRelations[]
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

    if (query.promotionalOfferId) {
      where.promotionalOfferId = query.promotionalOfferId
    }

    if (query.channel) {
      where.channel = query.channel
    }

    if (query.status) {
      where.status = query.status
    }

    // Count total
    const total = await this.prisma.marketingHubCreative.count({ where })

    // Fetch items
    const items = await this.prisma.marketingHubCreative.findMany({
      where,
      include: {
        promotionalOffer: {
          select: { id: true, name: true, type: true },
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
   * Get creative by ID
   */
  async getById(ctx: TenantContext, id: string): Promise<CreativeWithRelations> {
    this.logStart('getById', ctx, { id })

    const creative = await this.prisma.marketingHubCreative.findFirst({
      where: {
        id,
        tenantId: ctx.tenantId,
        deletedAt: null,
      },
      include: {
        promotionalOffer: {
          select: { id: true, name: true, type: true },
        },
        creator: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
        approver: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
      },
    })

    if (!creative) {
      throw new NotFoundError('Creative not found')
    }

    this.logSuccess('getById', ctx, { id })
    return creative
  }

  /**
   * Create a new creative manually
   */
  async create(ctx: TenantContext, input: CreateCreativeInput): Promise<CreativeWithRelations> {
    this.logStart('create', ctx, { name: input.name })

    // Validate promotion exists if provided
    if (input.promotionalOfferId) {
      const promotion = await this.prisma.marketingHubPromotionalOffer.findFirst({
        where: {
          id: input.promotionalOfferId,
          tenantId: ctx.tenantId,
          deletedAt: null,
        },
      })

      if (!promotion) {
        throw new NotFoundError('Promotional offer not found')
      }
    }

    // Create creative
    const creative = await this.prisma.marketingHubCreative.create({
      data: {
        tenantId: ctx.tenantId,
        branchId: input.branchId ?? null,
        promotionalOfferId: input.promotionalOfferId ?? null,
        name: input.name,
        channel: input.channel,
        format: 'html', // Default format
        content: input.content as any,
        status: 'draft',
        totalSends: 0,
        totalOpens: 0,
        totalClicks: 0,
        totalConversions: 0,
        createdBy: ctx.userId!,
      },
      include: {
        promotionalOffer: {
          select: { id: true, name: true, type: true },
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
      entityType: 'creative',
      entityId: creative.id,
      action: 'create',
      metadata: {
        name: creative.name,
        channel: creative.channel,
      },
    })

    this.logSuccess('create', ctx, { id: creative.id, name: creative.name })
    return creative
  }

  /**
   * Generate creative using AI
   */
  async generate(ctx: TenantContext, input: GenerateCreativeInput): Promise<CreativeWithRelations[]> {
    this.logStart('generate', ctx, { name: input.name, channel: input.channel })

    // Validate promotion exists
    const promotion = await this.prisma.marketingHubPromotionalOffer.findFirst({
      where: {
        id: input.promotionalOfferId,
        tenantId: ctx.tenantId,
        deletedAt: null,
      },
    })

    if (!promotion) {
      throw new NotFoundError('Promotional offer not found')
    }

    // Get brand info
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: ctx.tenantId },
      select: { name: true },
    })

    const brandName = tenant?.name || 'Dealership'

    // Extract offer details
    const offerValue = this.formatOfferValue(promotion.type, 0)

    // Generate content using AI
    const content = await generateCreativeContent(ctx, {
      channel: input.channel,
      promotionName: promotion.name,
      promotionDescription: promotion.name,
      promotionValue: offerValue,
      promotionTerms: promotion.termsConditions || '',
      brandName,
      targetAudience: input.targetAudience,
      tone: input.tone,
    })

    // Create main creative
    const creative = await this.prisma.marketingHubCreative.create({
      data: {
        tenantId: ctx.tenantId,
        branchId: input.branchId ?? null,
        promotionalOfferId: input.promotionalOfferId,
        name: input.name,
        channel: input.channel,
        format: 'html', // Default format
        content: content as any,
        status: 'pending_review',
        totalSends: 0,
        totalOpens: 0,
        totalClicks: 0,
        totalConversions: 0,
        createdBy: ctx.userId!,
      },
      include: {
        promotionalOffer: {
          select: { id: true, name: true, type: true },
        },
        creator: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
        approver: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
      },
    })

    const creatives = [creative]

    // Generate variants if requested
    if (input.variantCount > 1) {
      const variants = await generateVariants(ctx, {
        originalContent: content,
        channel: input.channel,
        variantCount: input.variantCount - 1, // -1 because we already have the original
        brandName,
        promotionName: promotion.name,
      })

      for (let i = 0; i < variants.length; i++) {
        const variantCreative = await this.prisma.marketingHubCreative.create({
          data: {
            tenantId: ctx.tenantId,
            branchId: input.branchId ?? null,
            promotionalOfferId: input.promotionalOfferId,
            name: `${input.name} - Variant ${i + 1}`,
            channel: input.channel,
            format: 'html', // Default format
            content: variants[i] as any,
            status: 'pending_review',
            totalSends: 0,
            totalOpens: 0,
            totalClicks: 0,
            totalConversions: 0,
            createdBy: ctx.userId!,
          },
          include: {
            promotionalOffer: {
              select: { id: true, name: true, type: true },
            },
            creator: {
              select: { id: true, firstName: true, lastName: true, email: true },
            },
            approver: {
              select: { id: true, firstName: true, lastName: true, email: true },
            },
          },
        })

        creatives.push(variantCreative)
      }
    }

    // Audit log
    await auditService.log(ctx, {
      entityType: 'creative',
      entityId: creative.id,
      action: 'create',
      metadata: {
        name: creative.name,
        channel: creative.channel,
        generated: true,
        variantCount: creatives.length,
      },
    })

    this.logSuccess('generate', ctx, { id: creative.id, variantCount: creatives.length })
    return creatives
  }

  /**
   * Update a creative
   */
  async update(ctx: TenantContext, id: string, input: UpdateCreativeInput): Promise<CreativeWithRelations> {
    this.logStart('update', ctx, { id })

    const existing = await this.getById(ctx, id)

    // Only allow updates in draft or pending_review status
    if (existing.status !== 'draft' && existing.status !== 'pending_review') {
      throw new BadRequestError('Can only update creatives in draft or pending_review status')
    }

    const updated = await this.prisma.marketingHubCreative.update({
      where: { id },
      data: {
        ...(input.name && { name: input.name }),
        ...(input.branchId !== undefined && { branchId: input.branchId }),
        ...(input.channel && { channel: input.channel }),
        ...(input.content && { content: input.content as any }),
        updatedAt: new Date(),
      },
      include: {
        promotionalOffer: {
          select: { id: true, name: true, type: true },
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
      entityType: 'creative',
      entityId: id,
      action: 'update',
      details: AuditService.calculateChanges(existing, updated),
    })

    this.logSuccess('update', ctx, { id })
    return updated
  }

  /**
   * Delete a creative (soft delete)
   */
  async delete(ctx: TenantContext, id: string): Promise<void> {
    this.logStart('delete', ctx, { id })

    const existing = await this.getById(ctx, id)

    await this.prisma.marketingHubCreative.update({
      where: { id },
      data: { deletedAt: new Date() },
    })

    // Audit log
    await auditService.log(ctx, {
      entityType: 'creative',
      entityId: id,
      action: 'delete',
      metadata: { name: existing.name },
    })

    this.logSuccess('delete', ctx, { id })
  }

  /**
   * Check brand compliance for a creative
   */
  async checkCompliance(ctx: TenantContext, id: string, input: CheckComplianceInput): Promise<ComplianceResult> {
    this.logStart('checkCompliance', ctx, { id })

    const creative = await this.getById(ctx, id)
    const content = (input.content || creative.content) as CreativeContent

    const result = await checkBrandCompliance(content, creative.channel as any, DEFAULT_GUIDELINES)

    // Update creative with compliance result
    await this.prisma.marketingHubCreative.update({
      where: { id },
      data: {
        brandComplianceScore: result.score,
        brandComplianceIssues: result.issues as any,
        complianceCheckedAt: new Date(),
        updatedAt: new Date(),
      },
    })

    this.logSuccess('checkCompliance', ctx, {
      id,
      passed: result.passed,
      score: result.score,
    })

    return result
  }

  /**
   * Review (approve/reject) a creative
   */
  async review(ctx: TenantContext, id: string, input: ReviewCreativeInput): Promise<CreativeWithRelations> {
    this.logStart('review', ctx, { id, approved: input.approved })

    const creative = await this.getById(ctx, id)

    if (creative.status !== 'pending_review') {
      throw new BadRequestError('Creative must be in pending_review status')
    }

    const newStatus: CreativeStatus = input.approved ? 'approved' : 'rejected'

    const updated = await this.prisma.marketingHubCreative.update({
      where: { id },
      data: {
        status: newStatus,
        approvedBy: input.approved ? ctx.userId : null,
        approvedAt: input.approved ? new Date() : null,
        rejectionReason: !input.approved ? input.reviewNotes : null,
        updatedAt: new Date(),
      },
      include: {
        promotionalOffer: {
          select: { id: true, name: true, type: true },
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
      entityType: 'creative',
      entityId: id,
      action: input.approved ? 'approve' : 'reject',
      metadata: { reviewNotes: input.reviewNotes },
    })

    this.logSuccess('review', ctx, { id, approved: input.approved })
    return updated
  }

  /**
   * Generate A/B test variants
   */
  async generateVariants(
    ctx: TenantContext,
    id: string,
    input: GenerateVariantsInput
  ): Promise<CreativeWithRelations[]> {
    this.logStart('generateVariants', ctx, { id, variantCount: input.variantCount })

    const original = await this.getById(ctx, id)

    if (!original.promotionalOfferId) {
      throw new BadRequestError('Creative must be linked to a promotional offer')
    }

    // Get promotion for context
    const promotion = await this.prisma.marketingHubPromotionalOffer.findUnique({
      where: { id: original.promotionalOfferId },
    })

    if (!promotion) {
      throw new NotFoundError('Promotional offer not found')
    }

    const tenant = await this.prisma.tenant.findUnique({
      where: { id: ctx.tenantId },
      select: { name: true },
    })

    const brandName = tenant?.name || 'Dealership'

    // Generate variants
    const variants = await generateVariants(ctx, {
      originalContent: original.content as CreativeContent,
      channel: original.channel as any,
      variantCount: input.variantCount,
      variantTypes: input.variantTypes,
      brandName,
      promotionName: promotion.name,
    })

    // Create variant creatives in DB
    const creatives: CreativeWithRelations[] = []

    for (let i = 0; i < variants.length; i++) {
      const creative = await this.prisma.marketingHubCreative.create({
        data: {
          tenantId: ctx.tenantId,
          branchId: original.branchId,
          promotionalOfferId: original.promotionalOfferId,
          name: `${original.name} - Variant ${i + 1}`,
          channel: original.channel,
          format: original.format,
          content: variants[i] as any,
          status: 'pending_review',
          totalSends: 0,
          totalOpens: 0,
          totalClicks: 0,
          totalConversions: 0,
          createdBy: ctx.userId!,
        },
        include: {
          promotionalOffer: {
            select: { id: true, name: true, type: true },
          },
          creator: {
            select: { id: true, firstName: true, lastName: true, email: true },
          },
          approver: {
            select: { id: true, firstName: true, lastName: true, email: true },
          },
        },
      })

      creatives.push(creative)
    }

    this.logSuccess('generateVariants', ctx, { id, count: creatives.length })
    return creatives
  }

  /**
   * Format offer value for display
   */
  private formatOfferValue(type: string, value: number): string {
    switch (type) {
      case 'percentage_discount':
        return `${value}% off`
      case 'fixed_discount':
      case 'trade_in_bonus':
      case 'cash_back':
        return `R${value.toLocaleString()}`
      case 'finance_special':
        return `${value}% interest`
      case 'service_package':
        return 'Complimentary service package'
      case 'accessory_bundle':
        return 'Free accessory bundle'
      case 'loyalty_reward':
        return 'Exclusive loyalty reward'
      default:
        return value.toString()
    }
  }
}

// Export singleton instance
export const creativeService = new CreativeService()
