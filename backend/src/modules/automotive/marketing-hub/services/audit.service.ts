/**
 * Audit Service
 * Logs all Marketing Hub mutations for compliance and tracking
 */

import type { Prisma } from '../../../../generated/prisma/client.js'
import type { TenantContext } from './base.service.js';
import { BaseService } from './base.service.js'

export interface AuditLogEntry {
  entityType: string
  entityId: string
  action:
    | 'create'
    | 'update'
    | 'delete'
    | 'approve'
    | 'reject'
    | 'submit'
    | 'launch'
    | 'pause'
    | 'resume'
    | 'cancel'
    | 'build_audience'
    | 'configure_ab_test'
    | 'ab_winner_selected'
    | 'batch_processed'
    | 'schedule'
    | 'unschedule'
    | 'assign'
    | 'respond'
    | 'convert_to_deal'
    | 'close'
  details?: Record<string, unknown>
  metadata?: Record<string, unknown>
  ipAddress?: string
  userAgent?: string
}

/**
 * Service for logging audit trail to MarketingHubAuditLog
 *
 * Captures:
 * - Entity changes (create/update/delete)
 * - Workflow actions (approve/reject/launch)
 * - User and tenant context
 * - IP address and user agent
 * - Detailed change tracking
 */
export class AuditService extends BaseService {
  constructor() {
    super('AuditService')
  }

  /**
   * Log an audit entry
   */
  async log(ctx: TenantContext, entry: AuditLogEntry): Promise<void> {
    try {
      // Combine changes and metadata into details
      const details = {
        ...entry.details,
        ...entry.metadata,
      }

      await this.prisma.marketingHubAuditLog.create({
        data: {
          tenantId: ctx.tenantId,
          branchId: ctx.branchId ?? null,
          userId: ctx.userId ?? null,
          entityType: entry.entityType,
          entityId: entry.entityId,
          action: entry.action,
          details: details as Prisma.InputJsonValue,
          ipAddress: entry.ipAddress ?? null,
          userAgent: entry.userAgent ?? null,
          timestamp: new Date(),
        },
      })

      this.logger.debug(
        {
          tenantId: ctx.tenantId,
          entityType: entry.entityType,
          entityId: entry.entityId,
          action: entry.action,
        },
        'Audit log created'
      )
    } catch (error) {
      // Don't throw - audit logging should not break main operations
      this.logger.error(
        {
          err: error,
          tenantId: ctx.tenantId,
          entityType: entry.entityType,
          entityId: entry.entityId,
        },
        'Failed to create audit log'
      )
    }
  }

  /**
   * Query audit logs for an entity
   */
  async getEntityHistory(
    ctx: TenantContext,
    entityType: string,
    entityId: string
  ): Promise<
    Array<{
      id: string
      action: string
      details: unknown
      timestamp: Date
      userId: string | null
      ipAddress: string | null
    }>
  > {
    const logs = await this.prisma.marketingHubAuditLog.findMany({
      where: {
        tenantId: ctx.tenantId,
        entityType,
        entityId,
      },
      orderBy: { timestamp: 'desc' },
      take: 100, // Limit to recent 100 entries
    })

    return logs.map((log) => ({
      id: log.id,
      action: log.action,
      details: log.details,
      timestamp: log.timestamp,
      userId: log.userId,
      ipAddress: log.ipAddress,
    }))
  }

  /**
   * Query audit logs by user
   */
  async getUserActivity(
    ctx: TenantContext,
    userId: string,
    limit: number = 50
  ): Promise<
    Array<{
      id: string
      entityType: string
      entityId: string
      action: string
      timestamp: Date
    }>
  > {
    const logs = await this.prisma.marketingHubAuditLog.findMany({
      where: {
        tenantId: ctx.tenantId,
        userId,
      },
      orderBy: { timestamp: 'desc' },
      take: limit,
    })

    return logs.map((log) => ({
      id: log.id,
      entityType: log.entityType,
      entityId: log.entityId,
      action: log.action,
      timestamp: log.timestamp,
    }))
  }

  /**
   * Calculate changes between old and new objects
   */
  static calculateChanges<T extends Record<string, unknown>>(
    before: T,
    after: T
  ): Record<string, { old: unknown; new: unknown }> {
    const changes: Record<string, { old: unknown; new: unknown }> = {}
    const allKeys = Array.from(new Set([...Object.keys(before), ...Object.keys(after)]))

    for (const key of allKeys) {
      const oldValue = before[key]
      const newValue = after[key]

      // Skip if values are the same
      if (JSON.stringify(oldValue) !== JSON.stringify(newValue)) {
        changes[key] = { old: oldValue, new: newValue }
      }
    }

    return changes
  }
}

// Export singleton instance
export const auditService = new AuditService()
