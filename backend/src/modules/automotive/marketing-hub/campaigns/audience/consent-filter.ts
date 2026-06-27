/**
 * Consent Filter
 * POPIA-compliant consent filtering for campaign recipients
 */

import type { TenantContext } from '../../services/base.service.js';
import { BaseService } from '../../services/base.service.js'
import type { ConsentType } from '../../services/consent.service.js';
import { consentService } from '../../services/consent.service.js'

export interface ConsentFilterResult {
  contactIds: string[]
  filteredOut: number
  reason: 'consent' | 'unsubscribed' | 'bounce'
}

/**
 * Consent Filter Service
 * Ensures POPIA compliance for campaign recipients
 */
export class ConsentFilter extends BaseService {
  constructor() {
    super('ConsentFilter')
  }

  /**
   * Filter contacts by consent for specific channel
   */
  async filterByConsent(
    ctx: TenantContext,
    contactIds: string[],
    channel: 'email' | 'sms' | 'whatsapp'
  ): Promise<ConsentFilterResult> {
    this.logStart('filterByConsent', ctx, { channel, count: contactIds.length })

    if (contactIds.length === 0) {
      return {
        contactIds: [],
        filteredOut: 0,
        reason: 'consent',
      }
    }

    // Map channel to consent type
    const consentType: ConsentType = this.mapChannelToConsentType(channel)

    // Use consent service to filter
    const consented = await consentService.filterByConsent(ctx, contactIds, consentType)

    const result: ConsentFilterResult = {
      contactIds: consented,
      filteredOut: contactIds.length - consented.length,
      reason: 'consent',
    }

    this.logSuccess('filterByConsent', ctx, {
      filtered: result.filteredOut,
      remaining: result.contactIds.length,
    })

    return result
  }

  /**
   * Batch check consent for multiple contacts
   */
  async batchCheckConsent(
    ctx: TenantContext,
    contactIds: string[],
    channel: 'email' | 'sms' | 'whatsapp'
  ): Promise<Map<string, boolean>> {
    const consentMap = new Map<string, boolean>()

    if (contactIds.length === 0) return consentMap

    const consentType = this.mapChannelToConsentType(channel)

    // Get all consents in batch
    const consents = await this.prisma.marketingHubConsent.findMany({
      where: {
        tenantId: ctx.tenantId,
        contactId: { in: contactIds },
      },
    })

    // Build map
    const fieldName = this.getConsentFieldName(consentType)
    consents.forEach((consent) => {
      consentMap.set(consent.contactId, (consent as any)[fieldName] === true)
    })

    // Add false for missing contacts
    contactIds.forEach((id) => {
      if (!consentMap.has(id)) {
        consentMap.set(id, false)
      }
    })

    return consentMap
  }

  /**
   * Get consent statistics for a list
   */
  async getConsentStats(
    ctx: TenantContext,
    contactIds: string[],
    channel: 'email' | 'sms' | 'whatsapp'
  ): Promise<{
    total: number
    consented: number
    notConsented: number
    percentage: number
  }> {
    const consentMap = await this.batchCheckConsent(ctx, contactIds, channel)

    const consented = Array.from(consentMap.values()).filter((has) => has).length
    const notConsented = contactIds.length - consented

    return {
      total: contactIds.length,
      consented,
      notConsented,
      percentage: contactIds.length > 0 ? (consented / contactIds.length) * 100 : 0,
    }
  }

  /**
   * Map channel to consent type
   */
  private mapChannelToConsentType(channel: 'email' | 'sms' | 'whatsapp'): ConsentType {
    switch (channel) {
      case 'email':
        return 'marketing_email'
      case 'sms':
        return 'marketing_sms'
      case 'whatsapp':
        return 'marketing_whatsapp'
    }
  }

  /**
   * Get Prisma field name for consent type
   */
  private getConsentFieldName(consentType: ConsentType): string {
    switch (consentType) {
      case 'marketing_email':
        return 'emailConsent'
      case 'marketing_sms':
        return 'smsConsent'
      case 'marketing_whatsapp':
        return 'whatsappConsent'
      default:
        return 'emailConsent' // Default fallback
    }
  }
}

// Export singleton instance
export const consentFilter = new ConsentFilter()
