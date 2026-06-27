/**
 * Inquiry Response Processor
 * Handles auto-response generation for inquiries
 */

import type { Job } from 'bullmq'
import { BaseProcessor } from './base.processor.js'
import { autoResponder } from '../../inquiries/response/auto-responder.js'
import { prisma } from '../../../../../config/database.js'
import { logger } from '../../../../../utils/logger.js'
import { QUEUE_NAMES, JOB_TYPES } from '../queue.config.js'
import type { GenerateAutoResponseJob, JobResult } from '../queue.types.js'
import type { ClassificationResult } from '../../inquiries/inquiry.schema.js'

/**
 * Processor for auto-response generation jobs
 */
export class InquiryResponseProcessor extends BaseProcessor<GenerateAutoResponseJob> {
  constructor() {
    super(QUEUE_NAMES.HIGH_PRIORITY, JOB_TYPES.GENERATE_AUTO_RESPONSE, 5)
  }

  async process(data: GenerateAutoResponseJob, job: Job<GenerateAutoResponseJob>): Promise<JobResult> {
    const { tenantId, branchId, inquiryId, classification } = data

    logger.info(
      {
        tenantId,
        inquiryId,
      },
      'Generating auto-response'
    )

    // Get inquiry with full details
    const inquiry = await prisma.marketingHubInquiry.findUnique({
      where: { id: inquiryId },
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

    // Get contact email
    const contactEmail = inquiry.contactEmail

    if (!contactEmail) {
      logger.warn(
        {
          tenantId,
          inquiryId,
        },
        'No contact email for auto-response'
      )

      return {
        success: true,
        data: {
          inquiryId,
          skipped: true,
          reason: 'No contact email',
        },
      }
    }

    // Get classification from job or build from inquiry fields
    const classificationResult = classification
      ? ({
          intent: classification.intent,
          sentiment: classification.sentiment,
          urgency: classification.urgency,
          confidence: 0.8,
        } as ClassificationResult)
      : inquiry.intent
        ? ({
            intent: inquiry.intent,
            sentiment: (inquiry.sentiment || 'neutral') as 'positive' | 'neutral' | 'negative',
            urgency: (inquiry.urgency || 'medium') as 'low' | 'medium' | 'high' | 'critical',
            confidence: inquiry.intentConfidence || 0.8,
          } as ClassificationResult)
        : null

    if (!classificationResult) {
      return {
        success: false,
        error: {
          code: 'NO_CLASSIFICATION',
          message: 'Inquiry must be classified before generating response',
        },
      }
    }

    // Generate response
    const result = await autoResponder.generateResponse(
      {
        inquiryId,
        classification: classificationResult,
        contactEmail,
        contactName: inquiry.contactName || undefined,
        vehicleInfo: inquiry.vehicleInterest ? (inquiry.vehicleInterest as any) : undefined,
        message: inquiry.message,
      },
      { tenantId, branchId }
    )

    logger.info(
      {
        tenantId,
        inquiryId,
        responseType: result.responseType,
        requiresApproval: result.requiresApproval,
        sent: result.sent,
      },
      'Auto-response generated'
    )

    return {
      success: result.success,
      data: {
        inquiryId,
        responseId: result.responseId,
        responseType: result.responseType,
        requiresApproval: result.requiresApproval,
        sent: result.sent,
      },
      error: result.error
        ? {
            code: 'RESPONSE_GENERATION_FAILED',
            message: result.error,
          }
        : undefined,
    }
  }
}

// Export processor instance
export const inquiryResponseProcessor = new InquiryResponseProcessor()
