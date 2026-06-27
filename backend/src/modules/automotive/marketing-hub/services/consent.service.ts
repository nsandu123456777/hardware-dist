/**
 * Consent Service
 * POPIA consent management for Marketing Hub
 *
 * The schema uses a per-consent-type model:
 * - Each consent record has: consentType, granted, grantedAt, revokedAt
 * - Multiple records per contact (one per consentType)
 */

import type { TenantContext } from './base.service.js';
import { BaseService } from './base.service.js'
import { auditService } from './audit.service.js'

export type ConsentType = 'marketing_email' | 'marketing_sms' | 'marketing_whatsapp' | 'data_processing'

export interface ConsentStatus {
  contactId: string
  email: boolean
  sms: boolean
  whatsapp: boolean
  lastUpdated: Date | null
}

export interface ConsentChange {
  contactId: string
  consentType: ConsentType
  granted: boolean
  source: string
  sourceDetails?: string
  ipAddress?: string
  userAgent?: string
}

/**
 * Service for managing marketing consent (POPIA compliance)
 *
 * Features:
 * - Check consent status
 * - Grant/revoke consent
 * - Filter contact lists by consent
 * - Audit all consent changes
 */
export class ConsentService extends BaseService {
  constructor() {
    super('ConsentService')
  }

  /**
   * Check if contact has consent for specific channel
   */
  async hasConsent(ctx: TenantContext, contactId: string, consentType: ConsentType): Promise<boolean> {
    const consent = await this.prisma.marketingHubConsent.findFirst({
      where: {
        tenantId: ctx.tenantId,
        contactId,
        consentType,
        granted: true,
        revokedAt: null,
      },
    })

    return consent !== null
  }

  /**
   * Get consent status for a contact across all channels
   */
  async getConsentStatus(ctx: TenantContext, contactId: string): Promise<ConsentStatus> {
    const consents = await this.prisma.marketingHubConsent.findMany({
      where: {
        tenantId: ctx.tenantId,
        contactId,
        granted: true,
        revokedAt: null,
      },
    })

    const consentMap = new Map(consents.map((c) => [c.consentType, c]))
    const latestUpdate =
      consents.length > 0
        ? consents.reduce((latest, c) => (c.updatedAt > latest ? c.updatedAt : latest), consents[0].updatedAt)
        : null

    return {
      contactId,
      email: consentMap.has('marketing_email'),
      sms: consentMap.has('marketing_sms'),
      whatsapp: consentMap.has('marketing_whatsapp'),
      lastUpdated: latestUpdate,
    }
  }

  /**
   * Grant consent
   */
  async grantConsent(ctx: TenantContext, change: ConsentChange): Promise<void> {
    const { contactId, consentType, source, sourceDetails, ipAddress, userAgent } = change

    // Find existing consent record for this type
    const existing = await this.prisma.marketingHubConsent.findFirst({
      where: {
        tenantId: ctx.tenantId,
        contactId,
        consentType,
      },
    })

    if (existing) {
      // Update existing record
      await this.prisma.marketingHubConsent.update({
        where: { id: existing.id },
        data: {
          granted: true,
          grantedAt: new Date(),
          revokedAt: null,
          source,
          sourceDetails,
          ipAddress,
          userAgent,
        },
      })
    } else {
      // Create new consent record
      await this.prisma.marketingHubConsent.create({
        data: {
          tenantId: ctx.tenantId,
          contactId,
          consentType,
          granted: true,
          grantedAt: new Date(),
          source,
          sourceDetails,
          ipAddress,
          userAgent,
        },
      })
    }

    // Audit log
    await auditService.log(ctx, {
      entityType: 'MarketingConsent',
      entityId: contactId,
      action: 'create',
      details: {
        consentType,
        granted: true,
        source,
      },
      ipAddress,
      userAgent,
    })

    this.logger.info(
      {
        tenantId: ctx.tenantId,
        contactId,
        consentType,
        source,
      },
      'Consent granted'
    )
  }

  /**
   * Revoke consent
   */
  async revokeConsent(ctx: TenantContext, change: ConsentChange): Promise<void> {
    const { contactId, consentType, source, sourceDetails, ipAddress, userAgent } = change

    // Find existing consent record
    const existing = await this.prisma.marketingHubConsent.findFirst({
      where: {
        tenantId: ctx.tenantId,
        contactId,
        consentType,
      },
    })

    if (existing) {
      await this.prisma.marketingHubConsent.update({
        where: { id: existing.id },
        data: {
          granted: false,
          revokedAt: new Date(),
          source,
          sourceDetails,
          ipAddress,
          userAgent,
        },
      })
    } else {
      // Create revoked consent record
      await this.prisma.marketingHubConsent.create({
        data: {
          tenantId: ctx.tenantId,
          contactId,
          consentType,
          granted: false,
          revokedAt: new Date(),
          source,
          sourceDetails,
          ipAddress,
          userAgent,
        },
      })
    }

    // Audit log
    await auditService.log(ctx, {
      entityType: 'MarketingConsent',
      entityId: contactId,
      action: 'update',
      details: {
        consentType,
        granted: false,
        source,
      },
      ipAddress,
      userAgent,
    })

    this.logger.info(
      {
        tenantId: ctx.tenantId,
        contactId,
        consentType,
        source,
      },
      'Consent revoked'
    )
  }

  /**
   * Filter contact IDs by consent
   * Returns only contacts with active consent for the specified type
   */
  async filterByConsent(ctx: TenantContext, contactIds: string[], consentType: ConsentType): Promise<string[]> {
    if (contactIds.length === 0) return []

    const consented = await this.prisma.marketingHubConsent.findMany({
      where: {
        tenantId: ctx.tenantId,
        contactId: { in: contactIds },
        consentType,
        granted: true,
        revokedAt: null,
      },
      select: { contactId: true },
    })

    return consented.map((c) => c.contactId)
  }

  /**
   * Get contacts without consent for a specific type
   */
  async getContactsWithoutConsent(
    ctx: TenantContext,
    consentType: ConsentType,
    limit: number = 100
  ): Promise<string[]> {
    // Get contacts that either have no consent record or have revoked consent
    const contacts = await this.prisma.marketingHubConsent.findMany({
      where: {
        tenantId: ctx.tenantId,
        consentType,
        OR: [{ granted: false }, { revokedAt: { not: null } }],
      },
      select: { contactId: true },
      take: limit,
    })

    return contacts.map((c) => c.contactId)
  }

  /**
   * Bulk check consent for multiple contacts
   */
  async bulkCheckConsent(
    ctx: TenantContext,
    contactIds: string[],
    consentType: ConsentType
  ): Promise<Map<string, boolean>> {
    if (contactIds.length === 0) return new Map()

    const consented = await this.prisma.marketingHubConsent.findMany({
      where: {
        tenantId: ctx.tenantId,
        contactId: { in: contactIds },
        consentType,
        granted: true,
        revokedAt: null,
      },
      select: { contactId: true },
    })

    const consentedSet = new Set(consented.map((c) => c.contactId))
    const result = new Map<string, boolean>()

    for (const id of contactIds) {
      result.set(id, consentedSet.has(id))
    }

    return result
  }
}

// Export singleton instance
export const consentService = new ConsentService()
