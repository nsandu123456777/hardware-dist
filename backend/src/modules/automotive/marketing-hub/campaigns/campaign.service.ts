/**
 * Campaign Service
 * Main service for campaign CRUD and orchestration
 */

import type { TenantContext } from '../services/base.service.js';
import { BaseService } from '../services/base.service.js'
import { auditService, AuditService } from '../services/audit.service.js'
import { marketingHubQueueService } from '../queues/queue.service.js'
import { audienceBuilder } from './audience/audience-builder.js'
import { campaignScheduler } from './scheduler/campaign-scheduler.js'
import { variantAssigner } from './ab-testing/variant-assigner.js'
import { winnerSelector } from './ab-testing/winner-selector.js'
import { NotFoundError, BadRequestError } from '../../../../utils/errors.js'
import type {
  CreateCampaignInput,
  UpdateCampaignInput,
  ListCampaignsQuery,
  CampaignStatus,
  BuildAudienceInput,
  ScheduleCampaignInput,
  LaunchCampaignInput,
  ConfigureABTestInput,
  SelectWinnerInput,
  ListRecipientsQuery,
  CampaignMetrics,
  AudiencePreview,
  ABTestResults,
} from './campaign.schema.js'
import type { MarketingHubCampaign } from '../../../../generated/prisma/client.js'

export type CampaignWithRelations = MarketingHubCampaign & {
  promotionalOffer?: { id: string; name: string; type: string } | null
  creative?: { id: string; name: string; channel: string } | null
  creator?: { id: string; firstName: string; lastName: string; email: string } | null
}

/**
 * Campaign Service
 * CRUD and orchestration for marketing campaigns
 */
export class CampaignService extends BaseService {
  constructor() {
    super('CampaignService')
  }

  /**
   * List campaigns with filtering and pagination
   */
  async list(
    ctx: TenantContext,
    query: ListCampaignsQuery
  ): Promise<{
    items: CampaignWithRelations[]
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

    if (query.type) {
      where.type = query.type
    }

    if (query.promotionalOfferId) {
      where.promotionalOfferId = query.promotionalOfferId
    }

    if (query.search) {
      where.OR = [
        { name: { contains: query.search, mode: 'insensitive' } },
        { description: { contains: query.search, mode: 'insensitive' } },
      ]
    }

    // Count total
    const total = await this.prisma.marketingHubCampaign.count({ where })

    // Fetch items
    const items = await this.prisma.marketingHubCampaign.findMany({
      where,
      include: {
        promotionalOffer: {
          select: { id: true, name: true, type: true },
        },
        creative: {
          select: { id: true, name: true, channel: true },
        },
        creator: {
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
   * Get campaign by ID
   */
  async getById(ctx: TenantContext, id: string): Promise<CampaignWithRelations> {
    this.logStart('getById', ctx, { id })

    const campaign = await this.prisma.marketingHubCampaign.findFirst({
      where: {
        id,
        tenantId: ctx.tenantId,
        deletedAt: null,
      },
      include: {
        promotionalOffer: {
          select: { id: true, name: true, type: true },
        },
        creative: {
          select: { id: true, name: true, channel: true },
        },
        creator: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
      },
    })

    if (!campaign) {
      throw new NotFoundError('Campaign not found')
    }

    this.logSuccess('getById', ctx, { id })
    return campaign
  }

  /**
   * Create a new campaign
   */
  async create(ctx: TenantContext, input: CreateCampaignInput): Promise<CampaignWithRelations> {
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

    // Validate creative exists if provided
    if (input.creativeId) {
      const creative = await this.prisma.marketingHubCreative.findFirst({
        where: {
          id: input.creativeId,
          tenantId: ctx.tenantId,
          deletedAt: null,
        },
      })

      if (!creative) {
        throw new NotFoundError('Creative not found')
      }
    }

    // Create campaign
    const campaign = await this.prisma.marketingHubCampaign.create({
      data: {
        tenantId: ctx.tenantId,
        branchId: input.branchId ?? null,
        name: input.name,
        description: input.description ?? null,
        type: input.type,
        promotionalOfferId: input.promotionalOfferId ?? null,
        creativeId: input.creativeId ?? null,
        targetAudience: input.targetAudience as any,
        settings: (input.settings as any) ?? {},
        scheduledAt: input.scheduledAt ? new Date(input.scheduledAt) : null,
        budgetLimit: input.budgetLimit ?? null,
        status: 'draft',
        createdBy: ctx.userId!,
      },
      include: {
        promotionalOffer: {
          select: { id: true, name: true, type: true },
        },
        creative: {
          select: { id: true, name: true, channel: true },
        },
        creator: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
      },
    })

    // Audit log
    await auditService.log(ctx, {
      entityType: 'campaign',
      entityId: campaign.id,
      action: 'create',
      metadata: {
        name: campaign.name,
        type: campaign.type,
      },
    })

    this.logSuccess('create', ctx, { id: campaign.id, name: campaign.name })
    return campaign
  }

  /**
   * Update a campaign
   */
  async update(ctx: TenantContext, id: string, input: UpdateCampaignInput): Promise<CampaignWithRelations> {
    this.logStart('update', ctx, { id })

    const existing = await this.getById(ctx, id)

    // Only allow updates in draft status
    if (existing.status !== 'draft') {
      throw new BadRequestError('Can only update campaigns in draft status')
    }

    const updated = await this.prisma.marketingHubCampaign.update({
      where: { id },
      data: {
        ...(input.name && { name: input.name }),
        ...(input.description !== undefined && { description: input.description }),
        ...(input.branchId !== undefined && { branchId: input.branchId }),
        ...(input.targetAudience && { targetAudience: input.targetAudience as any }),
        ...(input.settings && { settings: input.settings as any }),
        ...(input.scheduledAt && { scheduledAt: new Date(input.scheduledAt) }),
        ...(input.budgetLimit !== undefined && { budgetLimit: input.budgetLimit }),
        updatedAt: new Date(),
      },
      include: {
        promotionalOffer: {
          select: { id: true, name: true, type: true },
        },
        creative: {
          select: { id: true, name: true, channel: true },
        },
        creator: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
      },
    })

    // Audit log
    await auditService.log(ctx, {
      entityType: 'campaign',
      entityId: id,
      action: 'update',
      metadata: {
        updated: true,
      },
    })

    this.logSuccess('update', ctx, { id })
    return updated
  }

  /**
   * Delete a campaign (soft delete)
   */
  async delete(ctx: TenantContext, id: string): Promise<void> {
    this.logStart('delete', ctx, { id })

    const existing = await this.getById(ctx, id)

    // Don't allow deleting running campaigns
    if (existing.status === 'running') {
      throw new BadRequestError('Cannot delete running campaign. Pause it first.')
    }

    await this.prisma.marketingHubCampaign.update({
      where: { id },
      data: { deletedAt: new Date() },
    })

    // Audit log
    await auditService.log(ctx, {
      entityType: 'campaign',
      entityId: id,
      action: 'delete',
      metadata: { name: existing.name },
    })

    this.logSuccess('delete', ctx, { id })
  }

  /**
   * Build audience for campaign
   */
  async buildAudience(
    ctx: TenantContext,
    id: string,
    input: BuildAudienceInput
  ): Promise<{ contactIds: string[]; stats: any }> {
    this.logStart('buildAudience', ctx, { id })

    const campaign = await this.getById(ctx, id)

    if (campaign.status !== 'draft') {
      throw new BadRequestError('Can only build audience for draft campaigns')
    }

    // Build audience using audience builder
    const targetAudience = campaign.targetAudience as any
    const result = await audienceBuilder.buildAudience(ctx, targetAudience, {
      skipConsent: input.skipConsent,
      skipFatigue: input.skipFatigue,
      campaignType: campaign.type,
    })

    // Create recipient records
    const recipients = result.contactIds.map((contactId) => ({
      campaignId: id,
      contactId,
      status: 'pending',
    }))

    // Delete existing recipients and create new ones
    await this.prisma.marketingHubCampaignRecipient.deleteMany({
      where: { campaignId: id },
    })

    await this.prisma.marketingHubCampaignRecipient.createMany({
      data: recipients,
    })

    // Update campaign with estimated reach
    await this.prisma.marketingHubCampaign.update({
      where: { id },
      data: {
        estimatedReach: result.finalCount,
        totalRecipients: result.finalCount,
        updatedAt: new Date(),
      },
    })

    // Audit log
    await auditService.log(ctx, {
      entityType: 'campaign',
      entityId: id,
      action: 'build_audience',
      metadata: {
        totalContacts: result.totalContacts,
        finalCount: result.finalCount,
      },
    })

    this.logSuccess('buildAudience', ctx, { id, count: result.finalCount })

    return {
      contactIds: result.contactIds,
      stats: result,
    }
  }

  /**
   * Preview audience without creating recipients
   */
  async previewAudience(ctx: TenantContext, id: string): Promise<AudiencePreview> {
    this.logStart('previewAudience', ctx, { id })

    const campaign = await this.getById(ctx, id)

    // Build audience
    const targetAudience = campaign.targetAudience as any
    const result = await audienceBuilder.buildAudience(ctx, targetAudience, {
      skipConsent: false,
      skipFatigue: false,
      campaignType: campaign.type,
    })

    // Get sample contacts
    const sampleContacts = await audienceBuilder.previewAudience(ctx, result.contactIds, 10)

    this.logSuccess('previewAudience', ctx, { id, count: result.finalCount })

    return {
      totalContacts: result.totalContacts,
      afterConsentFilter: result.afterConsentFilter,
      afterFatigueFilter: result.afterFatigueFilter,
      afterEmailValidation: result.afterEmailValidation,
      finalCount: result.finalCount,
      sampleContacts: sampleContacts.map((c) => ({
        id: c.id,
        email: c.email ?? '',
        firstName: c.firstName ?? undefined,
        lastName: c.lastName ?? undefined,
      })),
    }
  }

  /**
   * Schedule a campaign
   */
  async schedule(ctx: TenantContext, id: string, input: ScheduleCampaignInput): Promise<CampaignWithRelations> {
    this.logStart('schedule', ctx, { id })

    const campaign = await this.getById(ctx, id)

    // Validate can schedule
    const canSchedule = await campaignScheduler.canSchedule(ctx, id)
    if (!canSchedule.canSchedule) {
      throw new BadRequestError(`Cannot schedule: ${canSchedule.reasons.join(', ')}`)
    }

    // Schedule using scheduler service
    await campaignScheduler.scheduleCampaign(ctx, id, {
      scheduledAt: new Date(input.scheduledAt),
    })

    const updated = await this.getById(ctx, id)

    this.logSuccess('schedule', ctx, { id })
    return updated
  }

  /**
   * Launch campaign immediately
   */
  async launch(ctx: TenantContext, id: string, input: LaunchCampaignInput): Promise<CampaignWithRelations> {
    this.logStart('launch', ctx, { id })

    const campaign = await this.getById(ctx, id)

    if (campaign.totalRecipients === 0) {
      throw new BadRequestError('Campaign has no recipients. Build audience first.')
    }

    // Update status to running
    await this.prisma.marketingHubCampaign.update({
      where: { id },
      data: {
        status: 'running',
        startedAt: new Date(),
        updatedAt: new Date(),
      },
    })

    // Create batch delivery jobs
    await this.createBatchJobs(ctx, campaign)

    // Audit log
    await auditService.log(ctx, {
      entityType: 'campaign',
      entityId: id,
      action: 'launch',
      metadata: {
        totalRecipients: campaign.totalRecipients,
        testOnly: input.sendTestOnly,
      },
    })

    const updated = await this.getById(ctx, id)

    this.logSuccess('launch', ctx, { id })
    return updated
  }

  /**
   * Pause a running campaign
   */
  async pause(ctx: TenantContext, id: string): Promise<CampaignWithRelations> {
    this.logStart('pause', ctx, { id })

    const campaign = await this.getById(ctx, id)

    if (campaign.status !== 'running') {
      throw new BadRequestError('Can only pause running campaigns')
    }

    await this.prisma.marketingHubCampaign.update({
      where: { id },
      data: {
        status: 'paused',
        updatedAt: new Date(),
      },
    })

    // Audit log
    await auditService.log(ctx, {
      entityType: 'campaign',
      entityId: id,
      action: 'pause',
    })

    const updated = await this.getById(ctx, id)

    this.logSuccess('pause', ctx, { id })
    return updated
  }

  /**
   * Resume a paused campaign
   */
  async resume(ctx: TenantContext, id: string): Promise<CampaignWithRelations> {
    this.logStart('resume', ctx, { id })

    const campaign = await this.getById(ctx, id)

    if (campaign.status !== 'paused') {
      throw new BadRequestError('Can only resume paused campaigns')
    }

    await this.prisma.marketingHubCampaign.update({
      where: { id },
      data: {
        status: 'running',
        updatedAt: new Date(),
      },
    })

    // Audit log
    await auditService.log(ctx, {
      entityType: 'campaign',
      entityId: id,
      action: 'resume',
    })

    const updated = await this.getById(ctx, id)

    this.logSuccess('resume', ctx, { id })
    return updated
  }

  /**
   * Cancel a campaign
   */
  async cancel(ctx: TenantContext, id: string): Promise<CampaignWithRelations> {
    this.logStart('cancel', ctx, { id })

    const campaign = await this.getById(ctx, id)

    if (campaign.status === 'completed' || campaign.status === 'cancelled') {
      throw new BadRequestError('Campaign already completed or cancelled')
    }

    await this.prisma.marketingHubCampaign.update({
      where: { id },
      data: {
        status: 'cancelled',
        completedAt: new Date(),
        updatedAt: new Date(),
      },
    })

    // Audit log
    await auditService.log(ctx, {
      entityType: 'campaign',
      entityId: id,
      action: 'cancel',
    })

    const updated = await this.getById(ctx, id)

    this.logSuccess('cancel', ctx, { id })
    return updated
  }

  /**
   * Configure A/B test for campaign
   */
  async configureABTest(ctx: TenantContext, id: string, input: ConfigureABTestInput): Promise<CampaignWithRelations> {
    this.logStart('configureABTest', ctx, { id })

    const campaign = await this.getById(ctx, id)

    if (campaign.status !== 'draft') {
      throw new BadRequestError('Can only configure A/B test for draft campaigns')
    }

    // Validate variant IDs
    if (input.variantIds && input.variantIds.length >= 2) {
      // Assign variants to recipients
      const recipients = await this.prisma.marketingHubCampaignRecipient.findMany({
        where: { campaignId: id },
        select: { contactId: true },
      })

      const contactIds = recipients.map((r) => r.contactId)

      const assignments = await variantAssigner.assignVariants(
        ctx,
        id,
        contactIds,
        input.variantIds,
        input.splitPercentages
      )

      await variantAssigner.applyAssignments(ctx, id, assignments)
    }

    // Update campaign with A/B test config
    const settings = (campaign.settings as any) || {}
    const updated = await this.prisma.marketingHubCampaign.update({
      where: { id },
      data: {
        settings: {
          ...settings,
          abTest: input,
        } as any,
        updatedAt: new Date(),
      },
      include: {
        promotionalOffer: {
          select: { id: true, name: true, type: true },
        },
        creative: {
          select: { id: true, name: true, channel: true },
        },
        creator: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
      },
    })

    // Audit log
    await auditService.log(ctx, {
      entityType: 'campaign',
      entityId: id,
      action: 'configure_ab_test',
      metadata: {
        enabled: input.enabled,
        variantCount: input.variantIds?.length || 0,
      },
    })

    this.logSuccess('configureABTest', ctx, { id })
    return updated
  }

  /**
   * Get A/B test results
   */
  async getABTestResults(ctx: TenantContext, id: string): Promise<ABTestResults> {
    this.logStart('getABTestResults', ctx, { id })

    const campaign = await this.getById(ctx, id)

    // Get variant metrics
    const variantMetrics = await winnerSelector.getVariantMetrics(ctx, id)

    // Calculate rates and format results
    const variants = variantMetrics.map((vm) => ({
      variantId: vm.variantId,
      name: `Variant ${vm.variantId}`,
      recipients: vm.recipients,
      sent: vm.sent,
      delivered: vm.delivered,
      opens: vm.opens,
      clicks: vm.clicks,
      conversions: vm.conversions,
      openRate: vm.delivered > 0 ? (vm.opens / vm.delivered) * 100 : 0,
      clickRate: vm.delivered > 0 ? (vm.clicks / vm.delivered) * 100 : 0,
      conversionRate: vm.delivered > 0 ? (vm.conversions / vm.delivered) * 100 : 0,
    }))

    // Check if winner selected
    const settings = (campaign.settings as any) || {}
    const abTest = settings.abTest || {}

    let winner = undefined
    if (abTest.winningVariantId) {
      winner = {
        variantId: abTest.winningVariantId,
        confidence: abTest.winnerConfidence || 0,
        isSignificant: true,
      }
    }

    this.logSuccess('getABTestResults', ctx, { id })

    return {
      campaignId: id,
      variants,
      winner,
    }
  }

  /**
   * Auto-select winner
   */
  async autoSelectWinner(ctx: TenantContext, id: string): Promise<void> {
    this.logStart('autoSelectWinner', ctx, { id })

    await winnerSelector.autoSelectWinner(ctx, id, {
      metric: 'open_rate',
      confidenceThreshold: 0.95,
      minSampleSize: 100,
    })

    this.logSuccess('autoSelectWinner', ctx, { id })
  }

  /**
   * Manually select winner
   */
  async selectWinner(ctx: TenantContext, id: string, input: SelectWinnerInput): Promise<void> {
    this.logStart('selectWinner', ctx, { id, variantId: input.variantId })

    await winnerSelector.manualSelectWinner(ctx, id, input.variantId)

    this.logSuccess('selectWinner', ctx, { id })
  }

  /**
   * Get campaign metrics
   */
  async getMetrics(ctx: TenantContext, id: string): Promise<CampaignMetrics> {
    this.logStart('getMetrics', ctx, { id })

    const campaign = await this.getById(ctx, id)

    const deliveryRate = campaign.totalSent > 0 ? (campaign.totalDelivered / campaign.totalSent) * 100 : 0
    const openRate = campaign.totalDelivered > 0 ? (campaign.totalOpened / campaign.totalDelivered) * 100 : 0
    const clickRate = campaign.totalDelivered > 0 ? (campaign.totalClicked / campaign.totalDelivered) * 100 : 0
    const conversionRate = campaign.totalDelivered > 0 ? (campaign.totalConverted / campaign.totalDelivered) * 100 : 0
    const unsubscribeRate =
      campaign.totalDelivered > 0 ? (campaign.totalUnsubscribed / campaign.totalDelivered) * 100 : 0

    this.logSuccess('getMetrics', ctx, { id })

    return {
      totalRecipients: campaign.totalRecipients,
      totalSent: campaign.totalSent,
      totalDelivered: campaign.totalDelivered,
      totalBounced: campaign.totalBounced,
      totalOpened: campaign.totalOpened,
      totalClicked: campaign.totalClicked,
      totalConverted: campaign.totalConverted,
      totalUnsubscribed: campaign.totalUnsubscribed,
      deliveryRate,
      openRate,
      clickRate,
      conversionRate,
      unsubscribeRate,
      budgetSpent: Number(campaign.budgetSpent),
    }
  }

  /**
   * List campaign recipients
   */
  async listRecipients(
    ctx: TenantContext,
    id: string,
    query: ListRecipientsQuery
  ): Promise<{
    items: any[]
    pagination: { total: number; page: number; limit: number; pages: number }
  }> {
    this.logStart('listRecipients', ctx, { id })

    const where: any = {
      campaignId: id,
    }

    if (query.status) {
      where.status = query.status
    }

    if (query.variantId) {
      where.variantId = query.variantId
    }

    const total = await this.prisma.marketingHubCampaignRecipient.count({ where })

    const items = await this.prisma.marketingHubCampaignRecipient.findMany({
      where,
      include: {
        contact: {
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      skip: (query.page - 1) * query.limit,
      take: query.limit,
    })

    this.logSuccess('listRecipients', ctx, { id, count: items.length })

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
   * Create batch delivery jobs
   */
  private async createBatchJobs(ctx: TenantContext, campaign: MarketingHubCampaign): Promise<void> {
    const settings = (campaign.settings as any) || {}
    const batchSize = settings.batchSize || 100

    // Get pending recipients
    const recipients = await this.prisma.marketingHubCampaignRecipient.findMany({
      where: {
        campaignId: campaign.id,
        status: 'pending',
      },
      select: { id: true },
    })

    // Split into batches
    const batches: string[][] = []
    for (let i = 0; i < recipients.length; i += batchSize) {
      batches.push(recipients.slice(i, i + batchSize).map((r) => r.id))
    }

    // Create queue jobs for each batch
    for (let i = 0; i < batches.length; i++) {
      await marketingHubQueueService.addNormalPriorityJob(
        'campaign-delivery',
        {
          tenantId: ctx.tenantId,
          branchId: ctx.branchId,
          campaignId: campaign.id,
          batchNumber: i + 1,
          recipientIds: batches[i],
        },
        {
          delay: i * (settings.delayBetweenBatches || 0) * 1000,
        }
      )
    }

    this.logger.info(
      {
        campaignId: campaign.id,
        batchCount: batches.length,
        totalRecipients: recipients.length,
      },
      'Created batch delivery jobs'
    )
  }
}

// Export singleton instance
export const campaignService = new CampaignService()
