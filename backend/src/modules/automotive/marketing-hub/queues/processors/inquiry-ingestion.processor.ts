/**
 * Inquiry Ingestion Processor
 * Handles incoming inquiry webhooks via queue
 */

import type { Job } from 'bullmq'
import { BaseProcessor } from './base.processor.js'
import { webhookHandler } from '../../inquiries/ingestion/webhook.handler.js'
import { logger } from '../../../../../utils/logger.js'
import type { TenantJobData, JobResult } from '../queue.types.js'
import type { NormalizedInquiry } from '../../inquiries/ingestion/normalizer.js'

export interface IngestInquiryJobData extends TenantJobData {
  normalizedInquiry: NormalizedInquiry
}

/**
 * Processor for inquiry ingestion jobs
 */
export class InquiryIngestionProcessor extends BaseProcessor<IngestInquiryJobData> {
  constructor() {
    super('marketing-hub:inquiry', 'ingest-inquiry', 5)
  }

  async process(data: IngestInquiryJobData, job: Job<IngestInquiryJobData>): Promise<JobResult> {
    const { tenantId, branchId, normalizedInquiry } = data

    logger.info(
      {
        tenantId,
        source: normalizedInquiry.source,
        externalId: normalizedInquiry.externalId,
      },
      'Processing inquiry ingestion'
    )

    const result = await webhookHandler.processInquiry(normalizedInquiry, { tenantId, branchId })

    if (!result.success) {
      return {
        success: false,
        error: {
          code: 'INGESTION_FAILED',
          message: result.message || 'Failed to process inquiry',
        },
      }
    }

    return {
      success: true,
      data: {
        inquiryId: result.inquiryId,
        status: result.status,
      },
    }
  }
}

// Export processor instance
export const inquiryIngestionProcessor = new InquiryIngestionProcessor()
