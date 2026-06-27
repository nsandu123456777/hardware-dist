/**
 * Customer Lifecycle Agent
 *
 * Analyzes contact data to identify:
 * - Service reminders (customers overdue for service)
 * - Lease expiry opportunities
 * - Trade-in timing (customers who purchased 2+ years ago)
 * - Cross-sell opportunities (service → sales)
 */

import { prisma } from '../../../../../config/database.js'
import { logger } from '../../../../../utils/logger.js'
import type { GeneratedInsight, InsightType, DataPoint } from './base.agent.js';
import { BaseResearchAgent } from './base.agent.js'
import type { TenantContext } from '../../services/base.service.js'

interface CustomerLifecycleParams {
  tradeInMonthsThreshold?: number // Default: 24 months (2 years)
  serviceMonthsThreshold?: number // Default: 6 months
  leaseExpiryDaysThreshold?: number // Default: 90 days
}

/**
 * Agent for analyzing customer lifecycle and identifying engagement opportunities
 */
export class CustomerLifecycleAgent extends BaseResearchAgent {
  protected agentId = 'customer-lifecycle'
  protected agentName = 'Customer Lifecycle'
  protected description =
    'Analyzes customer purchase and service history to identify trade-in, service, and lease opportunities'

  constructor() {
    super()
    this.logInitialization()
  }

  protected getSupportedInsightTypes(): InsightType[] {
    return ['service_reminder', 'lease_expiry', 'trade_in_opportunity', 'cross_sell']
  }

  /**
   * Analyze customers and generate insights
   */
  protected async analyze(ctx: TenantContext, params?: Record<string, unknown>): Promise<GeneratedInsight[]> {
    const config = this.parseParams(params)
    const insights: GeneratedInsight[] = []

    // Build tenant filter
    const where: any = {
      tenantId: ctx.tenantId,
      deletedAt: null,
    }

    // Load contacts with deal/vehicle relationships
    const contacts = await prisma.contact.findMany({
      where,
      include: {
        deals: {
          where: {
            isWon: true,
            deletedAt: null,
          },
          include: {
            vehicle: {
              select: {
                id: true,
                make: true,
                model: true,
                year: true,
                vin: true,
                soldDate: true,
              },
            },
          },
          orderBy: {
            actualCloseDate: 'desc',
          },
        },
      },
      take: 500, // Limit for performance
    })

    logger.debug(
      {
        tenantId: ctx.tenantId,
        contactsAnalyzed: contacts.length,
      },
      'Analyzing customer lifecycle for insights'
    )

    // Analyze each contact
    for (const contact of contacts) {
      // Check for trade-in opportunities
      const tradeInInsight = await this.analyzeTradeInOpportunity(contact, config, ctx)
      if (tradeInInsight) {
        insights.push(tradeInInsight)
      }

      // Check for service reminders (placeholder - needs service history)
      const serviceInsight = await this.analyzeServiceReminder(contact, config, ctx)
      if (serviceInsight) {
        insights.push(serviceInsight)
      }

      // Check for lease expiry (if vehicle has lease data)
      const leaseInsight = await this.analyzeLeaseExpiry(contact, config, ctx)
      if (leaseInsight) {
        insights.push(leaseInsight)
      }
    }

    logger.info(
      {
        tenantId: ctx.tenantId,
        contactsAnalyzed: contacts.length,
        insightsGenerated: insights.length,
      },
      'Customer lifecycle analysis complete'
    )

    return insights
  }

  /**
   * Analyze if customer is due for trade-in opportunity
   */
  private async analyzeTradeInOpportunity(
    contact: any,
    config: CustomerLifecycleParams,
    ctx: TenantContext
  ): Promise<GeneratedInsight | null> {
    // Find most recent vehicle purchase
    const recentDeal = contact.deals.find((d: any) => d.vehicle && d.actualCloseDate)

    if (!recentDeal || !recentDeal.actualCloseDate) {
      return null // No purchase history
    }

    const monthsSincePurchase = Math.floor(
      (Date.now() - new Date(recentDeal.actualCloseDate).getTime()) / (1000 * 60 * 60 * 24 * 30)
    )

    const threshold = config.tradeInMonthsThreshold || 24

    if (monthsSincePurchase < threshold) {
      return null // Too soon for trade-in
    }

    // Determine urgency based on time since purchase
    let urgency: 'low' | 'medium' | 'high' = 'low'
    if (monthsSincePurchase > threshold * 2) urgency = 'high'
    else if (monthsSincePurchase > threshold * 1.5) urgency = 'medium'

    const vehicle = recentDeal.vehicle
    const vehicleName = `${vehicle.year} ${vehicle.make} ${vehicle.model}`
    const contactName = `${contact.firstName || ''} ${contact.lastName || ''}`.trim() || contact.email

    const dataPoints: DataPoint[] = [
      { label: 'Months Since Purchase', value: monthsSincePurchase, unit: 'months', trend: 'up' },
      { label: 'Threshold', value: threshold, unit: 'months' },
      { label: 'Vehicle', value: vehicleName },
      { label: 'Purchase Date', value: new Date(recentDeal.actualCloseDate).toLocaleDateString() },
    ]

    const enhanced = await this.enhanceWithAI(
      ctx,
      {
        type: 'trade_in_opportunity',
        title: `${contactName} may be ready to trade in ${vehicleName}`,
        dataPoints,
      },
      `Customer purchased vehicle ${monthsSincePurchase} months ago. Typical trade-in cycle is ${threshold}-36 months. Good time to reach out with upgrade offers.`
    )

    return {
      type: 'trade_in_opportunity',
      priority: this.determinePriority(urgency, 'medium'),
      targetType: 'contact',
      targetId: contact.id,
      title: `Trade-in opportunity: ${contactName}`,
      description: enhanced.description,
      reasoning: enhanced.reasoning,
      confidence: this.calculateConfidence(dataPoints.length, 0.75),
      suggestedAction: {
        type: 'send_trade_in_offer',
        parameters: {
          contactId: contact.id,
          vehicleId: vehicle.id,
          monthsSincePurchase,
          campaignType: 'trade_in_invitation',
        },
      },
      dataPoints,
    }
  }

  /**
   * Analyze if customer is overdue for service
   * Note: This is a placeholder - would need actual service history tracking
   */
  private async analyzeServiceReminder(
    contact: any,
    config: CustomerLifecycleParams,
    ctx: TenantContext
  ): Promise<GeneratedInsight | null> {
    // Placeholder implementation
    // In a real system, you'd query service appointments/history
    // For now, we'll assume customers with vehicles > 6 months old need a reminder

    const recentDeal = contact.deals.find((d: any) => d.vehicle && d.actualCloseDate)

    if (!recentDeal || !recentDeal.actualCloseDate) {
      return null
    }

    const monthsSincePurchase = Math.floor(
      (Date.now() - new Date(recentDeal.actualCloseDate).getTime()) / (1000 * 60 * 60 * 24 * 30)
    )

    const threshold = config.serviceMonthsThreshold || 6

    // Simple heuristic: if purchased > 6 months ago and no recent service data
    // In production, check actual service history
    if (monthsSincePurchase < threshold) {
      return null
    }

    // Randomly skip some to avoid overwhelming (placeholder logic)
    if (Math.random() > 0.3) {
      return null
    }

    const vehicle = recentDeal.vehicle
    const vehicleName = `${vehicle.year} ${vehicle.make} ${vehicle.model}`
    const contactName = `${contact.firstName || ''} ${contact.lastName || ''}`.trim() || contact.email

    const dataPoints: DataPoint[] = [
      { label: 'Months Since Purchase', value: monthsSincePurchase, unit: 'months' },
      { label: 'Service Interval', value: threshold, unit: 'months' },
      { label: 'Vehicle', value: vehicleName },
    ]

    const enhanced = await this.enhanceWithAI(
      ctx,
      {
        type: 'service_reminder',
        title: `${contactName} may need service for ${vehicleName}`,
        dataPoints,
      },
      `Customer's vehicle is ${monthsSincePurchase} months old. Recommend proactive service reminder to maintain relationship and vehicle health.`
    )

    return {
      type: 'service_reminder',
      priority: this.determinePriority('low', 'low'),
      targetType: 'contact',
      targetId: contact.id,
      title: `Service reminder: ${contactName}`,
      description: enhanced.description,
      reasoning: enhanced.reasoning,
      confidence: this.calculateConfidence(dataPoints.length, 0.6), // Lower confidence without real service data
      suggestedAction: {
        type: 'send_service_reminder',
        parameters: {
          contactId: contact.id,
          vehicleId: vehicle.id,
          campaignType: 'service_reminder',
        },
      },
      dataPoints,
    }
  }

  /**
   * Analyze if customer's lease is expiring soon
   * Note: Placeholder - needs lease data in schema
   */
  private async analyzeLeaseExpiry(
    contact: any,
    config: CustomerLifecycleParams,
    ctx: TenantContext
  ): Promise<GeneratedInsight | null> {
    // Placeholder implementation
    // In a real system, you'd have lease data with expiry dates
    // For now, we'll skip this
    return null
  }

  /**
   * Parse and validate parameters
   */
  private parseParams(params?: Record<string, unknown>): CustomerLifecycleParams {
    return {
      tradeInMonthsThreshold: (params?.tradeInMonthsThreshold as number) || 24,
      serviceMonthsThreshold: (params?.serviceMonthsThreshold as number) || 6,
      leaseExpiryDaysThreshold: (params?.leaseExpiryDaysThreshold as number) || 90,
    }
  }
}

// Export singleton instance
export const customerLifecycleAgent = new CustomerLifecycleAgent()
