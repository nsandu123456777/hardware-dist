import type { FastifyRequest } from 'fastify'
import { prisma } from '../../config/index.js'
import { buildPaginationMeta } from '../../utils/pagination.js'
import { NotFoundError, BadRequestError } from '../../utils/errors.js'
import { logger } from '../../utils/logger.js'
import type { SuppressionReason, SuppressionSource } from './campaign.types.js'
import type { CreateSuppressionInput } from './campaign.schema.js'

class SuppressionService {
  async isSuppress(tenantId: string, email: string): Promise<boolean> {
    const suppression = await prisma.emailSuppression.findFirst({
      where: { tenantId, email: email.toLowerCase().trim() },
    })
    return !!suppression
  }

  async getSuppression(tenantId: string, email: string): Promise<any | null> {
    return prisma.emailSuppression.findFirst({
      where: { tenantId, email: email.toLowerCase().trim() },
    })
  }

  async suppress(tenantId: string, input: CreateSuppressionInput, sourceId?: string): Promise<any> {
    const email = input.email.toLowerCase().trim()
    const existing = await this.getSuppression(tenantId, email)

    if (existing) {
      if (this.isMoreSevereReason(input.reason, existing.reason)) {
        const updated = await prisma.emailSuppression.update({
          where: { id: existing.id },
          data: {
            reason: input.reason,
            bounceType: input.bounceType,
            bounceSubtype: input.bounceSubtype,
            source: input.source,
            sourceId,
            metadata: input.metadata || {},
            suppressedAt: new Date(),
          },
        })

        logger.info({ email, reason: input.reason, tenantId }, 'Email suppression updated')
        return updated
      }
      return existing
    }

    const suppression = await prisma.emailSuppression.create({
      data: {
        tenantId,
        email,
        reason: input.reason,
        bounceType: input.bounceType,
        bounceSubtype: input.bounceSubtype,
        source: input.source,
        sourceId,
        metadata: input.metadata || {},
      },
    })

    logger.info({ email, reason: input.reason, tenantId }, 'Email suppressed')
    return suppression
  }

  async unsuppress(request: FastifyRequest, email: string): Promise<void> {
    const tenantId = request.tenant!.id
    const normalizedEmail = email.toLowerCase().trim()
    const suppression = await prisma.emailSuppression.findFirst({
      where: { tenantId, email: normalizedEmail },
    })

    if (!suppression) {
      throw new NotFoundError('Email not found in suppression list')
    }

    if (suppression.source === 'ses_webhook' && suppression.reason === 'COMPLAINT') {
      throw new BadRequestError('Cannot remove complaint suppressions. This is required by law (CAN-SPAM).')
    }

    if (suppression.source === 'ses_webhook' && suppression.bounceType === 'Permanent') {
      throw new BadRequestError('Cannot remove permanent bounce suppressions. The email address is invalid.')
    }

    await prisma.emailSuppression.delete({ where: { id: suppression.id } })

    logger.info({ email: normalizedEmail, tenantId }, 'Email unsuppressed')
  }

  async list(
    request: FastifyRequest,
    query: {
      page?: number
      limit?: number
      search?: string
      reason?: SuppressionReason
      source?: SuppressionSource
    }
  ): Promise<any> {
    const tenantId = request.tenant!.id
    const page = query.page || 1
    const limit = Math.min(query.limit || 50, 100)
    const skip = (page - 1) * limit

    const where: any = { tenantId }

    if (query.search) {
      where.email = {
        contains: query.search.toLowerCase().trim(),
        mode: 'insensitive',
      }
    }

    if (query.reason) {
      where.reason = query.reason
    }

    if (query.source) {
      where.source = query.source
    }

    const [suppressions, total] = await Promise.all([
      prisma.emailSuppression.findMany({
        where,
        skip,
        take: limit,
        orderBy: { suppressedAt: 'desc' },
      }),
      prisma.emailSuppression.count({ where }),
    ])

    return {
      data: suppressions,
      meta: buildPaginationMeta(total, { page, limit, sortOrder: 'desc' }),
    }
  }

  async bulkSuppress(
    tenantId: string,
    emails: string[],
    reason: SuppressionReason,
    source: SuppressionSource
  ): Promise<{ suppressed: number; skipped: number }> {
    const normalizedEmails = emails.map((e) => e.toLowerCase().trim())
    const uniqueEmails = Array.from(new Set(normalizedEmails))

    let suppressed = 0
    let skipped = 0

    const BATCH_SIZE = 100
    for (let i = 0; i < uniqueEmails.length; i += BATCH_SIZE) {
      const batch = uniqueEmails.slice(i, i + BATCH_SIZE)
      const existing = await prisma.emailSuppression.findMany({
        where: { tenantId, email: { in: batch } },
        select: { email: true },
      })

      const existingEmails = new Set(existing.map((e) => e.email))
      const newEmails = batch.filter((e) => !existingEmails.has(e))

      if (newEmails.length > 0) {
        await prisma.emailSuppression.createMany({
          data: newEmails.map((email) => ({ tenantId, email, reason, source, metadata: {} })),
        })
        suppressed += newEmails.length
      }

      skipped += batch.length - newEmails.length
    }

    logger.info({ tenantId, suppressed, skipped, total: uniqueEmails.length }, 'Bulk email suppression completed')
    return { suppressed, skipped }
  }

  async export(request: FastifyRequest): Promise<string[]> {
    const tenantId = request.tenant!.id

    const suppressions = await prisma.emailSuppression.findMany({
      where: { tenantId },
      select: { email: true },
      orderBy: { email: 'asc' },
    })

    return suppressions.map((s) => s.email)
  }

  async getStats(request: FastifyRequest): Promise<{
    total: number
    byReason: Record<string, number>
    bySource: Record<string, number>
  }> {
    const tenantId = request.tenant!.id

    const [total, byReason, bySource] = await Promise.all([
      prisma.emailSuppression.count({ where: { tenantId } }),
      prisma.emailSuppression.groupBy({
        by: ['reason'],
        where: { tenantId },
        _count: true,
      }),
      prisma.emailSuppression.groupBy({
        by: ['source'],
        where: { tenantId },
        _count: true,
      }),
    ])

    return {
      total,
      byReason: Object.fromEntries(byReason.map((r) => [r.reason, r._count])),
      bySource: Object.fromEntries(bySource.map((s) => [s.source, s._count])),
    }
  }

  private isMoreSevereReason(newReason: SuppressionReason, existingReason: string): boolean {
    const severity: Record<string, number> = {
      COMPLAINT: 4,
      BOUNCE: 3,
      UNSUBSCRIBE: 2,
      MANUAL: 1,
    }

    return severity[newReason] > (severity[existingReason] || 0)
  }

  async filterSuppressed(
    tenantId: string,
    emails: string[]
  ): Promise<{
    allowed: string[]
    suppressed: string[]
  }> {
    const uniqueEmails = Array.from(new Set(emails.map((e) => e.toLowerCase().trim())))
    const suppressions = await prisma.emailSuppression.findMany({
      where: { tenantId, email: { in: uniqueEmails } },
      select: { email: true },
    })

    const suppressedSet = new Set(suppressions.map((s) => s.email))

    return {
      allowed: uniqueEmails.filter((e) => !suppressedSet.has(e)),
      suppressed: uniqueEmails.filter((e) => suppressedSet.has(e)),
    }
  }
}

export default new SuppressionService()
