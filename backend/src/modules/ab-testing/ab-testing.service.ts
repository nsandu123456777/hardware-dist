/**
 * A/B Testing Service
 * Core business logic for email campaign A/B testing
 */

import type { FastifyRequest } from 'fastify'
import type { Prisma } from '../../generated/prisma/client.js'
import { prisma } from '../../config/index.js'
import { buildPaginationMeta } from '../../utils/pagination.js'
import { NotFoundError, ForbiddenError, BadRequestError } from '../../utils/errors.js'
import { logger } from '../../utils/logger.js'
import type { CreateABTestInput, UpdateABTestInput, SelectWinnerInput } from './ab-testing.schema.js'
import type { ABTest, ABTestVariant, ABTestResults, ABTestListQuery } from './ab-testing.types.js'
import {
  calculateRate,
  calculateStatisticalSignificance,
  calculateImprovement,
  getMetricValue,
  generateRecommendations,
} from './ab-testing.utils.js'

// =====================================================
// A/B TEST SERVICE
// =====================================================

class ABTestService {
  /**
   * Create a new A/B test
   */
  async create(request: FastifyRequest, input: CreateABTestInput): Promise<ABTest> {
    const tenantId = request.tenant!.id
    const userId = request.userId!

    // Verify campaign exists and belongs to tenant
    const campaign = await prisma.campaign.findFirst({
      where: {
        id: input.campaignId,
        tenantId,
      },
    })

    if (!campaign) {
      throw new NotFoundError('Campaign not found')
    }

    // Check if campaign already has an active test
    const existingTest = await prisma.aBTest.findFirst({
      where: {
        campaignId: input.campaignId,
        status: { in: ['draft', 'running', 'paused'] },
      },
    })

    if (existingTest) {
      throw new BadRequestError('Campaign already has an active A/B test')
    }

    // Create test with variants
    const test = await prisma.aBTest.create({
      data: {
        tenantId,
        campaignId: input.campaignId,
        createdBy: userId,
        name: input.name,
        hypothesis: input.hypothesis,
        primaryMetric: input.primaryMetric,
        secondaryMetrics: input.secondaryMetrics,
        confidenceLevel: input.confidenceLevel,
        durationType: input.durationType,
        durationValue: input.durationValue,
        minSampleSize: input.minSampleSize,
        autoSelectWinner: input.autoSelectWinner,
        sendWinnerToRemaining: input.sendWinnerToRemaining,
        status: 'draft',
        variants: {
          create: input.variants.map((variant, index) => ({
            name: variant.name,
            isControl: index === 0, // First variant is control by default
            percentage: variant.percentage,
            subject: variant.subject,
            previewText: variant.previewText,
            content: variant.content,
          })),
        },
      },
      include: {
        variants: true,
        campaign: {
          select: {
            id: true,
            name: true,
            totalRecipients: true,
          },
        },
      },
    })

    logger.info({ testId: test.id, campaignId: input.campaignId, tenantId }, 'A/B test created')

    return test as unknown as ABTest
  }

  /**
   * Update an A/B test (only allowed in draft status)
   */
  async update(request: FastifyRequest, id: string, input: UpdateABTestInput): Promise<ABTest> {
    const tenantId = request.tenant!.id

    const existing = await prisma.aBTest.findFirst({
      where: { id, tenantId },
    })

    if (!existing) {
      throw new NotFoundError('A/B test not found')
    }

    // Can only update tests in draft status
    if (existing.status !== 'draft') {
      throw new BadRequestError('Can only update tests in draft status')
    }

    const updateData: Prisma.ABTestUpdateInput = {}

    if (input.name !== undefined) updateData.name = input.name
    if (input.hypothesis !== undefined) updateData.hypothesis = input.hypothesis
    if (input.primaryMetric !== undefined) updateData.primaryMetric = input.primaryMetric
    if (input.secondaryMetrics !== undefined) updateData.secondaryMetrics = input.secondaryMetrics
    if (input.confidenceLevel !== undefined) updateData.confidenceLevel = input.confidenceLevel
    if (input.minSampleSize !== undefined) updateData.minSampleSize = input.minSampleSize
    if (input.autoSelectWinner !== undefined) updateData.autoSelectWinner = input.autoSelectWinner
    if (input.sendWinnerToRemaining !== undefined) updateData.sendWinnerToRemaining = input.sendWinnerToRemaining

    const test = await prisma.aBTest.update({
      where: { id },
      data: updateData,
      include: {
        variants: true,
        campaign: {
          select: {
            id: true,
            name: true,
            totalRecipients: true,
          },
        },
      },
    })

    logger.info({ testId: id, tenantId }, 'A/B test updated')

    return test as unknown as ABTest
  }

  /**
   * Get an A/B test by ID
   */
  async getById(request: FastifyRequest, id: string): Promise<ABTest> {
    const tenantId = request.tenant!.id

    const test = await prisma.aBTest.findFirst({
      where: { id, tenantId },
      include: {
        variants: {
          orderBy: { createdAt: 'asc' },
        },
        campaign: {
          select: {
            id: true,
            name: true,
            totalRecipients: true,
          },
        },
      },
    })

    if (!test) {
      throw new NotFoundError('A/B test not found')
    }

    return test as unknown as ABTest
  }

  /**
   * List A/B tests with filtering and pagination
   */
  async list(request: FastifyRequest, query: ABTestListQuery) {
    const tenantId = request.tenant!.id
    const page = query.page || 1
    const limit = Math.min(query.limit || 20, 100)
    const skip = (page - 1) * limit

    const where: Prisma.ABTestWhereInput = { tenantId }

    if (query.campaignId) {
      where.campaignId = query.campaignId
    }

    if (query.status) {
      where.status = query.status
    }

    const [tests, total] = await Promise.all([
      prisma.aBTest.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          variants: {
            orderBy: { createdAt: 'asc' },
          },
          campaign: {
            select: {
              id: true,
              name: true,
              totalRecipients: true,
            },
          },
        },
      }),
      prisma.aBTest.count({ where }),
    ])

    return {
      success: true,
      data: tests,
      meta: buildPaginationMeta(total, { page, limit, sortOrder: 'desc' }),
    }
  }

  /**
   * Delete an A/B test (only allowed in draft status)
   */
  async delete(request: FastifyRequest, id: string): Promise<void> {
    const tenantId = request.tenant!.id

    const test = await prisma.aBTest.findFirst({
      where: { id, tenantId },
    })

    if (!test) {
      throw new NotFoundError('A/B test not found')
    }

    // Can only delete tests in draft status
    if (test.status !== 'draft') {
      throw new BadRequestError('Can only delete tests in draft status')
    }

    await prisma.aBTest.delete({ where: { id } })

    logger.info({ testId: id, tenantId }, 'A/B test deleted')
  }

  /**
   * Start an A/B test
   */
  async start(request: FastifyRequest, id: string): Promise<ABTest> {
    const tenantId = request.tenant!.id

    const test = await prisma.aBTest.findFirst({
      where: { id, tenantId },
      include: { variants: true },
    })

    if (!test) {
      throw new NotFoundError('A/B test not found')
    }

    if (test.status !== 'draft') {
      throw new BadRequestError('Can only start tests in draft status')
    }

    // Validate test has at least 2 variants
    if (test.variants.length < 2) {
      throw new BadRequestError('Test must have at least 2 variants')
    }

    const updated = await prisma.aBTest.update({
      where: { id },
      data: {
        status: 'running',
        startedAt: new Date(),
      },
      include: {
        variants: true,
        campaign: {
          select: {
            id: true,
            name: true,
            totalRecipients: true,
          },
        },
      },
    })

    logger.info({ testId: id, tenantId }, 'A/B test started')

    return updated as unknown as ABTest
  }

  /**
   * Stop an A/B test
   */
  async stop(request: FastifyRequest, id: string): Promise<ABTest> {
    const tenantId = request.tenant!.id

    const test = await prisma.aBTest.findFirst({
      where: { id, tenantId },
    })

    if (!test) {
      throw new NotFoundError('A/B test not found')
    }

    if (test.status !== 'running') {
      throw new BadRequestError('Can only stop running tests')
    }

    const updated = await prisma.aBTest.update({
      where: { id },
      data: {
        status: 'completed',
        completedAt: new Date(),
      },
      include: {
        variants: true,
        campaign: {
          select: {
            id: true,
            name: true,
            totalRecipients: true,
          },
        },
      },
    })

    logger.info({ testId: id, tenantId }, 'A/B test stopped')

    return updated as unknown as ABTest
  }

  /**
   * Select winner for an A/B test
   */
  async selectWinner(request: FastifyRequest, id: string, input: SelectWinnerInput): Promise<ABTest> {
    const tenantId = request.tenant!.id

    const test = await prisma.aBTest.findFirst({
      where: { id, tenantId },
      include: { variants: true },
    })

    if (!test) {
      throw new NotFoundError('A/B test not found')
    }

    // Verify variant belongs to this test
    const variant = test.variants.find((v) => v.id === input.variantId)
    if (!variant) {
      throw new BadRequestError('Variant not found in this test')
    }

    const updated = await prisma.aBTest.update({
      where: { id },
      data: {
        winnerId: input.variantId,
        status: 'completed',
        completedAt: test.completedAt || new Date(),
      },
      include: {
        variants: true,
        campaign: {
          select: {
            id: true,
            name: true,
            totalRecipients: true,
          },
        },
      },
    })

    logger.info({ testId: id, winnerId: input.variantId, tenantId }, 'A/B test winner selected')

    return updated as unknown as ABTest
  }

  /**
   * Get test results with statistical analysis
   */
  async getResults(request: FastifyRequest, id: string): Promise<ABTestResults> {
    const tenantId = request.tenant!.id

    const test = await prisma.aBTest.findFirst({
      where: { id, tenantId },
      include: {
        variants: {
          orderBy: { createdAt: 'asc' },
        },
      },
    })

    if (!test) {
      throw new NotFoundError('A/B test not found')
    }

    const control = test.variants.find((v) => v.isControl)

    // Calculate totals
    const totalSent = test.variants.reduce((sum, v) => sum + v.sent, 0)
    const totalDelivered = test.variants.reduce((sum, v) => sum + v.delivered, 0)

    // Calculate metrics for each variant
    const variants = test.variants.map((variant) => {
      const openRate = calculateRate(variant.opened, variant.delivered)
      const clickRate = calculateRate(variant.clicked, variant.delivered)
      const conversionRate = calculateRate(variant.converted, variant.delivered)

      let confidenceScore: number | undefined
      let isStatisticallySignificant = false
      let improvementOverControl: number | undefined

      if (control && !variant.isControl) {
        const primaryMetric = test.primaryMetric as 'open_rate' | 'click_rate' | 'conversion_rate'
        const result = calculateStatisticalSignificance(
          variant as ABTestVariant,
          control as ABTestVariant,
          primaryMetric,
          Number(test.confidenceLevel)
        )

        confidenceScore = result.confidenceScore
        isStatisticallySignificant = result.isSignificant

        const variantMetricValue = getMetricValue(variant as ABTestVariant, primaryMetric)
        const controlMetricValue = getMetricValue(control as ABTestVariant, primaryMetric)
        improvementOverControl = calculateImprovement(variantMetricValue, controlMetricValue)
      }

      return {
        id: variant.id,
        name: variant.name,
        isControl: variant.isControl,
        sent: variant.sent,
        delivered: variant.delivered,
        opened: variant.opened,
        clicked: variant.clicked,
        converted: variant.converted,
        openRate,
        clickRate,
        conversionRate,
        confidenceScore,
        isStatisticallySignificant,
        improvementOverControl,
      }
    })

    // Determine winner
    let winner: ABTestResults['winner'] = null
    if (test.winnerId) {
      const winningVariant = variants.find((v) => v.id === test.winnerId)
      if (winningVariant) {
        const primaryMetric = test.primaryMetric as 'open_rate' | 'click_rate' | 'conversion_rate'
        const value =
          primaryMetric === 'open_rate'
            ? winningVariant.openRate
            : primaryMetric === 'click_rate'
              ? winningVariant.clickRate
              : winningVariant.conversionRate

        winner = {
          variantId: winningVariant.id,
          variantName: winningVariant.name,
          criteria: test.primaryMetric,
          value,
          confidence: winningVariant.confidenceScore || 0,
        }
      }
    }

    // Generate recommendations
    const recommendations = generateRecommendations(
      test.variants as ABTestVariant[],
      test.primaryMetric,
      Number(test.confidenceLevel),
      test.minSampleSize || undefined
    )

    return {
      testId: test.id,
      status: test.status as 'draft' | 'running' | 'paused' | 'completed',
      totalSent,
      totalDelivered,
      variants,
      winner,
      recommendations,
    }
  }

  /**
   * Send winning variant to remaining recipients who haven't received the campaign yet
   * This is useful when a clear winner emerges early in an A/B test
   */
  async sendWinnerToRemaining(request: FastifyRequest, id: string): Promise<{ queuedRecipients: number }> {
    const tenantId = request.tenant!.id

    const test = await prisma.aBTest.findFirst({
      where: { id, tenantId },
      include: {
        variants: true,
        campaign: true,
      },
    })

    if (!test) {
      throw new NotFoundError('A/B test not found')
    }

    if (!test.winnerId) {
      throw new BadRequestError('No winner has been selected for this test')
    }

    const winningVariant = test.variants.find((v) => v.id === test.winnerId)
    if (!winningVariant) {
      throw new BadRequestError('Winning variant not found')
    }

    // Get contact IDs who have already received the campaign
    const sentContactIds = await prisma.campaignSend.findMany({
      where: { campaignId: test.campaignId },
      select: { contactId: true },
    })

    const sentContactIdSet = new Set(sentContactIds.map((s) => s.contactId))

    // Get all eligible recipients for the campaign (same logic as initial execution)
    const campaign = test.campaign
    const segmentation = campaign.segmentation as Record<string, unknown> | null

    // Build recipient query
    const where: Record<string, unknown> = {
      tenantId,
      email: { not: null },
      emailVerified: true,
    }

    // Apply segmentation filters if present
    if (segmentation) {
      if ((segmentation.lifecycleStage as string[] | undefined)?.length) {
        where.lifecycleStage = { in: segmentation.lifecycleStage }
      }
      if ((segmentation.tags as string[] | undefined)?.length) {
        where.tags = { hasSome: segmentation.tags }
      }
    }

    const allEligibleContacts = await prisma.contact.findMany({
      where,
      select: { id: true, email: true, firstName: true, lastName: true },
    })

    // Filter out contacts who have already received the campaign
    const remainingContacts = allEligibleContacts.filter((c) => !sentContactIdSet.has(c.id) && c.email)

    if (remainingContacts.length === 0) {
      return { queuedRecipients: 0 }
    }

    // Fetch tenant for email settings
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

    // Determine from email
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

    // Queue remaining recipients with the winning variant only
    const { queueCampaign } = await import('../../jobs/email/campaign-queue-service.js')
    await queueCampaign({
      campaignId: test.campaignId,
      templateId: campaign.templateId,
      tenantId,
      recipients: remainingContacts.map((c) => ({
        contactId: c.id,
        email: c.email!,
        firstName: c.firstName,
        lastName: c.lastName,
      })),
      fromEmail,
      configSetName,
      tenantName: tenant?.name,
      abTest: {
        id: test.id,
        variants: [
          {
            id: winningVariant.id,
            name: winningVariant.name,
            percentage: 100, // Force 100% to winning variant
            subject: winningVariant.subject,
            previewText: winningVariant.previewText,
            content: winningVariant.content,
          },
        ],
      },
    })

    // Update campaign status back to sending
    await prisma.campaign.update({
      where: { id: test.campaignId },
      data: { status: 'sending' },
    })

    logger.info(
      {
        testId: id,
        campaignId: test.campaignId,
        winnerId: test.winnerId,
        remainingRecipients: remainingContacts.length,
      },
      'Sending winning variant to remaining recipients'
    )

    return { queuedRecipients: remainingContacts.length }
  }
}

// Export service instance
export const abTestService = new ABTestService()
