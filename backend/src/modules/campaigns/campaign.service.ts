import type { FastifyRequest } from 'fastify'
import { prisma } from '../../config/index.js'
import { buildPaginationMeta } from '../../utils/pagination.js'
import { NotFoundError, ForbiddenError, BadRequestError } from '../../utils/errors.js'
import { logger } from '../../utils/logger.js'
import type { CampaignSegmentation, CampaignStats, CampaignProgress } from './campaign.types.js'
import type { CreateCampaignInput, UpdateCampaignInput } from './campaign.schema.js'

/**
 * Build access filter for campaigns based on branch/department scoping
 */
function buildCampaignAccessFilter(request: FastifyRequest) {
  if (!request.tenantUser) {
    return { id: '__NONE__' }
  }

  const { effectiveCorporate, branchIds, branchPositions } = request.tenantUser
  const tenantId = request.tenant!.id

  if (effectiveCorporate) {
    return { tenantId }
  }

  const orConditions: any[] = [{ branchId: null, departmentId: null }]

  if (branchIds.length > 0) {
    orConditions.push({
      branchId: branchIds.length === 1 ? branchIds[0] : { in: branchIds },
      departmentId: null,
    })
  }

  if (branchPositions.length > 0) {
    orConditions.push(
      ...branchPositions.map((p) => ({
        branchId: p.branchId,
        departmentId: p.departmentId,
      }))
    )
  }

  return { tenantId, OR: orConditions }
}

/**
 * Calculate recipients based on segmentation criteria
 */
async function calculateRecipients(
  tenantId: string,
  segmentation?: CampaignSegmentation,
  branchId?: string,
  departmentId?: string
): Promise<string[]> {
  const where: any = {
    tenantId,
    email: { not: null },
    doNotEmail: false,
  }

  // Apply branch/department filtering
  // Note: Vehicle model only has branchId (not departmentId), so vehicle filter only uses branchId
  if (departmentId && branchId) {
    // Department scope: find contacts with deals at this branch+department OR vehicles at this branch
    where.OR = [
      {
        deals: {
          some: {
            branchId,
            departmentId,
          },
        },
      },
      {
        purchasedVehicles: {
          some: {
            branchId,
          },
        },
      },
    ]
  } else if (branchId) {
    // Branch scope: find contacts with deals/vehicles at this branch
    where.OR = [
      {
        deals: {
          some: { branchId },
        },
      },
      {
        purchasedVehicles: {
          some: { branchId },
        },
      },
    ]
  }

  if (segmentation) {
    if (segmentation.vehicleMake || segmentation.vehicleModel) {
      const vehicleWhere: any = {}

      // Use case-insensitive matching for make/model
      if (segmentation.vehicleMake) {
        vehicleWhere.make = { in: segmentation.vehicleMake, mode: 'insensitive' }
      }
      if (segmentation.vehicleModel) {
        vehicleWhere.model = { in: segmentation.vehicleModel, mode: 'insensitive' }
      }

      if (segmentation.vehicleYearMin || segmentation.vehicleYearMax) {
        vehicleWhere.year = {}
        if (segmentation.vehicleYearMin) vehicleWhere.year.gte = segmentation.vehicleYearMin
        if (segmentation.vehicleYearMax) vehicleWhere.year.lte = segmentation.vehicleYearMax
      }

      if (segmentation.mileageMin || segmentation.mileageMax) {
        vehicleWhere.mileage = {}
        if (segmentation.mileageMin) vehicleWhere.mileage.gte = segmentation.mileageMin
        if (segmentation.mileageMax) vehicleWhere.mileage.lte = segmentation.mileageMax
      }

      where.purchasedVehicles = { some: vehicleWhere }
    }

    if (segmentation.lifecycleStage) {
      where.lifecycleStage = { in: segmentation.lifecycleStage }
    }

    if (segmentation.tags?.length) {
      where.tags = { hasSome: segmentation.tags }
    }

    if (segmentation.branchIds?.length) {
      where.OR = [
        { deals: { some: { branchId: { in: segmentation.branchIds } } } },
        { purchasedVehicles: { some: { branchId: { in: segmentation.branchIds } } } },
      ]
    }

    // Filter by vehicle sold date (when customer purchased the vehicle)
    if (segmentation.purchaseDateAfter || segmentation.purchaseDateBefore) {
      const dateFilter: any = {}
      if (segmentation.purchaseDateAfter) dateFilter.gte = new Date(segmentation.purchaseDateAfter)
      if (segmentation.purchaseDateBefore) dateFilter.lte = new Date(segmentation.purchaseDateBefore)

      where.purchasedVehicles = {
        some: {
          ...where.purchasedVehicles?.some,
          soldDate: dateFilter,
        },
      }
    }

    // TODO: Implement lastServiceDaysAgo filter when Service module is built
    // This will filter contacts whose last service appointment was X days ago
    // Requires: ServiceAppointment model with contactId and completedAt fields
    // if (segmentation.lastServiceDaysAgo) {
    //   const cutoffDate = new Date();
    //   cutoffDate.setDate(cutoffDate.getDate() - segmentation.lastServiceDaysAgo);
    //   where.serviceAppointments = {
    //     some: { completedAt: { lte: cutoffDate } },
    //     none: { completedAt: { gt: cutoffDate } },
    //   };
    // }
  }

  const contacts = await prisma.contact.findMany({
    where,
    select: { id: true },
  })

  return contacts.map((c) => c.id)
}

function calculateStats(campaign: any): CampaignStats {
  const total = campaign.totalRecipients || 0
  const calcRate = (count: number) => (total > 0 ? count / total : 0)

  return {
    totalRecipients: total,
    sentCount: campaign.sentCount || 0,
    deliveredCount: campaign.deliveredCount || 0,
    openedCount: campaign.openedCount || 0,
    clickedCount: campaign.clickedCount || 0,
    bouncedCount: campaign.bouncedCount || 0,
    complainedCount: campaign.complainedCount || 0,
    failedCount: campaign.failedCount || 0,
    openRate: calcRate(campaign.openedCount || 0),
    clickRate: calcRate(campaign.clickedCount || 0),
    bounceRate: calcRate(campaign.bouncedCount || 0),
    complaintRate: calcRate(campaign.complainedCount || 0),
  }
}

class CampaignService {
  async create(request: FastifyRequest, input: CreateCampaignInput): Promise<any> {
    const tenantId = request.tenant!.id
    const userId = request.userId!
    const channels = input.channels || ['email']
    const hasEmailChannel = channels.includes('email')
    const hasSocialChannels = channels.includes('facebook') || channels.includes('instagram')

    // Validate email template if email channel is selected
    if (hasEmailChannel && input.templateId) {
      const template = await prisma.emailTemplate.findFirst({
        where: { id: input.templateId, tenantId, isActive: true },
      })

      if (!template) {
        throw new NotFoundError('Email template not found or inactive')
      }
    }

    // Validate social accounts if social channels are selected
    if (hasSocialChannels && input.socialContent) {
      const accountIds = [input.socialContent.facebook?.accountId, input.socialContent.instagram?.accountId].filter(
        Boolean
      ) as string[]

      if (accountIds.length > 0) {
        const accounts = await prisma.socialMediaAccount.findMany({
          where: { id: { in: accountIds }, tenantId, isActive: true },
        })

        if (accounts.length !== accountIds.length) {
          throw new NotFoundError('One or more social media accounts not found or inactive')
        }
      }
    }

    const isCorporate = request.tenantUser?.effectiveCorporate

    if (input.branchId && !isCorporate && !request.tenantUser?.branchIds.includes(input.branchId)) {
      throw new ForbiddenError('You do not have access to this branch')
    }

    if (input.departmentId && input.branchId && !isCorporate) {
      const hasAccess = request.tenantUser?.branchPositions.some(
        (p) => p.branchId === input.branchId && p.departmentId === input.departmentId
      )
      if (!hasAccess) {
        throw new ForbiddenError('You do not have access to this department at this branch')
      }
    }

    // Calculate recipients only if email channel is selected
    let totalRecipients = 0
    if (hasEmailChannel) {
      const recipientIds = await calculateRecipients(tenantId, input.segmentation, input.branchId, input.departmentId)
      if (!recipientIds.length) {
        throw new BadRequestError('No recipients match the segmentation criteria')
      }
      totalRecipients = recipientIds.length
    }

    const campaign = await prisma.campaign.create({
      data: {
        tenantId,
        createdBy: userId,
        templateId: hasEmailChannel ? input.templateId : null,
        name: input.name,
        description: input.description,
        type: input.type,
        channels,
        socialContent: input.socialContent || undefined,
        metadata: input.metadata || {},
        segmentation: hasEmailChannel ? input.segmentation || {} : {},
        branchId: input.branchId,
        departmentId: input.departmentId,
        scheduledFor: input.scheduledFor,
        totalRecipients,
        status: 'draft',
      },
      include: {
        template: true,
        branch: true,
        department: true,
      },
    })

    logger.info({ campaignId: campaign.id, tenantId, recipients: totalRecipients, channels }, 'Campaign created')

    return campaign
  }

  async update(request: FastifyRequest, id: string, input: UpdateCampaignInput): Promise<any> {
    const accessFilter = buildCampaignAccessFilter(request)

    const existing = await prisma.campaign.findFirst({
      where: { id, ...accessFilter },
    })

    if (!existing) {
      throw new NotFoundError('Campaign not found')
    }

    // Prevent editing campaigns that are sending or completed
    if (['sending', 'completed'].includes(existing.status)) {
      throw new BadRequestError('Cannot edit campaign that is sending or completed')
    }

    if (input.templateId) {
      const template = await prisma.emailTemplate.findFirst({
        where: { id: input.templateId, tenantId: request.tenant!.id, isActive: true },
      })

      if (!template) {
        throw new NotFoundError('Email template not found or inactive')
      }
    }

    let totalRecipients = existing.totalRecipients
    if (input.segmentation) {
      const recipientIds = await calculateRecipients(
        request.tenant!.id,
        input.segmentation,
        existing.branchId || undefined,
        existing.departmentId || undefined
      )
      totalRecipients = recipientIds.length

      if (!totalRecipients) {
        throw new BadRequestError('No recipients match the new segmentation criteria')
      }
    }

    const campaign = await prisma.campaign.update({
      where: { id },
      data: {
        name: input.name,
        description: input.description,
        templateId: input.templateId,
        segmentation: input.segmentation,
        scheduledFor: input.scheduledFor,
        status: input.status,
        totalRecipients,
      },
      include: {
        template: true,
        branch: true,
        department: true,
      },
    })

    logger.info({ campaignId: campaign.id, tenantId: request.tenant!.id }, 'Campaign updated')

    return campaign
  }

  async getById(request: FastifyRequest, id: string): Promise<any> {
    const accessFilter = buildCampaignAccessFilter(request)

    const campaign = await prisma.campaign.findFirst({
      where: { id, ...accessFilter },
      include: {
        template: true,
        branch: true,
        department: true,
      },
    })

    if (!campaign) {
      throw new NotFoundError('Campaign not found')
    }

    return campaign
  }

  async list(
    request: FastifyRequest,
    query: {
      page?: number
      limit?: number
      search?: string
      status?: string
      type?: string
      branchId?: string
      departmentId?: string
    }
  ): Promise<any> {
    const page = query.page || 1
    const limit = Math.min(query.limit || 20, 100)
    const skip = (page - 1) * limit

    const accessFilter = buildCampaignAccessFilter(request)

    const where: any = { ...accessFilter }

    if (query.search) {
      where.OR = [
        { name: { contains: query.search, mode: 'insensitive' } },
        { description: { contains: query.search, mode: 'insensitive' } },
      ]
    }

    if (query.status) {
      where.status = query.status
    }

    if (query.type) {
      where.type = query.type
    }

    if (query.branchId) {
      where.branchId = query.branchId
    }

    if (query.departmentId) {
      where.departmentId = query.departmentId
    }

    const [campaigns, total] = await Promise.all([
      prisma.campaign.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ scheduledFor: 'asc' }, { createdAt: 'desc' }],
        include: {
          template: {
            select: {
              id: true,
              name: true,
              subject: true,
            },
          },
          branch: true,
          department: true,
        },
      }),
      prisma.campaign.count({ where }),
    ])

    return {
      data: campaigns,
      meta: buildPaginationMeta(total, { page, limit, sortOrder: 'desc' }),
    }
  }

  async delete(request: FastifyRequest, id: string): Promise<void> {
    const accessFilter = buildCampaignAccessFilter(request)

    const campaign = await prisma.campaign.findFirst({
      where: { id, ...accessFilter },
    })

    if (!campaign) {
      throw new NotFoundError('Campaign not found')
    }

    if (campaign.status === 'sending') {
      throw new BadRequestError('Cannot delete campaign that is currently sending')
    }

    await prisma.campaign.delete({ where: { id } })

    logger.info({ campaignId: id, tenantId: request.tenant!.id }, 'Campaign deleted')
  }

  async getStats(request: FastifyRequest, id: string): Promise<CampaignStats> {
    const campaign = await this.getById(request, id)
    return calculateStats(campaign)
  }

  async getProgress(request: FastifyRequest, id: string): Promise<CampaignProgress> {
    const campaign = await this.getById(request, id)

    // Get queue-level progress if campaign is actively sending
    let queueProgress: { totalBatches: number; completedBatches: number; batchProgress: number } | null = null

    if (campaign.status === 'sending') {
      try {
        const { getCampaignProgress } = await import('../../jobs/email/campaign-queue-service.js')
        const progress = await getCampaignProgress(id)
        if (progress) {
          queueProgress = {
            totalBatches: progress.totalBatches,
            completedBatches: progress.completedBatches,
            batchProgress: progress.progress,
          }
        }
      } catch (error) {
        // Queue might not be available (e.g., Redis down)
        logger.warn({ campaignId: id, error }, 'Could not get queue progress')
      }
    }

    // Calculate email progress from database (updated incrementally by workers)
    const emailProgress =
      campaign.totalRecipients > 0 ? Math.round((campaign.sentCount / campaign.totalRecipients) * 100) : 0

    return {
      status: campaign.status,
      totalBatches: queueProgress?.totalBatches ?? 0,
      completedBatches: queueProgress?.completedBatches ?? 0,
      batchProgress: queueProgress?.batchProgress ?? (campaign.status === 'completed' ? 100 : 0),
      sentCount: campaign.sentCount,
      totalRecipients: campaign.totalRecipients,
      emailProgress,
    }
  }

  async pause(request: FastifyRequest, id: string): Promise<any> {
    const campaign = await this.getById(request, id)

    if (campaign.status !== 'sending') {
      throw new BadRequestError('Can only pause campaigns that are sending')
    }

    const updated = await prisma.campaign.update({
      where: { id },
      data: { status: 'paused' },
      include: {
        template: true,
        branch: true,
        department: true,
      },
    })

    logger.info({ campaignId: id, tenantId: request.tenant!.id }, 'Campaign paused')

    return updated
  }

  async resume(request: FastifyRequest, id: string): Promise<any> {
    const campaign = await this.getById(request, id)

    if (campaign.status !== 'paused') {
      throw new BadRequestError('Can only resume campaigns that are paused')
    }

    const updated = await prisma.campaign.update({
      where: { id },
      data: { status: 'sending' },
      include: {
        template: true,
        branch: true,
        department: true,
      },
    })

    logger.info({ campaignId: id, tenantId: request.tenant!.id }, 'Campaign resumed')

    return updated
  }

  async execute(request: FastifyRequest, id: string, options?: { forcedVariantId?: string }): Promise<any> {
    const tenantId = request.tenant!.id
    const userId = request.userId!
    const campaign = await this.getById(request, id)

    if (!['draft', 'scheduled'].includes(campaign.status)) {
      throw new BadRequestError('Can only execute draft or scheduled campaigns')
    }

    const channels = (campaign.channels as string[]) || ['email']
    const hasEmailChannel = channels.includes('email')
    const hasSocialChannels = channels.includes('facebook') || channels.includes('instagram')
    const socialContent = campaign.socialContent as {
      facebook?: { caption: string; imageUrl?: string; linkUrl?: string; accountId: string }
      instagram?: { caption: string; imageUrl?: string; linkUrl?: string; accountId: string }
    } | null

    let emailRecipientCount = 0

    // Handle email channel
    if (hasEmailChannel) {
      const recipientIds = await calculateRecipients(
        tenantId,
        campaign.segmentation as CampaignSegmentation | undefined,
        campaign.branchId || undefined,
        campaign.departmentId || undefined
      )

      if (!recipientIds.length) {
        throw new BadRequestError('No recipients found for this campaign')
      }

      const contacts = await prisma.contact.findMany({
        where: { id: { in: recipientIds }, email: { not: null } },
        select: { id: true, email: true, firstName: true, lastName: true },
      })

      emailRecipientCount = contacts.length

      // Check for active A/B test linked to this campaign
      const activeABTest = await prisma.aBTest.findFirst({
        where: {
          campaignId: id,
          status: { in: ['draft', 'running'] },
        },
        include: {
          variants: {
            orderBy: { createdAt: 'asc' },
          },
        },
      })

      // If A/B test exists and is in draft, auto-start it when campaign executes
      if (activeABTest && activeABTest.status === 'draft') {
        await prisma.aBTest.update({
          where: { id: activeABTest.id },
          data: {
            status: 'running',
            startedAt: new Date(),
          },
        })
        logger.info({ testId: activeABTest.id, campaignId: id }, 'A/B test auto-started with campaign execution')
      }

      // Fetch tenant for global settings
      const tenant = await prisma.tenant.findUnique({
        where: { id: tenantId },
        select: { name: true, settings: true },
      })

      // Fetch branch if campaign is branch-specific
      let branch: { email: string | null; settings: unknown } | null = null
      if (campaign.branchId) {
        branch = await prisma.branch.findUnique({
          where: { id: campaign.branchId },
          select: { email: true, settings: true },
        })
      }

      const branchSettings = branch?.settings as Record<string, unknown> | null
      const tenantSettings = tenant?.settings as Record<string, unknown> | null

      const fromEmail =
        (branchSettings?.campaignFromEmail as string) ||
        branch?.email ||
        (tenantSettings?.campaignFromEmail as string) ||
        (tenantSettings?.defaultFromEmail as string) ||
        process.env.AWS_SES_FROM_EMAIL ||
        'noreply@zorah.app'

      const configSetName = process.env.AWS_SES_CONFIG_SET || 'zorah-campaigns'

      // Prepare A/B test data
      let abTestData:
        | {
            id: string
            variants: Array<{
              id: string
              name: string
              percentage: number
              subject: string | null
              previewText: string | null
              content: string | null
            }>
          }
        | undefined

      if (options?.forcedVariantId && activeABTest) {
        const forcedVariant = activeABTest.variants.find((v) => v.id === options.forcedVariantId)
        if (forcedVariant) {
          abTestData = {
            id: activeABTest.id,
            variants: [
              {
                id: forcedVariant.id,
                name: forcedVariant.name,
                percentage: 100,
                subject: forcedVariant.subject,
                previewText: forcedVariant.previewText,
                content: forcedVariant.content,
              },
            ],
          }
        }
      } else if (activeABTest) {
        abTestData = {
          id: activeABTest.id,
          variants: activeABTest.variants.map((v) => ({
            id: v.id,
            name: v.name,
            percentage: v.percentage,
            subject: v.subject,
            previewText: v.previewText,
            content: v.content,
          })),
        }
      }

      const { queueCampaign } = await import('../../jobs/email/campaign-queue-service.js')
      await queueCampaign({
        campaignId: id,
        templateId: campaign.templateId,
        tenantId,
        recipients: contacts.map((c) => ({
          contactId: c.id,
          email: c.email!,
          firstName: c.firstName,
          lastName: c.lastName,
        })),
        fromEmail,
        configSetName,
        tenantName: tenant?.name,
        abTest: abTestData,
      })

      logger.info(
        {
          campaignId: id,
          tenantId,
          recipients: contacts.length,
          abTestId: activeABTest?.id,
          variantCount: abTestData?.variants.length,
        },
        'Email campaign execution queued'
      )
    }

    // Handle social channels
    if (hasSocialChannels && socialContent) {
      const { SocialService } = await import('../automotive/marketing-hub/integrations/social/social.service.js')
      const socialService = new SocialService()
      const ctx = { tenantId, userId, branchId: campaign.branchId || undefined }

      // Post to Facebook
      if (channels.includes('facebook') && socialContent.facebook) {
        try {
          const fbContent = socialContent.facebook
          const post = await socialService.createPost(ctx, {
            accountId: fbContent.accountId,
            content: fbContent.caption,
            imageUrl: fbContent.imageUrl,
            linkUrl: fbContent.linkUrl,
          })

          // Link post to campaign
          await prisma.socialPost.update({
            where: { id: post.id },
            data: { mainCampaignId: id },
          })

          // Immediately publish
          await socialService.publishPost(ctx, post.id)

          logger.info({ campaignId: id, postId: post.id }, 'Facebook post published from campaign')
        } catch (error) {
          logger.error({ campaignId: id, error }, 'Failed to publish Facebook post from campaign')
          // Don't fail the entire campaign if social posting fails
        }
      }

      // Post to Instagram
      if (channels.includes('instagram') && socialContent.instagram) {
        try {
          const igContent = socialContent.instagram
          const post = await socialService.createPost(ctx, {
            accountId: igContent.accountId,
            content: igContent.caption,
            imageUrl: igContent.imageUrl,
            linkUrl: igContent.linkUrl,
          })

          // Link post to campaign
          await prisma.socialPost.update({
            where: { id: post.id },
            data: { mainCampaignId: id },
          })

          // Immediately publish
          await socialService.publishPost(ctx, post.id)

          logger.info({ campaignId: id, postId: post.id }, 'Instagram post published from campaign')
        } catch (error) {
          logger.error({ campaignId: id, error }, 'Failed to publish Instagram post from campaign')
          // Don't fail the entire campaign if social posting fails
        }
      }
    }

    // Update campaign status
    // If only social channels, mark as completed immediately
    // If has email, mark as sending (email queue will mark as completed)
    const newStatus = hasEmailChannel ? 'sending' : 'completed'

    const updated = await prisma.campaign.update({
      where: { id },
      data: {
        status: newStatus,
        totalRecipients: emailRecipientCount,
        ...(newStatus === 'completed' ? { completedAt: new Date() } : {}),
      },
      include: { template: true, branch: true, department: true },
    })

    logger.info(
      {
        campaignId: id,
        tenantId,
        channels,
        emailRecipients: emailRecipientCount,
      },
      'Campaign execution completed'
    )

    return updated
  }

  /**
   * Preview recipient count based on segmentation criteria
   * Used by frontend to show estimated audience size before campaign creation
   */
  async previewRecipients(
    request: FastifyRequest,
    input: {
      segmentation?: CampaignSegmentation
      branchId?: string
      departmentId?: string
    }
  ): Promise<{ count: number; sample: Array<{ id: string; email: string; firstName: string; lastName: string }> }> {
    const tenantId = request.tenant!.id
    const { segmentation, branchId, departmentId } = input

    // Use existing calculateRecipients function for consistency
    const recipientIds = await calculateRecipients(tenantId, segmentation, branchId, departmentId)

    // Get a sample of contacts (max 5) for preview
    const sampleContacts =
      recipientIds.length > 0
        ? await prisma.contact.findMany({
            where: { id: { in: recipientIds.slice(0, 5) } },
            select: { id: true, email: true, firstName: true, lastName: true },
          })
        : []

    return {
      count: recipientIds.length,
      sample: sampleContacts.map((c) => ({
        id: c.id,
        email: c.email || '',
        firstName: c.firstName,
        lastName: c.lastName,
      })),
    }
  }
}

export default new CampaignService()
