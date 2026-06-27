/**
 * Deal Converter
 * Convert qualified inquiries to CRM deals
 */

import { prisma } from '../../../../../config/database.js'
import { logger } from '../../../../../utils/logger.js'
import { metricsService } from '../../observability/metrics.service.js'
import type { TenantContext } from '../../services/base.service.js'
import type { ConvertToDealInput, ClassificationResult } from '../inquiry.schema.js'

export interface ConversionInput {
  inquiryId: string
  pipelineId: string
  stageId: string
  dealName?: string
  estimatedValue?: number
  notes?: string
}

export interface ConversionResult {
  success: boolean
  dealId?: string
  contactId?: string
  error?: string
  isNewContact: boolean
}

/**
 * Deal converter service
 */
export class DealConverter {
  /**
   * Convert inquiry to deal
   */
  async convert(input: ConversionInput, ctx: TenantContext): Promise<ConversionResult> {
    const startTime = Date.now()

    try {
      // Get inquiry with full details
      const inquiry = await prisma.marketingHubInquiry.findUnique({
        where: { id: input.inquiryId },
        include: {
          contact: true,
          vehicle: true,
        },
      })

      if (!inquiry) {
        return { success: false, error: 'Inquiry not found', isNewContact: false }
      }

      if (inquiry.dealId) {
        return { success: false, error: 'Inquiry already converted', isNewContact: false }
      }

      // Ensure contact exists
      const { contactId, isNewContact } = await this.ensureContact(inquiry, ctx)

      if (!contactId) {
        return { success: false, error: 'Could not create or find contact', isNewContact: false }
      }

      // Generate deal name if not provided
      const dealName = input.dealName || this.generateDealName(inquiry)

      // Estimate value if not provided
      const estimatedValue = input.estimatedValue ?? this.estimateValue(inquiry)

      // Create deal - ownerId and createdBy are required
      const ownerId = inquiry.assignedTo ?? ctx.userId
      const createdBy = ctx.userId
      if (!ownerId || !createdBy) {
        return { success: false, error: 'Missing user context for deal creation', isNewContact: false }
      }

      const deal = await prisma.deal.create({
        data: {
          tenantId: ctx.tenantId,
          branchId: inquiry.branchId ?? ctx.branchId ?? null,
          pipelineId: input.pipelineId,
          stageId: input.stageId,
          name: dealName,
          contactId,
          vehicleId: inquiry.vehicleId,
          ownerId,
          createdBy,
          value: estimatedValue ?? 0,
          description: this.buildDealNotes(inquiry, input.notes),
          customFields: {
            inquiryId: inquiry.id,
            inquirySource: inquiry.source,
            inquiryChannel: inquiry.channel,
            intent: inquiry.intent,
            sentiment: inquiry.sentiment,
            urgency: inquiry.urgency,
            convertedAt: new Date().toISOString(),
            convertedBy: ctx.userId,
          },
        },
      })

      // Update inquiry with deal reference
      await prisma.marketingHubInquiry.update({
        where: { id: input.inquiryId },
        data: {
          status: 'converted',
          dealId: deal.id,
          convertedAt: new Date(),
        },
      })

      // Record metrics (metrics service methods are not available, using logger instead)
      // Track time from inquiry to conversion
      if (inquiry.createdAt) {
        const timeToConversion = (Date.now() - inquiry.createdAt.getTime()) / (1000 * 60 * 60)
        logger.info(
          {
            tenantId: ctx.tenantId,
            source: inquiry.source,
            timeToConversionHours: timeToConversion,
            conversionDurationMs: Date.now() - startTime,
          },
          'Inquiry conversion metrics'
        )
      }

      logger.info(
        {
          tenantId: ctx.tenantId,
          inquiryId: input.inquiryId,
          dealId: deal.id,
          contactId,
          isNewContact,
          durationMs: Date.now() - startTime,
        },
        'Inquiry converted to deal'
      )

      return {
        success: true,
        dealId: deal.id,
        contactId,
        isNewContact,
      }
    } catch (error) {
      logger.error(
        {
          err: error,
          tenantId: ctx.tenantId,
          inquiryId: input.inquiryId,
        },
        'Deal conversion failed'
      )

      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        isNewContact: false,
      }
    }
  }

  /**
   * Ensure contact exists (find or create)
   */
  private async ensureContact(
    inquiry: {
      id: string
      tenantId: string
      branchId: string | null
      contactId: string | null
      contactEmail: string | null
      contactPhone: string | null
      contactName: string | null
    },
    ctx: TenantContext
  ): Promise<{ contactId: string | null; isNewContact: boolean }> {
    // If inquiry already has contact, use it
    if (inquiry.contactId) {
      return { contactId: inquiry.contactId, isNewContact: false }
    }

    if (!inquiry.contactEmail && !inquiry.contactPhone) {
      return { contactId: null, isNewContact: false }
    }

    // Try to find existing contact by email
    if (inquiry.contactEmail) {
      const existing = await prisma.contact.findFirst({
        where: {
          tenantId: ctx.tenantId,
          email: inquiry.contactEmail,
        },
        select: { id: true },
      })

      if (existing) {
        // Link inquiry to contact
        await prisma.marketingHubInquiry.update({
          where: { id: inquiry.id },
          data: { contactId: existing.id },
        })
        return { contactId: existing.id, isNewContact: false }
      }
    }

    // Try to find by phone
    if (inquiry.contactPhone) {
      const normalizedPhone = this.normalizePhone(inquiry.contactPhone)
      const existing = await prisma.contact.findFirst({
        where: {
          tenantId: ctx.tenantId,
          phone: normalizedPhone,
        },
        select: { id: true },
      })

      if (existing) {
        await prisma.marketingHubInquiry.update({
          where: { id: inquiry.id },
          data: { contactId: existing.id },
        })
        return { contactId: existing.id, isNewContact: false }
      }
    }

    // Create new contact
    try {
      // Require userId for contact creation
      if (!ctx.userId) {
        logger.warn({ tenantId: ctx.tenantId }, 'No userId for contact creation')
        return { contactId: null, isNewContact: false }
      }

      // Parse name from contactName field
      const nameParts = inquiry.contactName?.split(' ') || []
      const firstName = nameParts[0] || 'Unknown'
      const lastName = nameParts.slice(1).join(' ') || ''

      const newContact = await prisma.contact.create({
        data: {
          tenantId: ctx.tenantId,
          firstName,
          lastName: lastName || '',
          email: inquiry.contactEmail ?? undefined,
          phone: inquiry.contactPhone ? this.normalizePhone(inquiry.contactPhone) : undefined,
          source: 'marketing_inquiry',
          ownerId: ctx.userId,
          createdBy: ctx.userId,
        },
      })

      // Link inquiry to contact
      await prisma.marketingHubInquiry.update({
        where: { id: inquiry.id },
        data: { contactId: newContact.id },
      })

      return { contactId: newContact.id, isNewContact: true }
    } catch (error) {
      logger.error({ err: error }, 'Failed to create contact for conversion')
      return { contactId: null, isNewContact: false }
    }
  }

  /**
   * Generate deal name from inquiry
   */
  private generateDealName(inquiry: {
    contactName: string | null
    vehicle?: { make: string | null; model: string | null } | null
    intent: string | null
  }): string {
    const customerName = inquiry.contactName || 'Unknown'

    // Include vehicle info if available
    if (inquiry.vehicle?.make && inquiry.vehicle?.model) {
      return `${customerName} - ${inquiry.vehicle.make} ${inquiry.vehicle.model}`
    }

    // Use intent for deal name
    const intentMap: Record<string, string> = {
      purchase_inquiry: 'Vehicle Purchase',
      trade_in_inquiry: 'Trade-In',
      finance_inquiry: 'Finance',
      test_drive_request: 'Test Drive',
      service_inquiry: 'Service',
    }

    const intentLabel = inquiry.intent ? intentMap[inquiry.intent] || 'Sales Inquiry' : 'Sales Inquiry'

    return `${customerName} - ${intentLabel}`
  }

  /**
   * Estimate deal value from inquiry
   */
  private estimateValue(inquiry: {
    vehicle?: { salePrice: any | null; listPrice: any | null } | null
    intent: string | null
  }): number | null {
    // Use vehicle price if available
    if (inquiry.vehicle?.salePrice) {
      return Number(inquiry.vehicle.salePrice)
    }
    if (inquiry.vehicle?.listPrice) {
      return Number(inquiry.vehicle.listPrice)
    }

    // Default estimates by intent
    const defaultValues: Record<string, number> = {
      purchase_inquiry: 300000, // R300k average vehicle
      trade_in_inquiry: 250000,
      finance_inquiry: 350000,
      test_drive_request: 300000,
      service_inquiry: 5000, // Service jobs
      parts_inquiry: 2000,
    }

    return inquiry.intent ? defaultValues[inquiry.intent] || null : null
  }

  /**
   * Build deal notes from inquiry
   */
  private buildDealNotes(
    inquiry: {
      source: string
      channel: string
      message: string
      intent: string | null
      urgency: string | null
      sentiment: string | null
    },
    additionalNotes?: string
  ): string {
    let notes = `**Marketing Inquiry Conversion**\n\n`
    notes += `Source: ${inquiry.source} (${inquiry.channel})\n`
    notes += `Intent: ${inquiry.intent || 'Unknown'}\n`
    notes += `Urgency: ${inquiry.urgency || 'Unknown'}\n`
    notes += `Sentiment: ${inquiry.sentiment || 'Unknown'}\n`

    notes += `\n**Original Message:**\n${inquiry.message}\n`

    if (additionalNotes) {
      notes += `\n**Conversion Notes:**\n${additionalNotes}`
    }

    return notes
  }

  /**
   * Normalize phone number
   */
  private normalizePhone(phone: string): string {
    let digits = phone.replace(/\D/g, '')

    if (digits.startsWith('0') && digits.length === 10) {
      digits = '27' + digits.substring(1)
    }

    if (!digits.startsWith('27') && digits.length === 9) {
      digits = '27' + digits
    }

    return '+' + digits
  }

  /**
   * Get conversion statistics
   */
  async getConversionStats(
    ctx: TenantContext,
    startDate: Date,
    endDate: Date
  ): Promise<{
    totalInquiries: number
    convertedInquiries: number
    conversionRate: number
    averageTimeToConversionHours: number
    bySource: Record<string, { total: number; converted: number; rate: number }>
    byIntent: Record<string, { total: number; converted: number; rate: number }>
  }> {
    const inquiries = await prisma.marketingHubInquiry.findMany({
      where: {
        tenantId: ctx.tenantId,
        ...(ctx.branchId ? { branchId: ctx.branchId } : {}),
        createdAt: {
          gte: startDate,
          lte: endDate,
        },
      },
      select: {
        id: true,
        source: true,
        intent: true,
        status: true,
        createdAt: true,
        convertedAt: true,
      },
    })

    const totalInquiries = inquiries.length
    const convertedInquiries = inquiries.filter((i) => i.status === 'converted').length
    const conversionRate = totalInquiries > 0 ? (convertedInquiries / totalInquiries) * 100 : 0

    // Calculate average time to conversion
    const conversionTimes = inquiries
      .filter((i) => i.convertedAt && i.createdAt)
      .map((i) => (i.convertedAt!.getTime() - i.createdAt!.getTime()) / (1000 * 60 * 60))

    const averageTimeToConversionHours =
      conversionTimes.length > 0 ? conversionTimes.reduce((a, b) => a + b, 0) / conversionTimes.length : 0

    // Group by source
    const bySource: Record<string, { total: number; converted: number; rate: number }> = {}
    for (const inquiry of inquiries) {
      if (!bySource[inquiry.source]) {
        bySource[inquiry.source] = { total: 0, converted: 0, rate: 0 }
      }
      bySource[inquiry.source].total++
      if (inquiry.status === 'converted') {
        bySource[inquiry.source].converted++
      }
    }
    for (const source of Object.keys(bySource)) {
      bySource[source].rate =
        bySource[source].total > 0 ? (bySource[source].converted / bySource[source].total) * 100 : 0
    }

    // Group by intent
    const byIntent: Record<string, { total: number; converted: number; rate: number }> = {}
    for (const inquiry of inquiries) {
      const intent = inquiry.intent || 'unknown'
      if (!byIntent[intent]) {
        byIntent[intent] = { total: 0, converted: 0, rate: 0 }
      }
      byIntent[intent].total++
      if (inquiry.status === 'converted') {
        byIntent[intent].converted++
      }
    }
    for (const intent of Object.keys(byIntent)) {
      byIntent[intent].rate =
        byIntent[intent].total > 0 ? (byIntent[intent].converted / byIntent[intent].total) * 100 : 0
    }

    return {
      totalInquiries,
      convertedInquiries,
      conversionRate,
      averageTimeToConversionHours,
      bySource,
      byIntent,
    }
  }
}

// Export singleton
export const dealConverter = new DealConverter()
