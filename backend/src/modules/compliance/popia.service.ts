/**
 * POPIA Compliance Service
 *
 * Provides analytics and metrics for POPIA (Protection of Personal Information Act)
 * compliance in South African automotive dealerships.
 *
 * Key metrics tracked:
 * - Consent rates (email, SMS, data processing)
 * - Data quality indicators (missing fields, invalid formats, duplicates)
 * - Retention compliance (stale records, zombie records)
 * - Special personal information exposure (ID numbers, finance data, license data)
 * - Data subject request tracking (access, deletion, rectification)
 */

import { prisma } from '../../config/index.js'
import { subMonths, subYears, subDays } from 'date-fns'

// Types for POPIA analytics response
export interface POPIAOverviewMetrics {
  complianceScore: number
  consentScore: number
  dataQualityScore: number
  retentionScore: number
  securityScore: number
  totalContacts: number
  lastUpdated: string
}

export interface ConsentMetrics {
  totalContacts: number
  withEmailConsent: number
  withoutEmailConsent: number
  emailConsentRate: number
  doNotEmail: number
  doNotCall: number
  unsubscribed: number
  suppressed: number
  consentAgeBreakdown: {
    lessThan1Year: number
    oneToTwoYears: number
    twoToThreeYears: number
    moreThan3Years: number
    noConsentDate: number
  }
  recentConsentChanges: Array<{
    id: string
    contactId: string
    contactName: string
    action: string
    consentType: string
    source: string
    createdAt: string
  }>
}

export interface DataQualityMetrics {
  totalContacts: number
  // Missing critical fields
  missingEmail: number
  missingPhone: number
  missingName: number
  missingAddress: number
  // Data validity
  invalidEmailFormat: number
  bouncedEmails: number
  duplicateEmails: number
  duplicatePhones: number
  // Completeness score (0-100)
  completenessScore: number
  // Contact data freshness
  contactedLast30Days: number
  contactedLast90Days: number
  neverContacted: number
  // Breakdown by field completion
  fieldCompletionRates: {
    email: number
    phone: number
    mobile: number
    address: number
    company: number
  }
}

export interface RetentionMetrics {
  totalContacts: number
  // Activity-based
  activeLastMonth: number
  inactiveSixMonths: number
  inactiveOneYear: number
  inactiveTwoYears: number
  // Zombie records (no activity, no purpose)
  zombieRecords: number
  // Suggested for review
  suggestedForReview: number
  suggestedForAnonymization: number
  // Retention breakdown by lifecycle
  byLifecycleStage: Array<{
    stage: string
    count: number
    avgDaysSinceActivity: number
  }>
  // Stale records list (for review queue)
  staleRecordsSample: Array<{
    id: string
    name: string
    email: string | null
    lastActivityAt: string | null
    lifecycleStage: string
    daysSinceActivity: number
  }>
}

export interface SpecialPIMetrics {
  // Contacts with sensitive data
  withIdNumber: number
  withFinanceData: number
  withLicenseData: number
  withBankDetails: number
  // Total exposure
  totalWithSpecialPI: number
  specialPIRate: number
  // Finance applications breakdown
  financeApplications: {
    total: number
    withIdDocuments: number
    withBankStatements: number
    withPayslips: number
  }
  // Test drives with license data
  testDrivesWithLicenseData: number
  // Trade-ins with finance info
  tradeInsWithFinanceInfo: number
}

export interface DataSubjectRequestMetrics {
  // Request counts
  totalRequests: number
  accessRequests: number
  deletionRequests: number
  rectificationRequests: number
  portabilityRequests: number
  // Status breakdown
  pending: number
  inProgress: number
  completed: number
  rejected: number
  // SLA tracking
  averageResponseDays: number
  overdueRequests: number
  // Recent requests
  recentRequests: Array<{
    id: string
    contactName: string
    requestType: string
    status: string
    receivedAt: string
    dueAt: string
    isOverdue: boolean
  }>
}

export interface BranchComplianceComparison {
  branches: Array<{
    id: string
    name: string
    totalContacts: number
    consentRate: number
    dataQualityScore: number
    staleRecordsPercent: number
    overallScore: number
  }>
}

export interface POPIADashboardResponse {
  overview: POPIAOverviewMetrics
  consent: ConsentMetrics
  dataQuality: DataQualityMetrics
  retention: RetentionMetrics
  specialPI: SpecialPIMetrics
  branchComparison?: BranchComplianceComparison
}

export class POPIAComplianceService {
  /**
   * Get complete POPIA compliance dashboard data
   */
  async getDashboard(tenantId: string, branchId?: string): Promise<POPIADashboardResponse> {
    const branchFilter = branchId && branchId !== 'all' ? { primaryBranchId: branchId } : {}

    const [overview, consent, dataQuality, retention, specialPI, branchComparison] = await Promise.all([
      this.getOverviewMetrics(tenantId, branchFilter),
      this.getConsentMetrics(tenantId, branchFilter),
      this.getDataQualityMetrics(tenantId, branchFilter),
      this.getRetentionMetrics(tenantId, branchFilter),
      this.getSpecialPIMetrics(tenantId, branchFilter),
      !branchId || branchId === 'all' ? this.getBranchComparison(tenantId) : undefined,
    ])

    return {
      overview,
      consent,
      dataQuality,
      retention,
      specialPI,
      branchComparison,
    }
  }

  /**
   * Calculate overall compliance score and overview metrics
   */
  private async getOverviewMetrics(
    tenantId: string,
    branchFilter: { primaryBranchId?: string }
  ): Promise<POPIAOverviewMetrics> {
    const baseWhere = { tenantId, deletedAt: null, ...branchFilter }

    const [totalContacts, withConsent, withEmail, withPhone, activeRecent, suppressed] = await Promise.all([
      prisma.contact.count({ where: baseWhere }),
      prisma.contact.count({ where: { ...baseWhere, emailConsent: true } }),
      prisma.contact.count({ where: { ...baseWhere, email: { not: null } } }),
      prisma.contact.count({ where: { ...baseWhere, OR: [{ phone: { not: null } }, { mobile: { not: null } }] } }),
      prisma.contact.count({
        where: { ...baseWhere, lastActivityAt: { gte: subMonths(new Date(), 6) } },
      }),
      prisma.suppressionEntry.count({ where: { tenantId } }),
    ])

    // Calculate individual scores
    const consentScore = totalContacts > 0 ? Math.round((withConsent / totalContacts) * 100) : 0
    const dataQualityScore = totalContacts > 0 ? Math.round(((withEmail + withPhone) / (totalContacts * 2)) * 100) : 0
    const retentionScore = totalContacts > 0 ? Math.round((activeRecent / totalContacts) * 100) : 0
    const securityScore = Math.max(0, 100 - Math.min(suppressed, 100)) // Lower suppression = better

    // Weighted overall score
    const complianceScore = Math.round(
      consentScore * 0.35 + dataQualityScore * 0.25 + retentionScore * 0.25 + securityScore * 0.15
    )

    return {
      complianceScore,
      consentScore,
      dataQualityScore,
      retentionScore,
      securityScore,
      totalContacts,
      lastUpdated: new Date().toISOString(),
    }
  }

  /**
   * Get detailed consent metrics
   */
  private async getConsentMetrics(
    tenantId: string,
    branchFilter: { primaryBranchId?: string }
  ): Promise<ConsentMetrics> {
    const baseWhere = { tenantId, deletedAt: null, ...branchFilter }

    const oneYearAgo = subYears(new Date(), 1)
    const twoYearsAgo = subYears(new Date(), 2)
    const threeYearsAgo = subYears(new Date(), 3)

    const [
      totalContacts,
      withEmailConsent,
      doNotEmail,
      doNotCall,
      unsubscribed,
      suppressed,
      consentLessThan1Year,
      consentOneToTwo,
      consentTwoToThree,
      consentMoreThan3,
      noConsentDate,
      recentConsentChanges,
    ] = await Promise.all([
      prisma.contact.count({ where: baseWhere }),
      prisma.contact.count({ where: { ...baseWhere, emailConsent: true } }),
      prisma.contact.count({ where: { ...baseWhere, doNotEmail: true } }),
      prisma.contact.count({ where: { ...baseWhere, doNotCall: true } }),
      prisma.contact.count({ where: { ...baseWhere, unsubscribedAt: { not: null } } }),
      prisma.suppressionEntry.count({ where: { tenantId } }),
      prisma.contact.count({
        where: { ...baseWhere, emailConsent: true, emailConsentDate: { gte: oneYearAgo } },
      }),
      prisma.contact.count({
        where: {
          ...baseWhere,
          emailConsent: true,
          emailConsentDate: { gte: twoYearsAgo, lt: oneYearAgo },
        },
      }),
      prisma.contact.count({
        where: {
          ...baseWhere,
          emailConsent: true,
          emailConsentDate: { gte: threeYearsAgo, lt: twoYearsAgo },
        },
      }),
      prisma.contact.count({
        where: { ...baseWhere, emailConsent: true, emailConsentDate: { lt: threeYearsAgo } },
      }),
      prisma.contact.count({
        where: { ...baseWhere, emailConsent: true, emailConsentDate: null },
      }),
      prisma.consentLog.findMany({
        where: { tenantId },
        orderBy: { createdAt: 'desc' },
        take: 10,
        include: {
          contact: {
            select: { firstName: true, lastName: true },
          },
        },
      }),
    ])

    const withoutEmailConsent = totalContacts - withEmailConsent

    return {
      totalContacts,
      withEmailConsent,
      withoutEmailConsent,
      emailConsentRate: totalContacts > 0 ? Math.round((withEmailConsent / totalContacts) * 100) : 0,
      doNotEmail,
      doNotCall,
      unsubscribed,
      suppressed,
      consentAgeBreakdown: {
        lessThan1Year: consentLessThan1Year,
        oneToTwoYears: consentOneToTwo,
        twoToThreeYears: consentTwoToThree,
        moreThan3Years: consentMoreThan3,
        noConsentDate,
      },
      recentConsentChanges: recentConsentChanges.map((log) => ({
        id: log.id,
        contactId: log.contactId,
        contactName: `${log.contact.firstName} ${log.contact.lastName}`,
        action: log.action,
        consentType: log.consentType,
        source: log.source,
        createdAt: log.createdAt.toISOString(),
      })),
    }
  }

  /**
   * Get data quality metrics
   */
  private async getDataQualityMetrics(
    tenantId: string,
    branchFilter: { primaryBranchId?: string }
  ): Promise<DataQualityMetrics> {
    const baseWhere = { tenantId, deletedAt: null, ...branchFilter }

    const thirtyDaysAgo = subDays(new Date(), 30)
    const ninetyDaysAgo = subDays(new Date(), 90)

    const [
      totalContacts,
      missingEmail,
      missingPhone,
      withFirstName,
      missingAddress,
      bouncedEmails,
      contactedLast30,
      contactedLast90,
      neverContacted,
      withEmail,
      withPhone,
      withMobile,
      withCompany,
    ] = await Promise.all([
      prisma.contact.count({ where: baseWhere }),
      prisma.contact.count({ where: { ...baseWhere, email: null } }),
      prisma.contact.count({ where: { ...baseWhere, phone: null, mobile: null } }),
      prisma.contact.count({ where: { ...baseWhere, firstName: { not: '' } } }),
      prisma.contact.count({ where: { ...baseWhere, addressLine1: null } }),
      prisma.contact.count({ where: { ...baseWhere, bounceCount: { gt: 0 } } }),
      prisma.contact.count({ where: { ...baseWhere, lastActivityAt: { gte: thirtyDaysAgo } } }),
      prisma.contact.count({
        where: { ...baseWhere, lastActivityAt: { gte: ninetyDaysAgo, lt: thirtyDaysAgo } },
      }),
      prisma.contact.count({ where: { ...baseWhere, lastActivityAt: null } }),
      prisma.contact.count({ where: { ...baseWhere, email: { not: null } } }),
      prisma.contact.count({ where: { ...baseWhere, phone: { not: null } } }),
      prisma.contact.count({ where: { ...baseWhere, mobile: { not: null } } }),
      prisma.contact.count({ where: { ...baseWhere, companyId: { not: null } } }),
    ])

    // Check for duplicate emails
    const duplicateEmailsResult = await prisma.$queryRaw<{ count: bigint }[]>`
      SELECT COUNT(*) as count FROM (
        SELECT email_normalized
        FROM contacts
        WHERE tenant_id = ${tenantId}
          AND deleted_at IS NULL
          AND email_normalized IS NOT NULL
        GROUP BY email_normalized
        HAVING COUNT(*) > 1
      ) as dupes
    `
    const duplicateEmails = Number(duplicateEmailsResult[0]?.count || 0)

    // Check for duplicate phones
    const duplicatePhonesResult = await prisma.$queryRaw<{ count: bigint }[]>`
      SELECT COUNT(*) as count FROM (
        SELECT phone_normalized
        FROM contacts
        WHERE tenant_id = ${tenantId}
          AND deleted_at IS NULL
          AND phone_normalized IS NOT NULL
        GROUP BY phone_normalized
        HAVING COUNT(*) > 1
      ) as dupes
    `
    const duplicatePhones = Number(duplicatePhonesResult[0]?.count || 0)

    const missingName = totalContacts - withFirstName

    // Calculate completeness score
    const fieldCompletion = {
      email: totalContacts > 0 ? Math.round((withEmail / totalContacts) * 100) : 0,
      phone: totalContacts > 0 ? Math.round((withPhone / totalContacts) * 100) : 0,
      mobile: totalContacts > 0 ? Math.round((withMobile / totalContacts) * 100) : 0,
      address: totalContacts > 0 ? Math.round(((totalContacts - missingAddress) / totalContacts) * 100) : 0,
      company: totalContacts > 0 ? Math.round((withCompany / totalContacts) * 100) : 0,
    }

    const completenessScore = Math.round((fieldCompletion.email + fieldCompletion.phone + fieldCompletion.address) / 3)

    return {
      totalContacts,
      missingEmail,
      missingPhone,
      missingName,
      missingAddress,
      invalidEmailFormat: 0, // Would need regex validation
      bouncedEmails,
      duplicateEmails,
      duplicatePhones,
      completenessScore,
      contactedLast30Days: contactedLast30,
      contactedLast90Days: contactedLast90,
      neverContacted,
      fieldCompletionRates: fieldCompletion,
    }
  }

  /**
   * Get retention compliance metrics
   */
  private async getRetentionMetrics(
    tenantId: string,
    branchFilter: { primaryBranchId?: string }
  ): Promise<RetentionMetrics> {
    const baseWhere = { tenantId, deletedAt: null, ...branchFilter }

    const oneMonthAgo = subMonths(new Date(), 1)
    const sixMonthsAgo = subMonths(new Date(), 6)
    const oneYearAgo = subYears(new Date(), 1)
    const twoYearsAgo = subYears(new Date(), 2)

    const [
      totalContacts,
      activeLastMonth,
      inactiveSixMonths,
      inactiveOneYear,
      inactiveTwoYears,
      zombieRecords,
      lifecycleStats,
      staleRecordsSample,
    ] = await Promise.all([
      prisma.contact.count({ where: baseWhere }),
      prisma.contact.count({ where: { ...baseWhere, lastActivityAt: { gte: oneMonthAgo } } }),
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
      // Zombie records: no activity, not a customer, no recent deals
      prisma.contact.count({
        where: {
          ...baseWhere,
          lastActivityAt: null,
          lifecycleStage: 'lead',
          createdAt: { lt: sixMonthsAgo },
        },
      }),
      // Group by lifecycle stage
      prisma.contact.groupBy({
        by: ['lifecycleStage'],
        where: baseWhere,
        _count: true,
      }),
      // Sample of stale records for review queue
      prisma.contact.findMany({
        where: {
          ...baseWhere,
          OR: [{ lastActivityAt: { lt: oneYearAgo } }, { lastActivityAt: null }],
        },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          lastActivityAt: true,
          lifecycleStage: true,
          createdAt: true,
        },
        orderBy: { lastActivityAt: 'asc' },
        take: 20,
      }),
    ])

    // Calculate suggested for review (inactive 6+ months but not zombie)
    const suggestedForReview = inactiveSixMonths - zombieRecords

    return {
      totalContacts,
      activeLastMonth,
      inactiveSixMonths,
      inactiveOneYear,
      inactiveTwoYears,
      zombieRecords,
      suggestedForReview,
      suggestedForAnonymization: inactiveTwoYears,
      byLifecycleStage: lifecycleStats.map((stat) => ({
        stage: stat.lifecycleStage,
        count: stat._count,
        avgDaysSinceActivity: 0, // Would need additional query
      })),
      staleRecordsSample: staleRecordsSample.map((contact) => {
        const daysSinceActivity = contact.lastActivityAt
          ? Math.floor((Date.now() - contact.lastActivityAt.getTime()) / (1000 * 60 * 60 * 24))
          : Math.floor((Date.now() - contact.createdAt.getTime()) / (1000 * 60 * 60 * 24))

        return {
          id: contact.id,
          name: `${contact.firstName} ${contact.lastName}`,
          email: contact.email,
          lastActivityAt: contact.lastActivityAt?.toISOString() || null,
          lifecycleStage: contact.lifecycleStage,
          daysSinceActivity,
        }
      }),
    }
  }

  /**
   * Get special personal information metrics
   */
  private async getSpecialPIMetrics(
    tenantId: string,
    _branchFilter: { primaryBranchId?: string }
  ): Promise<SpecialPIMetrics> {
    // Count finance applications with sensitive documents
    const [
      totalFinanceApps,
      financeWithIdDocs,
      financeWithBankStatements,
      financeWithPayslips,
      testDrivesWithLicense,
      tradeInsWithFinance,
    ] = await Promise.all([
      prisma.financeApplication.count({ where: { tenantId } }),
      prisma.financeApplicationDocument.count({
        where: {
          financeApplication: { tenantId },
          documentType: 'ID_DOCUMENT',
        },
      }),
      prisma.financeApplicationDocument.count({
        where: {
          financeApplication: { tenantId },
          documentType: 'BANK_STATEMENT',
        },
      }),
      prisma.financeApplicationDocument.count({
        where: {
          financeApplication: { tenantId },
          documentType: 'PAYSLIP',
        },
      }),
      prisma.testDrive.count({
        where: { tenantId, licenseNumber: { not: null } },
      }),
      prisma.tradeIn.count({
        where: { tenantId, hasOutstandingFinance: true },
      }),
    ])

    // Contacts with finance applications (proxy for having ID/finance data)
    // Finance applications are linked to deals, which are linked to contacts
    const dealsWithFinanceApps = await prisma.financeApplication.findMany({
      where: { tenantId },
      select: {
        deal: {
          select: { contactId: true },
        },
      },
      distinct: ['dealId'],
    })

    // Get unique contact IDs
    const uniqueContactIds = new Set(dealsWithFinanceApps.map((f) => f.deal.contactId).filter(Boolean))
    const withFinanceData = uniqueContactIds.size
    const withLicenseData = testDrivesWithLicense // Proxy: test drives capture license

    // Total with any special PI
    const totalWithSpecialPI = withFinanceData + withLicenseData

    // Get total contacts for rate calculation
    const totalContacts = await prisma.contact.count({
      where: { tenantId, deletedAt: null },
    })

    return {
      withIdNumber: financeWithIdDocs, // Proxy: ID docs in finance apps
      withFinanceData,
      withLicenseData,
      withBankDetails: financeWithBankStatements,
      totalWithSpecialPI,
      specialPIRate: totalContacts > 0 ? Math.round((totalWithSpecialPI / totalContacts) * 100) : 0,
      financeApplications: {
        total: totalFinanceApps,
        withIdDocuments: financeWithIdDocs,
        withBankStatements: financeWithBankStatements,
        withPayslips: financeWithPayslips,
      },
      testDrivesWithLicenseData: testDrivesWithLicense,
      tradeInsWithFinanceInfo: tradeInsWithFinance,
    }
  }

  /**
   * Get branch-level compliance comparison
   */
  private async getBranchComparison(tenantId: string): Promise<BranchComplianceComparison> {
    const branches = await prisma.branch.findMany({
      where: { tenantId, isActive: true },
      select: { id: true, name: true },
    })

    const branchMetrics = await Promise.all(
      branches.map(async (branch) => {
        const baseWhere = { tenantId, deletedAt: null, primaryBranchId: branch.id }

        const [totalContacts, withConsent, withEmail, withPhone, activeRecent] = await Promise.all([
          prisma.contact.count({ where: baseWhere }),
          prisma.contact.count({ where: { ...baseWhere, emailConsent: true } }),
          prisma.contact.count({ where: { ...baseWhere, email: { not: null } } }),
          prisma.contact.count({ where: { ...baseWhere, phone: { not: null } } }),
          prisma.contact.count({
            where: { ...baseWhere, lastActivityAt: { gte: subMonths(new Date(), 6) } },
          }),
        ])

        const consentRate = totalContacts > 0 ? Math.round((withConsent / totalContacts) * 100) : 0
        const dataQualityScore =
          totalContacts > 0 ? Math.round(((withEmail + withPhone) / (totalContacts * 2)) * 100) : 0
        const staleRecordsPercent =
          totalContacts > 0 ? Math.round(((totalContacts - activeRecent) / totalContacts) * 100) : 0
        const overallScore = Math.round((consentRate + dataQualityScore + (100 - staleRecordsPercent)) / 3)

        return {
          id: branch.id,
          name: branch.name,
          totalContacts,
          consentRate,
          dataQualityScore,
          staleRecordsPercent,
          overallScore,
        }
      })
    )

    // Sort by overall score descending
    branchMetrics.sort((a, b) => b.overallScore - a.overallScore)

    return { branches: branchMetrics }
  }

  /**
   * Get contacts for review (stale, missing consent, etc.)
   */
  async getContactsForReview(
    tenantId: string,
    type: 'stale' | 'no_consent' | 'duplicates' | 'bounced',
    page: number = 1,
    limit: number = 20
  ) {
    const skip = (page - 1) * limit
    const baseWhere = { tenantId, deletedAt: null }

    let where = {}
    switch (type) {
      case 'stale':
        where = {
          ...baseWhere,
          OR: [{ lastActivityAt: { lt: subYears(new Date(), 1) } }, { lastActivityAt: null }],
        }
        break
      case 'no_consent':
        where = { ...baseWhere, emailConsent: false, email: { not: null } }
        break
      case 'bounced':
        where = { ...baseWhere, bounceCount: { gt: 0 } }
        break
      default:
        where = baseWhere
    }

    const [contacts, total] = await Promise.all([
      prisma.contact.findMany({
        where,
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          phone: true,
          emailConsent: true,
          lastActivityAt: true,
          lifecycleStage: true,
          bounceCount: true,
          createdAt: true,
        },
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      prisma.contact.count({ where }),
    ])

    return {
      data: contacts.map((c) => ({
        ...c,
        name: `${c.firstName} ${c.lastName}`,
        lastActivityAt: c.lastActivityAt?.toISOString() || null,
        createdAt: c.createdAt.toISOString(),
      })),
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    }
  }
}

export const popiaComplianceService = new POPIAComplianceService()
