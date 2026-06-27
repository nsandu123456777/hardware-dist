/**
 * Inquiry Classification Processor
 * Handles AI classification of inquiries
 */

import type { Job } from 'bullmq'
import { BaseProcessor } from './base.processor.js'
import { aiClassifier } from '../../inquiries/classification/ai-classifier.js'
import { prisma } from '../../../../../config/database.js'
import { logger } from '../../../../../utils/logger.js'
import { QUEUE_NAMES, JOB_TYPES } from '../queue.config.js'
import type { ClassifyInquiryJob, JobResult } from '../queue.types.js'

/**
 * Processor for inquiry classification jobs
 */
export class InquiryClassificationProcessor extends BaseProcessor<ClassifyInquiryJob> {
  constructor() {
    super(QUEUE_NAMES.HIGH_PRIORITY, JOB_TYPES.CLASSIFY_INQUIRY, 5)
  }

  async process(data: ClassifyInquiryJob, job: Job<ClassifyInquiryJob>): Promise<JobResult> {
    const { tenantId, branchId, inquiryId, content, source, metadata } = data

    logger.info(
      {
        tenantId,
        inquiryId,
      },
      'Classifying inquiry'
    )

    // Get inquiry for additional context
    const inquiry = await prisma.marketingHubInquiry.findUnique({
      where: { id: inquiryId },
      include: {
        vehicle: {
          select: { make: true, model: true, year: true },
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

    // Run classification
    const classification = await aiClassifier.classify(
      {
        subject: inquiry.subject ?? undefined,
        message: content,
        source,
        channel: inquiry.channel,
        vehicleInfo: inquiry.vehicle
          ? {
              make: inquiry.vehicle.make ?? undefined,
              model: inquiry.vehicle.model ?? undefined,
              year: inquiry.vehicle.year ?? undefined,
            }
          : undefined,
      },
      { tenantId, branchId }
    )

    // Update inquiry with classification
    await prisma.marketingHubInquiry.update({
      where: { id: inquiryId },
      data: {
        intent: classification.intent,
        sentiment: classification.sentiment,
        urgency: classification.urgency,
        intentConfidence: classification.confidence,
        classificationModel: 'ai-classifier-v1',
        status: 'classified',
      },
    })

    logger.info(
      {
        tenantId,
        inquiryId,
        intent: classification.intent,
        urgency: classification.urgency,
        confidence: classification.confidence,
      },
      'Inquiry classified'
    )

    return {
      success: true,
      data: {
        inquiryId,
        classification,
      },
    }
  }
}

// Export processor instance
export const inquiryClassificationProcessor = new InquiryClassificationProcessor()
