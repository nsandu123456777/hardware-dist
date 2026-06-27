/**
 * Audience Builder
 * Builds recipient lists for campaigns based on targeting criteria
 */

import type { TenantContext } from '../../services/base.service.js';
import { BaseService } from '../../services/base.service.js'
import { consentService } from '../../services/consent.service.js'
import type { TargetAudience } from '../campaign.schema.js'

export interface AudienceBuildResult {
  contactIds: string[]
  totalContacts: number
  afterConsentFilter: number
  afterFatigueFilter: number
  afterEmailValidation: number
  finalCount: number
}

/**
 * Audience Builder Service
 * Builds and filters recipient lists for campaigns
 */
export class AudienceBuilder extends BaseService {
  constructor() {
    super('AudienceBuilder')
  }

  /**
   * Build audience for a campaign
   */
  async buildAudience(
    ctx: TenantContext,
    targetAudience: TargetAudience,
    options: {
      skipConsent?: boolean
      skipFatigue?: boolean
      campaignType: string
    }
  ): Promise<AudienceBuildResult> {
    this.logStart('buildAudience', ctx, { targetAudience })

    // Step 1: Get base contact list from targeting criteria
    let contactIds = await this.getBaseContacts(ctx, targetAudience)
    const totalContacts = contactIds.length

    this.logger.info({ tenantId: ctx.tenantId, count: totalContacts }, 'Base contacts retrieved')

    // Step 2: Filter by consent (POPIA compliance)
    let afterConsentFilter = contactIds.length
    if (!options.skipConsent) {
      contactIds = await this.filterByConsent(ctx, contactIds, options.campaignType)
      afterConsentFilter = contactIds.length

      this.logger.info(
        { tenantId: ctx.tenantId, before: totalContacts, after: afterConsentFilter },
        'Consent filter applied'
      )
    }

    // Step 3: Filter by email validity
    contactIds = await this.filterByEmailValidity(ctx, contactIds)
    const afterEmailValidation = contactIds.length

    this.logger.info(
      { tenantId: ctx.tenantId, before: afterConsentFilter, after: afterEmailValidation },
      'Email validation filter applied'
    )

    // Step 4: Filter by campaign fatigue
    let afterFatigueFilter = contactIds.length
    if (!options.skipFatigue) {
      contactIds = await this.filterByFatigue(ctx, contactIds)
      afterFatigueFilter = contactIds.length

      this.logger.info(
        { tenantId: ctx.tenantId, before: afterEmailValidation, after: afterFatigueFilter },
        'Fatigue filter applied'
      )
    }

    const result: AudienceBuildResult = {
      contactIds,
      totalContacts,
      afterConsentFilter,
      afterFatigueFilter,
      afterEmailValidation,
      finalCount: contactIds.length,
    }

    this.logSuccess('buildAudience', ctx, { finalCount: result.finalCount })

    return result
  }

  /**
   * Get base contact list from targeting criteria
   */
  private async getBaseContacts(ctx: TenantContext, targetAudience: TargetAudience): Promise<string[]> {
    const contactIds = new Set<string>()

    // Include all contacts if specified
    if (targetAudience.includeAll) {
      const contacts = await this.prisma.contact.findMany({
        where: {
          tenantId: ctx.tenantId,
          ...(this.branchAccessFilter(ctx) as Record<string, any>),
          deletedAt: null,
        },
        select: { id: true },
      })

      contacts.forEach((c) => contactIds.add(c.id))
      return Array.from(contactIds)
    }

    // Add specific contact IDs
    if (targetAudience.contactIds && targetAudience.contactIds.length > 0) {
      targetAudience.contactIds.forEach((id) => contactIds.add(id))
    }

    // Add contacts from groups
    if (targetAudience.groupIds && targetAudience.groupIds.length > 0) {
      const groupMembers = await this.prisma.contactGroupMember.findMany({
        where: {
          groupId: { in: targetAudience.groupIds },
          group: {
            tenantId: ctx.tenantId,
            deletedAt: null,
          },
        },
        select: { contactId: true },
      })

      groupMembers.forEach((m) => contactIds.add(m.contactId))
    }

    // Add contacts from insights
    if (targetAudience.insightIds && targetAudience.insightIds.length > 0) {
      // Note: MarketingHubInsight doesn't have a direct contact relation
      // This would need to be implemented based on insight type and criteria
      this.logger.warn(
        { insightIds: targetAudience.insightIds },
        'Insight-based audience selection not yet implemented'
      )
    }

    // Apply additional filters
    if (targetAudience.filters) {
      const filteredContacts = await this.applyFilters(ctx, Array.from(contactIds), targetAudience.filters)
      return filteredContacts
    }

    return Array.from(contactIds)
  }

  /**
   * Apply custom filters to contact list
   */
  private async applyFilters(
    ctx: TenantContext,
    contactIds: string[],
    filters: NonNullable<TargetAudience['filters']>
  ): Promise<string[]> {
    if (contactIds.length === 0) return []

    const where: any = {
      id: { in: contactIds },
      tenantId: ctx.tenantId,
      deletedAt: null,
    }

    // Email filter
    if (filters.hasEmail) {
      where.email = { not: null }
    }

    // SMS filter
    if (filters.hasSMS) {
      where.phone = { not: null }
    }

    // Tag filters
    if (filters.tags && filters.tags.length > 0) {
      where.tags = {
        hasSome: filters.tags,
      }
    }

    // Financial filters
    if (filters.minPurchaseValue !== undefined || filters.maxPurchaseValue !== undefined) {
      where.totalRevenue = {}
      if (filters.minPurchaseValue !== undefined) {
        where.totalRevenue.gte = filters.minPurchaseValue
      }
      if (filters.maxPurchaseValue !== undefined) {
        where.totalRevenue.lte = filters.maxPurchaseValue
      }
    }

    // Last contact filter
    if (filters.lastContactDays !== undefined) {
      const cutoffDate = new Date()
      cutoffDate.setDate(cutoffDate.getDate() - filters.lastContactDays)
      where.lastContactedAt = {
        gte: cutoffDate,
      }
    }

    const contacts = await this.prisma.contact.findMany({
      where,
      select: { id: true },
    })

    return contacts.map((c) => c.id)
  }

  /**
   * Filter contacts by consent status
   */
  private async filterByConsent(ctx: TenantContext, contactIds: string[], campaignType: string): Promise<string[]> {
    if (contactIds.length === 0) return []

    // Determine consent type based on campaign type
    const consentType = campaignType === 'sms' ? 'marketing_sms' : 'marketing_email'

    // Use consent service to filter
    const consented = await consentService.filterByConsent(ctx, contactIds, consentType)

    return consented
  }

  /**
   * Filter contacts by email validity
   * Removes contacts with:
   * - No email address
   * - Invalid email format
   * - Hard-bounced emails
   * - Unsubscribed contacts
   */
  private async filterByEmailValidity(ctx: TenantContext, contactIds: string[]): Promise<string[]> {
    if (contactIds.length === 0) return []

    const contacts = await this.prisma.contact.findMany({
      where: {
        id: { in: contactIds },
        tenantId: ctx.tenantId,
        email: {
          not: null,
        },
        doNotEmail: { not: true },
        deletedAt: null,
      },
      select: {
        id: true,
        email: true,
      },
    })

    // Check for hard bounces in email log
    const emails = contacts.map((c) => c.email!)
    const hardBounces = await this.prisma.marketingHubEmailLog.findMany({
      where: {
        tenantId: ctx.tenantId,
        recipients: {
          hasSome: emails,
        },
        bounceType: 'Permanent',
      },
      select: {
        recipients: true,
      },
    })

    // Build set of bounced emails
    const bouncedEmails = new Set<string>()
    hardBounces.forEach((log) => {
      log.recipients.forEach((email) => bouncedEmails.add(email))
    })

    // Filter out bounced emails
    const validContacts = contacts.filter((c) => c.email && !bouncedEmails.has(c.email))

    return validContacts.map((c) => c.id)
  }

  /**
   * Filter contacts by campaign fatigue
   * Removes contacts who received a campaign in the last N days
   */
  private async filterByFatigue(ctx: TenantContext, contactIds: string[]): Promise<string[]> {
    if (contactIds.length === 0) return []

    // Default: don't send if they received a campaign in last 7 days
    const fatigueDays = 7
    const cutoffDate = new Date()
    cutoffDate.setDate(cutoffDate.getDate() - fatigueDays)

    // Find contacts who received campaigns recently
    const recentRecipients = await this.prisma.marketingHubCampaignRecipient.findMany({
      where: {
        contactId: { in: contactIds },
        sentAt: {
          gte: cutoffDate,
        },
      },
      select: {
        contactId: true,
      },
      distinct: ['contactId'],
    })

    const recentContactIds = new Set(recentRecipients.map((r) => r.contactId))

    // Return contacts who haven't received recent campaigns
    return contactIds.filter((id) => !recentContactIds.has(id))
  }

  /**
   * Preview audience (get sample contacts)
   */
  async previewAudience(
    ctx: TenantContext,
    contactIds: string[],
    limit: number = 10
  ): Promise<
    Array<{
      id: string
      email: string | null
      firstName: string | null
      lastName: string | null
    }>
  > {
    if (contactIds.length === 0) return []

    const contacts = await this.prisma.contact.findMany({
      where: {
        id: { in: contactIds.slice(0, limit) },
        tenantId: ctx.tenantId,
      },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
      },
      take: limit,
    })

    return contacts
  }
}

// Export singleton instance
export const audienceBuilder = new AudienceBuilder()
