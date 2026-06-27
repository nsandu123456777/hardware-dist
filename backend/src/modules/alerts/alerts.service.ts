import type { FastifyRequest } from 'fastify'
import type { Prisma, AlertTriggerType, NotificationSeverity } from '../../generated/prisma/client.js'
import { prisma } from '../../config/index.js'
import { NotFoundError } from '../../utils/errors.js'
import { logger } from '../../utils/logger.js'
import { expiryStatus } from '../../utils/compliance.js'
import { notificationsService } from '../notifications/notifications.service.js'

const DAY = 24 * 60 * 60 * 1000

export interface CreateRuleInput {
  name: string
  triggerType: AlertTriggerType
  triggerThresholdDays?: number | null
  triggerThresholdValue?: number | null
  channels?: string[]
  recipientUserIds?: string[]
  enabled?: boolean
}

const DEFAULT_RULES: CreateRuleInput[] = [
  { name: 'PSIRA expiring within 30 days', triggerType: 'expiry_30d', triggerThresholdDays: 30, channels: ['email', 'in_app'] },
  { name: 'Firearm licence expiring within 30 days', triggerType: 'expiry_30d', triggerThresholdDays: 30, channels: ['email', 'in_app'] },
  { name: 'Quotes sent, no response > 7 days', triggerType: 'quote_overdue', triggerThresholdDays: 7, channels: ['in_app'] },
  { name: 'Invoices unpaid > 14 days', triggerType: 'invoice_overdue', triggerThresholdDays: 14, channels: ['in_app'] },
  { name: 'Scheduling conflict detected', triggerType: 'conflict_detected', channels: ['in_app'] },
]

const SEVERITY_BY_TRIGGER: Record<AlertTriggerType, NotificationSeverity> = {
  expiry_30d: 'high',
  expiry_60d: 'medium',
  quote_overdue: 'medium',
  invoice_overdue: 'medium',
  conflict_detected: 'high',
  contractor_off_roster: 'low',
  high_value_quote_received: 'medium',
}

class AlertsService {
  // ---- default rules ------------------------------------------------------

  async ensureDefaultRules(tenantId: string): Promise<void> {
    const count = await prisma.alertRule.count({ where: { tenantId } })
    if (count > 0) return
    await prisma.alertRule.createMany({
      data: DEFAULT_RULES.map((r) => ({
        tenantId,
        name: r.name,
        triggerType: r.triggerType,
        triggerThresholdDays: r.triggerThresholdDays ?? null,
        channels: r.channels ?? ['in_app'],
        recipientUserIds: [],
        enabled: true,
      })),
    })
    logger.info({ tenantId, count: DEFAULT_RULES.length }, 'Created default alert rules')
  }

  // ---- rule CRUD ----------------------------------------------------------

  async listRules(request: FastifyRequest) {
    const tenantId = request.tenant!.id
    await this.ensureDefaultRules(tenantId)
    return prisma.alertRule.findMany({ where: { tenantId }, orderBy: { createdAt: 'asc' } })
  }

  async createRule(request: FastifyRequest, input: CreateRuleInput) {
    const tenantId = request.tenant!.id
    return prisma.alertRule.create({
      data: {
        tenantId,
        name: input.name,
        triggerType: input.triggerType,
        triggerThresholdDays: input.triggerThresholdDays ?? null,
        triggerThresholdValue: input.triggerThresholdValue ?? null,
        channels: input.channels ?? ['in_app'],
        recipientUserIds: input.recipientUserIds ?? [],
        enabled: input.enabled ?? true,
      },
    })
  }

  async updateRule(request: FastifyRequest, id: string, input: Partial<CreateRuleInput>) {
    const tenantId = request.tenant!.id
    const existing = await prisma.alertRule.findFirst({ where: { id, tenantId }, select: { id: true } })
    if (!existing) throw new NotFoundError('AlertRule', id)
    const data: Prisma.AlertRuleUpdateInput = {}
    if (input.name !== undefined) data.name = input.name
    if (input.triggerType !== undefined) data.triggerType = input.triggerType
    if (input.triggerThresholdDays !== undefined) data.triggerThresholdDays = input.triggerThresholdDays
    if (input.triggerThresholdValue !== undefined) data.triggerThresholdValue = input.triggerThresholdValue
    if (input.channels !== undefined) data.channels = input.channels
    if (input.recipientUserIds !== undefined) data.recipientUserIds = input.recipientUserIds
    if (input.enabled !== undefined) data.enabled = input.enabled
    return prisma.alertRule.update({ where: { id }, data })
  }

  async deleteRule(request: FastifyRequest, id: string) {
    const tenantId = request.tenant!.id
    const existing = await prisma.alertRule.findFirst({ where: { id, tenantId }, select: { id: true } })
    if (!existing) throw new NotFoundError('AlertRule', id)
    await prisma.alertRule.delete({ where: { id } })
  }

  // ---- evaluator ----------------------------------------------------------

  // Recipients: explicit list, else all active tenant users.
  private async resolveRecipients(tenantId: string, recipientUserIds: string[]): Promise<string[]> {
    if (recipientUserIds.length) return recipientUserIds
    const tenantUsers = await prisma.tenantUser.findMany({ where: { tenantId }, select: { userId: true } })
    return tenantUsers.map((t) => t.userId)
  }

  // Emit through the core notification system (Notification model + bell +
  // websocket). De-duplicated against existing UNREAD notifications with the
  // same (userId, title) so the hourly run doesn't spam. Email is logged only.
  private async emit(
    tenantId: string,
    rule: { id: string; name: string; triggerType: AlertTriggerType; channels: string[]; recipientUserIds: string[] },
    title: string,
    body: string,
    linkUrl: string
  ): Promise<number> {
    const recipients = await this.resolveRecipients(tenantId, rule.recipientUserIds)
    const severity: NotificationSeverity = SEVERITY_BY_TRIGGER[rule.triggerType]
    let created = 0
    for (const userId of recipients) {
      const dup = await prisma.notification.findFirst({
        where: { tenantId, userId, title, isRead: false },
        select: { id: true },
      })
      if (dup) continue
      await notificationsService.create({
        tenantId,
        userId,
        type: 'system',
        title,
        message: body,
        link: linkUrl,
        metadata: { alertRuleId: rule.id, severity, triggerType: rule.triggerType },
      })
      created++
    }
    if (rule.channels.includes('email') && created > 0) {
      logger.info({ tenantId, rule: rule.name, recipients: recipients.length }, '[alerts] would send email')
    }
    return created
  }

  // Returns the count + a few example labels for an expiry rule, filtered by the
  // document type inferred from the rule name (PSIRA / firearm licence / etc.).
  private async expiringForRule(tenantId: string, ruleName: string, thresholdDays: number): Promise<{ count: number }> {
    const now = new Date()
    const name = ruleName.toLowerCase()
    const within = (d: Date | null) => {
      const es = expiryStatus(d, now)
      return es.daysRemaining !== null && es.daysRemaining < thresholdDays
    }
    let count = 0
    if (name.includes('firearm licence') || name.includes('licence')) {
      const firearms = await prisma.firearm.findMany({ where: { tenantId, status: { not: 'decommissioned' } }, select: { licenceExpiryAt: true } })
      count = firearms.filter((f) => within(f.licenceExpiryAt)).length
    } else {
      const profiles = await prisma.contractorProfile.findMany({
        where: { tenantId, deletedAt: null, active: true },
        select: { psiraExpiryAt: true, firearmCompetencyExpiryAt: true, firstAidExpiryAt: true, medicalExpiryAt: true, idDocumentExpiryAt: true, driversLicenseExpiryAt: true },
      })
      const pick = (p: (typeof profiles)[number]): (Date | null)[] => {
        if (name.includes('psira')) return [p.psiraExpiryAt]
        if (name.includes('firearm comp')) return [p.firearmCompetencyExpiryAt]
        if (name.includes('first aid')) return [p.firstAidExpiryAt]
        if (name.includes('medical')) return [p.medicalExpiryAt]
        return [p.psiraExpiryAt, p.firearmCompetencyExpiryAt, p.firstAidExpiryAt, p.medicalExpiryAt, p.idDocumentExpiryAt, p.driversLicenseExpiryAt]
      }
      count = profiles.filter((p) => pick(p).some(within)).length
    }
    return { count }
  }

  async evaluate(tenantId: string): Promise<{ created: number; checked: number }> {
    await this.ensureDefaultRules(tenantId)
    const rules = await prisma.alertRule.findMany({ where: { tenantId, enabled: true } })
    const now = new Date()
    let created = 0

    for (const rule of rules) {
      let fired = 0
      try {
        if (rule.triggerType === 'expiry_30d' || rule.triggerType === 'expiry_60d') {
          const threshold = rule.triggerThresholdDays ?? (rule.triggerType === 'expiry_30d' ? 30 : 60)
          const { count } = await this.expiringForRule(tenantId, rule.name, threshold)
          if (count > 0) {
            fired = await this.emit(tenantId, rule, rule.name, `${count} item${count === 1 ? '' : 's'} expiring within ${threshold} days.`, '/analytics?tab=compliance')
          }
        } else if (rule.triggerType === 'quote_overdue') {
          const threshold = rule.triggerThresholdDays ?? 7
          const count = await prisma.quote.count({
            where: { tenantId, deletedAt: null, respondedAt: null, status: 'sent', sentAt: { lt: new Date(now.getTime() - threshold * DAY) } },
          })
          if (count > 0) fired = await this.emit(tenantId, rule, rule.name, `${count} quote${count === 1 ? '' : 's'} awaiting a response for over ${threshold} days.`, '/analytics?tab=revenue')
        } else if (rule.triggerType === 'invoice_overdue') {
          const threshold = rule.triggerThresholdDays ?? 14
          const count = await prisma.invoice.count({
            where: { tenantId, status: { notIn: ['paid', 'cancelled', 'written_off'] }, issueDate: { lt: new Date(now.getTime() - threshold * DAY) } },
          })
          if (count > 0) fired = await this.emit(tenantId, rule, rule.name, `${count} invoice${count === 1 ? '' : 's'} unpaid for over ${threshold} days.`, '/analytics?tab=revenue')
        } else if (rule.triggerType === 'conflict_detected') {
          const count = await prisma.contractorAssignment.count({ where: { tenantId, isOverride: true } })
          if (count > 0) fired = await this.emit(tenantId, rule, rule.name, `${count} assignment${count === 1 ? '' : 's'} have an override / double-booking.`, '/analytics?tab=compliance')
        }
      } catch (err) {
        logger.error({ err, rule: rule.id }, '[alerts] rule evaluation failed')
      }
      if (fired > 0) {
        await prisma.alertRule.update({ where: { id: rule.id }, data: { lastFiredAt: now } })
        created += fired
      }
    }
    logger.info({ tenantId, checked: rules.length, created }, '[alerts] evaluation complete')
    return { created, checked: rules.length }
  }

  // Evaluate every tenant that has alert rules — called by the scheduler.
  async evaluateAll(): Promise<void> {
    const tenants = await prisma.alertRule.findMany({ select: { tenantId: true }, distinct: ['tenantId'] })
    for (const t of tenants) {
      await this.evaluate(t.tenantId).catch((err) => logger.error({ err, tenantId: t.tenantId }, '[alerts] evaluateAll failed'))
    }
  }
}

export const alertsService = new AlertsService()
