/**
 * Inquiry Routing Processor
 * Handles routing of classified inquiries
 */

import type { Job } from 'bullmq'
import { BaseProcessor } from './base.processor.js'
import { inquiryRouter } from '../../inquiries/routing/router.js'
import { prisma } from '../../../../../config/database.js'
import { logger } from '../../../../../utils/logger.js'
import { QUEUE_NAMES, JOB_TYPES } from '../queue.config.js'
import type { TenantJobData, JobResult } from '../queue.types.js'
import type { ClassificationResult, InquiryIntent } from '../../inquiries/inquiry.schema.js'

export interface RouteInquiryJobData extends TenantJobData {
  inquiryId: string
}

/**
 * Processor for inquiry routing jobs
 */
export class InquiryRoutingProcessor extends BaseProcessor<RouteInquiryJobData> {
  constructor() {
    super(QUEUE_NAMES.HIGH_PRIORITY, JOB_TYPES.CLASSIFY_INQUIRY, 5)
  }

  async process(data: RouteInquiryJobData, job: Job<RouteInquiryJobData>): Promise<JobResult> {
    const { tenantId, branchId, inquiryId } = data

    logger.info(
      {
        tenantId,
        inquiryId,
      },
      'Routing inquiry'
    )

    // Get inquiry with classification
    const inquiry = await prisma.marketingHubInquiry.findUnique({
      where: { id: inquiryId },
      include: {
        vehicle: {
          select: { make: true, model: true },
        },
      },
    })

    if (!inquiry) {
      return {
        success: false,
        error: {
          code: 'INQUIRY_NOT_FOUND',
          message: `Inquiry ${inquiryId} not found`,
        },
      }
    }

    if (!inquiry.intent) {
      return {
        success: false,
        error: {
          code: 'NOT_CLASSIFIED',
          message: 'Inquiry must be classified before routing',
        },
      }
    }

    // Build classification from inquiry fields
    const classification: ClassificationResult = {
      intent: inquiry.intent as InquiryIntent,
      sentiment: (inquiry.sentiment || 'neutral') as 'positive' | 'neutral' | 'negative',
      urgency: (inquiry.urgency || 'medium') as 'low' | 'medium' | 'high' | 'critical',
      confidence: inquiry.intentConfidence || 0.8,
    }

    // Route the inquiry
    const result = await inquiryRouter.route(
      {
        inquiryId,
        classification,
        vehicleInfo: inquiry.vehicle
          ? {
              make: inquiry.vehicle.make ?? undefined,
              model: inquiry.vehicle.model ?? undefined,
            }
          : undefined,
        receivedAt: inquiry.createdAt,
      },
      { tenantId, branchId }
    )

    logger.info(
      {
        tenantId,
        inquiryId,
        assignedToId: result.assignedToId,
        method: result.routingMethod,
      },
      'Inquiry routed'
    )

    return {
      success: result.success,
      data: {
        inquiryId,
        assignedToId: result.assignedToId,
        assignedToName: result.assignedToName,
        routingMethod: result.routingMethod,
        ruleName: result.ruleName,
      },
    }
  }
}

// Export processor instance
export const inquiryRoutingProcessor = new InquiryRoutingProcessor()
