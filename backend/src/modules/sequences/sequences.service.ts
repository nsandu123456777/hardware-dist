import { prisma } from '../../config/index.js'
import { buildPaginationMeta } from '../../utils/pagination.js'
import { contactFinancialService } from '../contacts/contact-financial.service.js'
import type { SequenceStatus, Prisma } from '../../generated/prisma/client.js'
import type {
  CreateSequenceInput,
  UpdateSequenceInput,
  ListSequencesQuery,
  CreateStepInput,
  UpdateStepInput,
  EnrollContactsInput,
  ListEnrollmentsQuery,
} from './sequences.schema.js'
import { sequenceTrackingService } from './tracking.service.js'

export class SequencesService {
  /**
   * List sequences with filters and pagination
   */
  async listSequences(tenantId: string, query: ListSequencesQuery) {
    const { page = 1, limit = 20, status, search, sortBy = 'createdAt', sortOrder = 'desc' } = query

    const where: any = { tenantId }

    if (status) {
      where.status = status
    }

    if (search) {
      where.name = { contains: search, mode: 'insensitive' }
    }

    const [sequences, total] = await Promise.all([
      prisma.sequence.findMany({
        where,
        include: {
          steps: {
            orderBy: { order: 'asc' },
          },
          _count: {
            select: {
              enrollments: true,
            },
          },
        },
        orderBy: { [sortBy]: sortOrder },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.sequence.count({ where }),
    ])

    return {
      sequences,
      pagination: buildPaginationMeta(total, { page, limit, sortOrder }),
    }
  }

  /**
   * Get a single sequence with steps and enrollments
   */
  async getSequence(tenantId: string, sequenceId: string) {
    const sequence = await prisma.sequence.findFirst({
      where: {
        id: sequenceId,
        tenantId,
      },
      include: {
        steps: {
          orderBy: { order: 'asc' },
        },
        _count: {
          select: {
            enrollments: true,
          },
        },
      },
    })

    if (!sequence) {
      throw new Error('Sequence not found')
    }

    return sequence
  }

  /**
   * Create a new sequence
   */
  async createSequence(tenantId: string, userId: string, data: CreateSequenceInput) {
    const sequence = await prisma.sequence.create({
      data: {
        tenantId,
        name: data.name,
        settings: (data.settings || {}) as Prisma.InputJsonValue,
        createdBy: userId,
      },
      include: {
        steps: true,
        _count: {
          select: {
            enrollments: true,
          },
        },
      },
    })

    return sequence
  }

  /**
   * Update a sequence
   */
  async updateSequence(tenantId: string, sequenceId: string, data: UpdateSequenceInput) {
    // Verify sequence exists and belongs to tenant
    const existing = await prisma.sequence.findFirst({
      where: { id: sequenceId, tenantId },
    })

    if (!existing) {
      throw new Error('Sequence not found')
    }

    const sequence = await prisma.sequence.update({
      where: { id: sequenceId },
      data: {
        name: data.name,
        status: data.status as SequenceStatus | undefined,
        settings: data.settings as Prisma.InputJsonValue | undefined,
      },
      include: {
        steps: {
          orderBy: { order: 'asc' },
        },
        _count: {
          select: {
            enrollments: true,
          },
        },
      },
    })

    return sequence
  }

  /**
   * Delete a sequence
   */
  async deleteSequence(tenantId: string, sequenceId: string) {
    const existing = await prisma.sequence.findFirst({
      where: { id: sequenceId, tenantId },
    })

    if (!existing) {
      throw new Error('Sequence not found')
    }

    await prisma.sequence.delete({
      where: { id: sequenceId },
    })
  }

  /**
   * Add a step to a sequence
   */
  async addStep(tenantId: string, sequenceId: string, data: CreateStepInput) {
    // Verify sequence exists and belongs to tenant
    const sequence = await prisma.sequence.findFirst({
      where: { id: sequenceId, tenantId },
      include: { steps: true },
    })

    if (!sequence) {
      throw new Error('Sequence not found')
    }

    // Determine order if not provided
    const order = data.order ?? sequence.steps.length

    const step = await prisma.sequenceStep.create({
      data: {
        sequenceId,
        type: data.type,
        order,
        subject: data.subject,
        content: data.content,
        waitDays: data.waitDays,
        waitHours: data.waitHours,
        workingHoursOnly: data.workingHoursOnly ?? false,
      },
    })

    return step
  }

  /**
   * Update a step
   */
  async updateStep(tenantId: string, sequenceId: string, stepId: string, data: UpdateStepInput) {
    // Verify sequence exists and belongs to tenant
    const sequence = await prisma.sequence.findFirst({
      where: { id: sequenceId, tenantId },
    })

    if (!sequence) {
      throw new Error('Sequence not found')
    }

    const existing = await prisma.sequenceStep.findFirst({
      where: { id: stepId, sequenceId },
    })

    if (!existing) {
      throw new Error('Step not found')
    }

    const step = await prisma.sequenceStep.update({
      where: { id: stepId },
      data: {
        type: data.type,
        order: data.order,
        subject: data.subject,
        content: data.content,
        waitDays: data.waitDays,
        waitHours: data.waitHours,
        workingHoursOnly: data.workingHoursOnly,
      },
    })

    return step
  }

  /**
   * Delete a step
   */
  async deleteStep(tenantId: string, sequenceId: string, stepId: string) {
    // Verify sequence exists and belongs to tenant
    const sequence = await prisma.sequence.findFirst({
      where: { id: sequenceId, tenantId },
    })

    if (!sequence) {
      throw new Error('Sequence not found')
    }

    const existing = await prisma.sequenceStep.findFirst({
      where: { id: stepId, sequenceId },
    })

    if (!existing) {
      throw new Error('Step not found')
    }

    await prisma.sequenceStep.delete({
      where: { id: stepId },
    })
  }

  /**
   * Enroll contacts in a sequence
   * Checks consent before enrolling (GDPR/POPIA/CAN-SPAM compliance)
   */
  async enrollContacts(tenantId: string, sequenceId: string, data: EnrollContactsInput) {
    // Verify sequence exists and belongs to tenant
    const sequence = await prisma.sequence.findFirst({
      where: { id: sequenceId, tenantId },
    })

    if (!sequence) {
      throw new Error('Sequence not found')
    }

    // Verify contacts exist and belong to tenant with consent fields
    const contacts = await prisma.contact.findMany({
      where: {
        id: { in: data.contactIds },
        tenantId,
        deletedAt: null,
      },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        emailConsent: true,
        doNotEmail: true,
        unsubscribedAt: true,
      },
    })

    if (contacts.length === 0) {
      throw new Error('No valid contacts found')
    }

    const enrolled: any[] = []
    const skipped: { contactId: string; reason: string }[] = []

    // Create enrollments (check consent first)
    for (const contact of contacts) {
      // Check consent compliance
      if (!contact.email) {
        skipped.push({ contactId: contact.id, reason: 'No email address' })
        continue
      }

      if (contact.doNotEmail) {
        skipped.push({ contactId: contact.id, reason: 'Marked as do not email' })
        continue
      }

      if (contact.unsubscribedAt) {
        skipped.push({ contactId: contact.id, reason: 'Contact has unsubscribed' })
        continue
      }

      if (!contact.emailConsent) {
        skipped.push({ contactId: contact.id, reason: 'No email consent' })
        continue
      }

      // Check suppression list
      const suppressed = await prisma.suppressionEntry.findUnique({
        where: {
          tenantId_email: {
            tenantId,
            email: contact.email.toLowerCase(),
          },
        },
      })

      if (suppressed) {
        skipped.push({ contactId: contact.id, reason: `Email suppressed: ${suppressed.reason}` })
        continue
      }

      try {
        const enrollment = await prisma.sequenceEnrollment.create({
          data: {
            sequenceId,
            contactId: contact.id,
            status: 'active',
            currentStep: 0,
          },
          include: {
            contact: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
              },
            },
          },
        })
        enrolled.push(enrollment)
      } catch {
        // Skip if already enrolled (unique constraint)
        skipped.push({ contactId: contact.id, reason: 'Already enrolled in sequence' })
      }
    }

    // Queue contact financial metrics update for enrolled contacts
    for (const enrollment of enrolled) {
      contactFinancialService.queueUpdate(enrollment.contactId, tenantId)
    }

    return {
      enrolled,
      skipped,
      summary: {
        total: contacts.length,
        enrolled: enrolled.length,
        skipped: skipped.length,
      },
    }
  }

  /**
   * List enrollments for a sequence
   */
  async listEnrollments(tenantId: string, sequenceId: string, query: ListEnrollmentsQuery) {
    const { page = 1, limit = 20, status } = query

    // Verify sequence exists and belongs to tenant
    const sequence = await prisma.sequence.findFirst({
      where: { id: sequenceId, tenantId },
    })

    if (!sequence) {
      throw new Error('Sequence not found')
    }

    const where: any = { sequenceId }
    if (status) {
      where.status = status
    }

    const [enrollments, total] = await Promise.all([
      prisma.sequenceEnrollment.findMany({
        where,
        include: {
          contact: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
            },
          },
        },
        orderBy: { enrolledAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.sequenceEnrollment.count({ where }),
    ])

    return {
      enrollments,
      pagination: buildPaginationMeta(total, { page, limit, sortOrder: 'desc' }),
    }
  }

  /**
   * Cancel an enrollment
   */
  async cancelEnrollment(tenantId: string, sequenceId: string, enrollmentId: string) {
    // Verify sequence exists and belongs to tenant
    const sequence = await prisma.sequence.findFirst({
      where: { id: sequenceId, tenantId },
    })

    if (!sequence) {
      throw new Error('Sequence not found')
    }

    const existing = await prisma.sequenceEnrollment.findFirst({
      where: { id: enrollmentId, sequenceId },
    })

    if (!existing) {
      throw new Error('Enrollment not found')
    }

    const enrollment = await prisma.sequenceEnrollment.update({
      where: { id: enrollmentId },
      data: { status: 'cancelled' },
      include: {
        contact: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
      },
    })

    // Queue contact financial metrics update (sequence cancelled)
    contactFinancialService.queueUpdate(existing.contactId, tenantId)

    return enrollment
  }

  /**
   * Get sequence statistics
   */
  async getSequenceStats(tenantId: string, sequenceId: string) {
    // Verify sequence exists and belongs to tenant
    const sequence = await prisma.sequence.findFirst({
      where: { id: sequenceId, tenantId },
    })

    if (!sequence) {
      throw new Error('Sequence not found')
    }

    // Get enrollment counts by status
    const enrollmentCounts = await prisma.sequenceEnrollment.groupBy({
      by: ['status'],
      where: { sequenceId },
      _count: { status: true },
    })

    // Calculate enrollment totals
    const enrolled = enrollmentCounts.reduce((sum, e) => sum + e._count.status, 0)
    const active = enrollmentCounts.find((e) => e.status === 'active')?._count.status || 0
    const completed = enrollmentCounts.find((e) => e.status === 'completed')?._count.status || 0
    const cancelled = enrollmentCounts.find((e) => e.status === 'cancelled')?._count.status || 0

    // Get email tracking stats from SequenceEmail table
    const emailStats = await sequenceTrackingService.getSequenceEmailStats(sequenceId)

    return {
      enrolled,
      active,
      completed,
      cancelled,
      sent: emailStats.sent,
      delivered: emailStats.delivered,
      opened: emailStats.opened,
      clicked: emailStats.clicked,
      replied: emailStats.replied,
      bounced: emailStats.bounced,
      failed: emailStats.failed,
      openRate: emailStats.openRate,
      clickRate: emailStats.clickRate,
      replyRate: emailStats.replyRate,
      bounceRate: emailStats.bounceRate,
      statusBreakdown: emailStats.statusBreakdown,
    }
  }
}

export const sequencesService = new SequencesService()
