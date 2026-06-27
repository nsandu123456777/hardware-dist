/**
 * Base Service Class
 * Abstract base for all Marketing Hub services with common patterns
 */

import { prisma } from '../../../../config/database.js'
import { logger as rootLogger } from '../../../../utils/logger.js'
import type { Logger } from 'pino'

export interface TenantContext {
  tenantId: string
  branchId?: string
  userId?: string
  isCorporate?: boolean
}

/**
 * Abstract base service class for Marketing Hub services
 *
 * Provides:
 * - Prisma client access
 * - Tenant filtering helpers
 * - Scoped logging
 * - Common error patterns
 */
export abstract class BaseService {
  protected prisma: typeof prisma
  protected logger: Logger

  constructor(serviceName: string) {
    this.prisma = prisma
    this.logger = rootLogger.child({ service: serviceName })
  }

  /**
   * Build tenant filter for queries
   * Respects tenant and optional branch isolation
   */
  protected tenantFilter(ctx: TenantContext): { tenantId: string; branchId?: string } {
    return {
      tenantId: ctx.tenantId,
      ...(ctx.branchId ? { branchId: ctx.branchId } : {}),
    }
  }

  /**
   * Build branch access filter
   * Corporate users see all, branch users see own + tenant-wide (branchId: null)
   */
  protected branchAccessFilter(ctx: TenantContext): {
    OR?: Array<{ branchId: string | null }>
  } {
    if (ctx.isCorporate) {
      // Corporate sees all
      return {}
    }

    if (!ctx.branchId) {
      // No branch assignment - only tenant-wide
      return { OR: [{ branchId: null }] }
    }

    // Branch sees own + tenant-wide
    return {
      OR: [{ branchId: ctx.branchId }, { branchId: null }],
    }
  }

  /**
   * Log operation start
   */
  protected logStart(operation: string, ctx: TenantContext, metadata?: Record<string, unknown>): void {
    this.logger.debug(
      {
        operation,
        tenantId: ctx.tenantId,
        branchId: ctx.branchId,
        userId: ctx.userId,
        ...metadata,
      },
      `Starting ${operation}`
    )
  }

  /**
   * Log operation success
   */
  protected logSuccess(operation: string, ctx: TenantContext, metadata?: Record<string, unknown>): void {
    this.logger.info(
      {
        operation,
        tenantId: ctx.tenantId,
        branchId: ctx.branchId,
        userId: ctx.userId,
        ...metadata,
      },
      `Completed ${operation}`
    )
  }

  /**
   * Log operation error
   */
  protected logError(operation: string, ctx: TenantContext, error: Error, metadata?: Record<string, unknown>): void {
    this.logger.error(
      {
        operation,
        tenantId: ctx.tenantId,
        branchId: ctx.branchId,
        userId: ctx.userId,
        err: error,
        ...metadata,
      },
      `Failed ${operation}`
    )
  }
}
