/**
 * Trade-In Approval Service (PARTIAL STUB)
 *
 * The TradeInApproval Prisma model is not yet in the schema.
 * Threshold checking and manager lookups work.
 * Approval workflow operations (submitForApproval, approve, reject) are stubbed.
 */

import type { FastifyRequest } from 'fastify'
import { prisma } from '../../../config/index.js'
import { NotFoundError, BadRequestError, ForbiddenError } from '../../../utils/errors.js'
import { MANAGER_POSITION_LEVEL } from '../constants.js'

const DEFAULT_APPROVAL_THRESHOLD = 50000 // R50,000 default

function getRequestContext(request: FastifyRequest) {
  return {
    tenantId: (request as unknown as { tenant: { id: string } }).tenant.id,
    userId: (request as unknown as { userId: string }).userId,
  }
}

export class TradeInApprovalService {
  /**
   * Get approval threshold from tenant settings
   */
  async getApprovalThreshold(tenantId: string): Promise<number> {
    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { settings: true },
    })

    const settings = tenant?.settings as Record<string, unknown> | null
    const automotive = settings?.automotive as Record<string, unknown> | undefined
    return (automotive?.tradeInApprovalThreshold as number) ?? DEFAULT_APPROVAL_THRESHOLD
  }

  /**
   * Check if trade-in value requires approval
   */
  async requiresApproval(tenantId: string, offeredValue: number): Promise<boolean> {
    const threshold = await this.getApprovalThreshold(tenantId)
    return offeredValue >= threshold
  }

  /**
   * Get managers for approval notifications
   */
  async getApprovalManagers(tenantId: string, branchId: string): Promise<string[]> {
    const managerUserIds = new Set<string>()

    // Get branch staff with manager-level positions for this branch
    const branchManagers = await prisma.branchStaff.findMany({
      where: {
        branchId,
        position: { level: { gte: MANAGER_POSITION_LEVEL } },
        endDate: null,
      },
      select: {
        userId: true,
      },
    })

    for (const staff of branchManagers) {
      managerUserIds.add(staff.userId)
    }

    // Also get corporate users (they can approve anything)
    const corporateUsers = await prisma.tenantUser.findMany({
      where: { tenantId, isCorporate: true },
      select: { userId: true },
    })

    for (const user of corporateUsers) {
      managerUserIds.add(user.userId)
    }

    return Array.from(managerUserIds)
  }

  /**
   * Check if user is an approval manager for a branch
   */
  async isApprovalManager(tenantId: string, userId: string, branchId: string): Promise<boolean> {
    const managers = await this.getApprovalManagers(tenantId, branchId)
    return managers.includes(userId)
  }

  /**
   * Request approval for a trade-in (STUB)
   *
   * Requires TradeInApproval model - not yet implemented.
   * For now, auto-approves all trade-ins.
   */
  async requestApproval(
    request: FastifyRequest,
    tradeInId: string
  ): Promise<{ autoApproved: boolean; tradeIn?: unknown; approval?: unknown }> {
    const { tenantId } = getRequestContext(request)

    const tradeIn = await prisma.tradeIn.findFirst({
      where: { id: tradeInId, tenantId, deletedAt: null },
    })

    if (!tradeIn) {
      throw new NotFoundError('TradeIn', tradeInId)
    }

    // Auto-approve everything until TradeInApproval model is added
    const updated = await prisma.tradeIn.update({
      where: { id: tradeInId },
      data: { status: 'APPROVED' },
    })

    return { autoApproved: true, tradeIn: updated }
  }

  /** Alias for backwards compatibility */
  submitForApproval = this.requestApproval.bind(this)

  /**
   * Approve a trade-in (STUB)
   */
  async approve(request: FastifyRequest, tradeInId: string, notes?: string): Promise<unknown> {
    const { tenantId, userId } = getRequestContext(request)

    const tradeIn = await prisma.tradeIn.findFirst({
      where: { id: tradeInId, tenantId, deletedAt: null },
    })

    if (!tradeIn) {
      throw new NotFoundError('TradeIn', tradeInId)
    }

    const isManager = await this.isApprovalManager(tenantId, userId, tradeIn.branchId)
    if (!isManager) {
      throw new ForbiddenError('Only managers can approve trade-ins')
    }

    // Just update the status
    return prisma.tradeIn.update({
      where: { id: tradeInId },
      data: {
        status: 'APPROVED',
        internalNotes: tradeIn.internalNotes
          ? `${tradeIn.internalNotes}\n[${new Date().toISOString()}] Approved by manager. ${notes || ''}`
          : `[${new Date().toISOString()}] Approved by manager. ${notes || ''}`,
      },
    })
  }

  /**
   * Reject a trade-in (STUB)
   */
  async reject(request: FastifyRequest, tradeInId: string, reason: string): Promise<unknown> {
    const { tenantId, userId } = getRequestContext(request)

    if (!reason || reason.trim().length === 0) {
      throw new BadRequestError('Rejection reason is required')
    }

    const tradeIn = await prisma.tradeIn.findFirst({
      where: { id: tradeInId, tenantId, deletedAt: null },
    })

    if (!tradeIn) {
      throw new NotFoundError('TradeIn', tradeInId)
    }

    const isManager = await this.isApprovalManager(tenantId, userId, tradeIn.branchId)
    if (!isManager) {
      throw new ForbiddenError('Only managers can reject trade-ins')
    }

    return prisma.tradeIn.update({
      where: { id: tradeInId },
      data: {
        status: 'REJECTED',
        internalNotes: tradeIn.internalNotes
          ? `${tradeIn.internalNotes}\n[${new Date().toISOString()}] Rejected: ${reason}`
          : `[${new Date().toISOString()}] Rejected: ${reason}`,
      },
    })
  }
}

export const tradeInApprovalService = new TradeInApprovalService()
