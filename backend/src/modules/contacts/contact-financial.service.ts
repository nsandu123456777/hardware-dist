/**
 * ContactFinancialService
 *
 * Computes and caches financial metrics for contacts.
 * Uses a hybrid approach: denormalized cache fields on Contact + async update hooks.
 *
 * Metrics computed:
 * - totalRevenue: Sum of paid invoices
 * - outstandingBalance: Sum of unpaid invoices (sent, viewed, partially_paid, overdue)
 * - quoteValuePending: Sum of pending quotes (sent, accepted but not converted)
 * - paidBookingsTotal: Sum of paid booking payments
 * - dealPipelineValue: Sum of open deals (not won/lost) where contact is primary
 * - activeSequencesCount: Count of active sequence enrollments
 */

import { getPrisma } from '../../config/index.js'
import { logger } from '../../utils/logger.js'

// Update queue for debouncing rapid changes
const updateQueue = new Map<string, NodeJS.Timeout>()
const UPDATE_DEBOUNCE_MS = 1000

export interface ContactFinancials {
  totalRevenue: number
  outstandingBalance: number
  quoteValuePending: number
  paidBookingsTotal: number
  dealPipelineValue: number
  activeSequencesCount: number
}

class ContactFinancialService {
  /**
   * Compute all financial metrics for a contact from source data.
   * This queries the actual source tables to get accurate values.
   */
  async computeFinancials(contactId: string, tenantId: string): Promise<ContactFinancials> {
    const prisma = getPrisma()
    const [
      invoicePaidResult,
      invoiceOutstandingResult,
      quotesPendingResult,
      bookingsPaidResult,
      dealPipelineResult,
      activeSequencesResult,
    ] = await Promise.all([
      // Total Revenue: Sum of paid invoices
      prisma.invoice.aggregate({
        where: {
          tenantId,
          contactId,
          status: 'paid',
        },
        _sum: { total: true },
      }),

      // Outstanding Balance: Sum of unpaid invoices (sent, viewed, partially_paid, overdue)
      prisma.invoice.aggregate({
        where: {
          tenantId,
          contactId,
          status: { in: ['sent', 'viewed', 'partially_paid', 'overdue'] },
        },
        _sum: { amountDue: true },
      }),

      // Quote Value Pending: Sum of pending quotes (sent or accepted but not converted)
      prisma.quote.aggregate({
        where: {
          tenantId,
          contactId,
          status: { in: ['sent', 'accepted'] },
          deletedAt: null,
        },
        _sum: { total: true },
      }),

      // Paid Bookings Total: Sum of completed payment transactions for contact's bookings
      // First get booking IDs for this contact, then sum their payments
      (async () => {
        const contactBookings = await prisma.booking.findMany({
          where: { contactId, tenantId },
          select: { id: true },
        })
        if (contactBookings.length === 0) {
          return { _sum: { amount: null } }
        }
        return prisma.paymentTransaction.aggregate({
          where: {
            tenantId,
            status: 'completed',
            bookingId: { in: contactBookings.map((b) => b.id) },
          },
          _sum: { amount: true },
        })
      })(),

      // Deal Pipeline Value: Sum of open deals where contact is primary
      // Uses dealContacts to find deals where this contact is the primary contact
      prisma.deal.aggregate({
        where: {
          tenantId,
          deletedAt: null,
          isWon: { not: true },
          isLost: { not: true },
          OR: [
            // Legacy: direct contactId reference
            { contactId },
            // Multi-contact: primary contact in dealContacts
            {
              dealContacts: {
                some: {
                  contactId,
                  isPrimary: true,
                },
              },
            },
          ],
        },
        _sum: { value: true },
      }),

      // Active Sequences Count: Count of active sequence enrollments
      prisma.sequenceEnrollment.count({
        where: {
          contactId,
          status: 'active',
        },
      }),
    ])

    return {
      totalRevenue: invoicePaidResult._sum.total?.toNumber() ?? 0,
      outstandingBalance: invoiceOutstandingResult._sum.amountDue?.toNumber() ?? 0,
      quoteValuePending: quotesPendingResult._sum.total?.toNumber() ?? 0,
      paidBookingsTotal: bookingsPaidResult._sum?.amount?.toNumber() ?? 0,
      dealPipelineValue: dealPipelineResult._sum.value?.toNumber() ?? 0,
      activeSequencesCount: activeSequencesResult,
    }
  }

  /**
   * Update cached metrics on the Contact record.
   * Call this after computing fresh values.
   */
  async updateCachedMetrics(contactId: string, tenantId: string): Promise<void> {
    try {
      const metrics = await this.computeFinancials(contactId, tenantId)

      await getPrisma().contact.update({
        where: { id: contactId },
        data: {
          totalRevenue: metrics.totalRevenue,
          outstandingBalance: metrics.outstandingBalance,
          quoteValuePending: metrics.quoteValuePending,
          paidBookingsTotal: metrics.paidBookingsTotal,
          dealPipelineValue: metrics.dealPipelineValue,
          activeSequencesCount: metrics.activeSequencesCount,
          financialMetricsUpdatedAt: new Date(),
        },
      })

      logger.debug({ contactId, tenantId, metrics }, 'Contact financial metrics updated')
    } catch (error) {
      // Log but don't throw - this should not break the calling transaction
      logger.error({ contactId, tenantId, error }, 'Failed to update contact financial metrics')
    }
  }

  /**
   * Queue an update for a contact's financial metrics.
   * Uses debouncing to batch rapid updates (e.g., multiple invoice line items).
   * Fire-and-forget: does not block the calling transaction.
   */
  queueUpdate(contactId: string, tenantId: string): void {
    const key = `${tenantId}:${contactId}`

    // Cancel existing queued update
    const existingTimeout = updateQueue.get(key)
    if (existingTimeout) {
      clearTimeout(existingTimeout)
    }

    // Queue new update with debounce
    const timeout = setTimeout(() => {
      updateQueue.delete(key)
      this.updateCachedMetrics(contactId, tenantId).catch((error) => {
        logger.error({ contactId, tenantId, error }, 'Queued financial metrics update failed')
      })
    }, UPDATE_DEBOUNCE_MS)

    updateQueue.set(key, timeout)
  }

  /**
   * Bulk update metrics for multiple contacts.
   * Useful for backfill operations.
   * Processes sequentially to avoid overwhelming the database.
   */
  async bulkUpdateCachedMetrics(
    contactIds: string[],
    tenantId: string,
    options?: { onProgress?: (completed: number, total: number) => void }
  ): Promise<{ updated: number; errors: number }> {
    let updated = 0
    let errors = 0

    for (const contactId of contactIds) {
      try {
        await this.updateCachedMetrics(contactId, tenantId)
        updated++
      } catch {
        errors++
      }

      if (options?.onProgress) {
        options.onProgress(updated + errors, contactIds.length)
      }
    }

    logger.info({ tenantId, total: contactIds.length, updated, errors }, 'Bulk financial metrics update completed')

    return { updated, errors }
  }

  /**
   * Get the number of pending updates in the queue.
   * Useful for monitoring/debugging.
   */
  getPendingUpdatesCount(): number {
    return updateQueue.size
  }

  /**
   * Force flush all pending updates immediately.
   * Useful for testing or shutdown scenarios.
   */
  async flushPendingUpdates(): Promise<void> {
    const entries = Array.from(updateQueue.entries())
    updateQueue.clear()

    for (const [, timeout] of entries) {
      clearTimeout(timeout)
    }

    // The timeouts are cleared, but we could optionally process them
    // For now, just clearing is sufficient for cleanup scenarios
  }
}

export const contactFinancialService = new ContactFinancialService()
