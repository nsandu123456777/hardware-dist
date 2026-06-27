/**
 * Report Scheduler
 * Schedule and manage automated report generation
 */

import { prisma } from '../../../../../config/database.js'
import { logger } from '../../../../../utils/logger.js'
import type { TenantContext } from '../../services/base.service.js'
import type { DateRange } from '../analytics.schema.js'
import { reportGenerator } from './report-generator.js'
import { getSchedulableTemplates, type ReportTemplate } from './report-templates.js'

export type ScheduleFrequency = 'daily' | 'weekly' | 'monthly'

export interface ReportSchedule {
  id: string
  tenantId: string
  branchId?: string
  templateId: string
  templateName: string
  frequency: ScheduleFrequency
  dayOfWeek?: number // 0-6, for weekly
  dayOfMonth?: number // 1-31, for monthly
  hour: number // 0-23
  timezone: string
  recipients: string[]
  isActive: boolean
  lastRunAt?: Date
  nextRunAt: Date
  createdAt: Date
  updatedAt: Date
}

export interface CreateScheduleInput {
  templateId: string
  frequency: ScheduleFrequency
  dayOfWeek?: number
  dayOfMonth?: number
  hour: number
  timezone: string
  recipients: string[]
}

/**
 * Report scheduler
 */
export class ReportScheduler {
  /**
   * Create a new schedule
   */
  async createSchedule(input: CreateScheduleInput, ctx: TenantContext): Promise<ReportSchedule> {
    // Validate template is schedulable
    const schedulable = getSchedulableTemplates()
    const template = schedulable.find((t) => t.id === input.templateId)

    if (!template) {
      throw new Error(`Template ${input.templateId} is not schedulable`)
    }

    // Validate frequency-specific fields
    if (input.frequency === 'weekly' && input.dayOfWeek === undefined) {
      throw new Error('dayOfWeek is required for weekly schedules')
    }
    if (input.frequency === 'monthly' && input.dayOfMonth === undefined) {
      throw new Error('dayOfMonth is required for monthly schedules')
    }

    // Calculate next run time
    const nextRunAt = this.calculateNextRun(
      input.frequency,
      input.hour,
      input.timezone,
      input.dayOfWeek,
      input.dayOfMonth
    )

    const schedule = await prisma.marketingHubReportSchedule.create({
      data: {
        tenantId: ctx.tenantId,
        branchId: ctx.branchId,
        templateId: input.templateId,
        templateName: template.name,
        frequency: input.frequency,
        dayOfWeek: input.dayOfWeek,
        dayOfMonth: input.dayOfMonth,
        hour: input.hour,
        timezone: input.timezone,
        recipients: input.recipients,
        isActive: true,
        nextRunAt,
      },
    })

    logger.info({ scheduleId: schedule.id, templateId: input.templateId }, 'Report schedule created')

    return this.mapSchedule(schedule)
  }

  /**
   * Update a schedule
   */
  async updateSchedule(
    scheduleId: string,
    updates: Partial<CreateScheduleInput> & { isActive?: boolean },
    ctx: TenantContext
  ): Promise<ReportSchedule> {
    const existing = await prisma.marketingHubReportSchedule.findFirst({
      where: {
        id: scheduleId,
        tenantId: ctx.tenantId,
      },
    })

    if (!existing) {
      throw new Error('Schedule not found')
    }

    // Recalculate next run if timing changed
    let nextRunAt = existing.nextRunAt
    if (
      updates.frequency ||
      updates.hour !== undefined ||
      updates.dayOfWeek !== undefined ||
      updates.dayOfMonth !== undefined
    ) {
      nextRunAt = this.calculateNextRun(
        updates.frequency || (existing.frequency as ScheduleFrequency),
        updates.hour ?? existing.hour,
        updates.timezone || existing.timezone,
        updates.dayOfWeek ?? existing.dayOfWeek ?? undefined,
        updates.dayOfMonth ?? existing.dayOfMonth ?? undefined
      )
    }

    const updated = await prisma.marketingHubReportSchedule.update({
      where: { id: scheduleId },
      data: {
        ...(updates.templateId ? { templateId: updates.templateId } : {}),
        ...(updates.frequency ? { frequency: updates.frequency } : {}),
        ...(updates.dayOfWeek !== undefined ? { dayOfWeek: updates.dayOfWeek } : {}),
        ...(updates.dayOfMonth !== undefined ? { dayOfMonth: updates.dayOfMonth } : {}),
        ...(updates.hour !== undefined ? { hour: updates.hour } : {}),
        ...(updates.timezone ? { timezone: updates.timezone } : {}),
        ...(updates.recipients ? { recipients: updates.recipients } : {}),
        ...(updates.isActive !== undefined ? { isActive: updates.isActive } : {}),
        nextRunAt,
        updatedAt: new Date(),
      },
    })

    logger.info({ scheduleId, updates }, 'Report schedule updated')

    return this.mapSchedule(updated)
  }

  /**
   * Delete a schedule
   */
  async deleteSchedule(scheduleId: string, ctx: TenantContext): Promise<void> {
    await prisma.marketingHubReportSchedule.deleteMany({
      where: {
        id: scheduleId,
        tenantId: ctx.tenantId,
      },
    })

    logger.info({ scheduleId }, 'Report schedule deleted')
  }

  /**
   * Get all schedules for tenant
   */
  async getSchedules(ctx: TenantContext): Promise<ReportSchedule[]> {
    const schedules = await prisma.marketingHubReportSchedule.findMany({
      where: {
        tenantId: ctx.tenantId,
        ...(ctx.branchId ? { branchId: ctx.branchId } : {}),
      },
      orderBy: { nextRunAt: 'asc' },
    })

    return schedules.map((s) => this.mapSchedule(s))
  }

  /**
   * Get a specific schedule
   */
  async getSchedule(scheduleId: string, ctx: TenantContext): Promise<ReportSchedule | null> {
    const schedule = await prisma.marketingHubReportSchedule.findFirst({
      where: {
        id: scheduleId,
        tenantId: ctx.tenantId,
      },
    })

    return schedule ? this.mapSchedule(schedule) : null
  }

  /**
   * Get due schedules (for processing)
   */
  async getDueSchedules(): Promise<
    Array<{
      schedule: ReportSchedule
      ctx: TenantContext
    }>
  > {
    const now = new Date()

    const dueSchedules = await prisma.marketingHubReportSchedule.findMany({
      where: {
        isActive: true,
        nextRunAt: { lte: now },
      },
    })

    return dueSchedules.map((s) => ({
      schedule: this.mapSchedule(s),
      ctx: {
        tenantId: s.tenantId,
        branchId: s.branchId || undefined,
      } as TenantContext,
    }))
  }

  /**
   * Execute a scheduled report
   */
  async executeScheduledReport(
    schedule: ReportSchedule,
    ctx: TenantContext
  ): Promise<{ reportId: string; success: boolean; error?: string }> {
    logger.info({ scheduleId: schedule.id, templateId: schedule.templateId }, 'Executing scheduled report')

    try {
      // Calculate date range based on frequency
      const dateRange = this.getDateRangeForSchedule(schedule)

      // Generate report
      const report = await reportGenerator.generateReport(schedule.templateId, dateRange, ctx)

      // Update schedule
      const nextRunAt = this.calculateNextRun(
        schedule.frequency,
        schedule.hour,
        schedule.timezone,
        schedule.dayOfWeek,
        schedule.dayOfMonth
      )

      await prisma.marketingHubReportSchedule.update({
        where: { id: schedule.id },
        data: {
          lastRunAt: new Date(),
          nextRunAt,
        },
      })

      // TODO: Send report to recipients via email
      // This would integrate with the email sending system

      logger.info({ scheduleId: schedule.id, reportId: report.id }, 'Scheduled report executed successfully')

      return { reportId: report.id, success: true }
    } catch (error) {
      logger.error({ err: error, scheduleId: schedule.id }, 'Failed to execute scheduled report')

      return {
        reportId: '',
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      }
    }
  }

  /**
   * Calculate next run time
   */
  private calculateNextRun(
    frequency: ScheduleFrequency,
    hour: number,
    timezone: string,
    dayOfWeek?: number,
    dayOfMonth?: number
  ): Date {
    const now = new Date()
    const next = new Date(now)

    // Set the hour
    next.setHours(hour, 0, 0, 0)

    // If already past this hour today, move to tomorrow
    if (next <= now) {
      next.setDate(next.getDate() + 1)
    }

    switch (frequency) {
      case 'daily':
        // Already set to next occurrence at specified hour
        break

      case 'weekly':
        // Find next occurrence of specified day
        if (dayOfWeek !== undefined) {
          const currentDay = next.getDay()
          let daysUntil = dayOfWeek - currentDay
          if (daysUntil <= 0 || (daysUntil === 0 && next <= now)) {
            daysUntil += 7
          }
          next.setDate(next.getDate() + daysUntil)
        }
        break

      case 'monthly':
        // Find next occurrence of specified day of month
        if (dayOfMonth !== undefined) {
          next.setDate(dayOfMonth)
          if (next <= now) {
            next.setMonth(next.getMonth() + 1)
          }
          // Handle months with fewer days
          while (next.getDate() !== dayOfMonth) {
            next.setDate(0) // Last day of previous month
          }
        }
        break
    }

    return next
  }

  /**
   * Get date range for scheduled report
   */
  private getDateRangeForSchedule(schedule: ReportSchedule): DateRange {
    const end = new Date()
    const start = new Date()

    switch (schedule.frequency) {
      case 'daily':
        // Yesterday
        start.setDate(start.getDate() - 1)
        start.setHours(0, 0, 0, 0)
        end.setDate(end.getDate() - 1)
        end.setHours(23, 59, 59, 999)
        break

      case 'weekly':
        // Last 7 days
        start.setDate(start.getDate() - 7)
        start.setHours(0, 0, 0, 0)
        end.setHours(23, 59, 59, 999)
        break

      case 'monthly':
        // Last 30 days
        start.setDate(start.getDate() - 30)
        start.setHours(0, 0, 0, 0)
        end.setHours(23, 59, 59, 999)
        break
    }

    return {
      start: start.toISOString(),
      end: end.toISOString(),
    }
  }

  /**
   * Map database record to ReportSchedule
   */
  private mapSchedule(record: {
    id: string
    tenantId: string
    branchId: string | null
    templateId: string
    templateName: string
    frequency: string
    dayOfWeek: number | null
    dayOfMonth: number | null
    hour: number
    timezone: string
    recipients: unknown
    isActive: boolean
    lastRunAt: Date | null
    nextRunAt: Date
    createdAt: Date
    updatedAt: Date
  }): ReportSchedule {
    return {
      id: record.id,
      tenantId: record.tenantId,
      branchId: record.branchId || undefined,
      templateId: record.templateId,
      templateName: record.templateName,
      frequency: record.frequency as ScheduleFrequency,
      dayOfWeek: record.dayOfWeek ?? undefined,
      dayOfMonth: record.dayOfMonth ?? undefined,
      hour: record.hour,
      timezone: record.timezone,
      recipients: record.recipients as string[],
      isActive: record.isActive,
      lastRunAt: record.lastRunAt ?? undefined,
      nextRunAt: record.nextRunAt,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    }
  }
}

// Export singleton
export const reportScheduler = new ReportScheduler()
