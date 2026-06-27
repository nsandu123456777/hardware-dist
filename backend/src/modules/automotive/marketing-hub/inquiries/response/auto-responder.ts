/**
 * Auto-Responder
 * AI-powered automatic response generation
 */

import { prisma } from '../../../../../config/database.js'
import { logger } from '../../../../../utils/logger.js'
import { aiClient } from '../../integrations/ai/ai-client.js'
import { sesClient } from '../../integrations/email/ses-client.js'
import { metricsService } from '../../observability/metrics.service.js'
import type { TenantContext } from '../../services/base.service.js'
import type { ClassificationResult, InquiryIntent, Urgency } from '../inquiry.schema.js'
import { getTemplatesForIntent, renderTemplate, type ResponseTemplate } from './templates.js'

export interface AutoResponseInput {
  inquiryId: string
  classification: ClassificationResult
  contactEmail: string
  contactName?: string
  vehicleInfo?: {
    id?: string
    make?: string
    model?: string
    year?: number
    price?: number
    url?: string
  }
  message: string
}

export interface AutoResponseResult {
  success: boolean
  responseId?: string
  responseType: 'template' | 'ai_generated' | 'none'
  requiresApproval: boolean
  subject?: string
  body?: string
  sent: boolean
  error?: string
}

/**
 * Auto-response generator
 */
export class AutoResponder {
  private readonly systemPrompt: string

  constructor() {
    this.systemPrompt = `You are a professional automotive sales representative responding to customer inquiries. Your responses should be:

1. Professional and friendly
2. Helpful and informative
3. Prompt action-oriented (include clear next steps)
4. Personalized to the customer's specific inquiry
5. Concise but thorough

Include relevant details about the vehicle if available. Always encourage further engagement (test drive, call, visit).

Return your response in the following JSON format:
{
  "subject": "Email subject line",
  "body": "Email body text (use \\n for line breaks)",
  "callToAction": "Primary action you want the customer to take"
}`
  }

  /**
   * Generate and optionally send auto-response
   */
  async generateResponse(input: AutoResponseInput, ctx: TenantContext): Promise<AutoResponseResult> {
    const startTime = Date.now()

    try {
      // Determine response strategy based on classification
      const strategy = this.determineStrategy(input.classification)

      if (strategy === 'none') {
        return {
          success: true,
          responseType: 'none',
          requiresApproval: false,
          sent: false,
        }
      }

      // Get branch and rep info for response
      const contextData = await this.getContextData(input.inquiryId, ctx)

      let response: { subject: string; body: string }
      let responseType: 'template' | 'ai_generated'

      if (strategy === 'template') {
        // Use template-based response
        const templateResponse = await this.generateTemplateResponse(input, contextData)
        if (templateResponse) {
          response = templateResponse
          responseType = 'template'
        } else {
          // Fall back to AI if no suitable template
          response = await this.generateAIResponse(input, contextData, ctx)
          responseType = 'ai_generated'
        }
      } else {
        // Use AI-generated response
        response = await this.generateAIResponse(input, contextData, ctx)
        responseType = 'ai_generated'
      }

      // Determine if approval is required
      const requiresApproval = this.requiresApproval(input.classification, responseType)

      // Store the response
      const responseRecord = await this.storeResponse(input.inquiryId, response, responseType, requiresApproval, ctx)

      // Send if auto-send is enabled and no approval required
      let sent = false
      if (!requiresApproval) {
        sent = await this.sendResponse(input.contactEmail, response.subject, response.body, contextData, ctx)
      }

      // Record metrics
      metricsService.recordInquiryResponseTime(ctx, 'auto_response', 'auto', (Date.now() - startTime) / 1000)

      return {
        success: true,
        responseId: responseRecord.id,
        responseType,
        requiresApproval,
        subject: response.subject,
        body: response.body,
        sent,
      }
    } catch (error) {
      logger.error(
        {
          err: error,
          tenantId: ctx.tenantId,
          inquiryId: input.inquiryId,
        },
        'Auto-response generation failed'
      )

      return {
        success: false,
        responseType: 'none',
        requiresApproval: false,
        sent: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      }
    }
  }

  /**
   * Determine response strategy based on classification
   */
  private determineStrategy(classification: ClassificationResult): 'template' | 'ai' | 'none' {
    // No auto-response for complaints (human should handle)
    if (classification.intent === 'complaint') {
      // Only send acknowledgment
      return 'template'
    }

    // Use templates for common intents
    const templateIntents: InquiryIntent[] = [
      'purchase_inquiry',
      'test_drive_request',
      'finance_inquiry',
      'trade_in_inquiry',
      'service_inquiry',
    ]

    if (templateIntents.includes(classification.intent)) {
      return 'template'
    }

    // Use AI for general/complex inquiries
    return 'ai'
  }

  /**
   * Get context data for response generation
   */
  private async getContextData(inquiryId: string, ctx: TenantContext): Promise<Record<string, string>> {
    const inquiry = await prisma.marketingHubInquiry.findUnique({
      where: { id: inquiryId },
      include: {
        branch: true,
        assignee: true,
        vehicle: true,
      },
    })

    const tenant = await prisma.tenant.findUnique({
      where: { id: ctx.tenantId },
    })

    return {
      inquiryId,
      dealershipName: inquiry?.branch?.name || tenant?.name || 'Our Dealership',
      branchAddress: inquiry?.branch?.address || '',
      branchPhone: inquiry?.branch?.phone || '',
      workingHours: 'Mon-Fri 8AM-5PM, Sat 8AM-1PM',
      salesRepName: inquiry?.assignee ? `${inquiry.assignee.firstName} ${inquiry.assignee.lastName}` : 'Sales Team',
      salesRepEmail: inquiry?.assignee?.email || '',
      salesRepPhone: inquiry?.branch?.phone || '',
      vehicleMake: inquiry?.vehicle?.make || '',
      vehicleModel: inquiry?.vehicle?.model || '',
      vehicleYear: inquiry?.vehicle?.year?.toString() || '',
      vehiclePrice: inquiry?.vehicle?.salePrice
        ? `R${Number(inquiry.vehicle.salePrice).toLocaleString()}`
        : inquiry?.vehicle?.listPrice
          ? `R${Number(inquiry.vehicle.listPrice).toLocaleString()}`
          : '',
      vehicleUrl: inquiry?.vehicle?.id ? `https://example.com/vehicles/${inquiry.vehicle.id}` : '',
      currentDate: new Date().toLocaleDateString('en-ZA'),
    }
  }

  /**
   * Generate response using template
   */
  private async generateTemplateResponse(
    input: AutoResponseInput,
    contextData: Record<string, string>
  ): Promise<{ subject: string; body: string } | null> {
    const templates = getTemplatesForIntent(input.classification.intent)

    if (templates.length === 0) {
      return null
    }

    // Find best template
    let template: ResponseTemplate

    if (input.classification.intent === 'complaint') {
      template = templates.find((t) => t.id === 'complaint_ack') || templates[0]
    } else if (input.vehicleInfo?.id) {
      // If we have vehicle info, use vehicle-specific template
      template = templates.find((t) => t.id.includes('vehicle') || t.id.includes('purchase')) || templates[0]
    } else {
      template = templates.find((t) => t.id.includes('initial')) || templates[0]
    }

    // Prepare variables
    const variables: Record<string, string> = {
      ...contextData,
      customerName: input.contactName || 'Valued Customer',
      customerFirstName: input.contactName?.split(' ')[0] || 'there',
    }

    if (input.vehicleInfo) {
      variables.vehicleMake = input.vehicleInfo.make || contextData.vehicleMake || ''
      variables.vehicleModel = input.vehicleInfo.model || contextData.vehicleModel || ''
      variables.vehicleYear = input.vehicleInfo.year?.toString() || contextData.vehicleYear || ''
      variables.vehiclePrice = input.vehicleInfo.price
        ? `R${input.vehicleInfo.price.toLocaleString()}`
        : contextData.vehiclePrice || ''
      variables.vehicleUrl = input.vehicleInfo.url || contextData.vehicleUrl || ''
    }

    return renderTemplate(template, variables)
  }

  /**
   * Generate response using AI
   */
  private async generateAIResponse(
    input: AutoResponseInput,
    contextData: Record<string, string>,
    ctx: TenantContext
  ): Promise<{ subject: string; body: string }> {
    const prompt = `Generate a response for the following customer inquiry:

**Customer:** ${input.contactName || 'Unknown'}
**Email:** ${input.contactEmail}
**Classification:** Intent: ${input.classification.intent}, Sentiment: ${input.classification.sentiment}, Urgency: ${input.classification.urgency}

**Customer Message:**
${input.message}

**Context:**
- Dealership: ${contextData.dealershipName}
- Branch Phone: ${contextData.branchPhone}
- Sales Rep: ${contextData.salesRepName}
${
  input.vehicleInfo
    ? `
**Vehicle of Interest:**
- Make: ${input.vehicleInfo.make || 'Unknown'}
- Model: ${input.vehicleInfo.model || 'Unknown'}
- Year: ${input.vehicleInfo.year || 'Unknown'}
- Price: ${input.vehicleInfo.price ? `R${input.vehicleInfo.price.toLocaleString()}` : 'Contact for price'}
`
    : ''
}

Generate a professional, helpful response that addresses the customer's inquiry and encourages further engagement.`

    const response = await aiClient.complete(
      {
        prompt,
        systemPrompt: this.systemPrompt,
        maxTokens: 1024,
        temperature: 0.7,
      },
      ctx,
      'inquiry_response',
      'auto_response_generation'
    )

    try {
      const parsed = JSON.parse(response.content)
      return {
        subject: parsed.subject || 'Re: Your inquiry',
        body: parsed.body || response.content,
      }
    } catch {
      // If JSON parsing fails, use raw content
      return {
        subject: `Re: Your inquiry about ${input.vehicleInfo?.make || ''} ${input.vehicleInfo?.model || ''}`.trim(),
        body: response.content,
      }
    }
  }

  /**
   * Determine if response requires human approval
   */
  private requiresApproval(classification: ClassificationResult, responseType: 'template' | 'ai_generated'): boolean {
    // Always require approval for complaints
    if (classification.intent === 'complaint') {
      return true
    }

    // Require approval for high/critical urgency
    if (classification.urgency === 'high' || classification.urgency === 'critical') {
      return true
    }

    // Require approval for AI-generated responses with low confidence
    if (responseType === 'ai_generated' && classification.confidence < 0.7) {
      return true
    }

    // Require approval for negative sentiment
    if (classification.sentiment === 'negative') {
      return true
    }

    return false
  }

  /**
   * Store response in database
   */
  private async storeResponse(
    inquiryId: string,
    response: { subject: string; body: string },
    responseType: 'template' | 'ai_generated',
    requiresApproval: boolean,
    ctx: TenantContext
  ): Promise<{ id: string }> {
    // Update the inquiry with auto-response info
    // Store response details in the inquiry's metadata
    const existingInquiry = await prisma.marketingHubInquiry.findUnique({
      where: { id: inquiryId },
      select: { rawData: true },
    })

    const existingRawData = existingInquiry?.rawData as Record<string, unknown> | null

    const inquiry = await prisma.marketingHubInquiry.update({
      where: { id: inquiryId },
      data: {
        autoResponded: true,
        autoResponseId: `response_${Date.now()}`,
        status: requiresApproval ? 'classified' : 'responded',
        rawData: {
          ...(existingRawData || {}),
          autoResponse: {
            subject: response.subject,
            body: response.body,
            responseType,
            requiresApproval,
            status: requiresApproval ? 'pending_approval' : 'pending',
            createdAt: new Date().toISOString(),
          },
        },
      },
    })

    return { id: inquiry.autoResponseId! }
  }

  /**
   * Send the response email
   */
  private async sendResponse(
    to: string,
    subject: string,
    body: string,
    contextData: Record<string, string>,
    ctx: TenantContext
  ): Promise<boolean> {
    try {
      const result = await sesClient.sendCampaignEmail({
        ctx,
        campaignId: 'auto-response',
        toEmail: to,
        subject,
        htmlBody: body,
        textBody: body.replace(/<[^>]*>/g, ''), // Simple HTML to text conversion
        fromEmail: 'noreply@example.com',
        fromName: contextData.dealershipName,
        replyTo: contextData.salesRepEmail || undefined,
      })

      return result.success
    } catch (error) {
      logger.error(
        {
          err: error,
          tenantId: ctx.tenantId,
          to,
        },
        'Failed to send auto-response email'
      )
      return false
    }
  }
}

// Export singleton
export const autoResponder = new AutoResponder()
