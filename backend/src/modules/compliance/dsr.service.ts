/**
 * Data Subject Request (DSR) Service
 *
 * Handles POPIA/GDPR data subject rights:
 * - Access requests (see what data is held)
 * - Rectification requests (correct inaccurate data)
 * - Deletion requests (right to be forgotten)
 * - Portability requests (export data)
 *
 * POPIA requires response within 30 days.
 */

import { prisma } from '../../config/index.js'
import { logger } from '../../utils/logger.js'
import { addDays } from 'date-fns'
import type {
  DataSubjectRequestType,
  DataSubjectRequestStatus,
  DataSubjectRequestPriority,
} from '../../generated/prisma/client.js'

// Types
export interface CreateDSRInput {
  tenantId: string
  contactId: string
  requestType: DataSubjectRequestType
  requestSource: string
  requestMethod?: string
  requesterName?: string
  requesterEmail?: string
  requesterPhone?: string
  priority?: DataSubjectRequestPriority
  internalNotes?: string
  createdBy?: string
}

export interface UpdateDSRInput {
  status?: DataSubjectRequestStatus
  priority?: DataSubjectRequestPriority
  assignedTo?: string | null
  internalNotes?: string
  responseNotes?: string
  rejectionReason?: string
}

export interface VerifyIdentityInput {
  verificationMethod: string
  verifiedBy: string
}

export interface CompleteAccessRequestInput {
  exportFormat: 'json' | 'csv' | 'pdf'
  exportUrl: string
  exportExpiresAt: Date
  responseNotes?: string
  completedBy: string
}

export interface CompleteRectificationInput {
  rectificationDetails: Record<string, { old: unknown; new: unknown }>
  responseNotes?: string
  completedBy: string
}

export interface CompleteDeletionInput {
  deletionScope: {
    contacts?: boolean
    deals?: boolean
    activities?: boolean
    quotes?: boolean
    invoices?: boolean
    consentLogs?: boolean
    financeApplications?: boolean
    testDrives?: boolean
    tradeIns?: boolean
  }
  deletionDetails?: string
  responseNotes?: string
  completedBy: string
}

export interface DSRListOptions {
  status?: DataSubjectRequestStatus
  requestType?: DataSubjectRequestType
  assignedTo?: string
  overdueOnly?: boolean
  page?: number
  limit?: number
}

export interface DSRMetrics {
  total: number
  byStatus: Record<DataSubjectRequestStatus, number>
  byType: Record<DataSubjectRequestType, number>
  pending: number
  overdue: number
  avgResponseDays: number
  completedLast30Days: number
}

export class DataSubjectRequestService {
  /**
   * Create a new Data Subject Request
   */
  async create(input: CreateDSRInput) {
    const { tenantId, contactId, requestType, createdBy, priority = 'normal', ...rest } = input

    // Verify contact exists
    const contact = await prisma.contact.findFirst({
      where: { id: contactId, tenantId },
      select: { id: true, firstName: true, lastName: true, email: true },
    })

    if (!contact) {
      throw new Error('Contact not found')
    }

    // POPIA requires response within 30 days
    const dueAt = addDays(new Date(), 30)

    const dsr = await prisma.dataSubjectRequest.create({
      data: {
        tenantId,
        contactId,
        requestType,
        priority,
        dueAt,
        createdBy,
        ...rest,
      },
      include: {
        contact: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
        assignee: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
      },
    })

    // Log creation
    await this.logActivity(dsr.id, 'created', `DSR created for ${contact.firstName} ${contact.lastName}`, createdBy)

    // Log compliance action
    await this.logComplianceAction({
      tenantId,
      actionType: 'dsr_created',
      entityType: 'data_subject_request',
      entityId: dsr.id,
      details: { requestType, contactId, contactName: `${contact.firstName} ${contact.lastName}` },
      performedBy: createdBy,
    })

    logger.info({ dsrId: dsr.id, requestType, contactId }, 'Data Subject Request created')

    return dsr
  }

  /**
   * Get a DSR by ID
   */
  async getById(tenantId: string, id: string) {
    const dsr = await prisma.dataSubjectRequest.findFirst({
      where: { id, tenantId },
      include: {
        contact: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            phone: true,
            mobile: true,
          },
        },
        assignee: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
        verifier: {
          select: { id: true, firstName: true, lastName: true },
        },
        creator: {
          select: { id: true, firstName: true, lastName: true },
        },
        activityLog: {
          orderBy: { performedAt: 'desc' },
          take: 50,
          include: {
            user: {
              select: { id: true, firstName: true, lastName: true },
            },
          },
        },
      },
    })

    return dsr
  }

  /**
   * List DSRs with filtering
   */
  async list(tenantId: string, options: DSRListOptions = {}) {
    const { status, requestType, assignedTo, overdueOnly, page = 1, limit = 20 } = options
    const skip = (page - 1) * limit

    const where: Record<string, unknown> = { tenantId }

    if (status) {
      where.status = status
    }

    if (requestType) {
      where.requestType = requestType
    }

    if (assignedTo) {
      where.assignedTo = assignedTo
    }

    if (overdueOnly) {
      where.dueAt = { lt: new Date() }
      where.status = { in: ['pending', 'verifying', 'processing'] }
    }

    const [data, total] = await Promise.all([
      prisma.dataSubjectRequest.findMany({
        where,
        include: {
          contact: {
            select: { id: true, firstName: true, lastName: true, email: true },
          },
          assignee: {
            select: { id: true, firstName: true, lastName: true },
          },
        },
        orderBy: [{ dueAt: 'asc' }, { createdAt: 'desc' }],
        skip,
        take: limit,
      }),
      prisma.dataSubjectRequest.count({ where }),
    ])

    return {
      data: data.map((dsr) => ({
        ...dsr,
        isOverdue: this.isOverdue(dsr),
        daysUntilDue: this.daysUntilDue(dsr.dueAt),
      })),
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    }
  }

  /**
   * Update a DSR
   */
  async update(tenantId: string, id: string, input: UpdateDSRInput, userId?: string) {
    const existing = await prisma.dataSubjectRequest.findFirst({
      where: { id, tenantId },
    })

    if (!existing) {
      throw new Error('Data Subject Request not found')
    }

    const updateData: Record<string, unknown> = {}
    const changes: string[] = []

    if (input.status && input.status !== existing.status) {
      updateData.status = input.status
      changes.push(`status changed from ${existing.status} to ${input.status}`)

      if (input.status === 'rejected' && input.rejectionReason) {
        updateData.rejectedAt = new Date()
        updateData.rejectionReason = input.rejectionReason
      }
    }

    if (input.priority && input.priority !== existing.priority) {
      updateData.priority = input.priority
      changes.push(`priority changed to ${input.priority}`)
    }

    if (input.assignedTo !== undefined && input.assignedTo !== existing.assignedTo) {
      updateData.assignedTo = input.assignedTo
      changes.push(input.assignedTo ? `assigned to user ${input.assignedTo}` : 'unassigned')
    }

    if (input.internalNotes !== undefined) {
      updateData.internalNotes = input.internalNotes
    }

    if (input.responseNotes !== undefined) {
      updateData.responseNotes = input.responseNotes
    }

    const dsr = await prisma.dataSubjectRequest.update({
      where: { id },
      data: updateData,
      include: {
        contact: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
        assignee: {
          select: { id: true, firstName: true, lastName: true },
        },
      },
    })

    // Log activity
    if (changes.length > 0) {
      await this.logActivity(id, 'updated', changes.join(', '), userId)
    }

    return dsr
  }

  /**
   * Verify requester identity
   */
  async verifyIdentity(tenantId: string, id: string, input: VerifyIdentityInput) {
    const existing = await prisma.dataSubjectRequest.findFirst({
      where: { id, tenantId },
    })

    if (!existing) {
      throw new Error('Data Subject Request not found')
    }

    const dsr = await prisma.dataSubjectRequest.update({
      where: { id },
      data: {
        identityVerified: true,
        identityVerifiedAt: new Date(),
        identityVerifiedBy: input.verifiedBy,
        verificationMethod: input.verificationMethod,
        status: 'processing',
      },
    })

    await this.logActivity(
      id,
      'identity_verified',
      `Identity verified via ${input.verificationMethod}`,
      input.verifiedBy
    )

    return dsr
  }

  /**
   * Complete an access request - generate and store export
   */
  async completeAccessRequest(tenantId: string, id: string, input: CompleteAccessRequestInput) {
    const existing = await prisma.dataSubjectRequest.findFirst({
      where: { id, tenantId, requestType: 'access' },
    })

    if (!existing) {
      throw new Error('Access request not found')
    }

    if (!existing.identityVerified) {
      throw new Error('Identity must be verified before completing request')
    }

    const dsr = await prisma.dataSubjectRequest.update({
      where: { id },
      data: {
        status: 'completed',
        completedAt: new Date(),
        respondedAt: new Date(),
        exportFormat: input.exportFormat,
        exportUrl: input.exportUrl,
        exportExpiresAt: input.exportExpiresAt,
        responseNotes: input.responseNotes,
      },
    })

    await this.logActivity(
      id,
      'completed',
      `Access request completed, export available in ${input.exportFormat} format`,
      input.completedBy
    )

    await this.logComplianceAction({
      tenantId,
      actionType: 'dsr_access_completed',
      entityType: 'data_subject_request',
      entityId: id,
      details: { exportFormat: input.exportFormat, contactId: existing.contactId },
      performedBy: input.completedBy,
    })

    logger.info({ dsrId: id }, 'Access request completed')

    return dsr
  }

  /**
   * Complete a rectification request - update contact data
   */
  async completeRectificationRequest(tenantId: string, id: string, input: CompleteRectificationInput) {
    const existing = await prisma.dataSubjectRequest.findFirst({
      where: { id, tenantId, requestType: 'rectification' },
      include: { contact: true },
    })

    if (!existing) {
      throw new Error('Rectification request not found')
    }

    if (!existing.identityVerified) {
      throw new Error('Identity must be verified before completing request')
    }

    // Apply rectifications to contact
    const contactUpdate: Record<string, unknown> = {}
    for (const [field, { new: newValue }] of Object.entries(input.rectificationDetails)) {
      if (
        [
          'firstName',
          'lastName',
          'email',
          'phone',
          'mobile',
          'addressLine1',
          'addressLine2',
          'city',
          'state',
          'postalCode',
          'country',
        ].includes(field)
      ) {
        contactUpdate[field] = newValue
      }
    }

    await prisma.$transaction([
      prisma.contact.update({
        where: { id: existing.contactId },
        data: contactUpdate,
      }),
      prisma.dataSubjectRequest.update({
        where: { id },
        data: {
          status: 'completed',
          completedAt: new Date(),
          respondedAt: new Date(),
          rectificationDetails: input.rectificationDetails as object,
          responseNotes: input.responseNotes,
        },
      }),
    ])

    await this.logActivity(
      id,
      'completed',
      `Rectification completed, ${Object.keys(input.rectificationDetails).length} fields updated`,
      input.completedBy
    )

    await this.logComplianceAction({
      tenantId,
      actionType: 'dsr_rectification_completed',
      entityType: 'data_subject_request',
      entityId: id,
      details: { rectifiedFields: Object.keys(input.rectificationDetails), contactId: existing.contactId },
      performedBy: input.completedBy,
    })

    logger.info({ dsrId: id, fields: Object.keys(input.rectificationDetails) }, 'Rectification request completed')

    return this.getById(tenantId, id)
  }

  /**
   * Complete a deletion request - anonymize/delete contact data
   */
  async completeDeletionRequest(tenantId: string, id: string, input: CompleteDeletionInput) {
    const existing = await prisma.dataSubjectRequest.findFirst({
      where: { id, tenantId, requestType: 'deletion' },
      include: { contact: true },
    })

    if (!existing) {
      throw new Error('Deletion request not found')
    }

    if (!existing.identityVerified) {
      throw new Error('Identity must be verified before completing request')
    }

    const contactId = existing.contactId
    const { deletionScope } = input
    const deletionResults: Record<string, number> = {}

    // Execute deletions in a transaction
    await prisma.$transaction(async (tx) => {
      // Delete activities
      if (deletionScope.activities) {
        const result = await tx.activity.deleteMany({
          where: { contactId, tenantId },
        })
        deletionResults.activities = result.count
      }

      // Delete test drives
      if (deletionScope.testDrives) {
        const result = await tx.testDrive.deleteMany({
          where: { contactId, tenantId },
        })
        deletionResults.testDrives = result.count
      }

      // Delete consent logs
      if (deletionScope.consentLogs) {
        const result = await tx.consentLog.deleteMany({
          where: { contactId, tenantId },
        })
        deletionResults.consentLogs = result.count
      }

      // Anonymize or soft-delete the contact
      if (deletionScope.contacts) {
        await tx.contact.update({
          where: { id: contactId },
          data: {
            firstName: 'DELETED',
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
            deletedAt: new Date(),
          },
        })
        deletionResults.contacts = 1
      }

      // Update DSR
      await tx.dataSubjectRequest.update({
        where: { id },
        data: {
          status: 'completed',
          completedAt: new Date(),
          respondedAt: new Date(),
          deletionScope: deletionScope,
          deletionDetails: input.deletionDetails || JSON.stringify(deletionResults),
          responseNotes: input.responseNotes,
        },
      })
    })

    await this.logActivity(id, 'completed', `Deletion completed: ${JSON.stringify(deletionResults)}`, input.completedBy)

    await this.logComplianceAction({
      tenantId,
      actionType: 'dsr_deletion_completed',
      entityType: 'data_subject_request',
      entityId: id,
      details: { deletionScope, deletionResults, contactId },
      performedBy: input.completedBy,
    })

    logger.info({ dsrId: id, deletionResults }, 'Deletion request completed')

    return this.getById(tenantId, id)
  }

  /**
   * Generate contact data export for access/portability requests
   */
  async generateContactExport(tenantId: string, contactId: string, format: 'json' | 'csv') {
    const contact = await prisma.contact.findFirst({
      where: { id: contactId, tenantId },
    })

    if (!contact) {
      throw new Error('Contact not found')
    }

    // Fetch related data separately
    const [company, deals, activities, consentLogs, testDrives] = await Promise.all([
      contact.companyId
        ? prisma.company.findUnique({
            where: { id: contact.companyId },
            select: { name: true, industry: true },
          })
        : null,
      prisma.deal.findMany({
        where: { contactId },
        select: {
          id: true,
          name: true,
          value: true,
          createdAt: true,
          isWon: true,
          isLost: true,
        },
      }),
      prisma.activity.findMany({
        where: { contactId },
        select: {
          id: true,
          type: true,
          subject: true,
          createdAt: true,
        },
        take: 100,
      }),
      prisma.consentLog.findMany({
        where: { contactId },
        select: {
          action: true,
          consentType: true,
          source: true,
          createdAt: true,
        },
      }),
      prisma.testDrive.findMany({
        where: { contactId },
        select: {
          id: true,
          startTime: true,
          status: true,
        },
      }),
    ])

    // Remove internal fields
    const exportData = {
      personalInformation: {
        firstName: contact.firstName,
        lastName: contact.lastName,
        email: contact.email,
        phone: contact.phone,
        mobile: contact.mobile,
        jobTitle: contact.jobTitle,
        department: contact.department,
      },
      address: {
        addressLine1: contact.addressLine1,
        addressLine2: contact.addressLine2,
        city: contact.city,
        state: contact.state,
        postalCode: contact.postalCode,
        country: contact.country,
      },
      company: company
        ? {
            name: company.name,
            industry: company.industry,
          }
        : null,
      consent: {
        emailConsent: contact.emailConsent,
        emailConsentDate: contact.emailConsentDate,
        emailConsentSource: contact.emailConsentSource,
        doNotEmail: contact.doNotEmail,
        doNotCall: contact.doNotCall,
        unsubscribedAt: contact.unsubscribedAt,
      },
      consentHistory: consentLogs,
      deals,
      activities,
      testDrives,
      metadata: {
        createdAt: contact.createdAt,
        exportedAt: new Date().toISOString(),
        exportFormat: format,
      },
    }

    if (format === 'csv') {
      return this.convertToCSV(exportData)
    }

    return JSON.stringify(exportData, null, 2)
  }

  /**
   * Get DSR metrics for dashboard
   */
  async getMetrics(tenantId: string): Promise<DSRMetrics> {
    const [total, byStatus, byType, overdue, avgResponseQuery, completedLast30] = await Promise.all([
      prisma.dataSubjectRequest.count({ where: { tenantId } }),
      prisma.dataSubjectRequest.groupBy({
        by: ['status'],
        where: { tenantId },
        _count: true,
      }),
      prisma.dataSubjectRequest.groupBy({
        by: ['requestType'],
        where: { tenantId },
        _count: true,
      }),
      prisma.dataSubjectRequest.count({
        where: {
          tenantId,
          dueAt: { lt: new Date() },
          status: { in: ['pending', 'verifying', 'processing'] },
        },
      }),
      prisma.$queryRaw<{ avg_days: number }[]>`
        SELECT AVG(EXTRACT(EPOCH FROM (responded_at - requested_at)) / 86400)::numeric(10,2) as avg_days
        FROM data_subject_requests
        WHERE tenant_id = ${tenantId}
          AND responded_at IS NOT NULL
      `,
      prisma.dataSubjectRequest.count({
        where: {
          tenantId,
          status: 'completed',
          completedAt: { gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) },
        },
      }),
    ])

    const statusMap: Record<DataSubjectRequestStatus, number> = {
      pending: 0,
      verifying: 0,
      processing: 0,
      completed: 0,
      rejected: 0,
      cancelled: 0,
    }

    for (const stat of byStatus) {
      statusMap[stat.status] = stat._count
    }

    const typeMap: Record<DataSubjectRequestType, number> = {
      access: 0,
      rectification: 0,
      deletion: 0,
      portability: 0,
      restriction: 0,
      objection: 0,
    }

    for (const stat of byType) {
      typeMap[stat.requestType] = stat._count
    }

    return {
      total,
      byStatus: statusMap,
      byType: typeMap,
      pending: statusMap.pending + statusMap.verifying + statusMap.processing,
      overdue,
      avgResponseDays: avgResponseQuery[0]?.avg_days || 0,
      completedLast30Days: completedLast30,
    }
  }

  /**
   * Get recent DSRs for dashboard
   */
  async getRecentRequests(tenantId: string, limit = 10) {
    const requests = await prisma.dataSubjectRequest.findMany({
      where: { tenantId },
      include: {
        contact: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
    })

    return requests.map((r) => ({
      id: r.id,
      contactName: `${r.contact.firstName} ${r.contact.lastName}`,
      contactEmail: r.contact.email,
      requestType: r.requestType,
      status: r.status,
      requestedAt: r.requestedAt.toISOString(),
      dueAt: r.dueAt.toISOString(),
      isOverdue: this.isOverdue(r),
    }))
  }

  // Helper methods
  private isOverdue(dsr: { dueAt: Date; status: DataSubjectRequestStatus }): boolean {
    if (['completed', 'rejected', 'cancelled'].includes(dsr.status)) {
      return false
    }
    return dsr.dueAt < new Date()
  }

  private daysUntilDue(dueAt: Date): number {
    const diff = dueAt.getTime() - Date.now()
    return Math.ceil(diff / (1000 * 60 * 60 * 24))
  }

  private async logActivity(requestId: string, action: string, details?: string, performedBy?: string) {
    await prisma.dataSubjectRequestLog.create({
      data: {
        requestId,
        action,
        details,
        performedBy,
      },
    })
  }

  private async logComplianceAction(data: {
    tenantId: string
    actionType: string
    entityType: string
    entityId?: string
    details?: Record<string, unknown>
    performedBy?: string
    ipAddress?: string
    userAgent?: string
    affectedCount?: number
  }) {
    await prisma.complianceActionLog.create({
      data: {
        tenantId: data.tenantId,
        actionType: data.actionType,
        entityType: data.entityType,
        entityId: data.entityId,
        details: data.details as object | undefined,
        performedBy: data.performedBy,
        ipAddress: data.ipAddress,
        userAgent: data.userAgent,
        affectedCount: data.affectedCount,
      },
    })
  }

  private convertToCSV(data: Record<string, unknown>): string {
    const rows: string[] = []
    const flattenObject = (obj: Record<string, unknown>, prefix = ''): Record<string, string> => {
      const result: Record<string, string> = {}
      for (const [key, value] of Object.entries(obj)) {
        const newKey = prefix ? `${prefix}.${key}` : key
        if (value && typeof value === 'object' && !Array.isArray(value) && !(value instanceof Date)) {
          Object.assign(result, flattenObject(value as Record<string, unknown>, newKey))
        } else {
          result[newKey] = String(value ?? '')
        }
      }
      return result
    }

    const flat = flattenObject(data)
    rows.push(Object.keys(flat).join(','))
    rows.push(
      Object.values(flat)
        .map((v) => `"${v.replace(/"/g, '""')}"`)
        .join(',')
    )

    return rows.join('\n')
  }
}

export const dsrService = new DataSubjectRequestService()
