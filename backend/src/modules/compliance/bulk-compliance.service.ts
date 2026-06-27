/**
 * Bulk Compliance Service
 *
 * Handles bulk POPIA compliance operations:
 * - Bulk consent management
 * - Bulk anonymization
 * - Bulk deletion
 * - Compliance exports
 */

import { prisma } from '../../config/index.js'
import { logger } from '../../utils/logger.js'

// Types
export interface BulkConsentInput {
  contactIds: string[]
  action: 'grant' | 'revoke'
  consentType: 'email' | 'sms' | 'call'
  source: string
  reason?: string
}

export interface BulkAnonymizeInput {
  contactIds: string[]
  preserveDeals?: boolean
  reason: string
}

export interface BulkDeleteInput {
  contactIds: string[]
  deleteDeals?: boolean
  deleteActivities?: boolean
  reason: string
}

export interface ComplianceExportOptions {
  includeConsent?: boolean
  includeConsentLogs?: boolean
  includeDataQuality?: boolean
  includeRetention?: boolean
  includeSpecialPI?: boolean
  branchId?: string
  format?: 'json' | 'csv'
}

export interface BulkOperationResult {
  success: boolean
  processed: number
  failed: number
  errors: string[]
}

export class BulkComplianceService {
  /**
   * Bulk update consent for contacts
   */
  async bulkUpdateConsent(
    tenantId: string,
    input: BulkConsentInput,
    userId?: string,
    ipAddress?: string
  ): Promise<BulkOperationResult> {
    const { contactIds, action, consentType, source, reason } = input
    let processed = 0
    let failed = 0
    const errors: string[] = []

    // Validate contacts exist
    const contacts = await prisma.contact.findMany({
      where: {
        id: { in: contactIds },
        tenantId,
        deletedAt: null,
      },
      select: {
        id: true,
        email: true,
        emailConsent: true,
        doNotEmail: true,
        doNotCall: true,
      },
    })

    const validContactIds = new Set(contacts.map((c) => c.id))

    for (const contactId of contactIds) {
      if (!validContactIds.has(contactId)) {
        failed++
        errors.push(`Contact ${contactId} not found`)
        continue
      }

      try {
        const contact = contacts.find((c) => c.id === contactId)!

        if (consentType === 'email') {
          if (action === 'grant') {
            await prisma.contact.update({
              where: { id: contactId },
              data: {
                emailConsent: true,
                emailConsentDate: new Date(),
                emailConsentSource: source,
                doNotEmail: false,
                unsubscribedAt: null,
                unsubscribeReason: null,
              },
            })
          } else {
            await prisma.contact.update({
              where: { id: contactId },
              data: {
                emailConsent: false,
                doNotEmail: true,
                unsubscribedAt: new Date(),
                unsubscribeReason: reason,
              },
            })
          }

          // Log consent change
          await prisma.consentLog.create({
            data: {
              tenantId,
              contactId,
              action: action === 'grant' ? 'granted' : 'revoked',
              consentType: 'email',
              previousValue: contact.emailConsent,
              newValue: action === 'grant',
              source,
              ipAddress,
              notes: reason,
              createdById: userId,
            },
          })
        } else if (consentType === 'call') {
          await prisma.contact.update({
            where: { id: contactId },
            data: {
              doNotCall: action === 'revoke',
            },
          })

          await prisma.consentLog.create({
            data: {
              tenantId,
              contactId,
              action: action === 'grant' ? 'granted' : 'revoked',
              consentType: 'call',
              previousValue: !contact.doNotCall,
              newValue: action === 'grant',
              source,
              ipAddress,
              notes: reason,
              createdById: userId,
            },
          })
        }

        processed++
      } catch (error) {
        failed++
        errors.push(`Contact ${contactId}: ${(error as Error).message}`)
      }
    }

    // Log compliance action
    await this.logComplianceAction({
      tenantId,
      actionType: `bulk_consent_${action}`,
      entityType: 'contact',
      details: { consentType, source, reason, contactCount: contactIds.length },
      affectedCount: processed,
      performedBy: userId,
      ipAddress,
    })

    logger.info({ tenantId, action, consentType, processed, failed }, 'Bulk consent update completed')

    return {
      success: failed === 0,
      processed,
      failed,
      errors,
    }
  }

  /**
   * Bulk anonymize contacts (POPIA right to be forgotten)
   */
  async bulkAnonymize(
    tenantId: string,
    input: BulkAnonymizeInput,
    userId?: string,
    ipAddress?: string
  ): Promise<BulkOperationResult> {
    const { contactIds, preserveDeals = true, reason } = input
    let processed = 0
    let failed = 0
    const errors: string[] = []

    for (const contactId of contactIds) {
      try {
        await prisma.$transaction(async (tx) => {
          // Anonymize contact
          await tx.contact.update({
            where: { id: contactId },
            data: {
              firstName: 'ANONYMIZED',
              lastName: 'USER',
              email: null,
              phone: null,
              mobile: null,
              emailNormalized: null,
              phoneNormalized: null,
              mobileNormalized: null,
              addressLine1: null,
              addressLine2: null,
              city: null,
              state: null,
              postalCode: null,
              country: null,
              linkedinUrl: null,
              twitterHandle: null,
              tags: [],
              customFields: {},
            },
          })

          // Delete consent logs (they contain PII references)
          await tx.consentLog.deleteMany({
            where: { contactId },
          })

          // If not preserving deals, anonymize deal data too
          if (!preserveDeals) {
            await tx.deal.updateMany({
              where: { contactId },
              data: { description: null },
            })
          }
        })

        processed++
      } catch (error) {
        failed++
        errors.push(`Contact ${contactId}: ${(error as Error).message}`)
      }
    }

    // Log compliance action
    await this.logComplianceAction({
      tenantId,
      actionType: 'bulk_anonymize',
      entityType: 'contact',
      details: { reason, preserveDeals, contactCount: contactIds.length },
      affectedCount: processed,
      performedBy: userId,
      ipAddress,
    })

    logger.info({ tenantId, processed, failed, reason }, 'Bulk anonymization completed')

    return {
      success: failed === 0,
      processed,
      failed,
      errors,
    }
  }

  /**
   * Bulk delete contacts and related data
   */
  async bulkDelete(
    tenantId: string,
    input: BulkDeleteInput,
    userId?: string,
    ipAddress?: string
  ): Promise<BulkOperationResult> {
    const { contactIds, deleteDeals = false, deleteActivities = true, reason } = input
    let processed = 0
    let failed = 0
    const errors: string[] = []

    for (const contactId of contactIds) {
      try {
        await prisma.$transaction(async (tx) => {
          // Delete activities
          if (deleteActivities) {
            await tx.activity.deleteMany({
              where: { contactId },
            })
          }

          // Delete consent logs
          await tx.consentLog.deleteMany({
            where: { contactId },
          })

          // Delete test drives
          await tx.testDrive.deleteMany({
            where: { contactId },
          })

          // Delete campaign sends
          await tx.campaignSend.deleteMany({
            where: { contactId },
          })

          // Handle deals
          if (deleteDeals) {
            await tx.deal.deleteMany({
              where: { contactId },
            })
          } else {
            // Just unlink deals from contact
            await tx.deal.updateMany({
              where: { contactId },
              data: { contactId: null },
            })
          }

          // Soft delete the contact
          await tx.contact.update({
            where: { id: contactId },
            data: {
              deletedAt: new Date(),
              email: null,
              phone: null,
              mobile: null,
              emailNormalized: null,
              phoneNormalized: null,
              mobileNormalized: null,
            },
          })
        })

        processed++
      } catch (error) {
        failed++
        errors.push(`Contact ${contactId}: ${(error as Error).message}`)
      }
    }

    // Log compliance action
    await this.logComplianceAction({
      tenantId,
      actionType: 'bulk_delete',
      entityType: 'contact',
      details: { reason, deleteDeals, deleteActivities, contactCount: contactIds.length },
      affectedCount: processed,
      performedBy: userId,
      ipAddress,
    })

    logger.info({ tenantId, processed, failed, reason }, 'Bulk deletion completed')

    return {
      success: failed === 0,
      processed,
      failed,
      errors,
    }
  }

  /**
   * Export compliance report data
   */
  async exportComplianceReport(
    tenantId: string,
    options: ComplianceExportOptions = {}
  ): Promise<Record<string, unknown>> {
    const {
      includeConsent = true,
      includeConsentLogs = false,
      includeDataQuality = true,
      includeRetention = true,
      includeSpecialPI = true,
      branchId,
      format = 'json',
    } = options

    const branchFilter = branchId && branchId !== 'all' ? { primaryBranchId: branchId } : {}
    const baseWhere = { tenantId, deletedAt: null, ...branchFilter }

    const report: Record<string, unknown> = {
      generatedAt: new Date().toISOString(),
      tenantId,
      branchId: branchId || 'all',
    }

    if (includeConsent) {
      const [total, withConsent, doNotEmail, doNotCall, unsubscribed] = await Promise.all([
        prisma.contact.count({ where: baseWhere }),
        prisma.contact.count({ where: { ...baseWhere, emailConsent: true } }),
        prisma.contact.count({ where: { ...baseWhere, doNotEmail: true } }),
        prisma.contact.count({ where: { ...baseWhere, doNotCall: true } }),
        prisma.contact.count({ where: { ...baseWhere, unsubscribedAt: { not: null } } }),
      ])

      report.consent = {
        totalContacts: total,
        withEmailConsent: withConsent,
        consentRate: total > 0 ? Math.round((withConsent / total) * 100) : 0,
        doNotEmail,
        doNotCall,
        unsubscribed,
      }
    }

    if (includeConsentLogs) {
      const recentLogs = await prisma.consentLog.findMany({
        where: { tenantId },
        orderBy: { createdAt: 'desc' },
        take: 1000,
        include: {
          contact: {
            select: { firstName: true, lastName: true, email: true },
          },
        },
      })

      report.consentLogs = recentLogs.map((log) => ({
        date: log.createdAt.toISOString(),
        contactName: `${log.contact.firstName} ${log.contact.lastName}`,
        contactEmail: log.contact.email,
        action: log.action,
        consentType: log.consentType,
        source: log.source,
      }))
    }

    if (includeDataQuality) {
      const [missingEmail, missingPhone, bouncedEmails] = await Promise.all([
        prisma.contact.count({ where: { ...baseWhere, email: null } }),
        prisma.contact.count({ where: { ...baseWhere, phone: null, mobile: null } }),
        prisma.contact.count({ where: { ...baseWhere, bounceCount: { gt: 0 } } }),
      ])

      report.dataQuality = {
        missingEmail,
        missingPhone,
        bouncedEmails,
      }
    }

    if (includeRetention) {
      const sixMonthsAgo = new Date()
      sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6)

      const oneYearAgo = new Date()
      oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1)

      const twoYearsAgo = new Date()
      twoYearsAgo.setFullYear(twoYearsAgo.getFullYear() - 2)

      const [inactiveSixMonths, inactiveOneYear, inactiveTwoYears] = await Promise.all([
        prisma.contact.count({
          where: {
            ...baseWhere,
            OR: [{ lastActivityAt: { lt: sixMonthsAgo } }, { lastActivityAt: null }],
          },
        }),
        prisma.contact.count({
          where: {
            ...baseWhere,
            OR: [{ lastActivityAt: { lt: oneYearAgo } }, { lastActivityAt: null }],
          },
        }),
        prisma.contact.count({
          where: {
            ...baseWhere,
            OR: [{ lastActivityAt: { lt: twoYearsAgo } }, { lastActivityAt: null }],
          },
        }),
      ])

      report.retention = {
        inactiveSixMonths,
        inactiveOneYear,
        inactiveTwoYears,
      }
    }

    if (includeSpecialPI) {
      const [financeApps, testDrivesWithLicense, tradeInsWithFinance] = await Promise.all([
        prisma.financeApplication.count({ where: { tenantId } }),
        prisma.testDrive.count({ where: { tenantId, licenseNumber: { not: null } } }),
        prisma.tradeIn.count({ where: { tenantId, hasOutstandingFinance: true } }),
      ])

      report.specialPI = {
        financeApplications: financeApps,
        testDrivesWithLicenseData: testDrivesWithLicense,
        tradeInsWithFinanceInfo: tradeInsWithFinance,
      }
    }

    if (format === 'csv') {
      return { csv: this.convertReportToCSV(report) }
    }

    return report
  }

  /**
   * Get compliance action logs
   */
  async getComplianceActionLogs(
    tenantId: string,
    options: {
      actionType?: string
      entityType?: string
      performedBy?: string
      startDate?: Date
      endDate?: Date
      page?: number
      limit?: number
    } = {}
  ) {
    const { actionType, entityType, performedBy, startDate, endDate, page = 1, limit = 50 } = options
    const skip = (page - 1) * limit

    const where: Record<string, unknown> = { tenantId }

    if (actionType) where.actionType = actionType
    if (entityType) where.entityType = entityType
    if (performedBy) where.performedBy = performedBy
    if (startDate || endDate) {
      where.performedAt = {}
      if (startDate) (where.performedAt as Record<string, Date>).gte = startDate
      if (endDate) (where.performedAt as Record<string, Date>).lte = endDate
    }

    const [data, total] = await Promise.all([
      prisma.complianceActionLog.findMany({
        where,
        include: {
          user: {
            select: { id: true, firstName: true, lastName: true, email: true },
          },
        },
        orderBy: { performedAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.complianceActionLog.count({ where }),
    ])

    return {
      data,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    }
  }

  // Helper methods
  private async logComplianceAction(data: {
    tenantId: string
    actionType: string
    entityType: string
    entityId?: string
    details?: Record<string, unknown>
    affectedCount?: number
    performedBy?: string
    ipAddress?: string
    userAgent?: string
  }) {
    await prisma.complianceActionLog.create({
      data: {
        tenantId: data.tenantId,
        actionType: data.actionType,
        entityType: data.entityType,
        entityId: data.entityId,
        details: data.details as object | undefined,
        affectedCount: data.affectedCount,
        performedBy: data.performedBy,
        ipAddress: data.ipAddress,
        userAgent: data.userAgent,
      },
    })
  }

  private convertReportToCSV(report: Record<string, unknown>): string {
    const rows: string[] = []

    const flattenObject = (obj: Record<string, unknown>, prefix = ''): Array<[string, string]> => {
      const result: Array<[string, string]> = []
      for (const [key, value] of Object.entries(obj)) {
        const newKey = prefix ? `${prefix}.${key}` : key
        if (value && typeof value === 'object' && !Array.isArray(value) && !(value instanceof Date)) {
          result.push(...flattenObject(value as Record<string, unknown>, newKey))
        } else {
          result.push([newKey, String(value ?? '')])
        }
      }
      return result
    }

    const flat = flattenObject(report)
    rows.push('Metric,Value')
    for (const [key, value] of flat) {
      rows.push(`"${key}","${value}"`)
    }

    return rows.join('\n')
  }
}

export const bulkComplianceService = new BulkComplianceService()
